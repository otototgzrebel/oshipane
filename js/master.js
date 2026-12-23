// 最強雀士。切ったあと・鳴いたあとの形(13枚)ごとに「この局が終わったときの最終ポイントの見込み」を出し、いちばん高い形を選ぶ。
// 見込みの計算は、自分どうしの対局をくり返して学習した小さな計算式(master-net.js)。見てよい情報(自分の手・捨て牌・副露・ドラ表示・点数)しか使わない
const Master = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const K = typeof Rank !== 'undefined' ? Rank : require('./rank.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const D = typeof Read !== 'undefined' ? Read : require('./read.js');
  const T = typeof Route !== 'undefined' ? Route : require('./route.js');
  const { kind, count, isYao, suit } = R, S = R.shantenNormal;
  let net = null;
  const load = n => { net = n; };

  // ---- 点数の増減を、最終ポイントの増減に直す ----
  // 同じ点数状況は何度も出るので覚えておく
  const memo = new Map();
  function points(g, scores, hand, over, sticks, p) {
    const key = scores.join() + '|' + hand + over + sticks + g.first + g.length + !!g.ext + p; let v = memo.get(key);
    if (v === undefined) { if (memo.size > 20000) memo.clear(); v = K.points({ scores, hand, over, sticks, first: g.first, length: g.length, ext: g.ext }, p, 60); memo.set(key, v); }
    return v;
  }
  // 自分が v 点和了る(want=1)、q に v 点振り込む(want=-1)、流局で1人テンパイ(0)のときの増減
  function swing(g, p) {
    const d = G.dealer(g), last = g.hand >= g.length - 1, base = points(g, g.scores, g.hand, false, g.sticks, p);
    const to = (sc, w, sticks) => { const stay = w === d, over = g.ext ? G.isOver(g, sc, stay) : sc.some(x => x < 0) || (last && (!stay || sc.every((x, q) => q === d || x < sc[d]))); return points(g, sc, stay ? g.hand : g.hand + 1, over, sticks, p) - base; };
    return {
      base,
      win: v => to(g.scores.map((x, q) => q === p ? x + v + g.sticks * 1000 : x - v / 3), p, 0),
      lose: (v, w) => to(g.scores.map((x, q) => q === p ? x - v : q === w ? x + v + g.sticks * 1000 : x), w, 0),
    };
  }

  // ---- 局面 ----
  function scene(g, p) {
    const P = g.pl[p], seen = C.seenBy(g, p), risk = D.risks(g, p), sw = swing(g, p), dl = G.dealer(g), foes = [1, 2, 3].map(i => {
      const q = (p + i) % 4, Q = g.pl[q], s = D.progress(g, q), dora = D.openHan(g, q).dora;
      const v = (Q.riichi ? 6500 : [4000, 3500, 3500, 3500, 3500][s.n] * Math.min(4, 1 + dora * 0.7)) * (q === dl ? 1.5 : 1);
      return { q, i, ten: s.ten / 100, n: s.n, riichi: !!Q.riichi, dora, dealer: q === dl, cost: sw.lose(Math.min(16000, Math.round(v / 1000) * 1000), q), last: Q.river.length };
    });
    const danger = new Array(34).fill(null);
    // 牌 k を切ったときの [振り込む率, 失う最終ポイントの見込み]
    const of = k => danger[k] ??= (() => { const r = risk(k); return [r.v / 100, r.by.reduce((a, x) => a + x.v / 100 * foes.find(f => f.q === x.q).cost, 0)]; })();
    const rk = G.ranking(g), me = rk.indexOf(p), sc = g.scores;
    const doras = G.indicators(g).map(i => R.doraOf(kind(i))), left = G.left(g), ri = foes.filter(f => f.riichi);
    const fix = [
      left / 70, Math.max(0, left - 40) / 30, p === dl ? 1 : 0, Math.min(5, g.honba) / 5, Math.min(4, g.sticks) / 4,
      sw.win(1000) / 10, sw.win(4000) / 10, sw.win(8000) / 10, sw.win(12000) / 20, sw.lose(2000, foes[1].q) / 10, sw.lose(8000, foes[1].q) / 10,
      me / 3, me ? (sc[rk[me - 1]] - sc[p]) / 20000 : 0, me < 3 ? (sc[p] - sc[rk[me + 1]]) / 20000 : 0, Math.min(1, g.hand / Math.max(1, g.length - 1)), g.hand >= g.length - 1 ? 1 : 0,
      ri.length ? 1 : 0, ri.length > 1 ? 1 : 0, ri.some(f => f.dealer) ? 1 : 0,
      ...foes.flatMap(f => [f.riichi ? 1 : 0, f.riichi ? 0 : f.ten, Math.min(3, f.n) / 3, Math.min(4, f.dora) / 4, f.dealer ? 1 : 0, f.cost / 10]),
    ];
    return { g, p, P, seen, of, foes, fix, doras, unseen: Math.max(1, 136 - seen.reduce((a, b) => a + b, 0)), left, dealer: p === dl, seat: 27 + G.seatWind(g, p), round: 27 + G.roundWind(g) };
  }

  // ---- 13枚の形の特徴 ----
  const only = (c, f) => { const o = c.slice(); for (let k = 0; k < 34; k++) if (!f(k)) o[k] = 0; return o; };
  const simple = k => !isYao(k);
  const tilesOf = m => m.type === 'chi' ? [m.k, m.k + 1, m.k + 2] : [m.k];
  function toitoi(c, nm) { let t = nm, d = 0; for (const x of c) if (x >= 3) t++; else if (x === 2) d++; t = Math.min(4, t); return 8 - 2 * t - Math.min(Math.max(0, d - 1), 4 - t) - (d ? 1 : 0); }
  // 鳴いても残る役ごとの、テンパイまでの手数。[手数, 翻]
  function yakus(q, melds) {
    const nm = melds.length, fits = f => melds.every(m => tilesOf(m).every(f)), out = [];
    const yh = k => (k >= 31) + (k === q.seat) + (k === q.round);
    if (melds.some(m => m.type !== 'chi' && yh(m.k))) { out.push(['y', c => S(c, nm)]); }
    else out.push(['y', c => { let b = 9; for (let k = 27; k < 34; k++) if (c[k] >= 2 && yh(k) && q.seen[k] - c[k] < 2 + (c[k] > 2)) { const x = c[k]; c[k] = 0; const s = Math.max(0, 3 - x) + S(c, Math.min(4, nm + 1)); c[k] = x; if (s < b) b = s; } return b; }]);
    if (fits(simple)) out.push(['t', c => S(only(c, simple), nm)]);
    for (let s = 0; s < 3; s++) if (fits(k => k >= 27 || suit(k) === s)) out.push(['h', c => S(only(c, k => k >= 27 || suit(k) === s), nm)]);
    if (!melds.some(m => m.type === 'chi')) out.push(['o', c => toitoi(c, nm)]);
    return out;
  }
  // ids: 切ったあとの手、melds: 副露、cut: 切った牌(見送りなら null)、riichi: いまリーチするか
  function features(q, ids, melds, cut, riichi) {
    const c = count(ids), nm = melds.length, open = melds.some(m => m.type !== 'ankan'), seen = q.seen, g = q.g, f = [];
    const sh = Math.max(0, R.shanten(c, nm)), ys = yakus(q, melds), by = { y: 9, t: 9, h: 9, o: 9 };
    for (const [n, fn] of ys) by[n] = Math.min(by[n], fn(c));
    const shO = Math.min(by.y, by.t, by.h, by.o);
    const mc = new Array(34).fill(0); for (const m of melds) for (const i of m.tiles) mc[kind(i)]++;
    let uke = 0, kinds = 0, ukeO = 0, wide = 0, good = 0; const list = [];
    for (let j = 0; j < 34; j++) {
      const left = 4 - seen[j]; if (left <= 0 || c[j] + mc[j] >= 4) continue;
      c[j]++;
      if (R.shanten(c, nm) < sh) { uke += left; kinds++; list.push(j); }
      if (shO < 9 && (open || shO <= sh + 1)) for (const [, fn] of ys) if (fn(c) < shO) { ukeO += left; break; }
      c[j]--;
    }
    if (sh === 1) for (const j of list) { // テンパイしたときの待ちの広さ
      c[j]++; seen[j]++; let best = 0;
      for (let d = 0; d < 34; d++) if (c[d] && d !== j) { c[d]--; if (R.shanten(c, nm) === 0) { let n = 0; for (const w of near(c)) if (4 - seen[w] > 0 && c[w] + mc[w] < 4) { c[w]++; if (R.shanten(c, nm) < 0) n += 4 - seen[w]; c[w]--; } if (n > best) best = n; } c[d]++; }
      c[j]--; seen[j]--; const n = 4 - seen[j]; wide += best * n; if (best >= 5) good += n;
    }
    let pts = 0, dama = 0, live = 0, furi = 0;
    if (sh === 0 && list.length) {
      const P = q.P, river = new Set(P.river.map(d => kind(d.id))); if (cut !== null) river.add(kind(cut));
      furi = P.furiten && P.riichi || list.some(j => river.has(j)) ? 1 : 0; let a = 0, b = 0, na = 0, nb = 0;
      const sv = P.melds, sr = P.river; P.melds = melds;
      for (const j of list) { const w = j * 4 + (j < 27 && j % 9 === 4 ? 1 : 0), n = 4 - seen[j], o = { hideUra: true, ippatsu: false, last: false, rinshan: false, first: false };
        const y = G.score(g, q.p, [...ids, w], w, false, { ...o, riichi: 0 }); if (y) { b += y.total * n; nb += n; }
        if (!open) { const x = G.score(g, q.p, [...ids, w], w, false, { ...o, riichi: 1 }); if (x) { a += x.total * n; na += n; } } }
      P.melds = sv; P.river = sr;
      pts = na ? a / na : nb ? b / nb : 0; dama = nb ? b / nb : 0; live = nb;
    }
    const all = c.slice(); for (const m of melds) for (const k of tilesOf(m)) all[k]++;
    let red = 0; for (const i of ids) if (G.isRed(g, i)) red++; for (const m of melds) for (const i of m.tiles) if (G.isRed(g, i)) red++;
    const dora = red + q.doras.reduce((a, k) => a + all[k] + (mc[k] > all[k] - c[k] ? 1 : 0), 0);
    let trip = 0, pair = 0, yao = 0, iso = 0; const yh = k => (k >= 31) + (k === q.seat) + (k === q.round);
    for (let k = 27; k < 34; k++) if (yh(k)) { if (all[k] >= 3) trip += yh(k); else if (c[k] === 2 && seen[k] < 4) pair++; }
    for (let k = 0; k < 34; k++) if (c[k]) { if (isYao(k)) yao += c[k]; if (k >= 27 && c[k] === 1) iso++; }
    const risk = []; for (let k = 0; k < 34; k++) for (let i = 0; i < c[k]; i++) risk.push(q.of(k)[1]); risk.sort((a, b) => a - b);
    const sum = risk.reduce((a, b) => a + b, 0), turns = q.left / 4, u = q.unseen, pw = (n, m) => 1 - Math.pow(1 - Math.min(0.9, n * m / u), turns);
    const cutR = cut === null ? [0, 0] : q.of(kind(cut));
    for (let i = 0; i < 6; i++) f.push(sh === i || (i === 5 && sh > 5) ? 1 : 0);
    f.push(uke / 30, kinds / 12, sh === 0 ? uke / 8 : 0, sh === 0 ? pw(open ? live : uke, 2.3) : 0, sh === 1 ? uke / 20 : 0, sh === 1 && uke ? wide / uke / 8 : 0, sh === 1 ? good / 20 : 0, sh === 1 ? wide / u : 0, sh === 2 ? uke / 40 : 0);
    f.push(pts / 8000, dama / 8000, live / 8, furi, riichi ? 1 : 0, sh === 0 && !riichi && !live ? 1 : 0, sh === 0 ? pw(open || !riichi ? live : uke, 2.3) * pts / 8000 : 0);
    f.push(open ? 1 : 0, nm / 4, Math.min(6, dora) / 4, Math.min(4, trip) / 2, pair / 2, yao / 13, iso / 4);
    f.push(...[by.y, by.t, by.h, by.o, open ? 9 : R.shantenChiitoi(c)].map(x => Math.max(0, 1 - Math.max(0, x - sh) / 3)));
    for (let i = 0; i < 5; i++) f.push(shO === i ? 1 : 0); f.push(ukeO / 30);
    f.push(cutR[0] * 5, cutR[1] / 2, risk[0] || 0, risk[1] || 0, risk[2] || 0, risk[4] || 0, sum / risk.length || 0, risk.filter(x => x > -0.05).length / 13);
    for (const x of q.fix) f.push(x);
    // 手が進んで和了るまでの割合を1巡ずつ計算したもの(門前の道と、鳴ける役の道)と、その点数
    const t0 = Math.floor(turns), late = [6, 18, 30, 40], ok = n => n <= sh, tan = by.t <= sh ? 1 : 0, col = by.h <= sh ? 1 : 0;
    const A = open ? 0 : race(sh, sh === 0 ? uke : uke, sh === 1 && uke ? wide / uke : late[0], t0, u, 1), B = shO < 9 ? race(shO, ukeO, late[0], t0, u, 1.7) : 0;
    const pa = sh === 0 && pts ? pts * 1.2 : pt(1.7 + dora + trip + tan + col * 2) * (q.dealer ? 1.5 : 1), pb = sh === 0 && open ? dama : pt(dora + Math.max(1, trip + (by.t <= shO ? 1 : 0) + (by.h <= shO ? 2 : 0) + (by.o <= shO ? 2 : 0) + (!trip && by.y <= shO ? 1 : 0))) * (q.dealer ? 1.5 : 1);
    f.push(A, A * pa / 8000, B, B * pb / 8000, Math.max(A * pa, B * pb) / 8000, Math.max(A, B), pa / 8000, pb / 8000);
    // 目指す役: いちばん良い候補、2番目、3番目の値打ちと、役の種類ごとの値打ち
    const L = aims(q, c, melds, sh, dora, trip, t0, sh === 1 && uke ? wide / uke : late[0]), G10 = new Array(10).fill(0);
    for (const x of L) if (x.v > G10[x.g]) G10[x.g] = x.v;
    const alt = L.filter(x => x.g !== L[0].g), z = { v: 0, r: 0, p: 0, sh: 0 }, a0 = L[0] || z, a1 = alt[0] || z, a2 = alt.find(x => x.g !== a1.g) || z;
    f.push(a0.v, a0.r, a0.p, (a0.sh - sh) / 2, a0.cry ? 1 : 0, a1.v, a1.r, a2.v, ...G10);
    return f;
  }
  const PT = [1000, 1000, 2000, 3900, 7700, 8000, 12000, 12000, 16000];
  const pt = h => { h = Math.min(8, h); const i = Math.min(7, Math.floor(h)); return PT[i] + (PT[i + 1] - PT[i]) * (h - i); };
  function race(sh, n, wait, turns, u, fast) {
    const st = new Array(sh + 1).fill(0), r = st.map((_, i) => Math.min(0.9, (i === sh ? n : i === 0 ? wait : [6, 18, 30, 40][Math.min(3, i)]) / u * (i === 0 ? 2.3 : fast))); st[sh] = 1; let win = 0;
    for (let t = 0; t < turns; t++) for (let i = 0; i <= sh; i++) { const mv = st[i] * r[i]; st[i] = (st[i] - mv) * 0.955; if (i) st[i - 1] += mv * 0.955; else win += mv; }
    return win;
  }
  // ---- 目指す役 ----
  // 狙える役をすべて候補に立て、役ごとに「あと何手か、進む牌が何枚残っているか、和了ったら何点か」から値打ち(和了率×点数)を出す
  const GROUP = k => k.startsWith('yaku') ? 0 : k === 'tanyao' ? 1 : k.startsWith('hon') ? 2 : k.startsWith('chin') ? 3 : k.startsWith('san') && k !== 'sangen' ? 4 : k.startsWith('itsu') ? 5 : k === 'toitoi' ? 6 : k === 'chiitoi' ? 7 : k === 'riichi' ? 8 : 9;
  function aims(q, c, melds, sh, dora, trip, turns, wide) {
    const nm = melds.length, open = melds.some(m => m.type !== 'ankan'), u = q.unseen, all = [];
    let defs = q.defs?.get(melds); if (!defs) (q.defs ??= new Map()).set(melds, defs = T.defs(q.g, q.p, melds));
    for (const d of defs) {
      if (open && d.openHan === null) continue;
      const s = d.f(c), lim = d.han >= 13 ? 3 : d.han >= 5 ? 2 : 1; if (s < 0 || s > sh + lim || s > 5) continue;
      let n = 0; for (let j = 0; j < 34; j++) { const l = 4 - q.seen[j]; if (l <= 0 || c[j] >= 4 || (d.use && !d.use(j))) continue; c[j]++; if (d.f(c) < s) n += l; c[j]--; }
      if (!n) continue;
      let off = 0; if (d.use) for (const k of q.doras) if (!d.use(k)) off += c[k];
      const w = wide * d.narrow, dr = Math.max(0, dora - off), yh = d.key.startsWith('yaku') ? Math.max(0, trip - (c[d.pair] >= 3 || d.done ? d.han : 0)) : trip, mul = q.dealer ? 1.5 : 1;
      const run = (han, fast) => { const p = pt(han) * mul * (han >= 13 ? 2 : 1), r = race(s, n, w, turns, u, fast); return { v: r * p / 8000, r, p: p / 8000 }; };
      const a = open ? null : run(d.han + dr + yh + 1.7, 1), b = d.openHan === null ? null : run(d.openHan + dr + yh, 1.7), x = !a ? b : !b || a.v >= b.v ? a : b;
      all.push({ key: d.key, name: d.name, g: GROUP(d.key), sh: s, n, cry: x === b, ...x });
    }
    return all.sort((a, b) => b.v - a.v);
  }
  const near = c => { const o = []; for (let k = 0; k < 34; k++) if (c[k] || (k < 27 && ((k % 9 > 0 && c[k - 1]) || (k % 9 < 8 && c[k + 1])))) o.push(k); return o; };

  // ---- 選べる手 ----
  // 切る牌: 手が進む順と安全な順から候補をしぼる
  function cuts(q, hand, melds, legal, max = 6) {
    const c = count(hand), nm = melds.length, by = new Map();
    for (const id of legal) { const k = kind(id), o = by.get(k); if (o === undefined || (G.isRed(q.g, o) && !G.isRed(q.g, id)) || (id === q.g.drawn && !G.isRed(q.g, id))) by.set(k, id); }
    const L = []; for (const [k, id] of by) { c[k]--; const sh = R.shanten(c, nm); let n = 0; for (let j = 0; j < 34; j++) { if (q.seen[j] >= 4 || c[j] >= 4) continue; c[j]++; if (R.shanten(c, nm) < sh) n += 4 - q.seen[j]; c[j]--; } c[k]++; L.push({ id, k, sh, n: n - (q.doras.includes(k) || G.isRed(q.g, id) ? 4 : 0) + (k >= 27 ? 1 : isYao(k) ? 0.5 : 0), r: q.of(k)[1] }); }
    const fast = L.slice().sort((a, b) => a.sh - b.sh || b.n - a.n), safe = L.slice().sort((a, b) => b.r - a.r || a.sh - b.sh || b.n - a.n), out = new Set(fast.slice(0, max));
    const hot = L.some(o => o.r < -0.05); for (const o of safe.slice(0, hot ? 3 : 0)) out.add(o);
    // 色を寄せる一打も候補に残す
    if (!hot) { let s = 0, m = -1; for (let i = 0; i < 3; i++) { let n = 0; for (let k = i * 9; k < i * 9 + 9; k++) n += c[k]; if (n > m) { m = n; s = i; } } const off = fast.filter(o => o.k < 27 && suit(o.k) !== s); for (const o of off.slice(0, 2)) out.add(o); }
    return [...out];
  }
  // すべての候補を [{a, f}] で返す
  function options(g, p, q = scene(g, p), all = false) {
    const P = q.P, acts = G.actions(g, p), out = [];
    if (g.phase === 'discard') {
      const can = new Set(acts.filter(a => a.t === 'riichi').map(a => a.id)), legal = acts.filter(a => a.t === 'discard').map(a => a.id);
      for (const o of cuts(q, P.hand, P.melds, legal, all ? 14 : 6)) {
        const ids = P.hand.filter(i => i !== o.id);
        out.push({ a: { t: 'discard', id: o.id }, f: features(q, ids, P.melds, o.id, false) });
        if (can.has(o.id)) out.push({ a: { t: 'riichi', id: o.id }, f: features(q, ids, P.melds, o.id, true) });
      }
    } else {
      out.push({ a: { t: 'pass' }, f: features(q, P.hand, P.melds, null, false) });
      const k = kind(g.react.id);
      for (const a of acts) if (a.t === 'pon' || a.t === 'chi') {
        const rest = P.hand.filter(i => !a.use.includes(i)), melds = [...P.melds, { type: a.t, k: a.t === 'chi' ? Math.min(k, ...a.use.map(kind)) : k, tiles: [...a.use, g.react.id] }];
        for (const o of cuts(q, rest, melds, rest.filter(i => kind(i) !== k), 3)) out.push({ a, cut: o.id, f: features(q, rest.filter(i => i !== o.id), melds, o.id, false) });
      }
    }
    return out;
  }

  // ---- 計算式 ----
  function value(f, n = net) {
    let x = f;
    for (let l = 0; l < n.length; l++) {
      const L = n[l], m = x.length, h = L.b.length, y = Float64Array.from(L.b), t = L.t ??= (() => { const t = new Float32Array(m * h); for (let i = 0; i < h; i++) for (let j = 0; j < m; j++) t[j * h + i] = L.w[i * m + j]; return t; })();
      for (let j = 0; j < m; j++) { const v = x[j]; if (v) for (let i = 0, o = j * h; i < h; i++) y[i] += t[o + i] * v; }
      if (l < n.length - 1) for (let i = 0; i < h; i++) if (y[i] < 0) y[i] = 0;
      x = y;
    }
    return x[0];
  }
  // 一手の見込み。切った牌で振り込む分は学習に頼らず、実測の放銃率と失点で足す(確かめは tools の calib)。学習するのは「通ったあと」の見込みだけ
  const CUT = 40, total = f => f[CUT + 1] * 2 + (1 - f[CUT] / 5) * value(f);
  // 局面の一手。和了、九種九牌、カンは標準の打ち手と同じ決め方
  function forced(g, p) {
    const acts = G.actions(g, p);
    if (g.phase === 'react') { if (acts.some(a => a.t === 'ron')) return C.decide(g, p); if (!acts.some(a => a.t === 'pon' || a.t === 'chi')) return { t: 'pass' }; return null; }
    if (acts.length === 1) return acts[0];
    if (acts.some(a => a.t === 'tsumo' || a.t === 'kyuushu' || a.t === 'ankan' || a.t === 'kakan')) { const a = C.decide(g, p); if (a.t !== 'discard' && a.t !== 'riichi') return a; }
    if (g.pl[p].riichi) return acts.find(a => a.t === 'discard');
    return null;
  }
  function decide(g, p) {
    const a = forced(g, p); if (a) return a;
    let best = null; for (const o of options(g, p)) { o.v = total(o.f); if (!best || o.v > best.v) best = o; }
    return best.a;
  }
  return { aims, load, decide, forced, options, value, total, scene, features, swing, points, cuts };
})();
if (typeof module !== 'undefined') module.exports = Master;
