// 役の道筋: 手牌から狙える役ごとに「何手でテンパイするか、進む牌は何枚か、和了ったら何点か」を出し、役に向かう一打を選ぶ。
// 指導だけに使う。CPUの判断(coach.js)は変えない
const Route = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const { kind, count, isYao, suit, kname, HONORS } = R, S = R.shantenNormal;
  // narrow: 手が進んだあとの受け入れが、ふつうの手と比べてどれだけ狭いか。keep: ドラを使える見込み
  const set = {
    mix: 0.25,       // 2番目以降の候補も残していることの値打ち
    ura: 0.7,        // リーチしたときの、一発・ツモ・裏ドラの平均の翻
    late: [30, 18, 6].reverse(), // テンパイ、1手前、2手前で見込む受け入れ枚数
    call: 1.7,       // 鳴けるときに、手が進む速さの倍率
    lose: 0.045,     // 1巡のあいだに、ほかの誰かが局を終わらせる割合
    // いちばん速い一打から外れるのに要る、値打ちの差(倍)。同じ手数、門前で1手戻る、鳴いた手の同じ手数、鳴いた手で1手戻る(tools/route.js で決めた)
    same: 1.2, back: 1.7, sameOpen: 1.02, backOpen: 1.02,
    take: 1.4, leave: 0.8, // 速さだけの判断を、鳴くほう・見送るほうに変えるのに要る差
  };
  const PTS = [[0, 0], [1, 1000], [2, 2000], [3, 3900], [4, 7700], [5, 8000], [6, 12000], [7, 12000], [8, 16000], [10, 16000], [11, 24000], [13, 32000], [40, 32000]];
  const points = h => { for (let i = 1; i < PTS.length; i++) if (h <= PTS[i][0]) { const [a, x] = PTS[i - 1], [b, y] = PTS[i]; return x + (y - x) * (h - a) / (b - a); } return 32000; };

  // 役の候補の定義。f(c) はその役でテンパイするまでの手数、use(k) は使う牌か
  function defs(g, p, melds) {
    const nm = melds.length, open = melds.some(m => m.type !== 'ankan'), out = [];
    const tiles = m => m.type === 'chi' ? [m.k, m.k + 1, m.k + 2] : [m.k], fits = f => melds.every(m => tiles(m).every(f)), only = (c, f) => c.map((n, k) => f(k) ? n : 0);
    const put = (key, name, han, openHan, f, o = {}) => out.push({ key, name, han, openHan, f, narrow: 1, keep: 0.85, ...o });
    if (!open) put('riichi', '立直', 0, null, c => R.shanten(c, nm));
    const simple = k => !isYao(k);
    if (fits(simple)) put('tanyao', '断么九', 1, 1, c => S(only(c, simple), nm), { use: simple, narrow: 0.9 });
    for (let k = 27; k < 34; k++) {
      const n = (k === 27 + G.seatWind(g, p)) + (k === 27 + G.roundWind(g)) + (k >= 31); if (!n) continue;
      if (melds.some(m => m.k === k && m.type !== 'chi')) put('yaku' + k, '役牌 ' + HONORS[k - 27], n, n, c => S(c, nm), { done: true });
      else if (nm < 4) put('yaku' + k, '役牌 ' + HONORS[k - 27], n, n, c => { if (c[k] < 2) return 9; const x = c[k], y = c.slice(); y[k] = 0; return Math.max(0, 3 - x) + S(y, nm + 1); }, { narrow: 0.75, pair: k });
    }
    for (let s = 0; s < 3; s++) {
      const hon = k => k >= 27 || suit(k) === s, chin = k => k < 27 && suit(k) === s;
      if (fits(hon)) put('hon' + s, `混一色(${'萬筒索'[s]})`, 3, 2, c => S(only(c, hon), nm), { use: hon, narrow: 0.5 });
      if (fits(chin)) put('chin' + s, `清一色(${'萬筒索'[s]})`, 6, 5, c => S(only(c, chin), nm), { use: chin, narrow: 0.5 });
    }
    const runs = (key, name, ks) => {
      const need = ks.slice(); let free = 1;
      for (const m of melds) { const i = m.type === 'chi' ? need.indexOf(m.k) : -1; if (i >= 0) need.splice(i, 1); else free--; }
      if (free < 0) return;
      put(key, name, 2, 1, c => { const y = c.slice(); let miss = 0; for (const k of need) for (const t of [k, k + 1, k + 2]) if (y[t]) y[t]--; else miss++; return miss > 4 ? 9 : miss + S(y, 4 - free); }, { narrow: 0.4, keep: 0.7 });
    };
    for (let r = 0; r < 7; r++) runs('san' + r, `三色同順(${r + 1}${r + 2}${r + 3})`, [r, r + 9, r + 18]);
    for (let s = 0; s < 3; s++) runs('itsu' + s, `一気通貫(${'萬筒索'[s]})`, [s * 9, s * 9 + 3, s * 9 + 6]);
    if (!melds.some(m => m.type === 'chi')) put('toitoi', '対々和', 2, 2, c => { let k3 = nm, k2 = 0; for (const n of c) if (n >= 3) k3++; else if (n === 2) k2++; k3 = Math.min(4, k3); return 8 - 2 * k3 - Math.min(Math.max(0, k2 - 1), 4 - k3) - (k2 ? 1 : 0); }, { narrow: 0.35 });
    if (!nm) {
      put('chiitoi', '七対子', 2, null, c => R.shantenChiitoi(c), { narrow: 0.3 });
      put('kokushi', '国士無双', 13, null, c => R.shantenKokushi(c), { use: isYao, narrow: 0.6 });
    }
    return out;
  }

  // テンパイまで sh 手、進む牌が n 枚の道で、残り turns 巡のうちに和了る割合
  function chance(sh, n, narrow, turns, unseen, fast) {
    const st = new Array(sh + 1).fill(0); st[sh] = 1; let win = 0;
    const r = st.map((_, i) => Math.min(0.9, (i === sh ? n : (set.late[i] ?? 36) * narrow) / unseen * (i === 0 ? 2.3 : fast ? set.call : 1)));
    for (let t = 0; t < turns; t++) for (let i = 0; i <= sh; i++) { const mv = st[i] * r[i]; st[i] = (st[i] - mv) * (1 - set.lose); if (i) st[i - 1] += mv * (1 - set.lose); else win += mv; }
    return win;
  }

  // 状況。1回の判断のあいだ使い回す
  function scene(g, p) {
    const seen = C.seenBy(g, p), P = g.pl[p];
    return { g, p, seen, doras: G.indicators(g).map(i => R.doraOf(kind(i))), unseen: Math.max(1, 136 - seen.reduce((a, b) => a + b, 0)), turns: Math.floor(G.left(g) / 4), dealer: p === G.dealer(g) ? 1.5 : 1, open: G.isOpen(P) };
  }
  // 手牌 ids(切ったあと)と副露から、道筋ごとの値打ちを高い順に返す
  function routes(q, ids, melds, wide = 0, turns = q.turns) { // wide: 手全体の受け入れ。最後の待ちの良さまで足し引きした値があるときに渡す
    const c = count(ids), nm = melds.length, open = melds.some(m => m.type !== 'ankan'), all = [], base = R.shanten(c, nm);
    const fixed = melds.flatMap(m => m.tiles || []), dora = i => (G.isRed(q.g, i) ? 1 : 0) + q.doras.filter(d => d === kind(i)).length, md = fixed.reduce((s, i) => s + dora(i), 0);
    const yh = k => (k === 27 + G.seatWind(q.g, q.p)) + (k === 27 + G.roundWind(q.g)) + (k >= 31), yao = c.reduce((s, n, k) => s + (isYao(k) ? n : 0), 0) + melds.filter(m => m.type === 'chi' ? m.k % 9 === 0 || m.k % 9 === 6 : isYao(m.k)).length * 3;
    for (const d of defs(q.g, q.p, melds)) {
      const sh = d.f(c); if (sh > Math.max(0, base) + (d.han >= 5 ? 3 : 2) || sh > 6 || sh < 0) continue;
      let n = 0; const uke = [];
      for (let j = 0; j < 34; j++) { const left = 4 - q.seen[j]; if (left <= 0 || c[j] >= 4) continue; c[j]++; if (d.f(c) < sh) { n += left; uke.push(j); } c[j]--; }
      if (!n) continue;
      if (wide > 0 && sh === base && (d.key === 'riichi' || d.done)) n = wide;
      let extra = md; for (const i of ids) extra += dora(i) * (d.use && !d.use(kind(i)) ? 0 : d.keep);
      for (let k = 27; k < 34; k++) if (yh(k) && d.pair !== k && !(d.use && !d.use(k)) && (c[k] >= 3 || melds.some(m => m.k === k && m.type !== 'chi')) && !d.done) extra += yh(k);
      if (d.key !== 'tanyao' && !d.use && yao <= 1) extra += yao ? 0.4 : 0.8;
      const val = (han, fast) => { const w = chance(sh, n, d.narrow, turns, q.unseen, fast), pt = points(han) * q.dealer; return { win: w, pt, ev: w * pt }; };
      const shut = open ? null : val(d.han + extra + 1 + set.ura, false), cry = d.openHan === null ? null : val(d.openHan + extra, true);
      const b = !shut ? cry : !cry || shut.ev >= cry.ev ? shut : cry;
      if (b) all.push({ key: d.key, name: d.name, han: b === cry ? d.openHan : d.han || 1, sh, n, uke, done: !!d.done || (d.pair !== undefined && c[d.pair] >= 3), cry: b === cry && !open, off: d.use ? [...new Set(ids.map(kind))].filter(k => !d.use(k)) : [], ...b });
    }
    return all.sort((a, b) => b.ev - a.ev);
  }
  const worthOf = rs => rs.length ? rs[0].ev + set.mix * rs.slice(1).reduce((s, r) => s + r.ev, 0) / Math.max(1, rs.length - 1) * Math.min(3, rs.length - 1) / 3 : 0;

  // 何を切るか。Coach.analyze の結果 r に、役の道筋から見た値打ちを足して並べ直す。攻められているときは守りとの比べ合いなので変えない
  function refine(g, p, r) {
    const q = scene(g, p), P = g.pl[p];
    for (const o of r.list) {
      o.routes = routes(q, P.hand.filter(i => i !== o.id), P.melds, o.sh > 0 ? o.eff + o.dora * 5 : 0);
      o.value = o.sh === 0 && o.points && !o.noYaku ? Math.max(worthOf(o.routes), chance(0, o.total, 1, q.turns, q.unseen, false) * o.points * (q.open ? 1 : 1.2) * (o.furiten ? 0.5 : 1)) : worthOf(o.routes);
    }
    if (r.threats.length || r.guard) return r;
    const old = r.best, need = o => o === old ? 1 : o.sh <= old.sh ? q.open ? set.sameOpen : set.same : o.sh > old.sh + 1 || o.routes[0]?.key === 'riichi' ? 1e9 : q.open ? set.backOpen : set.back;
    const top = r.list.reduce((a, b) => b.value / need(b) > a.value / need(a) ? b : a, old);
    if (top !== old) { r.best = top; r.riichi = top.sh === 0 && top.total > 0 && !top.furiten && G.actions(g, p).some(a => a.t === 'riichi' && a.id === top.id); r.turned = old; }
    return r;
  }
  // 鳴くか。鳴いたあとの道筋と、見送ったままの道筋の値打ちを比べる。a: 速さと役の残りだけで見た判断
  function weigh(g, p) {
    const q = scene(g, p), P = g.pl[p], k = kind(g.react.id), pass = worthOf(routes(q, P.hand, P.melds)); let best = null;
    for (const a of G.actions(g, p)) if (a.t === 'pon' || a.t === 'chi') {
      const rest = P.hand.filter(i => !a.use.includes(i)), melds = [...P.melds, { type: a.t, k: a.t === 'chi' ? Math.min(k, ...a.use.map(kind)) : k, tiles: [g.react.id, ...a.use] }];
      for (const id of new Map(rest.map(i => [kind(i), i])).values()) if (kind(id) !== k) { const rs = routes({ ...q, open: true }, rest.filter(i => i !== id), melds), v = worthOf(rs); if (!best || v > best.v) best = { a, v, rs }; }
    }
    return { pass, best };
  }
  function call(g, p, a) {
    if (a.t === 'ron' || a.t === 'minkan' || C.threats(g, p).length) return a;
    const { pass, best } = weigh(g, p); if (!best) return a;
    if (a.t === 'pass') return best.v > pass * set.take && best.v > 0 ? best.a : a;
    return best.v < pass * set.leave ? { t: 'pass' } : a;
  }

  // ---- 狙い ----
  const label = n => n.replace('立直', 'リーチ').replace('断么九', 'タンヤオ');
  // いま見込みのある役。先頭が本命。形は Aim.yaku と同じで、sh は何手でテンパイするか、extra は最短より何手多いか
  function aims(rs) {
    const live = rs.filter(r => r.ev > 0), low = Math.min(...live.map(r => r.sh)), seen = new Set();
    return live.filter(r => r.ev >= live[0].ev * 0.25).filter(r => { const c = r.key.match(/^(?:hon|chin)(\d)/)?.[1]; if (!c) return true; if (seen.has(c)) return false; seen.add(c); return true; })
      .slice(0, 3).map(r => ({ key: r.key, name: r.name, label: label(r.name), han: r.han, sh: r.sh, extra: r.sh - low, done: r.done, off: r.off, n: r.n, pt: Math.round(r.pt / 100) * 100, cry: r.cry }));
  }
  // 局のあいだの狙いの流れ。前の狙いより、はっきり良くなったときだけ切り替える。g.path = { at, list: [{turn, key, name, sh, pt, drawn}] }
  function follow(g, r) {
    const at = g.hand + '.' + g.honba, turn = g.pl[0].river.length + 1, rs = (r.best.routes || []).filter(x => x.ev > 0);
    const list = g.path?.at === at ? g.path.list.filter(x => x.turn < turn) : [], was = list.at(-1), now = was && rs.find(x => x.key === was.key);
    g.path = { at, list };
    const top = now && rs[0].ev < now.ev * 1.3 ? now : rs[0];
    if (!top) { if (was?.key) list.push({ turn, key: '', name: '' }); return null; }
    if (was?.key !== top.key) list.push({ turn, key: top.key, name: label(top.name), sh: top.sh, pt: Math.round(top.pt / 100) * 100, drawn: g.drawn === null ? undefined : kind(g.drawn) });
    rs.splice(rs.indexOf(top), 1); rs.unshift(top); r.aims = aims([top, ...rs.slice(1).filter(x => x.ev >= top.ev * 0.25)]);
    return { ...r.aims[0], fresh: was?.key !== top.key, from: was?.name, drawn: g.drawn === null ? undefined : kind(g.drawn) };
  }
  // 切った牌の評価。狙いの役を外す一打を見直したい打牌に数える。ほかは Coach.grade と同じ
  function grade(g, r, id, riichi) {
    const m = r.list.find(o => o.k === kind(id)), b = r.best, x = r.aims?.[0], old = C.grade(g, r, id, riichi);
    if (!x || r.mode !== 'attack' || m === b || m.value === undefined || old.type === 'red') return old;
    const has = m.routes.find(y => y.key === x.key), lost = !has || has.sh > x.sh;
    if (m.value < b.value * 0.45 && lost) return { rank: 'miss', type: 'yaku', text: m.routes.length ? `${kname(m.k)}を切ると、狙いの${x.label}が遠のきます。${kname(b.k)}切りなら${x.sh ? `あと${x.sh}手` : 'テンパイ'}でした。` : `${kname(m.k)}を切ると、和了れる役が残りません。${kname(b.k)}切りなら${x.label}が残りました。` };
    if (!r.turned) return old;
    if (m.value >= b.value * 0.7) return { rank: 'good', text: m === r.turned ? `進む牌の枚数はこちらが上です。役まで見ると、${x.label}に向かう${kname(b.k)}切りが上でした。` : `ほぼ同じ価値です。${x.label}に向かう${kname(b.k)}切りが上でした。` };
    if (m.sh <= b.sh) return { rank: 'miss', type: 'yaku', text: `${kname(m.k)}切りは速くても、${lost ? `狙いの${x.label}が遠のきます` : '打点が残りません'}。${kname(b.k)}切りなら約${x.pt}点が見えました。` };
    return old;
  }
  // なぜその一打か。役の側からの理由を、Coach.explain の前に添える
  function reason(g, r) {
    const x = r.aims?.[0]; if (!x || r.mode !== 'attack') return '';
    const way = x.done ? `${x.label}は確定。` : `${x.label}まで${x.sh ? `あと${x.sh}手` : 'テンパイ'}で、`;
    if (r.turned) { const o = r.turned, b = r.best; return `枚数だけなら${kname(o.k)}切りですが、${o.routes.length ? `${way.replace(/で、$/, 'です。')}約${x.pt}点が見える${kname(b.k)}切りをすすめます。` : `それでは和了れる役が残りません。${x.label}が残る${kname(b.k)}を切ります。`}`; }
    if (G.isOpen(g.pl[0]) && x.sh > r.best.sh) return `狙いは${x.label}。形だけなら${r.best.sh ? `あと${r.best.sh}手` : 'テンパイ'}でも、役を付けるにはあと${x.sh}手です。`;
    return `狙いは${x.label}。`;
  }
  return { label, aims, follow, grade, reason, set, weigh, call, defs, routes, scene, refine, worthOf, chance, points };
})();
if (typeof module !== 'undefined') module.exports = Route;
