// 未来予測のモードの計算。牌山を全部知っている立場で、「鳴きが入らなければ、いつ、どんな手で和了れるか」を組み立てる。
// 使うのは自分の手と牌山だけ。相手の手は見ない。相手の打ち手には、山のことを一切教えない
const Dream = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js'), G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const { kind, isYao, isRed, suit } = R;

  // これからツモる牌を順に。who はツモる人、n はその人にとって何回目か。鳴きが入ると、ここから先の who がずれる
  function future(g) {
    if (g.phase === 'end' || g.phase === 'over') return [];
    let who = ((g.phase === 'react' ? g.react.from : g.turn) + 1) % 4; const out = [], n = [0, 0, 0, 0];
    for (let i = g.pos; i < g.end; i++) { out.push({ id: g.wall[i], who, n: ++n[who], at: i }); who = (who + 1) % 4; }
    return out;
  }
  const rinshan = g => g.wall.slice(g.kans, 4); // まだ残っている嶺上牌
  const doras = (g, n = g.doraN) => Array.from({ length: n }, (_, i) => g.wall[4 + i * 2]), uras = (g, n = g.doraN) => Array.from({ length: n }, (_, i) => g.wall[5 + i * 2]);

  // 手 hand に draws を順に足していくとき、組める和了を大きい順に。seat をずらすと「鳴きでツモ順がずれたあと」を試せる
  // 返すもの: { t: 何回目のツモで和了るか, total, limit, han, yaku, ids: 和了形の牌, win, kans, rin: 嶺上牌で和了るか, riichi }
  function plans(g, opt = {}) {
    const P = g.pl[0], mine = opt.draws || future(g).filter(x => x.who === 0).map(x => x.id), last = future(g).at(-1), myTurn = g.phase === 'discard' && g.turn === 0;
    const open = P.melds.some(m => m.type !== 'ankan'), have = P.hand.filter(i => i !== opt.cut);
    if (P.riichi) return fixed(g, mine);
    const rin = rinshan(g), best = new Map(), pool = [];
    have.forEach(id => pool.push({ id, at: 0 })); mine.forEach((id, i) => pool.push({ id, at: i + 1 }));
    // カンの組み合わせ。暗槓と、ポンした牌に足すカン
    const by = Array.from({ length: 34 }, () => []); for (const x of pool) by[kind(x.id)].push(x);
    const quads = []; for (let k = 0; k < 34; k++) { if (by[k].length === 4) quads.push({ k, at: by[k][3].at, t: 'ankan' }); }
    for (const m of P.melds) if (m.type === 'pon' && by[m.k].length) quads.push({ k: m.k, at: by[m.k][0].at, t: 'kakan' });
    quads.sort((a, b) => a.at - b.at);
    const sets = [[]]; for (const q of quads.slice(0, 5)) for (const s of sets.slice()) if (s.length < Math.min(3, rin.length)) sets.push([...s, q]);
    for (const ks of sets) build(ks);
    return [...best.values()].sort((a, b) => b.total - a.total || a.t - b.t);

    function build(ks) {
      const from = myTurn || !ks.length ? 0 : 1, rs = ks.map((q, i) => ({ id: rin[i], at: Math.max(q.at, from), rin: i }));
      const ps = by.map((l, k) => ks.some(q => q.k === k) ? [] : l.slice());
      for (const r of rs) ps[kind(r.id)].push(r); for (const l of ps) l.sort((a, b) => a.at - b.at || (a.rin ?? -1) - (b.rin ?? -1));
      const melds = P.melds.map(m => { const q = ks.find(q => q.t === 'kakan' && q.k === m.k); return q ? { ...m, type: 'kakan', tiles: [...m.tiles, by[q.k][0].id] } : m; });
      for (const q of ks) if (q.t === 'ankan') melds.push({ type: 'ankan', k: q.k, tiles: by[q.k].map(x => x.id) });
      const need = 4 - melds.length, n = ps.map(l => l.length); if (need < 0) return;
      const ind = doras(g, Math.min(5, g.doraN + g.pendingDora + ks.length)).map(i => R.doraOf(kind(i))), dv = new Array(34).fill(0); for (const k of ind) dv[k]++;
      const fixedK = melds.map(m => m.k), ankou = melds.filter(m => m.type === 'ankan').length, tops = new Map(), W = [27 + 0, 0];
      W[0] = G.roundWind(g); W[1] = G.seatWind(g, 0);
      const c = new Array(34).fill(0), kou = [], shun = [];
      // 候補を、おおまかな翻数で絞ってから正確に数える
      const offer = (cnt, est, chi) => {
        let t = -1, wins = null; const reds = [];
        for (let k = 0; k < 34; k++) if (cnt[k]) {
          est += dv[k] * cnt[k]; const x = ps[k][cnt[k] - 1]; if (x.at > t) t = x.at;
          if (k < 27 && k % 9 === 4) { const r = ps[k].findIndex(x => isRed(x.id)); if (r >= 0 && r < cnt[k]) est++; else if (r >= 0 && g.red) reds.push(k); }
        }
        for (const q of ks) t = Math.max(t, q.at);
        push(cnt, est, t, null, chi);
        for (const k of reds) { const r = ps[k].find(x => isRed(x.id)); push(cnt, est + 1, Math.max(t, r.at), k, chi); }
      };
      const push = (cnt, est, t, red, chi) => {
        if (t < 1 && !(t === 0 && ks.length && myTurn)) return;
        let l = tops.get(t); if (!l) tops.set(t, l = []);
        if (l.length >= 14 && l.at(-1).est >= est) return;
        l.push({ est, c: cnt.slice(), red, chi }); l.sort((a, b) => b.est - a.est); if (l.length > 14) l.pop();
      };
      const estimate = pair => { // 手役のおおまかな翻数
        let e = 0, ms = 0, hon = false, yao = false, allYao = true, kn = kou.length;
        for (let k = 0; k < 34; k++) if (c[k]) { if (k >= 27) hon = true; else ms |= 1 << suit(k); if (isYao(k)) yao = true; else allYao = false; }
        for (const m of melds) { const ks2 = m.type === 'chi' ? [0, 1, 2].map(i => kind(m.tiles[i])) : [m.k]; for (const k of ks2) { if (k >= 27) hon = true; else ms |= 1 << suit(k); if (isYao(k)) yao = true; else allYao = false; } if (m.type !== 'chi') kn++; }
        const one = ms === 1 || ms === 2 || ms === 4;
        if (!ms) e += 26; else if (one) e += hon ? (open ? 2 : 3) : (open ? 5 : 6);
        if (!yao) e++; if (allYao) e += ms ? 2 : 13; if (kn === 4) e += 2;
        if (kou.length + ankou === 4) e += 26; else if (kou.length + ankou === 3) e += 2;
        const ws = []; for (const k of [...kou, ...fixedK.filter((_, i) => melds[i].type !== 'chi')]) { if (k >= 31) { e++; ws.push(k); } if (k === W[0]) e++; if (k === W[1]) e++; if (k < 27 && k >= 0) { const o = [...kou, ...fixedK]; if (k < 9 && o.includes(k + 9) && o.includes(k + 18)) e += 2; } }
        if (ws.length === 3) e += 26; else if (ws.length === 2 && pair >= 31) e += 4;
        const ss = [...shun, ...melds.filter(m => m.type === 'chi').map(m => m.k)];
        for (let i = 0; i < 7; i++) if (ss.includes(i) && ss.includes(i + 9) && ss.includes(i + 18)) { e += open ? 1 : 2; break; }
        for (const s of [0, 9, 18]) if (ss.includes(s) && ss.includes(s + 3) && ss.includes(s + 6)) e += open ? 1 : 2;
        if (!open) { const d = {}; for (const s of shun) d[s] = (d[s] || 0) + 1; const pp = Object.values(d).reduce((a, v) => a + (v >> 1), 0); e += pp === 2 ? 3 : pp; if (shun.length === 4 && pair < 27) e++; }
        return e;
      };
      const go = (i, m, pair) => {
        if (m === need && pair >= 0) return offer(c, estimate(pair), false);
        for (let j = i; j < 34 * 2; j++) { // 前半は刻子、後半は順子
          if (m === need) break;
          if (j < 34) { if (n[j] - c[j] < 3) continue; c[j] += 3; kou.push(j); go(j + 1, m + 1, pair); kou.pop(); c[j] -= 3; }
          else { const k = j - 34; if (k >= 27 || k % 9 > 6 || c[k] >= n[k] || c[k + 1] >= n[k + 1] || c[k + 2] >= n[k + 2]) continue; c[k]++; c[k + 1]++; c[k + 2]++; shun.push(k); go(j, m + 1, pair); shun.pop(); c[k]--; c[k + 1]--; c[k + 2]--; }
        }
      };
      for (let k = 0; k < 34; k++) if (n[k] >= 2) { c[k] = 2; go(0, 0, k); c[k] = 0; }
      if (!melds.length) { // 七対子と国士無双
        const two = []; for (let k = 0; k < 34; k++) if (n[k] >= 2) two.push(k);
        for (const [f, e] of [[() => 1, 2], [k => !isYao(k), 3], [k => isYao(k), 4], ...[0, 1, 2].flatMap(s => [[k => k >= 27 || suit(k) === s, 5], [k => k < 27 && suit(k) === s, 8]])]) {
          const l = two.filter(f); if (l.length < 7) continue;
          for (const T of new Set(l.map(k => ps[k][1].at))) { const x = l.filter(k => ps[k][1].at <= T), must = x.filter(k => ps[k][1].at === T); if (x.length < 7) continue; const v = k => dv[k] * 2 + (k < 27 && k % 9 === 4 && ps[k].slice(0, 2).some(y => isRed(y.id)) ? 1 : 0); const p = [must[0], ...x.filter(k => k !== must[0]).sort((a, b) => v(b) - v(a)).slice(0, 6)]; p.forEach(k => { c[k] = 2; }); offer(c, e, true); p.forEach(k => { c[k] = 0; }); }
        }
        if (R.YAO.every(k => n[k]) ) for (const d of R.YAO) if (n[d] > 1) { R.YAO.forEach(k => { c[k] = 1; }); c[d] = 2; offer(c, 13, true); R.YAO.forEach(k => { c[k] = 0; }); }
      }
      for (const [t, l] of tops) for (const x of l) {
        const pick = []; let ok = true;
        for (let k = 0; k < 34 && ok; k++) if (x.c[k]) { let s = ps[k].slice(0, x.c[k]); if (x.red === k) { const r = ps[k].find(y => isRed(y.id)); s = [r, ...ps[k].filter(y => y !== r).slice(0, x.c[k] - 1)]; } pick.push(...s); }
        // 最後に入る牌が和了牌。同じ回に入る牌(嶺上牌)があれば、嶺上開花
        const late = pick.filter(y => y.at === t), rn = late.filter(y => y.rin !== undefined).sort((a, b) => b.rin - a.rin)[0], isRin = rn ? rn.rin === ks.length - 1 : false, lk = ks.some(q => q.at === t);
        let win = isRin ? rn : late.find(y => y.rin === undefined);
        if (!win || (!isRin && lk && t > 0) || (!isRin && late.length > 1)) { if (!isRin) continue; }
        eva(win, t, isRin);
        // 完成したまま待って、海底まで引っぱる形は数えない(先に和了れるなら和了る)
        function eva(win, t, isRin) {
          const reach = !open && !isRin && g.scores[0] >= 1000 && (t > 1 || myTurn) && leftAt(t - 1) - ks.length >= 4 && !(ks.some(q => q.at > t - 1));
          if (leftAt(t) < ks.length) return; // カンをした分だけ、山の終わりが早まる
          const kak = isRin && ks.at(-1).t === 'kakan', dn = Math.min(5, g.doraN + (kak ? Math.max(0, ks.length - 1) : g.pendingDora + ks.length));
          const g2 = { ...g, doraN: dn, pl: [{ ...P, melds, riichi: 0 }, g.pl[1], g.pl[2], g.pl[3]] };
          const r = G.score(g2, 0, pick.map(y => y.id), win.id, true, { riichi: reach ? (t === 1 && !P.river.length && !g.calls && !ks.length ? 2 : 1) : 0, ippatsu: reach, last: !isRin && leftAt(t) === ks.length, rinshan: isRin, first: false, ...(reach ? { ura: uras(g2).reduce((s, i) => s + [...pick.map(y => y.id), ...melds.flatMap(m => m.tiles)].filter(j => kind(j) === R.doraOf(kind(i))).length, 0) } : {}) });
          if (!r) return;
          const key = t + (isRin ? 'r' : ''), old = best.get(key), sig = x.c.join('');
          if (!old || r.total > old.total) best.set(key, { t, total: r.total, pay: [r.fromChild, r.fromDealer], limit: r.limit, han: r.han, yakuman: r.yakuman, yaku: r.yaku, ids: pick.map(y => y.id), win: win.id, melds, kans: ks.map(q => q.k), rin: isRin, riichi: reach, sig });
        }
      }
    }
    // t 回目の自分のツモのあとに残る牌の数
    function leftAt(t) { if (opt.draws) return Math.max(0, G.left(g) - 4 * t); if (t <= 0) return G.left(g); const f = future(g).filter(x => x.who === 0)[t - 1]; return f ? g.end - f.at - 1 : 0; }
  }
  // リーチのあとは手が決まっているので、待ちの牌が来るかどうかだけを見る
  function fixed(g, mine) {
    const P = g.pl[0], hand = P.hand.length % 3 === 2 && g.drawn !== null && g.turn === 0 && g.phase === 'discard' ? P.hand.filter(i => i !== g.drawn) : P.hand, w = R.waits(R.count(hand), P.melds.length, R.count(P.melds.flatMap(m => m.tiles)));
    return mine.flatMap((id, i) => { if (!w.includes(kind(id))) return []; const r = G.score(g, 0, [...hand, id], id, true, { ippatsu: P.ippatsu && i === 0, last: false, rinshan: false, first: false }); return r ? [{ t: i + 1, total: r.total, pay: [r.fromChild, r.fromDealer], limit: r.limit, han: r.han, yakuman: r.yakuman, yaku: r.yaku, ids: [...hand, id], win: id, melds: P.melds, kans: [], rin: false, riichi: true }] : []; }).slice(0, 1);
  }
  // ---- 誘導 ----
  // 和了の見込み: 遠いツモほど、先に誰かに和了られたり、鳴きで順番がずれたりして届きにくい(tools/dream.js の打ち比べで決めた値)
  const set = { keep: 0.9, drift: 0.35, fear: 12000 };
  // 1局勝負では点数がそのまま値打ち。東風戦(g.match)では、その点で和了ったあとの順位の見込みがどれだけよくなるかを値打ちにする
  let val = v => v;
  function weigh(g) { if (!g.match) return v => v; const w = (typeof Coach !== 'undefined' ? Coach : require('./coach.js')).worth(g, 0), memo = {}; return v => memo[v] ??= Math.max(0, w.win(v)); }
  const under = (g, f) => { const old = val; val = weigh(g); try { return f(); } finally { val = old; } };
  const bright = x => val(x.total) * set.keep ** x.t;
  const worth = ps => ps.reduce((b, x) => Math.max(b, bright(x)), 0);
  const pick = ps => ps.reduce((b, x) => !b || bright(x) > bright(b) || (bright(x) === bright(b) && x.total > b.total) ? x : b, null);
  const choose = (g, ps) => under(g, () => pick(ps));
  // 鳴きでツモ順が1〜3人ぶんずれたときのツモ
  const shifted = (g, d) => future(g).filter(x => x.who === d).map(x => x.id);
  const drift = (g, cut) => (worth(plans(g, { cut, draws: shifted(g, 1) })) + worth(plans(g, { cut, draws: shifted(g, 2) })) + worth(plans(g, { cut, draws: shifted(g, 3) }))) / 3;
  // 相手の一手。「鳴かない」を選んだ対局(g.calm)では、ポン、チー、カンの声だけをかけない。ロンとツモはいつもどおり
  function move(g, q) { const a = (typeof Coach !== 'undefined' ? Coach : require('./coach.js')).decide(g, q); return g.calm && ['pon', 'chi', 'minkan'].includes(a.t) ? { t: 'pass' } : a; }
  const copy = g => { const { log, tally, start, acts, all, judge, obs, book, guess, times, sec, nags, loop, spots, purse, story, path, dream, ahead, ...x } = g; return JSON.parse(JSON.stringify(x)); };
  // 打牌の候補を、残る未来の大きさ順に。risk(k) は放銃率(%)。{ id, plan, v }
  function cuts(g, risk, noise) {
    const P = g.pl[0], seen = new Set(), out = [];
    for (const id of P.hand) {
      const key = kind(id) + (isRed(id) && g.red ? 'r' : ''); if (seen.has(key) || g.kuikae.includes(kind(id)) || (P.riichi && id !== g.drawn)) continue; seen.add(key);
      const plan = pick(plans(g, { cut: id })); out.push({ id, plan, v: plan ? bright(plan) : 0 });
    }
    out.sort((a, b) => b.v - a.v); const top = out[0]?.v || 0;
    out.forEach((o, i) => { o.v = o.v * (1 - set.drift) - (risk ? risk(kind(o.id)) / 100 * set.fear : 0); if (!P.riichi && i < 7 && set.drift && (!top || o.v > top * 0.45 - set.fear * 0.2)) o.v += set.drift * drift(g, o.id); });
    if (noise) for (const o of out) o.v *= 1 + (noise() - 0.5) * 0.7;
    return out.sort((a, b) => b.v - a.v);
  }
  // いま選べる手の中で、いちばん明るい未来につながるもの。{ a: 操作, plan: ねらう和了, list: 打牌の候補, now: いま和了れる点, opts: 鳴きやカンを選んだ場合 }
  function advise(g, acts, risk, noise) {
    const old = set.drift; if (g.calm) set.drift = 0; // 順番がずれないので、ずれたあとの備えはいらない
    try { return under(g, () => counsel(g, acts, risk, noise)); } finally { set.drift = old; }
  }
  function counsel(g, acts, risk, noise) {
    const win = acts.find(a => a.t === 'tsumo' || a.t === 'ron');
    const now = !win ? 0 : win.t === 'tsumo' ? G.score(g, 0, g.pl[0].hand, g.drawn, true).total : G.score(g, 0, [...g.pl[0].hand, g.react.id], g.react.id, false, { chankan: g.react.chankan, rinshan: false, first: false }).total;
    const after = a => { const x = copy(g); if (x.phase === 'react') { x.react.opts = { 0: x.react.opts[0] }; x.react.ans = {}; } G.act(x, 0, a); if (x.phase === 'end') return { v: 0 }; if (x.phase === 'discard' && x.turn === 0) { const c = cuts(x, risk, noise)[0]; return c || { v: 0 }; } const p = plans(x); return { v: worth(p), plan: pick(p) }; };
    let best;
    if (g.phase === 'discard') {
      const list = cuts(g, risk, noise), c = list[0], r = c.plan?.t === 1 && c.plan.riichi && acts.some(a => a.t === 'riichi' && a.id === c.id);
      best = { a: { t: r ? 'riichi' : 'discard', id: c.id }, plan: c.plan, v: c.v, list };
    } else { const p = plans(g); best = { a: { t: 'pass' }, plan: pick(p), v: worth(p) * (1 - set.drift) + set.drift * drift(g) }; }
    const opts = g.phase === 'react' ? [{ a: best.a, plan: best.plan, v: best.v }] : [];
    for (const a of acts) if (['ankan', 'kakan', 'pon', 'chi', 'minkan'].includes(a.t)) { const o = after(a); opts.push({ a, plan: o.plan, v: o.v }); if (o.v > best.v * (a.t === 'ankan' ? 1 : 1.05)) best = { ...best, a, plan: o.plan, v: o.v }; }
    if (win && val(now) >= best.v) best = { ...best, a: win, plan: null, v: now };
    return { ...best, now, opts };
  }
  // ---- 終局後: 同じ山で、もっと明るい未来があったかを探す ----
  // 始まりの局面 start から、相手は本物の打ち手のまま、あなたの打ち方だけを i 通りめに変えて最後まで打つ。相手の鳴きや和了も本当に起きるので、実際に届いた手だけが残る
  const TRIES = 96, WAYS = [[0.9, 0.35], [1, 0.35], [0.95, 0], [0.8, 0.35], [1, 0], [0.7, 0], [0.97, 0.6], [0.85, 0]];
  function attempt(start, i) {
    const S = typeof Sim !== 'undefined' ? Sim : require('./sim.js');
    const g = Object.assign(copy(start), { match: false }), old = { ...set }, [keep, dr] = WAYS[i % WAYS.length], noise = i < WAYS.length ? null : S.seeded(i * 7919);
    let turn = 0, guard = 0;
    try {
      Object.assign(set, { keep, drift: dr });
      while (g.phase !== 'end' && guard++ < 900) {
        const q = G.waitingFor(g)[0]; if (q) { G.act(g, q, move(g, q)); continue; }
        const acts = G.actions(g, 0); if (g.phase === 'discard') turn = g.pl[0].river.length + 1;
        G.act(g, 0, acts.length === 1 ? acts[0] : advise(g, acts, null, noise).a);
      }
    } finally { Object.assign(set, old); }
    const w = g.result?.wins?.find(w => w.p === 0); return w ? digest(w, turn) : null;
  }
  const digest = (w, turn) => ({ total: w.r.total, limit: w.r.limit, yaku: w.r.yaku.map(y => y[0]), ids: w.hand, win: w.id, melds: w.melds, tsumo: w.from === null, turn });
  // 自分の捨て牌を鳴かれたら、その打牌の場所を返す。{ at: 何手目か, id, k, by: 鳴いた人, t }
  function called(g, acts) {
    const by = [1, 2, 3].find(q => g.pl[q].melds.at(-1)?.from === 0 && g.turn === q && g.drawn === null || g.pl[q].melds.at(-1)?.from === 0 && g.turn === q && g.rinshan && g.pl[q].melds.at(-1).type === 'minkan');
    if (by === undefined) return null;
    let at = acts.length - 1; while (at >= 0 && !(acts[at][0] === 0 && ['discard', 'riichi'].includes(acts[at][1].t))) at--;
    const m = g.pl[by].melds.at(-1); return at >= 0 && acts[at][1].id === m.called ? { at, id: m.called, k: kind(m.called), by, t: m.type } : null;
  }
  // ---- 運命の分かれ道。局の始まり start と、打った手の列 acts から、戻れる場面と、その先の枝を調べる ----
  // 戻れるのは、鳴かれた打牌(called)、振り込んだ打牌(deal)、自分が鳴けたのに見送った場面(pass)。相手のツモそのものは変えられない
  const same = (a, b) => a.t === b.t && a.id === b.id && a.k === b.k && String(a.use || '') === String(b.use || '');
  function forks(start, acts) {
    const g = copy(start), out = []; let last = null; // last: 直前の自分の打牌
    acts.forEach(([q, a], at) => {
      const turn = g.pl[0].river.length + 1, melds = g.pl.map(P => P.melds.length);
      if (q === 0 && (a.t === 'discard' || a.t === 'riichi')) last = g.pl[0].riichi ? null : { at, id: a.id, k: kind(a.id), turn, a };
      if (q === 0 && a.t === 'pass' && G.actions(g, 0).some(x => ['pon', 'chi', 'minkan'].includes(x.t))) out.push({ t: 'pass', at, id: g.react.id, k: kind(g.react.id), by: g.react.from, turn: g.pl[0].river.length, a });
      G.act(g, q, a);
      const by = g.pl.findIndex((P, i) => i && P.melds.length > melds[i] && P.melds.at(-1).from === 0);
      if (by > 0 && last) out.push({ ...last, t: 'called', by, how: g.pl[by].melds.at(-1).type });
      if (g.phase === 'end' && g.result.wins?.[0].from === 0 && last && last.id === g.result.wins[0].id) out.push({ ...last, t: 'deal', by: g.result.wins[0].p });
    });
    return out.sort((a, b) => a.at - b.at);
  }
  const at = (start, acts, n) => { const g = copy(start); for (let i = 0; i < n; i++) G.act(g, acts[i][0], acts[i][1]); return g; };
  // 分かれ道で選べる別の手
  function ways(g, f, max = 6) {
    const acts = G.actions(g, 0);
    if (f.t === 'pass') { const seen = new Set(); return acts.filter(a => { const k = a.t + (a.use || []).map(i => kind(i) + (g.red && isRed(i) ? 'r' : '')).join(); return ['pon', 'chi', 'minkan'].includes(a.t) && !seen.has(k) && seen.add(k); }); }
    return cuts(g).filter(o => kind(o.id) !== f.k).slice(0, max).map(o => ({ t: o.plan?.t === 1 && o.plan.riichi && acts.some(a => a.t === 'riichi' && a.id === o.id) ? 'riichi' : 'discard', id: o.id }));
  }
  // 局面 g から誘導どおりに最後まで打つ。相手は本物の打ち手のまま。打った手は line に足していく
  function runOut(g, line, noise = null) {
    let turn = 0, guard = 0;
    while (g.phase !== 'end' && guard++ < 900) { const q = G.waitingFor(g)[0]; let a; if (q) a = move(g, q); else { const l = G.actions(g, 0); if (g.phase === 'discard') turn = g.pl[0].river.length + 1; a = l.length === 1 ? l[0] : advise(g, l, null, noise).a; } G.act(g, q, a); line.push([q, a]); }
    return outcome(g, turn);
  }
  function outcome(g, turn) {
    const r = g.result, w = r.wins?.find(w => w.p === 0);
    return w ? { w: 1, ...digest(w, turn) } : { w: 0, deal: r.wins?.[0].from === 0 ? r.wins.reduce((s, w) => s + w.r.total, 0) : 0, by: r.wins?.[0].p, draw: !r.wins, turn: g.pl[0].river.length };
  }
  // 枝を1本ずつ伸ばして調べる。打った道の分かれ道を全部調べたら、その先の分かれ道と、同じ枝での別の打ち方を交互に試す。step() は調べ終わると false
  const BRANCHES = 140;
  function tree(start, acts) {
    start = Object.assign(copy(start), { match: false });
    const root = forks(start, acts).map(f => ({ ...f, br: null })), queue = root.map(f => ({ f, acts, top: null })); let n = 0, cur = null;
    const tidy = b => (b.w ? b.total : -1);
    // 枝を選んだあとの打ち方を、毎回少しずつ変えて試す
    function vary() {
      const all = root.flatMap(f => (f.br || []).map(b => [f, b])); if (!all.length) return false;
      const [f, b] = all[tried % all.length], i = Math.floor(tried / all.length); tried++;
      const g = at(start, acts, f.at), line = [...acts.slice(0, f.at), [0, b.a]], old = { ...set }, S = typeof Sim !== 'undefined' ? Sim : require('./sim.js'); G.act(g, 0, b.a);
      [set.keep, set.drift] = WAYS[(i + 1) % WAYS.length]; let out; try { out = runOut(g, line, i < WAYS.length - 1 ? null : S.seeded(tried * 7919)); } finally { Object.assign(set, old); }
      n++; b.more++; if (tidy(out) > tidy(b.out)) { b.out = out; b.line = line; }
      return true;
    }
    let tried = 0;
    function step() {
      if (n >= BRANCHES) return false;
      if (!cur && (!queue.length || (queue[0].top && n % 3))) return vary();
      while (!cur) {
        const x = queue.shift(); if (!x) return vary(); const g = at(start, x.acts, x.f.at), list = ways(g, x.f, x.top ? 3 : 6);
        if (!x.top) x.f.br = []; cur = list.length ? { x, g, list } : null;
      }
      const { x, g, list } = cur, a = list.shift(), h = copy(g), line = [...x.acts.slice(0, x.f.at), [0, a]]; G.act(h, 0, a); const out = runOut(h, line); n++;
      let top = x.top;
      if (!top) { top = { a, out, line, more: 0 }; x.f.br.push(top); }
      else { top.more++; if (tidy(out) > tidy(top.out)) { top.out = out; top.line = line; } }
      if (!out.w && line.length < 400) for (const f of forks(start, line)) if (f.at > x.f.at) queue.push({ f, acts: line, top });
      if (!list.length) cur = null;
      return true;
    }
    return { root, step, get n() { return n; }, best: () => root.flatMap(f => f.br || []).filter(b => b.out.w).sort((a, b) => b.out.total - a.out.total)[0] || null };
  }
  // ---- 運命の木の記録。1つの局で歩いた道と、見つかった枝をためていく ----
  // 相手の打ち手は同じ局面なら同じ手を選ぶので、自分の手の並び(me)だけで道が決まる
  // runs: [{ me, from: 分かれた元の道, n: 分かれたのは自分の何手目か, turn, out, found: [{ n, a, turn, f: 分かれ道の種類, out, me }] }]
  const mine = acts => acts.filter(([q]) => q === 0).map(x => x[1]);
  const turnOf = me => me.filter(a => a.t === 'discard' || a.t === 'riichi').length;
  const RUNS = 12, KEEP = 8; // 覚えておく道の数と、1本の道に付ける枝の数(和了れる枝と、そうでない枝を、それぞれこの数まで)
  // 自分の手の並びから、全員の手の並びを作る。並びが尽きて自分の番になったら止まる
  function replay(start, me) {
    const g = Object.assign(copy(start), { match: false }), acts = []; let i = 0, guard = 0;
    while (g.phase !== 'end' && guard++ < 900) { const q = G.waitingFor(g)[0]; if (!q && i >= me.length) break; const a = q ? move(g, q) : me[i++]; G.act(g, q, a); acts.push([q, a]); }
    return acts;
  }
  // 歩き終えた道を足し、その番号を返す。前にも歩いた道なら、その番号
  function walk(runs, acts, out) {
    const me = mine(acts); let from = -1, n = 0;
    for (const [i, r] of runs.entries()) {
      let k = 0; while (k < me.length && k < r.me.length && same(me[k], r.me[k])) k++;
      if (k === me.length && k === r.me.length) return i;
      if (from < 0 || k > n) { from = i; n = k; }
    }
    if (runs.length >= RUNS) { // いっぱいなら、枝分かれのない道のうち、いちばん点の低い古いものを忘れる。これから付く元の道と、最初の道は残す
      const old = runs.map((r, i) => i).filter(i => i && i !== from && !runs.some(r => r.from === i)).sort((a, b) => worthy(runs[a].out) - worthy(runs[b].out) || a - b)[0];
      if (old === undefined) return -1;
      runs.splice(old, 1); for (const r of runs) if (r.from > old) r.from--; if (from > old) from--;
    }
    runs.push({ me, from, n, turn: from < 0 ? 0 : turnOf(me.slice(0, n)), out: slim(out), found: [] }); return runs.length - 1;
  }
  const slim = o => o.w ? { w: 1, total: o.total, limit: o.limit, yaku: o.yaku, turn: o.turn } : { w: 0, deal: o.deal, by: o.by, draw: o.draw, turn: o.turn };
  // 道 i の n 手目を持っているのはどの道か。分かれる前の手は、元の道のもの
  const owner = (runs, i, n) => { while (runs[i].from >= 0 && n <= runs[i].n) i = runs[i].from; return i; };
  const worthy = o => o.w ? o.total : -1;
  // tree() で見つけた枝を、道 i に足す
  function graft(runs, i, root, acts) {
    for (const f of root) for (const b of f.br || []) {
      const n = mine(acts.slice(0, f.at)).length, l = runs[owner(runs, i, n)].found, old = l.find(x => x.n === n && same(x.a, b.a));
      const x = { n, a: b.a, turn: f.turn, f: { t: f.t, id: f.id, k: f.k, by: f.by, how: f.how }, out: slim(b.out), me: b.out.w ? mine(b.line) : null };
      if (!old) l.push(x); else if (worthy(b.out) > worthy(old.out)) Object.assign(old, x);
    }
    for (const r of runs) { const a = r.found.sort((a, b) => worthy(b.out) - worthy(a.out)), w = a.filter(x => x.out.w); r.found = [...w.slice(0, KEEP), ...a.filter(x => !x.out.w).slice(0, KEEP)]; }
  }
  // 見つけた枝のうち、もう歩いたもの
  const walked = (runs, i, x) => runs.some(r => r.from === i && r.n === x.n && same(r.me[r.n], x.a));
  // 記録の枝が、本当に元の道のその手から分かれているか。0.3.4から0.3.6の途中の版で場所のずれた枝が残っていたら捨てる(探し直せばまた見つかる)
  const fits = (r, x) => { const a = r.me[x.n], cut = a && (a.t === 'discard' || a.t === 'riichi'); return !!a && (x.f.t === 'pass' ? a.t === 'pass' : cut && a.id === x.f.id) && turnOf(r.me.slice(0, x.n)) + (cut ? 1 : 0) === x.turn; };
  function sound(runs) { for (const r of runs) r.found = r.found.filter(x => fits(r, x)); return runs; }
  // 道 r の、自分の n 手目に起きたこと。鳴かれた、振り込んだ、鳴けたのに見送った、のどれでもなければ null
  function event(start, r, n) { try { const acts = replay(start, r.me); return forks(start, acts).filter(f => mine(acts.slice(0, f.at)).length === n).at(-1) || null; } catch { return null; } } // 再現できない記録なら、したことだけを説明する
  // 木に出す、まだ歩いていない枝。点が同じ和了は1本にまとめ(残りが短い、遅く分かれた枝を残す)、もう和了った点と、和了れない枝は省く
  function fresh(runs) {
    const got = new Set(runs.filter(r => r.out.w).map(r => r.out.total)), all = runs.flatMap((r, i) => r.found.filter(x => !walked(runs, i, x)).map(x => ({ x, i }))), seen = new Set();
    const wins = all.filter(u => u.x.out.w && !got.has(u.x.out.total)).sort((a, b) => b.x.turn - a.x.turn).filter(u => !seen.has(u.x.out.total) && seen.add(u.x.out.total)).sort((a, b) => b.x.out.total - a.x.out.total);
    // 和了が1つも見つからないときだけ、自分で選び直す手がかりに、分かれ道ごとに1本ずつ出す
    return { got: got.size, all: all.length, list: wins.length || got.size ? wins : all.sort((a, b) => b.x.turn - a.x.turn).filter(u => !seen.has(u.i + '.' + u.x.n) && seen.add(u.i + '.' + u.x.n)).slice(0, 3) };
  }
  // 達成率: 見つかった和了(点の違いで数える)のうち、本当に歩いて和了ったもの
  function filled(runs) { const f = fresh(runs); return { got: f.got, all: f.got + f.list.filter(u => u.x.out.w).length }; }
  // 道 acts の分かれ道 f で別の手を選ぶと、どんな和了に届くか。点の高い順
  function spur(start, acts, f) {
    start = Object.assign(copy(start), { match: false }); const g = at(start, acts, f.at), seen = new Set();
    return ways(g, f).map(a => { const h = copy(g), line = [...acts.slice(0, f.at), [0, a]]; G.act(h, 0, a); const out = slim(runOut(h, line)); return { a, out, me: mine(line) }; }).filter(b => b.out.w).sort((a, b) => b.out.total - a.out.total).filter(b => !seen.has(b.out.total) && seen.add(b.out.total));
  }
  // 結果を分けた分かれ道(ターニングポイント)。和了った道 here から元の道へたどり、選び直して和了に変わった所と、和了の点が上がった所のうち、点の差がいちばん大きい所を選ぶ(同じなら後のほう)
  // 差は記録した結果だけで決める。振り込みは払った点、流局と先に和了られた道は 0 とする
  function turning(runs, here) {
    if (!runs[here]?.out.w) return null;
    const path = []; for (let i = here; i >= 0; i = runs[i].from) path.unshift(i);
    const value = o => o.w ? o.total : -(o.deal || 0); let top = null;
    for (const i of path.slice(1)) { const a = runs[runs[i].from].out, b = runs[i].out, gain = value(b) - value(a); if (b.w && gain > 0 && (!top || gain >= top.gain)) top = { run: i, home: runs[i].from, n: runs[i].n, gain, path }; }
    return top;
  }
  // 図の行を cap 行まで選ぶ。いまの道 here とその元の道、ほかの歩いた道、まだ歩いていない枝の順で、和了の点が高いものから入れる。元の道のすぐ下に、遅く分かれた枝から並べる
  function chart(runs, cap, here = runs.length - 1) {
    const show = new Set(), line = i => { const l = []; for (; i >= 0 && !show.has(i); i = runs[i].from) l.push(i); return l; };
    line(Math.max(0, here)).forEach(i => show.add(i));
    const done = new Set([...show].map(i => runs[i].out).filter(o => o.w).map(o => o.total)), TWIGS = 5; // 前に歩いた道も、点の違う和了だけを残す
    for (const i of runs.map((r, i) => i).filter(i => runs[i].out.w).sort((a, b) => worthy(runs[b].out) - worthy(runs[a].out))) { if (done.has(runs[i].out.total)) continue; done.add(runs[i].out.total); const l = line(i); if (show.size + l.length <= cap - 1) l.forEach(i => show.add(i)); }
    const { list, all } = fresh(runs), use = [], rows = [];
    for (const u of list.slice(0, TWIGS)) { const l = line(u.i); if (show.size + l.length + use.length + 1 > cap) continue; l.forEach(i => show.add(i)); use.push(u); }
    (function put(i, up) {
      const r = runs[i], at = rows.length; rows.push({ run: i, up, x0: r.turn, x1: Math.max(r.out.turn, r.turn + 1), out: r.out });
      [...runs.flatMap((c, j) => c.from === i && show.has(j) ? [{ j, turn: c.turn, n: c.n }] : []), ...use.filter(u => u.i === i).map(u => ({ x: u.x, turn: u.x.turn - (u.x.f.t === 'pass' ? 0 : 1), n: u.x.n }))].sort((a, b) => b.n - a.n)
        .forEach(c => c.x ? rows.push({ of: i, x: c.x, up: at, x0: c.turn, x1: Math.max(c.x.out.turn, c.turn + 1), out: c.x.out }) : put(c.j, at));
    })(0, -1);
    return { rows, rest: all - use.length + runs.length - show.size };
  }
  return { sound, event, walked, mine, replay, walk, graft, fresh, filled, spur, turning, chart, outcome, RUNS, forks, tree, same, BRANCHES, called, future, rinshan, doras, uras, plans, pick: choose, cuts, move, advise, attempt, digest, TRIES, set };
})();
if (typeof module !== 'undefined') module.exports = Dream;
