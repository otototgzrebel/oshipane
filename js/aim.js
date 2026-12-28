// 手の方針: 伸ばすべき役と、順位・点差から見た狙う点数
const Aim = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const { kind, count, isYao, suit, kname, HONORS } = R;
  const only = (c, f) => c.map((n, k) => f(k) ? n : 0);

  // 役ごとに「その役でテンパイするまでの手数」を出す(和了形に足りない枚数 - 1)
  function yakuList(g, p) {
    const P = g.pl[p], c = count(P.hand), melds = P.melds, nm = melds.length, open = G.isOpen(P), out = [];
    const tiles = m => m.type === 'chi' ? [m.k, m.k + 1, m.k + 2] : [m.k], fits = f => melds.every(m => tiles(m).every(f));
    const put = (name, han, sh, use) => { if (sh >= 0 && sh < 8) out.push({ name, han, sh, off: use ? [...new Set(P.hand.map(kind))].filter(k => !use(k)) : [] }); };
    const now = Math.max(0, R.shanten(c, nm));
    if (!open) put('立直', 1, now);
    const simple = k => !isYao(k);
    if (fits(simple)) put('断么九', 1, R.shantenNormal(only(c, simple), nm), simple);
    for (let k = 27; k < 34; k++) {
      const n = c[k], seat = k === 27 + G.seatWind(g, p), round = k === 27 + G.roundWind(g);
      if (k < 31 && !seat && !round) continue;
      const han = k >= 31 ? 1 : seat + round, done = melds.some(m => m.type !== 'chi' && m.k === k);
      if (done) out.push({ name: '役牌 ' + HONORS[k - 27], han, sh: now, off: [], done: true });
      else if (n >= 2 && nm < 4) { const rest = c.slice(); rest[k] = 0; put('役牌 ' + HONORS[k - 27], han, Math.max(0, 3 - n) + R.shantenNormal(rest, nm + 1)); if (n >= 3) out.at(-1).done = true; }
    }
    for (let s = 0; s < 3; s++) {
      const hon = k => k >= 27 || suit(k) === s, chin = k => k < 27 && suit(k) === s, nm2 = '萬筒索'[s];
      if (fits(hon)) put(`混一色(${nm2})`, open ? 2 : 3, R.shantenNormal(only(c, hon), nm), hon);
      if (fits(chin)) put(`清一色(${nm2})`, open ? 5 : 6, R.shantenNormal(only(c, chin), nm), chin);
    }
    // 決まった3つの順子が要る役。残りの枠は1面子と雀頭
    const runs = (name, han, ks) => {
      const need = ks.slice(); let free = 1;
      for (const m of melds) { const i = m.type === 'chi' ? need.indexOf(m.k) : -1; if (i >= 0) need.splice(i, 1); else free--; }
      if (free < 0) return;
      const rest = c.slice(), use = new Set(); let miss = 0;
      for (const k of need) for (const t of [k, k + 1, k + 2]) { use.add(t); if (rest[t]) rest[t]--; else miss++; }
      put(name, han, miss + R.shantenNormal(rest, 4 - free));
    };
    let best = null;
    const mark = (name, han, ks) => { const n = out.length; runs(name, han, ks); if (out.length > n) { const o = out.pop(); if (!best || o.sh < best.sh) best = o; } };
    for (let r = 0; r < 7; r++) mark(`三色同順(${r + 1}${r + 2}${r + 3})`, open ? 1 : 2, [r, r + 9, r + 18]);
    if (best) out.push(best); best = null;
    for (let s = 0; s < 3; s++) mark(`一気通貫(${'萬筒索'[s]})`, open ? 1 : 2, [s * 9, s * 9 + 3, s * 9 + 6]);
    if (best) out.push(best);
    if (!melds.some(m => m.type === 'chi')) {
      let k3 = nm, k2 = 0; for (const n of c) if (n >= 3) k3++; else if (n === 2) k2++;
      k3 = Math.min(4, k3); put('対々和', 2, 8 - 2 * k3 - Math.min(Math.max(0, k2 - 1), 4 - k3) - (k2 ? 1 : 0));
    }
    if (!nm) { put('七対子', 2, R.shantenChiitoi(c)); put('国士無双', 13, R.shantenKokushi(c), isYao); }
    return { now, out };
  }

  // 伸ばす候補。遠回りになる手数と残り巡目から、見込みのあるものだけを残す
  function yaku(g, p) {
    const { now, out } = yakuList(g, p), left = Math.floor(G.left(g) / 4);
    const worth = o => o.han >= 5 ? 2.2 : 1;
    const list = out.map(o => ({ ...o, extra: Math.max(0, o.sh - now) }))
      .filter(o => o.done || (o.extra <= (o.han >= 5 ? 2 : 1) && o.sh * 3 <= left + 1 && !(o.name === '国士無双' && o.sh > 3)))
      .map(o => ({ ...o, score: Math.min(o.han, 6) * worth(o) * 0.33 ** o.extra * (o.done ? 3 : 1) }))
      .filter(o => o.score >= 0.3).sort((a, b) => b.score - a.score);
    // 同じ色の混一色と清一色は、近いほうだけ
    const seen = new Set();
    return { now, list: list.filter(o => { const m = o.name.match(/一色\((.)\)/); if (!m) return true; if (seen.has(m[1])) return false; seen.add(m[1]); return true; }).slice(0, 3) };
  }

  // ---- 狙う点数 ----
  const RON = [[1, 30], [1, 40], [2, 30], [2, 40], [3, 30], [3, 40], [4, 30], [5, 30], [6, 30], [8, 30], [11, 30], [13, 30]];
  const hanName = h => h >= 13 ? '役満' : h >= 11 ? '三倍満' : h >= 8 ? '倍満' : h >= 6 ? '跳満' : h === 5 ? '満貫' : h + '翻';
  // q を抜くのに要るいちばん安い和了。from: 'other' 他家から, 'direct' 直撃, 'tsumo'
  function needFor(g, p, q, how) {
    const d = G.dealer(g), order = x => (x - g.first + 4) % 4;
    for (const [han, fu] of RON) {
      const r = R.points(han, fu, p === d, how === 'tsumo'), h = g.honba;
      let me = g.scores[p] + g.sticks * 1000, you = g.scores[q];
      if (how === 'tsumo') { const pay = x => (x === d ? r.fromDealer : r.fromChild) + h * 100; for (let x = 0; x < 4; x++) if (x !== p) me += pay(x); you -= pay(q); }
      else { me += r.total + h * 300; if (how === 'direct') you -= r.total + h * 300; }
      if (me > you || (me === you && order(p) < order(q))) return { han, fu, text: how === 'tsumo' ? (p === d ? `${r.fromChild}オール` : `${r.fromChild}・${r.fromDealer}`) : `${r.total}点` };
    }
    return null;
  }
  // 実際にありうる点数を、安い順に並べたもの(1〜4翻は50符まで。60符以上はめったにないので除く)
  const paysOf = {};
  function pays(oya, tsumo) {
    return paysOf[[oya, tsumo]] ||= [...[1, 2, 3, 4].flatMap(han => [30, 40, 25, 20, 50].filter(fu => fu >= 30 || (fu === 20 ? tsumo && han > 1 : han > (tsumo ? 2 : 1))).map(fu => [han, fu])), [5, 30], [6, 30], [8, 30], [11, 30], [13, 30]]
      .map(([han, fu]) => ({ han, fu, ...R.points(han, fu, oya, tsumo) })).sort((a, b) => a.total - b.total).filter((x, i, l) => !i || x.total > l[i - 1].total);
  }
  // p が和了ったあとの持ち点。how: 'tsumo'、'other'(ほかの人からロン。だれの点も減らさずに見る)、番号(その人からロン)。本場と供託も入れる
  function won(g, p, r, how) {
    const s = g.scores.slice(), d = G.dealer(g), h = g.honba; s[p] += g.sticks * 1000;
    if (how === 'tsumo') { for (let x = 0; x < 4; x++) if (x !== p) { const pay = (x === d ? r.fromDealer : r.fromChild) + h * 100; s[x] -= pay; s[p] += pay; } }
    else { s[p] += r.total + h * 300; if (how !== 'other') s[how] -= r.total + h * 300; }
    return s;
  }
  // 条件 ok(和了ったあとの持ち点) を満たす、いちばん安い和了。gain は自分が増える点、loss は q が減る点
  function least(g, p, q, how, ok) {
    const oya = p === G.dealer(g);
    for (const r of pays(oya, how === 'tsumo')) {
      const s = won(g, p, r, how); if (!ok(s)) continue;
      return { ...r, gain: s[p] - g.scores[p], loss: g.scores[q] - s[q], text: how !== 'tsumo' ? `${r.total}点` : oya ? `${r.fromChild}オール` : `${r.fromChild}・${r.fromDealer}` };
    }
    return null;
  }
  // rank 位(いまは q がいる)になるのに要る和了。直撃、ツモ、ほかの人からのロン
  function climb(g, p, q, rank) {
    const ok = s => G.ranking({ ...g, scores: s }).indexOf(p) < rank;
    return { direct: least(g, p, q, q, ok), tsumo: least(g, p, q, 'tsumo', ok), other: least(g, p, q, 'other', ok) };
  }
  // 下の人 p に、q が抜かれる和了
  function passed(g, p, q) {
    const ok = s => { const l = G.ranking({ ...g, scores: s }); return l.indexOf(p) < l.indexOf(q); };
    return { direct: least(g, p, q, q, ok), tsumo: least(g, p, q, 'tsumo', ok), other: least(g, p, q, 'other', ok) };
  }
  // 30000点に届くのに要るいちばん安い和了
  function reachFor(g, p, tsumo) {
    const d = G.dealer(g);
    for (const [han, fu] of RON) { const r = R.points(han, fu, p === d, tsumo); if (g.scores[p] + g.sticks * 1000 + r.total + g.honba * 300 >= G.GOAL) return { han, fu, text: !tsumo ? `${r.total}点` : p === d ? `${r.fromChild}オール` : `${r.fromChild}・${r.fromDealer}` }; }
    return null;
  }
  function target(g, p) {
    const rk = G.ranking(g), me = rk.indexOf(p), last = g.hand >= g.length - 1, top = rk[0], oya = p === G.dealer(g), s = g.scores, rest = g.length - 1 - g.hand;
    const have = C.roughHan(g, p);
    let han, title, text;
    const f = x => x ? `${x.text}(${hanName(x.han)}${x.han < 5 ? x.fu + '符' : ''})` : '届かず', short = G.GOAL - s[p];
    if (last && g.ext && !G.finalHand(g) && s[top] < G.GOAL && (G.extra(g) || me === 0)) {
      const t = reachFor(g, p, true), o = reachFor(g, p, false); han = Math.min(t?.han ?? 13, o?.han ?? 13);
      title = `30000点まであと${short}点。${han > 1 ? hanName(han) + '以上' : '和了れば届く'}`;
      text = `${G.extra(g) ? `${G.stage(g)}です。先に30000点に届いた人が出た局で終わるので、届けば1位で終われます。` : `オーラスのトップ目ですが、30000点に届く人がいなければ${G.extName(g)}になります。届く和了なら、ここで終われます。`}要るのは、ツモなら${f(t)}、ロンなら${f(o)}です。${G.extra(g) ? '届かない安い和了でも、相手の番を減らせます。' : ''}`;
    } else if (last) {
      if (me === 0) { han = 1; title = '点数より、早く和了る'; text = `${G.extra(g) ? '延長の最終局' : 'オーラス'}のトップ目です。${rk[1] !== undefined ? `2位と${s[p] - s[rk[1]]}点差。` : ''}安くても和了れば終わりです。放銃だけは避けます。`; }
      else {
        const up = rk.slice(0, me).map((q, i) => ({ rank: i + 1, q, o: needFor(g, p, q, 'other'), d: needFor(g, p, q, 'direct'), t: needFor(g, p, q, 'tsumo') }));
        const pick = up.find(u => u.t && u.t.han <= 5) || up.at(-1), c = climb(g, p, pick.q, pick.rank);
        han = pick.t?.han ?? 13;
        title = `${pick.rank}位を狙うなら ${hanName(han)}以上`;
        text = `${pick.rank}位の${g.names[pick.q]}と${s[pick.q] - s[p]}点差。逆転に要るのは、ツモなら${f(c.tsumo)}、直撃なら${f(c.direct)}、ほかの人からのロンなら${f(c.other)}です。`;
        if (oya) text += '親なので、足りなくても和了かテンパイで連荘できます。';
        if (g.ext && !G.finalHand(g) && s[top] < G.GOAL) text += `誰も30000点に届かなければ${G.extName(g)}になり、まだ続きます。`;
      }
    } else if (me === 0 && s[p] - s[rk[1]] >= 8000) { han = 1; title = '安くてよいので局を進める'; text = `2位に${s[p] - s[rk[1]]}点差のトップ目です。1〜2翻で十分。高い手を追って放銃するのがいちばんの損です。`; }
    else if (s[top] - s[p] >= 8000 * (rest + 1) * 0.75 && me > 0) { han = 5; title = '満貫以上を狙う'; text = `トップと${s[top] - s[p]}点差で、残りは最短${rest + 1}局。1局あたり約${Math.ceil((s[top] - s[p]) / (rest + 1) / 100) * 100}点詰める必要があります。`; }
    else if (oya) { han = 2; title = '親番。まず和了る'; text = '親は点数が1.5倍で、和了れば続けられます。3翻(5800点)が見えればなお良く、遠ければ速さを優先します。'; }
    else { han = 3; title = '3翻(3900点)を目安に'; text = 'まだ点差は小さい場面です。1〜2翻なら早い和了、3翻以上が見えるならリーチで満貫まで伸ばします。'; }
    const gap = han - have;
    text += gap > 0 ? ` 今の手は約${have}翻なので、あと${gap}翻ほしいところです。` : ` 今の手は約${have}翻で、足りています。`;
    return { han, have, title, text };
  }
  return { yaku, yakuList, target, needFor, reachFor, climb, passed, pays, won };
})();
if (typeof module !== 'undefined') module.exports = Aim;
