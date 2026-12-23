// 勝つためのデータ(Re:のモード)。いまの手が完成したときの高めと安め、順位を上げるのに要る点、手牌の危険牌と安全牌を出す。
// 使うのは自分の手と場に見えている牌だけ。相手の手や山は見ない。CPUの判断には関わらない
const Edge = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const A = typeof Aim !== 'undefined' ? Aim : require('./aim.js');
  const T = typeof Route !== 'undefined' ? Route : require('./route.js');
  const { kind, count } = R;
  const SAFE = 1, DANGER = 8; // 放銃率(%)がこれ未満なら安全牌、これ以上なら危険牌
  const TRY = 8;             // あと2手より遠い手で、狙いの役ごとに試す完成のしかたの数
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---- 完成したときの点数 ----
  // 手牌 ids(切ったあとの、3の倍数+1枚)が完成したときの点数。
  // { sh, low, high, need: リーチが要るか, exact: すべての進み方を数えたか } 和了れる役がなければ null
  function outlook(g, ids, melds = g.pl[0].melds) {
    const P = g.pl[0], nm = melds.length, seen = C.seenBy(g, 0), mine = [...P.hand, ...P.melds.flatMap(m => m.tiles)], out0 = seen.slice();
    for (const i of mine) out0[kind(i)]--; // 自分の手を除いて、見えている枚数
    const open = melds.some(m => m.type !== 'ankan'), sh = R.shanten(count(ids), nm); if (sh < 0) return null;
    const base = count([...mine]); // 捨てる牌も、もう引けない
    const left = (c, k) => 4 - out0[k] - Math.max(c[k] + melds.reduce((s, m) => s + m.tiles.filter(i => kind(i) === k).length, 0), base[k]);
    const x = { ...g, pl: g.pl.map((q, i) => i ? q : { ...q, melds, ippatsu: false, riichi: q.riichi || 0 }) }, calm = { chankan: false, rinshan: false, first: false, last: false, hideUra: true };
    // 引いてくる牌。赤い5は、まだ見えていなくても当てにしない
    const pick = (hand, k) => { for (let i = 3; i >= 0; i--) { const id = k * 4 + i; if (!G.isRed(g, id) && !hand.includes(id)) return id; } return k * 4; };
    const worth = (hand, id, tsumo) => { // 役がなければ、門前ならリーチをかけたことにする
      x.pl[0].riichi = P.riichi; let r = G.score(x, 0, hand, id, tsumo, calm), reach = false;
      if (!open && !P.riichi) { x.pl[0].riichi = 1; const s = G.score(x, 0, hand, id, tsumo, calm); if (s) { reach = true; r = { ...s, dama: r }; } }
      return r && { r, reach };
    };
    const ends = []; // 完成のしかた
    const tenpai = (hand, w) => { for (const k of R.waits(count(hand), nm)) { const n = left(count(hand), k); if (n <= 0) continue; const id = pick(hand, k), full = [...hand, id], v = worth(full, id, false); if (v) ends.push({ pt: v.r.total, w: w * n, k, hand, r: v.r, reach: v.reach, full, id }); else ends.push({ pt: 0, w: w * n, k }); } };
    const ukeOf = (c, f, now) => { const l = []; for (let k = 0; k < 34; k++) { if (c[k] >= 4) continue; const n = left(c, k); if (n <= 0) continue; c[k]++; if (f(c) < now) l.push([k, n]); c[k]--; } return l; };
    // 1枚引いたあとに切る牌の候補。手が進んだまま残る切り方だけ。ドラと赤は残すほうを先に
    const ds = G.indicators(g).map(i => R.doraOf(kind(i))), rich = i => G.isRed(g, i) + ds.filter(d => d === kind(i)).length;
    const cuts = (hand, f, now) => { const c = count(hand), done = new Set(), l = []; for (const i of hand) { const key = kind(i) + (G.isRed(g, i) ? 'r' : ''); if (done.has(key)) continue; done.add(key); c[kind(i)]--; if (f(c) <= now) l.push(i); c[kind(i)]++; } const low = Math.min(...l.map(rich)); return l.filter(i => rich(i) === low); };
    const normal = c => R.shanten(c, nm);
    if (sh === 0) tenpai(ids, 1);
    else if (sh === 1) {
      for (const [k, n] of ukeOf(count(ids), normal, 1)) {
        const hand = [...ids, pick(ids, k)]; let best = null;
        for (const i of cuts(hand, normal, 0)) { const at = ends.length; tenpai(hand.filter(j => j !== i), n); const l = ends.splice(at), v = l.reduce((s, e) => s + e.w * e.pt, 0); if (!best || v > best.v) best = { l, v }; }
        if (best) ends.push(...best.l);
      }
    } else {
      const q = T.scene(g, 0), roads = [{ f: normal, sh }], c0 = count(ids);
      const defs = new Map(T.defs(g, 0, melds).map(d => [d.key, d]));
      for (const a of T.aims(T.routes(q, ids, melds))) { const d = defs.get(a.key); if (d && a.key !== 'riichi' && (d.han < 13 || a.sh <= 2)) roads.push({ f: d.f, sh: d.f(c0) }); }
      const rnd = seeded(ids.reduce((s, i) => s * 31 + i | 0, 7));
      for (const road of roads) for (let t = 0; t < TRY; t++) {
        let hand = ids, now = road.sh, ok = true, guard = 0;
        while (now > 0 && ok && ++guard < 9) {
          const l = ukeOf(count(hand), road.f, now), sum = l.reduce((s, u) => s + u[1], 0); let z = rnd() * sum; const u = l.find(u => (z -= u[1]) < 0) || l[0]; if (!u) { ok = false; break; }
          const h2 = [...hand, pick(hand, u[0])], cs = cuts(h2, road.f, now - 1); if (!cs.length) { ok = false; break; }
          const out = cs[Math.floor(rnd() * cs.length)]; hand = h2.filter(i => i !== out); now--;
        }
        if (ok) { const at = ends.length; tenpai(hand, 1); const l = ends.splice(at), s = l.reduce((a, e) => a + e.w, 0); ends.push(...l.map(e => ({ ...e, w: e.w / s }))); }
      }
    }
    const good = ends.filter(e => e.pt).sort((a, b) => a.pt - b.pt); if (!good.length) return { sh, low: null, high: null, exact: sh < 2 };
    // 遠い手では、めったにない両端(上下それぞれ1割)を除く
    const sum = good.reduce((s, e) => s + e.w, 0), at = v => { let s = 0; for (const e of good) if ((s += e.w) >= v * sum - 1e-9) return e; return good.at(-1); };
    const show = e => { const t = worth(e.full, e.id, true); return { pt: e.pt, k: e.k, limit: e.r.limit, han: e.r.han, yaku: e.r.yaku.map(y => y[0]), names: e.r.yaku, reach: e.reach && !P.riichi, dama: e.r.dama?.total || 0, tsumo: t ? { total: t.r.total, child: t.r.fromChild, dealer: t.r.fromDealer } : null }; };
    return { sh, low: show(sh < 2 ? good[0] : at(0.1)), high: show(sh < 2 ? good.at(-1) : at(0.9)), exact: sh < 2, dead: ends.some(e => !e.pt) };
  }

  // ---- 順位を上げるのに要る点 ----
  // 和了ったあとの順位(1〜4)。how: 'tsumo'、'other'(関係のない人からロン)、番号(その人からロン)
  function after(g, v, how) {
    const s = g.scores.slice(), d = G.dealer(g), h = g.honba; s[0] += g.sticks * 1000;
    if (how === 'tsumo') { for (let q = 1; q < 4; q++) { const pay = (q === d ? v.dealer ?? v.child : v.child) + h * 100; s[q] -= pay; s[0] += pay; } }
    else { s[0] += v + h * 300; if (how !== 'other') s[how] -= v + h * 300; }
    return G.ranking({ ...g, scores: s }).indexOf(0) + 1;
  }
  // 順位ごとの差と条件。上の人には追いつくのに要る和了、下の人には抜かれる和了を付ける
  function table(g) {
    const rk = G.ranking(g), me = rk.indexOf(0), last = g.hand >= g.length - 1;
    const rows = rk.map((q, i) => i === me ? { q, rank: i + 1, me: true, diff: 0 } : i < me
      ? { q, rank: i + 1, diff: g.scores[q] - g.scores[0], tsumo: A.needFor(g, 0, q, 'tsumo'), direct: A.needFor(g, 0, q, 'direct'), other: A.needFor(g, 0, q, 'other') }
      : { q, rank: i + 1, diff: g.scores[q] - g.scores[0], tsumo: A.needFor(g, q, 0, 'tsumo'), direct: A.needFor(g, q, 0, 'direct') });
    return { rank: me + 1, last, rows, up: me ? rows[me - 1] : null, down: rows[me + 1] || null };
  }
  // この局で目指す点。最終局は順位を上げるのに要る点(ロンならいくら)、それまでは目安
  function goal(g) {
    const t = table(g), a = A.target(g, 0), oya = G.dealer(g) === 0, pt = a.han >= 13 ? 32000 * (oya ? 1.5 : 1) : R.points(Math.max(1, a.han), 30, oya, false).total;
    // 満貫までで届くなら1つ上でなく、届くいちばん上の順位。Aim.target と同じ選び方
    const ups = t.rows.filter(r => r.diff > 0 || (!r.me && r.rank < t.rank)), row = t.last && t.rank > 1 && !(g.ext && !G.finalHand(g) && Math.max(...g.scores) < G.GOAL && G.extra(g)) ? ups.find(r => r.tsumo && r.tsumo.han <= 5) || ups.at(-1) : null;
    return { ...t, title: a.title, pt, row };
  }

  // ---- 引くときの牌 ----
  // risk: Read.risks の戻り値。牌の種類ごとに、安全なほうから並べて3つに分ける
  function bins(ids, risk) {
    const l = [...new Set(ids.map(kind))].map(k => ({ k, n: ids.filter(i => kind(i) === k).length, ...risk(k) })).sort((a, b) => a.v - b.v || a.k - b.k);
    return { safe: l.filter(x => x.v < SAFE), mid: l.filter(x => x.v >= SAFE && x.v < DANGER), bad: l.filter(x => x.v >= DANGER).reverse() };
  }
  // 引くか押すか。r は指導役の分析
  const stance = r => !r ? '' : r.mode === 'fold' ? r.around ? 'around' : 'fold' : r.threats?.length ? 'push' : '';
  return { SAFE, DANGER, outlook, after, table, goal, bins, stance };
})();
if (typeof module !== 'undefined') module.exports = Edge;
