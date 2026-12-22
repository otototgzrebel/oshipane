// 周回の記憶。CPU の思考には一切渡さない(画面に出すだけ)
const Memory = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const A = typeof Aim !== 'undefined' ? Aim : require('./aim.js');
  const { kind, count } = R;
  const STEPS = [
    ['はじめ', '相手のことは何も見えない'],
    ['1回目', 'さっき和了った相手の狙いと、当たり牌が見える'],
    ['2回目', '3人全員の狙いと、和了った相手がいま待っている牌が見える'],
    ['3回目', '3人全員の、いまの当たり牌と点数が見える'],
    ['4回目', '3人全員の手牌が見える'],
  ];
  const level = s => Math.min(4, s.loops);
  // 誰に負けたかまだ分からないうちに戻ったときは、全員を同じに扱う
  const foe = (s, q) => !s.foes.length || s.foes.includes(q);
  const knows = (s, q) => { const l = level(s); return { aim: l >= 2 || (l === 1 && foe(s, q)), wait: l >= 3 || (l === 2 && foe(s, q)), hand: l >= 4 }; };

  // 相手 q が、いま牌の種類 k でロンできるときの点数。できなければ 0
  function ronPoints(g, q, k) {
    const P = g.pl[q], w = G.waitsOf(P);
    if (!w.includes(k) || G.isFuriten(g, q, w)) return 0;
    const id = k < 27 && k % 9 === 4 ? k * 4 + 1 : k * 4;
    return G.score(g, q, [...P.hand, id], id, false, { chankan: false, rinshan: false, first: false, hideUra: true })?.total || 0;
  }
  // 相手の今。テンパイまでの手数、狙いの役、待ち
  function foeNow(g, q) {
    const P = g.pl[q], hand = g.phase === 'discard' && g.turn === q && g.drawn !== null ? P.hand.filter(i => i !== g.drawn) : P.hand;
    const sh = Math.max(0, R.shanten(count(hand), P.melds.length)), x = { ...g, pl: g.pl.map((p, i) => i === q ? { ...p, hand } : p) };
    const list = A.yaku(x, q).list.filter(y => y.name !== '立直' || P.riichi), waits = sh ? [] : G.waitsOf(x.pl[q]);
    const ds = G.indicators(g).map(i => R.doraOf(kind(i))), own = [...hand, ...P.melds.flatMap(m => m.tiles)];
    const dora = own.reduce((a, i) => a + G.isRed(g, i) + ds.filter(d => d === kind(i)).length, 0);
    return { dora, sh, riichi: !!P.riichi, aims: list.slice(0, 2).map(y => y.name), waits: waits.map(k => ({ k, pt: ronPoints(x, q, k) })) };
  }
  // 自分が k を切ると当たる相手(知っている範囲だけ)
  const hits = (g, s, k) => [1, 2, 3].filter(q => knows(s, q).wait).map(q => ({ q, pt: ronPoints(g, q, k) })).filter(x => x.pt);
  // 前の周で当たり牌だった牌
  const past = (s, k) => s.marks.filter(m => m.k === k);

  // 山のどの位置に何があったか。自分のツモと、相手がツモ切りした牌だけが記憶に残る
  function see(s, g, p, a, pos) {
    if (pos === null || pos === undefined) return;
    if (p === 0 || a.t === 'tsumo' || (a.t === 'discard' && a.id === g.wall[pos]) || knows(s, p).hand) s.seen[pos] = g.wall[pos];
  }
  // 誰も鳴かなければ次に引く牌。見たことがなければ null
  function nextDraws(g, s, n = 4) {
    const from = g.phase === 'react' ? g.react.from : g.turn, first = g.pos + (4 - (from + 1) % 4) % 4, out = [];
    for (let i = 0; i < n; i++) { const at = first + i * 4; if (at < g.end) out.push(s.seen[at] ?? null); }
    return out;
  }
  // 局が終わったときに覚えること
  function learn(s, g) {
    const r = g.result, turn = g.pl[0].river.length, add = (q, k, pt) => { const m = s.marks.find(m => m.q === q && m.k === k); if (!m) s.marks.push({ q, k, pt, turn }); else m.turn = Math.min(m.turn, turn); };
    for (const w of r.wins || []) if (w.p) {
      if (!s.foes.includes(w.p)) s.foes.push(w.p);
      const c = count(w.hand); for (const k of R.waits(c, w.melds.length)) add(w.p, k, w.r.total);
    }
    if (level(s) >= 3) for (const q of [1, 2, 3]) if (!(r.wins || []).some(w => w.p === q)) for (const k of G.waitsOf(g.pl[q])) add(q, k, ronPoints(g, q, k));
  }
  return { STEPS, level, knows, foeNow, hits, past, see, nextDraws, learn, ronPoints };
})();
if (typeof module !== 'undefined') module.exports = Memory;
