// 運命の一局の作り方。番号(seed)だけから、いつも同じ配牌と状況を作る。CPU の判断には依存しない
// 山は番号から作る公平なシャッフル。選んだ局の一覧は fates-pool.js
const FateMake = (() => {
  const G = typeof Game !== 'undefined' ? Game : require((process.env.JS || '../mahjong-game/app/js') + '/game.js');
  const S = typeof Sim !== 'undefined' ? Sim : require((process.env.JS || '../mahjong-game/app/js') + '/sim.js');
  const WHO = ['std', 'beta', 'big', 'fast', 'yaku', 'novice'];
  // 目標。rank: 局の終わりにこの着順以上、loss: 失点がこの点数以内
  const KINDS = [
    { key: 'top', title: 'トップを守れ', from: 1, rank: 1 },
    { key: 'second', title: '2着を守れ', from: 2, rank: 2 },
    { key: 'last', title: 'ラスに落ちるな', from: 3, rank: 3 },
    { key: 'up', title: 'ひとつ上へ', from: 0, rank: 0 }, // from と rank は番号で決める
    { key: 'loss', title: '大きく失うな', from: 0, loss: 3000 },
  ];
  function make(seed) {
    const r = S.seeded(seed), int = n => Math.floor(r() * n), k = KINDS[int(KINDS.length)];
    const length = r() < 0.5 ? 4 : 8, hand = k.loss ? int(length - 1) : length - 1;
    const place = k.from || (k.loss ? 1 + int(4) : 2 + int(3)), goal = k.loss ? { loss: k.loss } : { rank: k.rank || place - 1 };
    const dealer = r() < 0.3 ? 0 : 1 + int(3);
    // 順位の間の点差。満貫前後の一撃で入れ替わる幅にする
    const gap = [0, 0, 0].map(() => 700 + 100 * int(62)), low = Math.floor((100000 - gap[0] - 2 * gap[1] - 3 * gap[2]) / 400) * 100;
    const sorted = [low + gap[0] + gap[1] + gap[2], low + gap[1] + gap[2], low + gap[2], low]; sorted[0] += 100000 - sorted.reduce((a, b) => a + b, 0);
    const rest = sorted.filter((_, i) => i !== place - 1); for (let i = 2; i > 0; i--) { const j = int(i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const g = G.create({ length, red: true, ext: false, // 1局で決着する出題なので、延長は考えない
      random: r, names: ['あなた', '下家', '対面', '上家'] });
    Object.assign(g, { hand, first: ((dealer - hand) % 4 + 4) % 4, scores: [sorted[place - 1], ...rest], style: { 1: WHO[int(6)], 2: WHO[int(6)], 3: WHO[int(6)] } });
    G.deal(g, r);
    const at = G.roundName(g), me = g.scores[0];
    const want = goal.loss ? `失点を${goal.loss}点以内に抑えて局を終える` : goal.rank === 1 ? '1着で局を終える' : `${goal.rank}着以上で局を終える`;
    return { id: seed, kind: k.key, title: k.title, goal, want, me, place, dealer: dealer === 0, start: g, intro: `${at}、あなたは${dealer === 0 ? '親で' : ''}${me}点の${place}着。` };
  }
  // 局が終わったときに目標を達しているか。f は make の戻り値
  const won = (f, g) => f.goal.loss ? g.scores[0] >= f.me - f.goal.loss : G.ranking(g).indexOf(0) < f.goal.rank;
  return { make, won, KINDS };
})();
if (typeof module !== 'undefined') module.exports = FateMake;
