// 皮算用: リーチをかけた手が和了ると何点か。待ち牌ごとの点と、一発や裏ドラで翻が増えたときの点。見るのは自分の手と、見えている牌だけ
const Tora = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const { kind } = R;
  // 翻と符から、呼び名と点。満貫に届かなければ呼び名は空
  function price(han, fu, dealer, tsumo) {
    const base = fu * 2 ** (2 + han), limit = han >= 13 ? '数え役満' : han >= 11 ? '三倍満' : han >= 8 ? '倍満' : han >= 6 ? '跳満' : han >= 5 || base >= 2000 ? '満貫' : '';
    return { han, fu, limit, ...R.points(han, fu, dealer, tsumo) };
  }
  // { rows: [{ks, n, ron, tsumo}], best, steps: [{add, han, limit, total}], ura: 裏ドラが1枚以上乗る見込み, left: 残り枚数, furiten }
  function read(g, p = 0) {
    const P = g.pl[p], ks = G.waitsOf(P); if (!ks.length) return null;
    const seen = C.seenBy(g, p), dealer = p === G.dealer(g), rows = [], over = { hideUra: true, ippatsu: false, last: false, rinshan: false, first: false, chankan: false };
    for (const k of ks) {
      const id = k * 4 + 1, sc = t => G.score(g, p, [...P.hand, id], id, t, over), ron = sc(false), tsumo = sc(true); if (!tsumo) continue; // 赤は数えない
      const n = Math.max(0, 4 - seen[k]), o = rows.find(x => x.ron?.total === ron?.total && x.tsumo.total === tsumo.total && x.ron?.han === ron?.han && x.ron?.fu === ron?.fu);
      if (o) { o.ks.push(k); o.n += n; } else rows.push({ ks: [k], n, ron, tsumo });
    }
    if (!rows.length) return null;
    rows.sort((a, b) => b.tsumo.total - a.tsumo.total || b.n - a.n);
    const best = rows.find(x => x.n) || rows[0], s = best.ron, steps = [];
    if (s && !s.yakuman) for (let add = 0, was; add <= 12 && steps.length < 4; add++) { const x = price(s.han + add, s.fu, dealer, false); if (x.total !== was) steps.push({ add, ...x }); was = x.total; }
    // 裏ドラの表示牌は、見えていない牌のどれか1枚。手の中の牌を裏ドラにする牌が何枚残っているかで数える
    const own = new Set([...P.hand, ...P.melds.flatMap(m => m.tiles)].map(kind).concat(best.ks[0])), un = seen.reduce((a, n) => a + Math.max(0, 4 - n), 0); let hit = 0;
    for (let k = 0; k < 34; k++) if (own.has(R.doraOf(k))) hit += Math.max(0, 4 - seen[k]);
    return { rows, best, steps, ura: 1 - (1 - hit / Math.max(1, un)) ** g.doraN, left: rows.reduce((a, x) => a + x.n, 0), furiten: G.isFuriten(g, p), dealer };
  }
  // 満貫から上の表。[名前, 翻, 子のロン, 親のロン]
  const LIMITS = [['満貫', '5翻', 5], ['跳満', '6〜7翻', 6], ['倍満', '8〜10翻', 8], ['三倍満', '11〜12翻', 11], ['役満', '13翻以上か、役満の役', 13]].map(([n, h, k]) => ({ name: n, text: h, han: k, child: price(k, 30, false, false).total, dealer: price(k, 30, true, false).total }));
  // 次の呼び名まで、あと何翻か
  function next(han, fu, dealer) { const now = price(han, fu, dealer, false); for (let i = 1; i < 14; i++) { const x = price(han + i, fu, dealer, false); if (x.limit && x.limit !== now.limit) return { add: i, limit: x.limit === '数え役満' ? '数え役満' : x.limit, total: x.total, more: x.total - now.total }; } return null; }
  return { read, price, next, LIMITS };
})();
if (typeof module !== 'undefined') module.exports = Tora;
