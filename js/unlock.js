// 対戦相手の解放。最初は3人で、条件を満たすと1人ずつ増える。見るのは役の一覧(album)と対局の記録だけ。1度来た相手は消えない
const Unlock = (() => {
  const BASE = ['std', 'beta', 'novice'], EVERY = 3; // EVERY: 条件を満たせなくても、この対局数ごとに1人は来る
  const y = (...l) => ({ a }) => l.some(n => a.yaku[n]);
  // 来る順。how: 条件の文、test: 満たしたか
  const LIST = [
    { key: 'fast', how: '1回和了る', test: ({ a }) => a.wins > 0 },
    { key: 'dora', how: 'リーチをかけた手で和了る', test: y('立直', 'ダブル立直') },
    { key: 'honor', how: '役牌のある手で和了る', test: y('役牌') },
    { key: 'big', how: '満貫以上を和了る', test: ({ a }) => !!a.got.mangan },
    { key: 'trick', how: '1対局を1位で終える', test: ({ r }) => r.some(x => x?.rank === 1) },
    { key: 'toitoi', how: '対々和で和了る', test: y('対々和') },
    { key: 'yaku', how: '混一色か清一色で和了る', test: y('混一色', '清一色') },
    { key: 'yakuman', how: '跳満以上を和了る', test: ({ a }) => !!a.got.haneman },
    { key: 'goddess', how: 'ほかの11人が全員そろう', test: ({ have }) => have.size >= 11 },
  ];
  const how = k => LIST.find(x => x.key === k)?.how || '';
  // いまの顔ぶれ mates に、条件を満たした人と、記録で会ったことのある人を足す。返り値は {mates, now: 新しく来た人, by: 来たきっかけ('how' は条件、'n' は対局数)}
  function step(mates, { a, r = [] }) {
    const old = Array.isArray(mates) ? mates : BASE, have = new Set([...BASE, ...old]), by = {};
    for (const x of r) for (const f of Array.isArray(x?.foes) ? x.foes : []) if (LIST.some(o => o.key === f?.[0])) have.add(f[0]);
    const meet = () => { for (const o of LIST) if (!have.has(o.key) && o.test({ a, r, have })) { have.add(o.key); by[o.key] = 'how'; } };
    meet();
    for (const o of LIST) if (have.size < BASE.length + Math.floor(r.length / EVERY) && !have.has(o.key)) { have.add(o.key); by[o.key] = 'n'; }
    meet(); // 対局数で11人そろったときも、その場で最後の1人が来る
    return { mates: [...have], now: [...have].filter(k => !old.includes(k) && !BASE.includes(k)), by };
  }
  return { BASE, LIST, EVERY, how, step };
})();
if (typeof module !== 'undefined') module.exports = Unlock;
