// 引き返すためのポイント。対局ごとに決まった量から始まり、「引き返す」と「待った」で減る。余りは次の対局に持ち越さない
const Purse = (() => {
  const LIMIT = 500, FATE = 1000; // 1対局で使える上限 / 「運命の一局」で使える上限
  // 使うだけで40、さらに1巡さかのぼるごとに15
  const price = turns => 40 + 15 * Math.max(1, turns);
  return { LIMIT, FATE, price };
})();
if (typeof module !== 'undefined') module.exports = Purse;
