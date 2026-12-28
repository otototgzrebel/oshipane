// 推し守り検定の「推しの盾」。3枚から始まり、放銃の大きさで割れる。級の計算とは別で、級には影響しない
const Guard = (() => {
  const FULL = 3, OYAPPANE = 18000, MANGAN = 8000;
  // 親っパネ(18,000点)以上は1度で全部、満貫以上は2枚、それより安ければ1枚
  const cost = n => n >= OYAPPANE ? FULL : n >= MANGAN ? 2 : 1;
  const start = () => ({ left: FULL, hits: [] });
  // n: 1度の放銃で払った和了点の合計(ダブロンは足す)
  const hit = (s, n) => { const c = Math.min(s.left, cost(n)); return { left: s.left - c, hits: [...s.hits, { n, c }] }; };
  const pass = (s, rank) => s.left > 0 && rank < 4;
  // 合格した回数で決まる称号
  const TITLES = [[1, '見習い護衛'], [3, '推しの盾'], [7, '親衛隊長'], [15, '推しの守護神']];
  const title = n => TITLES.filter(t => n >= t[0]).at(-1)?.[1] || '', next = n => TITLES.find(t => n < t[0]);
  // 検定を1回終えたあとの通算。n: 受けた回数、pass: 合格、run: 続けて合格、best: いちばん長い連続
  const count = (c, ok) => { const run = ok ? (c?.run || 0) + 1 : 0; return { n: (c?.n || 0) + 1, pass: (c?.pass || 0) + ok, run, best: Math.max(c?.best || 0, run) }; };
  return { FULL, cost, start, hit, pass, title, next, count };
})();
if (typeof module !== 'undefined') module.exports = Guard;
