// 役の一覧(和了った役の図鑑)とトロフィー。実際に和了った局と、保存してある対局の記録だけから決める。CPUの判断や級には使わない
const Album = (() => {
  // [名前, 翻(門前), 翻(鳴いたとき。0は鳴くと付かない), どんな役か]。名前は rules.js の役と同じ。場風・自風・三元牌は「役牌」にまとめる
  const GROUPS = [
    ['1翻', [['立直', 1, 0, '門前でテンパイし、1000点を出して宣言する。'], ['一発', 1, 0, 'リーチから1巡以内に、鳴きが入らずに和了る。'], ['門前清自摸和', 1, 0, '鳴かずに、自分で引いて和了る。'], ['平和', 1, 0, '順子4つと、役牌でない頭。待ちは両面。'], ['断么九', 1, 1, '2から8の数牌だけで作る。'], ['一盃口', 1, 0, '同じ種類の、同じ並びの順子を2つ。'], ['役牌', 1, 1, '白・發・中、場の風、自分の風を3枚そろえる。'], ['嶺上開花', 1, 1, 'カンをして引いた牌で和了る。'], ['槍槓', 1, 1, '相手が加カンした牌でロンする。'], ['海底摸月', 1, 1, '山の最後の1枚を引いて和了る。'], ['河底撈魚', 1, 1, 'その局の最後の捨て牌でロンする。']]],
    ['2翻', [['ダブル立直', 2, 0, '最初の自分の番で、鳴きが入る前にリーチする。'], ['七対子', 2, 0, '違う対子を7つ。'], ['対々和', 2, 2, '刻子を4つ。'], ['三暗刻', 2, 2, '鳴かずに作った刻子を3つ。'], ['三槓子', 2, 2, 'カンを3つ。'], ['小三元', 2, 2, '白・發・中のうち、2つを刻子、1つを頭にする。'], ['混老頭', 2, 2, '1と9と字牌だけで作る。'], ['三色同順', 2, 1, '萬子・筒子・索子で、同じ数の順子をそろえる。'], ['三色同刻', 2, 2, '萬子・筒子・索子で、同じ数の刻子をそろえる。'], ['一気通貫', 2, 1, '1種類の数牌で、123・456・789をそろえる。'], ['混全帯么九', 2, 1, 'どの組にも、1か9か字牌を入れる。']]],
    ['3翻と6翻', [['二盃口', 3, 0, '一盃口を2組。'], ['純全帯么九', 3, 2, 'どの組にも、1か9を入れる。字牌は使わない。'], ['混一色', 3, 2, '1種類の数牌と、字牌だけで作る。'], ['清一色', 6, 5, '1種類の数牌だけで作る。']]],
    ['役満', [['国士無双', 13, 0, '1と9と字牌の13種類をそろえ、どれか1つを頭にする。'], ['四暗刻', 13, 0, '鳴かずに作った刻子を4つ。'], ['大三元', 13, 13, '白・發・中を、すべて刻子にする。'], ['字一色', 13, 13, '字牌だけで作る。'], ['緑一色', 13, 13, '索子の2・3・4・6・8と、發だけで作る。'], ['清老頭', 13, 13, '1と9だけで作る。'], ['小四喜', 13, 13, '風牌の3つを刻子、残る1つを頭にする。'], ['大四喜', 13, 13, '風牌の4つを、すべて刻子にする。'], ['四槓子', 13, 13, 'カンを4つ。'], ['九蓮宝燈', 13, 0, '1種類の数牌で1112345678999を作り、同じ種類をもう1枚。'], ['天和', 13, 0, '親が、配られた14枚で和了っている。'], ['地和', 13, 0, '子が、最初に引いた牌で和了る。鳴きが入る前だけ。']]],
  ];
  const YAKU = GROUPS.flatMap(g => g[1].map(y => y[0])), INFO = Object.fromEntries(GROUPS.flatMap(g => g[1].map(y => [y[0], { han: y[1], open: y[2], how: y[3], group: g[0] }])));
  const plain = n => /^(場風|自風|役牌) /.test(n) ? '役牌' : n;
  const empty = () => ({ yaku: {}, wins: 0, best: null, got: {}, last: '' });
  const fix = a => a && typeof a === 'object' && a.yaku && a.got ? { ...empty(), ...a } : empty(); // 壊れた保存でも開けるように
  const kinds = a => YAKU.filter(n => a.yaku[n]).length;

  // 記録 r は、やり直しのない対局だけ。w: いま和了った局 { total, base, yaku, dora, turn, tsumo, ippatsu, climbed }
  const count = (l, f) => l.reduce((s, x) => s + (f(x) ? 1 : 0), 0), streak = l => { let b = 0, n = 0; for (const x of l) b = Math.max(b, n = x.rank === 1 ? n + 1 : 0); return b; };
  const limit = n => ({ w }) => !!w && w.base >= n;
  const T = (id, name, tier, icon, how, test, prog) => ({ id, name, tier, icon, how, test: test || (c => prog(c)[0] >= prog(c)[1]), prog });
  const TROPHIES = [
    T('first', '初めての和了', 1, '和', '1回和了る', null, c => [Math.max(c.a.wins, c.r.reduce((s, x) => s + (x.obs?.win || 0), 0)), 1]),
    T('mangan', '満貫', 1, '満', '満貫以上を和了る', limit(2000)),
    T('haneman', '跳満', 1, '跳', '跳満以上を和了る', limit(3000)),
    T('baiman', '倍満', 2, '倍', '倍満以上を和了る', limit(4000)),
    T('yakuman', '役満', 3, '役', '役満を和了る(数え役満を含む)', limit(8000)),
    T('dora', 'ドラ爆発', 1, 'ド', 'ドラを4枚以上のせて和了る', ({ w }) => !!w && w.dora >= 4),
    T('fast', '電光石火', 1, '速', '6巡目までに和了る', ({ w }) => !!w && w.turn <= 6),
    T('gouwan', '剛腕', 2, '剛', 'リーチ一発ツモを決める', ({ w }) => !!w && w.ippatsu && w.tsumo),
    T('climb', '最終局の逆転', 2, '逆', '最終局の和了で、2位以下から1位に立つ', ({ w }) => !!w && w.climbed),
    T('kind10', '役の見習い', 1, '十', '10種類の役で和了る', null, c => [kinds(c.a), 10]),
    T('kind20', '役の使い手', 2, '廿', '20種類の役で和了る', null, c => [kinds(c.a), 20]),
    T('kind30', '役の博士', 3, '博', '30種類の役で和了る', null, c => [kinds(c.a), 30]),
    T('lucky', 'むしろ好都合', 1, '好', '指導つきの対局で「むしろ好都合だ！」と言われる', ({ lucky }) => !!lucky),
    T('zero', '無傷', 1, '守', '1対局を、振り込まずに打ち終える', ({ r }) => r.some(x => x.obs?.h >= 4 && x.obs.deal === 0)),
    T('guard', '推しの盾', 2, '盾', '推し守り検定に合格する', null, c => [c.pass, 1]),
    T('guard15', '推しの守護神', 3, '神', '推し守り検定に15回合格する', null, c => [c.pass, 15]),
    T('top', '初めての1位', 1, '一', '1位で終える', null, c => [count(c.r, x => x.rank === 1), 1]),
    T('top3', '3連勝', 2, '連', '3対局続けて1位で終える', null, c => [streak(c.r), 3]),
    T('all', '全員に勝った', 3, '全', '相手の全員より、1回ずつ上の順位で終える', null, c => [c.foes.filter(k => c.r.some(x => Array.isArray(x.foes) && x.foes.some(f => f?.[0] === k && f[1] > x.rank))).length, c.foes.length]),
    T('games', '100対局', 3, '百', '100対局を打ち終える', null, c => [c.r.length, 100]),
  ];
  // まだ取っていないトロフィーのうち、条件を満たしたものを取る。取ったものは消えない
  function award(a, c, at) {
    const x = { a, r: [], pass: 0, foes: [], ...c }, now = TROPHIES.filter(t => !a.got[t.id] && t.test(x) && (!t.prog || t.prog(x)[1] > 0));
    return { a: now.length ? { ...a, got: { ...a.got, ...Object.fromEntries(now.map(t => [t.id, at])) } } : a, tro: now.map(t => t.id) };
  }
  // 和了った局を足す。key は局の目印で、同じ局は2度数えない。fresh: はじめて和了った役、tro: 取ったトロフィー
  function win(a, w, key, at, c = {}) {
    if (a.last === key) return { a, fresh: [], tro: [] };
    const names = [...new Set(w.yaku.map(plain).filter(n => INFO[n]))], fresh = names.filter(n => !a.yaku[n]), yaku = { ...a.yaku };
    for (const n of names) { const o = yaku[n]; yaku[n] = { n: (o?.n || 0) + 1, at: o?.at || at, best: Math.max(o?.best || 0, w.total) }; }
    const b = { ...a, yaku, wins: a.wins + 1, last: key, best: w.total > (a.best?.total || 0) ? { total: w.total, at, yaku: names } : a.best }, o = award(b, { ...c, w }, at);
    return { a: o.a, fresh, tro: o.tro };
  }
  const trophy = id => TROPHIES.find(t => t.id === id);
  // 杯の絵。取っていないものは線だけ
  const cup = (t, on) => `<svg class="cup t${t.tier}${on ? '' : ' no'}" viewBox="0 0 64 64" aria-hidden="true"><path class="ear" d="M17 14H7c0 13 5 19 13 20M47 14h10c0 13-5 19-13 20"/><path class="bowl" d="M15 8h34c0 20-4 33-17 33S15 28 15 8z"/><path class="foot" d="M29 41h6v7h8v7H21v-7h8z"/>${on ? '<path class="shine" d="M21 13c0 9 1 15 4 20"/>' : ''}<text x="32" y="29">${on ? t.icon : '?'}</text></svg>`;
  return { GROUPS, YAKU, INFO, TROPHIES, plain, empty, fix, kinds, award, win, trophy, cup };
})();
if (typeof module !== 'undefined') module.exports = Album;
