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
      rates.push({ k, v: r.v, why: r.why, out: r.out, left: 4 - seen[k] });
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
  // ---- あがりの予感: ツモ切りが3回以上続いた人が、急に手の中から切ったとき ----
  // [テンパイ率, あと1手の率](%)。[鳴いた数][巡目 7-9,10-12(門前は10-12から),13以上][出した牌 2〜8/1・9・字牌]。直前もツモ切りでない手出しの率が後ろの2つ。自動対局 約2,100戦で数えた値(tools/hint.js)
  // 進み具合(progress)と放銃率はCPUの学習に使っているので、ここでは変えない
  const OMEN = [
    [null, [[2, 59, 1, 37], [2, 49, 0, 26]], [[5, 63, 2, 31], [5, 56, 1, 25]]],
    [[[30, 45, 19, 46], null], [[41, 43, 22, 42], [28, 48, 10, 41]], [[45, 41, 19, 39], [41, 41, 12, 35]]],
    [[[55, 36, 40, 45], [33, 48, 25, 52]], [[60, 35, 44, 44], [37, 46, 24, 50]], [[60, 35, 37, 43], [43, 45, 23, 46]]],
  ];
  function omen(g, q) {
    const P = g.pl[q], v = P.river, d = v[v.length - 1]; if (P.riichi || !d || d.tsumogiri || g.phase === 'end' || g.phase === 'over') return null;
    let run = 0; for (let i = v.length - 2; i >= 0 && v[i].tsumogiri; i--) run++;
    if (run < 3 || v.length < 7) return null;
    const n = Math.min(2, P.melds.filter(m => m.type !== 'ankan').length), k = kind(d.id), x = OMEN[n][Math.min(2, Math.floor((v.length - 7) / 3))]?.[isYao(k) ? 1 : 0]; if (!x) return null;
    // 門前のテンパイはたいていリーチするので、「あと1手以内」で見る
    return { q, k, run, n, ten: x[0], near: x[1], name: n ? 'テンパイ' : 'あと1手以内', v: n ? x[0] : x[0] + x[1], base: n ? x[2] : x[2] + x[3] };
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
  // ---- リーチの待ちを絞る要点 ----
  // リーチしたときの待ちに出る癖。10人の自動対局 10,000局で数えた割合(tools/riichi.js)。全体との差がはっきりしたものだけを書く
  const HABIT = {
    honor: '字牌で待つことが54%もある(全体では6%)。まだ見えていない字牌を切るな',
    yaku: '染め手のリーチが11%(全体では1%)。捨て牌に少ない色を疑え',
    toitoi: 'シャンポンか単騎が38%(全体では31%)。スジを頼りすぎるな',
    yakuman: 'シャンポンか単騎が39%(全体では31%)。スジを頼りすぎるな',
    dora: 'ドラで待つことが12%(全体では9%)、満貫以上が52%(全体では47%)。当たると高い',
    fast: '1・9で待つことが21%(全体では17%)。端の牌でも気を抜くな',
    big: 'リーチする割合が全体の約2倍。待ちの形に、目立つ癖はない',
    novice: '両面が34%と少ない(全体では39%)。スジでも当たりやすい',
    goddess: '両面以上で待つことが54%と多い(全体では40%)。スジの牌は、ほかの相手より当たりにくい', // 11人の自動対局 12,000局、リーチ963回
    trick: 'スジで当たる待ちが24%と多い(全体では17%)。スジだから安全、と思うな。リーチなしのテンパイにも注意', // 12人の自動対局 10,000局、リーチ530回
    std: '待ちの形に、目立つ癖はない。捨て牌だけで読め', beta: '待ちの形に、目立つ癖はない。捨て牌だけで読め',
  };
  // [見出し, 牌の種類, 文]。hand は自分の手にある種類。手にある牌を先に選ぶ
  function clues(g, p, q, who, hand = new Set()) {
    const w = waits(g, p, q), out = [], mine = L => L.slice().sort((a, b) => hand.has(b.k ?? b) - hand.has(a.k ?? a)), pct = v => `約${Math.round(v)}%`;
    const hot = w.top.slice(0, 4); if (hot.length) out.push(['危ない', hot.map(r => r.k), `${hot[0].why.replace(/・.*/, '')}など。1枚切ると${pct(hot[0].v)}当たる`]);
    const safe = mine([...new Set([...w.own, ...w.passed])]).slice(0, 5); if (safe.length) out.push(['当たらない', safe, 'もう通っている牌(現物)']);
    const s = mine(w.suji.filter(x => w.rates[x.k].left > 0)).slice(0, 4), o = mine(w.outer.filter(x => w.rates[x.k].left > 0)).slice(0, 4);
    if (o.length) out.push(['薄い', o.map(x => x.k), `早く切った${kname(o[0].by)}の外側。危なさは、ふつうの無スジの約4割`]); else if (s.length) out.push(['薄い', s.map(x => x.k), 'スジなので、両面では当たらない']);
    const n = [0, 1, 2].map(c => w.lines.filter(k => suit(k) === c).length), m = Math.max(...n); if (m && n.filter(x => x === m).length === 1) out.push(['残る筋', [], `両面の筋が一番多く残るのは${'萬筒索'[n.indexOf(m)]}子で${m}本(全部で${w.lines.length}本)`]);
    if (who && HABIT[who]) out.push(['癖', [], HABIT[who]]);
    return out;
  }
  // 和了る直前に、見えている牌だけから、当たり牌 k をどこまで読めたか。x: 和了の直前の局面
  // level: 2 危ない牌として上位に見えた、1 当たりうる牌の1つには見えた、0 読めない
  function hindsight(x, p, q, k, who) {
    const w = waits(x, p, q), P = x.pl[q], pr = progress(x, q), r = w.rates[k], f = pr.riichi ? 1 : pr.ten / 100 * (pr.n ? openFactor(P, pr.n, k) : 1), v = r.v * f, at = w.top.findIndex(t => t.k === k) + 1, all = w.top.length;
    if (!pr.riichi && !pr.n) return { level: 0, v, at, all, why: '', dama: true, text: 'リーチも鳴きもない、ダマの和了。捨て牌から待ちは読めない。' };
    const cat = r.why.replace(/・.*/, ''), sure = who === 'honor' && k >= 27 && pr.riichi;
    if (r.v <= 0) return { level: 0, v, at: 0, all, why: cat, text: `${kname(k)}は${cat}で、いちばん安全に見える牌。これは読めない。` };
    if (sure) return { level: 2, v, at, all, why: cat, text: '字牌党のリーチは、字牌待ちが54%。見えていない字牌は疑えた。' };
    if (at > 0 && at <= Math.ceil(all / 4) && v >= 3) return { level: 2, v, at, all, why: cat, text: `${cat}で、残っていた${all}種のうち${at}番目に危ない牌。${pr.riichi ? '警戒はできた' : 'テンパイと読めていれば、警戒はできた'}。ただし、これ1種に絞ることまではできない。` };
    if (r.out !== null) return { level: 0, v, at, all, why: r.why, text: `早く切った${kname(r.out)}の外側で、薄く見える牌。これは読めない。` };
    if (at > all / 2) return { level: 0, v, at, all, why: cat, text: `${cat}だが、残っていた${all}種のうち${at}番目で、ほかにもっと危ない牌が多かった。これは読めない。` };
    if (cat.startsWith('無スジ') || cat.startsWith('片スジ') || cat === '生牌の字牌') return { level: 1, v, at, all, why: cat, text: `${cat}。残っていた${all}種のうち${at}番目で、候補の1つには見えた。決め手はなかった。` };
    return { level: 0, v, at, all, why: cat, text: `${cat}なので、安全寄りに見える牌。これは読めない。` };
  }
  // 切った牌が、手の中でどれくらい安全だったか。切れない牌(喰い替え)は選択肢に入れない
  // ok: いちばん安全な牌か、それとほぼ同じ牌を切った。tight: 安全な牌がなく、その中では安全なほうを切った(ほかに選びようがなかった)
  const NEAR_V = 2, SAFE_V = 1; // 放銃率(%)
  function choice(g, p, id) {
    const risk = risks(g, p), v = risk(kind(id)).v;
    if (g.pl[p].riichi) return { v, low: v, ok: true, tight: true };
    const ids = G.actions(g, p).filter(a => a.t === 'discard').map(a => a.id), low = Math.min(v, ...[...new Set(ids.map(kind))].map(k => risk(k).v)), ok = v < low + NEAR_V;
    return { v, low, ok, tight: ok && low >= SAFE_V };
  }
  return { choice, HABIT, clues, hindsight, yaku, waits, drill, progress, omen, risks, openHan, kname };
})();
if (typeof module !== 'undefined') module.exports = Read;
