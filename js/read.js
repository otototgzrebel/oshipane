// 相手の手を読む。見えている牌だけから、待ちを絞る筋道と、作っていそうな役の見込みを出す
const Read = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const { kind, kname, suit, isYao, HONORS } = R;

  // 染め手の割合。[鳴いた数][その色の捨て牌の枚数 0,1,2,3以上]。自動対局 約5,000局で数えた値(tools/persona.js)
  const FLUSH = [[0.003, 0.002, 0.001, 0.001], [0.016, 0.01, 0.006, 0.004], [0.084, 0.067, 0.045, 0.03], [0.35, 0.19, 0.18, 0.04]];
  const FLUSH_FIX = [[0.34, 0.041, 0.008, 0.001], [0.672, 0.262, 0.056, 0.006], [0.88, 0.70, 0.46, 0.03], [0.97, 0.95, 0.9, 0.43]]; // 染め手職人(yaku)
  const SIMPLE = [0, 0.49, 0.62, 0.75], PAIRS = [0, 0.019, 0.024, 0.05], PAIRS_FIX = [0, 0.113, 0.175, 0.257]; // PAIRS_FIX はトイトイ党(toitoi)
  const DORA_IN = [0.32, 0.27, 0.21, 0.2], HONOR_IN = [0.3, 0.19, 0.15, 0.07]; // ボマーがドラを2枚以上、字牌党が役牌の対子を、手の中に持つ割合
  const mix = (a, b, who, key) => who === key ? b : who ? a : a * 0.9 + b * 0.1; // 個性が分からないときは10人のうちの1人とみる

  // 作っていそうな役。who は打ち手の個性(分かっているときだけ)
  function yaku(g, q, who) {
    const P = g.pl[q], melds = P.melds.filter(m => m.type !== 'ankan'), n = Math.min(3, melds.length), out = [];
    const hon = melds.filter(m => m.type !== 'chi' && (m.k >= 31 || m.k === 27 + G.roundWind(g) || m.k === 27 + G.seatWind(g, q)));
    for (const m of hon) out.push({ name: '役牌 ' + HONORS[m.k - 27], pct: 100, why: 'ポンしているので確定です。ほかの役がなくても和了れます。' });
    for (let s = 0; s < 3; s++) {
      if (!P.melds.every(m => m.k >= 27 || suit(m.k) === s)) continue;
      const d = P.river.filter(x => kind(x.id) < 27 && suit(kind(x.id)) === s).length, i = Math.min(3, d);
      const pct = Math.round(100 * mix(FLUSH[n][i], FLUSH_FIX[n][i], who, 'yaku')), c = '萬筒索'[s];
      if (pct >= 3 && P.river.length >= 5) out.push({ name: `染め手(${c}子)`, pct, suit: s, why: `${n ? `鳴いた牌が${c}子か字牌だけで、` : ''}捨て牌${P.river.length}枚のうち${c}子が${d}枚${d ? '' : 'もありません'}。` });
    }
    if (n && !hon.length && melds.every(m => m.type === 'chi' ? m.k % 9 > 0 && m.k % 9 < 6 : !isYao(m.k))) out.push({ name: '断么九', pct: Math.round(100 * SIMPLE[n]), why: '鳴いた牌が2〜8だけです。当たりなら1・9・字牌は安全です。' });
    if (n && melds.every(m => m.type !== 'chi')) { const pct = Math.round(100 * mix(PAIRS[n], PAIRS_FIX[n], who, 'toitoi')); if (pct >= 3) out.push({ name: '対々和', pct, why: 'ポンだけでチーがありません。当たりならスジは頼れません。' }); }
    if (who === 'dora') out.push({ name: '隠しドラ', pct: Math.round(100 * DORA_IN[n]), why: '手の中にドラが2枚以上ある割合です。ドラを引いたら手放さない打ち手です。ドラのまわりの牌にも気をつけます。' });
    if (who === 'honor') out.push({ name: '役牌の対子', pct: Math.round(100 * HONOR_IN[n]), why: '手の中に役牌の対子がある割合です。字牌を重なるまで抱える打ち手です。生牌の字牌は鳴かれやすくなります。' });
    return out.sort((a, b) => b.pct - a.pct);
  }

  // 待ちを絞る筋道
  function waits(g, p, q) {
    const P = g.pl[q], seen = C.seenBy(g, p), own = new Set(P.river.map(d => kind(d.id))), safe = new Set([...own, ...P.safe]);
    const lines = C.lines(g, q, seen), suji = [], wall = [], outer = [], rates = [];
    for (let k = 0; k < 34; k++) {
      const r = C.rate(g, q, k, seen, lines.length);
      rates.push({ k, v: r.v, why: r.why, left: 4 - seen[k] });
      if (r.why.startsWith('スジ')) suji.push({ k, by: [k - 3, k + 3].filter(x => x >= 0 && x < 27 && suit(x) === suit(k) && safe.has(x)) });
      if (r.out !== null) outer.push({ k, by: r.out });
    }
    for (let k = 0; k < 27; k++) if (seen[k] >= 4) {
      const dead = []; for (let a = k - 2; a <= k - 1; a++) if (a >= 0 && suit(a) === suit(k) && a % 9 < 6 && !safe.has(a) && !safe.has(a + 3)) dead.push(a);
      if (dead.length) wall.push({ k, dead });
    }
    const top = rates.filter(r => r.v > 0 && r.left > 0).sort((a, b) => b.v - a.v);
    return { own: [...own], passed: P.safe.filter((k, i) => !own.has(k) && P.safe.indexOf(k) === i), suji, wall, outer, lines, rates, top, riichi: !!P.riichi, declared: P.river.find(d => d.riichi)?.id };
  }

  // ---- 進み具合と、リーチ以外も含めた放銃率 ----
  // テンパイ率(%)。[鳴いた数][巡目 1-3,4-6,…,16以上]。RUN は直近3枚が続けてツモ切りのとき。10人の相手どうしの自動対局で数えた値(tools/progress.js)
  const TEN = [[0, 0.3, 1, 1.7, 2.1, 2.9], [2, 10, 21, 28, 30, 30], [12, 27, 40, 43, 43, 43], [65, 65, 69, 69, 69, 69]];
  const RUN = [[0, 0.7, 1.8, 4, 6.5, 8.6], [2, 19, 37, 55, 65, 70], [12, 38, 59, 71, 74, 76], [65, 84, 84, 88, 89, 89]];
  const NEAR = [[6, 25, 42, 47, 45, 44], [23, 46, 60, 62, 60, 56], [58, 71, 76, 76, 76, 74], [90, 90, 90, 91, 91, 91]]; // テンパイしていないときに、あと1手である率
  function progress(g, q) {
    const P = g.pl[q], n = P.melds.filter(m => m.type !== 'ankan').length, t = P.river.length, i = Math.min(5, Math.max(0, Math.floor((t - 1) / 3)));
    const run = t >= 3 && P.river.slice(-3).every(d => d.tsumogiri);
    const ten = P.riichi || n >= 4 ? 100 : (run ? RUN : TEN)[n][i];
    return { n, run, ten, near: Math.round((100 - ten) * NEAR[Math.min(3, n)][i] / 100), riichi: !!P.riichi };
  }
  // 鳴いた手が当たる率は、同じ見え方のリーチより低い(役なし、フリテン、待ちの狭さのため)。リーチを1としたときの実測の比
  const IN = [[1.04, 0.82, 0.61, 0.47], [1.14, 1.32, 1.06, 0.74]], OUT = [[0.51, 0.75, 0.83, 0.87], [0.25, 0.47, 0.75, 0.94]], HON = [1.5, 2.9];
  function openFactor(P, n, k) {
    const melds = P.melds.filter(m => m.type !== 'ankan');
    if (n >= 2) for (let s = 0; s < 3; s++) if (P.melds.every(m => m.k >= 27 || suit(m.k) === s)) {
      const d = Math.min(3, P.river.filter(x => kind(x.id) < 27 && suit(kind(x.id)) === s).length), i = n >= 3 ? 1 : 0;
      return k >= 27 ? HON[i] : (suit(k) === s ? IN : OUT)[i][d];
    }
    if (melds.every(m => m.type === 'chi' ? m.k % 9 > 0 && m.k % 9 < 6 : !isYao(m.k))) return (isYao(k) ? [0, 0.21, 0.21, 0.37] : [0, 0.39, 0.53, 0.73])[Math.min(3, n)];
    return n === 1 ? 0.51 : 0.7;
  }
  // p が牌を切ったときの放銃率(%)。k ごとに {v: 合計, by: [{q, v, why}] 大きい順}
  function risks(g, p) {
    const seen = C.seenBy(g, p), foes = [0, 1, 2, 3].filter(q => q !== p).map(q => ({ q, ...progress(g, q), lines: C.lines(g, q, seen).length })).filter(f => f.riichi || f.n);
    return k => {
      const by = foes.map(f => { const r = C.rate(g, f.q, k, seen, f.lines); return { q: f.q, why: r.why, v: f.riichi ? r.v : r.v * f.ten / 100 * openFactor(g.pl[f.q], f.n, k) }; }).sort((a, b) => b.v - a.v);
      return { v: 100 * (1 - by.reduce((a, x) => a * (1 - x.v / 100), 1)), by };
    };
  }
  // 鳴いた牌だけで見えている翻数とドラの枚数
  function openHan(g, q) {
    const P = g.pl[q], ids = P.melds.flatMap(m => m.tiles), ds = G.indicators(g).map(i => R.doraOf(kind(i)));
    return { dora: ids.reduce((a, i) => a + (G.isRed(g, i) ? 1 : 0) + ds.filter(d => d === kind(i)).length, 0) };
  }

  // 練習問題: リーチを受けた自分の手番の局面を、自動対局から1つ取り出す
  function drill(random) {
    for (;;) {
      const g = G.create({ random, names: ['あなた', '下家', '対面', '上家'] }); let n = 0;
      g.hand = Math.floor(random() * 4); G.deal(g, random);
      while (g.phase !== 'end') {
        const p = G.waitingFor(g)[0];
        if (p === 0 && g.phase === 'discard' && !g.pl[0].riichi) {
          const rs = [1, 2, 3].filter(q => g.pl[q].riichi);
          if (rs.length === 1 && g.drawn !== null) {
            const seen = C.seenBy(g, 0), vs = [...new Set(g.pl[0].hand.map(kind))].map(k => C.rate(g, rs[0], k, seen).v);
            // 現物があるだけの問題は易しすぎるので、読みが要る局面を選ぶ
            if (Math.min(...vs) > 0.3 || (Math.min(...vs) === 0 && n++ > 3 && vs.filter(v => v === 0).length === 1)) return { g, q: rs[0] };
          }
        }
        G.act(g, p, C.decide(g, p));
      }
    }
  }
  return { yaku, waits, drill, progress, risks, openHan, kname };
})();
if (typeof module !== 'undefined') module.exports = Read;
