// 点数計算の見える化: 和了の結果から、符の内訳、翻、基本点、支払いまでの式を順に作る。
// 点数そのものは rules.js が決める。ここでは同じ決まりで1つずつ足し直し、答えが合うことを確かめてから見せる
const Calc = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const { kind, count, isYao, kname, HONORS } = R, up = (n, to) => Math.ceil(n / to) * to;

  // 和了形の分け方ごとに、符を [名前, 牌, 符] で並べる
  function forms(w, seat, round) {
    const win = kind(w.id), conc = count([...w.hand, w.id]), tsumo = w.from === null, melds = w.melds, open = melds.some(m => m.type !== 'ankan'), out = [];
    for (const d of R.decompose(conc)) {
      if (d.sets.length + melds.length !== 4) continue;
      const places = d.pair === win ? [-1] : []; d.sets.forEach((s, i) => { if (s.t === 'kou' ? s.k === win : win < 27 && win >= s.k && win <= s.k + 2) places.push(i); });
      for (const at of places) {
        const l = [], kou = []; let wait = '';
        d.sets.forEach((s, i) => { if (s.t === 'kou') kou.push({ k: s.k, conc: tsumo || i !== at, kan: false }); });
        for (const m of melds) if (m.type !== 'chi') kou.push({ k: m.k, conc: m.type === 'ankan', kan: m.type !== 'pon' });
        for (const s of kou) l.push([`${isYao(s.k) ? '1・9・字牌の' : ''}${s.conc ? '暗' : '明'}${s.kan ? '槓' : '刻'}`, Array(s.kan ? 4 : 3).fill(s.k), 2 * (s.conc ? 2 : 1) * (isYao(s.k) ? 2 : 1) * (s.kan ? 4 : 1)]);
        if (at < 0) wait = '単騎待ち'; else if (d.sets[at].t === 'shun') { const o = win - d.sets[at].k, r = d.sets[at].k % 9; if (o === 1) wait = 'カンチャン待ち'; else if ((o === 2 && r === 0) || (o === 0 && r === 6)) wait = 'ペンチャン待ち'; }
        const head = (d.pair >= 31 ? 2 : 0) + (d.pair === 27 + seat ? 2 : 0) + (d.pair === 27 + round ? 2 : 0), pinfu = !open && !kou.length && !wait && !head;
        if (head) l.push([d.pair >= 31 ? '三元牌の頭' : head > 2 ? '場風と自風の頭' : d.pair === 27 + seat ? '自風の頭' : '場風の頭', [d.pair, d.pair], head]);
        if (wait) l.push([wait, [win], 2]);
        if (tsumo) { if (!pinfu) l.push(['ツモ', [], 2]); } else if (!open) l.push(['門前のロン', [], 10]);
        l.unshift(['基本の符', [], 20]); const sum = l.reduce((s, x) => s + x[2], 0); let fu = up(sum, 10), note = fu > sum ? '10符単位に切り上げ' : '';
        if (open && fu === 20) { fu = 30; note = '鳴いた手は、少なくても30符'; }
        out.push({ l, sum, fu, note, pinfu, anko: kou.filter(s => s.conc).length, toi: kou.length === 4 });
      }
    }
    return out;
  }

  // w: 結果の和了1件。o: { seat, round, dealer, honba, sticks }(sticks は、この人が受け取った供託の本数)
  // { fu: {l, sum, fu, note} か { fixed }, yaku, han, base: {text, value, limit}, pay: [[だれが, 式, 点]], extra: [[名前, 式, 点]], total, ok }
  function read(w, { seat, round, dealer, honba = 0, sticks = 0 }) {
    const r = w.r, tsumo = w.from === null, has = n => r.yaku.some(y => y[0] === n), yen = n => n.toLocaleString('ja-JP');
    let fu = null;
    if (!r.yakuman) {
      if (has('七対子')) fu = { fixed: '七対子は、いつでも25符', l: [], sum: 25, fu: 25, note: '' };
      else fu = forms(w, seat, round).filter(f => f.fu === r.fu && f.pinfu === has('平和')).sort((a, b) => (b.toi === has('対々和')) - (a.toi === has('対々和')) || ((b.anko === 3) === has('三暗刻')) - ((a.anko === 3) === has('三暗刻')))[0] || null;
    }
    const raw = r.yakuman ? 0 : r.fu * 2 ** (2 + r.han), cap = [[13, 8000, '数え役満'], [11, 6000, '三倍満'], [8, 4000, '倍満'], [6, 3000, '跳満'], [5, 2000, '満貫']].find(x => r.han >= x[0]);
    const base = r.yakuman ? { text: `役満は、基本点が${yen(8000)}点と決まっている${r.yakuman > 1 ? `。${r.yakuman}倍で${yen(8000 * r.yakuman)}点` : ''}`, value: 8000 * r.yakuman }
      : cap ? { text: `${r.han}翻は${cap[2]}。符に関係なく、基本点は${yen(cap[1])}点`, value: cap[1] }
        : raw >= 2000 ? { text: `${r.fu}符 × 2の${r.han + 2}乗 = ${yen(raw)}点。${raw > 2000 ? '2,000点を超えるので、満貫の2,000点' : 'ちょうど満貫の2,000点'}`, value: 2000 }
          : { text: `${r.fu}符 × 2の${r.han + 2}乗(翻数+2) = ${yen(raw)}点`, value: raw };
    const one = (who, m) => { const v = base.value * m, p = up(v, 100); return [who, `${yen(base.value)} × ${m}${p > v ? ` = ${yen(v)} → 100点単位に切り上げ` : ''}`, p]; };
    const pay = !tsumo ? [one(dealer ? '親のロンは6倍' : '子のロンは4倍', dealer ? 6 : 4)] : dealer ? [one('子が1人ずつ、2倍', 2)] : [one('親が2倍', 2), one('子が1人ずつ、1倍', 1)];
    const hand = !tsumo ? pay[0][2] : dealer ? pay[0][2] * 3 : pay[0][2] + pay[1][2] * 2, extra = [];
    if (honba) extra.push([`${honba}本場`, tsumo ? `3人から${100 * honba}点ずつ` : `300 × ${honba}`, 300 * honba]);
    if (sticks) extra.push(['供託のリーチ棒', `1,000 × ${sticks}`, 1000 * sticks]);
    return { fu, yaku: r.yaku, han: r.han, base, pay, hand, extra, total: hand + 300 * honba + 1000 * sticks, ok: hand === r.total && base.value === r.base && (!!r.yakuman || !!fu && r.yaku.reduce((s, y) => s + y[1], 0) === r.han), tsumo, dealer };
  }
  // ---- 和了の読み上げ。役を1つずつ、符と翻、最後に「倍満！」。[{ t: 画面の文字, sub, say: 読みがな, kind }] ----
  const KANA = { 立直: 'リーチ', ダブル立直: 'ダブリー', 一発: 'イッパツ', 門前清自摸和: 'メンゼンツモ', 平和: 'ピンフ', 断么九: 'タンヤオ', 一盃口: 'イーペーコー', 二盃口: 'リャンペーコー', '対々和': 'トイトイ', 三暗刻: 'サンアンコー', 三槓子: 'サンカンツ', 三色同順: 'サンショク', 三色同刻: 'サンショクドウコウ', 一気通貫: 'イッツウ', 混全帯么九: 'チャンタ', 純全帯么九: 'ジュンチャン', 混一色: 'ホンイツ', 清一色: 'チンイツ', 七対子: 'チートイツ', 小三元: 'ショウサンゲン', 混老頭: 'ホンロートー', 嶺上開花: 'リンシャンカイホウ', 槍槓: 'チャンカン', 海底摸月: 'ハイテイ', 河底撈魚: 'ホウテイ',
    国士無双: 'コクシムソウ', 四暗刻: 'スーアンコー', 大三元: 'ダイサンゲン', 字一色: 'ツーイーソー', 緑一色: 'リューイーソー', 清老頭: 'チンロートー', 小四喜: 'ショウスーシー', 大四喜: 'ダイスーシー', 四槓子: 'スーカンツ', 九蓮宝燈: 'チューレンポートー', 天和: 'テンホウ', 地和: 'チーホウ' };
  const TILE = { 東: 'トン', 南: 'ナン', 西: 'シャー', 北: 'ペー', 白: 'ハク', 發: 'ハツ', 中: 'チュン' }, LIMIT = { 満貫: 'マンガン', 跳満: 'ハネマン', 倍満: 'バイマン', 三倍満: 'サンバイマン', 数え役満: 'カゾエヤクマン', 役満: 'ヤクマン' };
  const TEN = ['', 'ジュウ', 'ニジュウ', 'サンジュウ', 'ヨンジュウ', 'ゴジュウ', 'ロクジュウ', 'ナナジュウ', 'ハチジュウ', 'キュウジュウ'], ONE = ['', 'イチ', 'ニ', 'サン', 'ヨン', 'ゴ', 'ロク', 'ナナ', 'ハチ', 'キュウ'], HAN = ['', 'イー', 'リャン', 'サン', 'スー', 'ゴ', 'ロク', 'ナナ', 'ハチ', 'キュウ'];
  const count2 = n => TEN[n / 10 | 0] + ONE[n % 10], hanKana = n => (n < 10 ? HAN[n] : count2(n)) + 'ハン', fuKana = n => n === 25 ? 'ニジュウゴフ' : (n >= 100 ? 'ヒャク' : '') + (n % 100 ? TEN[n % 100 / 10] : '').replace(/ウ$/, 'ッ') + (n === 100 ? 'フ' : 'プ');
  const yakuKana = n => { const m = /^(場風|自風|役牌) (.)$/.exec(n); return m ? (m[1] === '役牌' ? '' : m[1] === '場風' ? 'バカゼ、' : 'ジカゼ、') + TILE[m[2]] : KANA[n]; };
  function shout(r) {
    const dora = r.yakuman ? 0 : r.yaku.filter(y => /ドラ/.test(y[0])).reduce((s, y) => s + y[1], 0), l = r.yaku.filter(y => !/ドラ/.test(y[0])).map(y => ({ t: y[0], sub: r.yakuman ? '' : `${y[1]}翻`, say: yakuKana(y[0]) + (r.yakuman ? '！' : ''), kind: 'yk', ...(r.yakuman ? { big: true } : {}) })); // big: 役満の役。1つずつ、ゆっくり大きく言う
    if (dora) l.push({ t: `ドラ${dora}`, sub: `${dora}翻`, say: 'ドラ' + count2(dora), kind: 'yk' });
    if (!r.yakuman) l.push({ t: `${r.fu}符${r.han}翻`, sub: '', say: `${fuKana(r.fu)}、${hanKana(r.han)}`, kind: 'fh' });
    if (r.limit) l.push({ t: `${r.limit}！`, sub: '', say: (LIMIT[r.limit] || count2(r.yakuman) + 'バイヤクマン') + '！', kind: 'lim', ...(r.yakuman ? { big: true } : {}) });
    return l;
  }
  return { read, forms, shout, KANA };
})();
if (typeof module !== 'undefined') module.exports = Calc;
