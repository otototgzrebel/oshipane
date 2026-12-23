// 「ちょっとまて！」のセリフと、放銃したときの煽り・復習カードの中身。
// 数字はすべてその場の計算結果。条件に合わないセリフは出さない
const Nag = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const D = typeof Read !== 'undefined' ? Read : require('./read.js');
  const A = typeof Aim !== 'undefined' ? Aim : require('./aim.js');
  const { kind, suit, kname } = R;
  const RED = 8; // この放銃率(%)から赤い印と「大きなミス」にする

  // その牌を切ったときに何が起きるか。セリフと数値タグの材料
  function facts(g, r, id, riichi) {
    const k = kind(id), m = r.list.find(o => o.k === k), b = r.best, risk = D.risks(g, 0), x = risk(k), rk = G.ranking(g), me = rk.indexOf(0);
    const hand = R.count(g.pl[0].hand), has = i => i >= 0 && i < 27 && suit(i) === suit(k) && hand[i] > 0;
    // 両面の片方を切ろうとしているか(完成した順子の一部は除く)
    const pair = k < 27 && hand[k] === 1 && !(has(k - 1) && has(k + 1)) && !(has(k + 1) && has(k + 2)) && !(has(k - 1) && has(k - 2)) && [k - 1, k].some(lo => has(lo) && has(lo + 1) && lo % 9 >= 1 && lo % 9 <= 6);
    return {
      k, m, b, riichi, v: x.v, who: x.by[0]?.v >= 1 ? x.by[0].q : null, why: x.by[0]?.why || '', bestV: risk(b.k).v,
      back: m.sh > b.sh, from: b.total, to: m.total, cut: m.sh === b.sh && b.total ? 1 - m.total / b.total : 0, ryanmen: pair,
      aim: r.aims?.[0]?.label, safe: g.pl[0].hand.filter(i => risk(kind(i)).v < 1).length, me, last: g.hand >= g.length - 1, gapDown: me < 3 ? g.scores[0] - g.scores[rk[3]] : 0,
    };
  }
  // 大きなミスか: 赤ランプの牌、有効牌が3割以上減る、テンパイから遠ざかる、赤い5
  const big = (f, type) => f.v >= RED && (type === 'fold' || type === 'risk') || f.cut >= 0.3 || type === 'back' || type === 'red' || type === 'yaku';

  // 当てはまるセリフを、場面に特化した順に並べる。shown は個性を見せる設定のときだけ渡す
  function lines(g, f, type, names, shown = {}, sec = 0) {
    const out = [], add = (key, text) => out.push({ key, text }), pct = Math.round(f.v), foe = f.who === null ? null : names[f.who];
    if (type === 'fold' || type === 'risk') {
      if (foe && f.last && f.v >= RED && f.me === 0) add('top', `${G.stage(g)}のトップ目だぞ。推しを沈めないのが最優先だ。放銃率${pct}%の押しの意味を説明できるか？`);
      if (foe && f.last && f.v >= RED && (f.me === 1 || f.me === 2) && f.gapDown <= 8000) add('avoid', `今はトップ目より「推しのラス回避」が優先だ。放銃率${pct}%の押しの意味を説明できるか？`);
      if (foe && f.riichi) add('stick', `推定放銃率${pct}%。リー棒を出す前に、${f.why.startsWith('スジ') ? 'そのスジ' : 'その牌'}が本当に通るか河を見直せ。`);
      if (foe && shown[f.who] === 'novice' && f.safe) add('novice', `${foe}は「セオリー無視の素人」。定石は当てにならない――安牌優先で凌げ。`);
      if (foe && shown[f.who] === 'big') add('big', `${foe}は高い手で突っ張るタイプだ。放銃率${pct}%の牌を渡したら、安くは済まないぞ。`);
      const dora = foe ? D.openHan(g, f.who).dora : 0;
      if (dora >= 2) add('dora2', `${foe}はドラを${dora}枚さらしている。打点読みが甘いと、一発で最下位に沈むぞ。`);
      if (sec >= 20) add('long', 'そこまで考えたなら、あと一息だ。河と残り枚数を見直して、危険牌のリストを整理しろ。');
      if (f.safe) add('safe', `手元に安牌が${f.safe}枚ある。いま無理に押すと、順位ごと持っていかれるぞ。`);
      if (foe) add('risk', `推定放銃率${pct}%。${foe}の河をもう一度見ろ。それを切る理由を、口に出して言えるか？`);
      add('soft', 'もっと通りやすい牌がある。推しを最下位に沈めたくなければ、安全な順に並べてみろ。');
    } else if (type === 'back') {
      if (f.ryanmen) add('ryanmen', `そこはリャンメンを払う場面じゃない。${C.shName(f.b.sh)}から${C.shName(f.m.sh)}に戻ってまで、目先の役を拾うな。`);
      add('back', `それを切ると${C.shName(f.m.sh)}に後退する。推しを勝たせたいなら、まず牌理を数えろ。`);
      add('back2', '自分で組んだ形を、自分で壊すな。遠回りせずに切れる牌が、ほかにある。');
    } else if (type === 'narrow') {
      if (f.ryanmen) add('ryanmen2', `そこはリャンメンを払う場面じゃない。受け入れを${f.from}枚から${f.to}枚に減らしてまで、目先の役を拾うな。`);
      add('narrow', `そこを切ると受け入れが${f.from}枚→${f.to}枚に${f.cut >= 0.4 ? '激減する' : '減る'}。推しを勝たせたいなら、まず牌理を数えろ。`);
      add('narrow2', `その一打で、有効牌を${f.from - f.to}枚も捨てることになる。ザコ雀士の指は、たいてい数える前に動く。`);
    } else if (type === 'yaku') { if (f.aim) add('yaku', `それを切ったら${f.aim}はどうする。役のない手を育てても、推しは勝てないぞ。`); add('yaku2', '枚数だけ見るな。何の役で和了るつもりだ？'); }
    else if (type === 'dora') add('dora', 'ドラを手放すのはまだ早い。打点がなければ、推しの順位は上がらないぞ。');
    else if (type === 'red') add('red', 'それは赤い5だ。同じ5を切るなら、赤くないほうからにしろ。');
    else add('shape', f.m.wait && f.b.wait > f.m.wait ? `枚数だけ見て満足するな。テンパイしたときの待ちが、平均${f.b.wait}枚から${f.m.wait}枚に痩せるぞ。` : '枚数だけ見て満足するな。テンパイしたときの待ちまで想像しろ。');
    return out;
  }
  // 同じセリフが続かないように、最近出したものは後回しにする
  function pick(list, recent) { return list.find(l => !recent.includes(l.key)) || list[0]; }

  // セリフの横に置く数値タグ
  function tags(f) {
    const t = [];
    if (f.who !== null) t.push({ text: `放銃率 ${Math.round(f.v)}%`, hot: f.v >= RED });
    if (f.back) t.push({ text: `${C.shName(f.b.sh)} → ${C.shName(f.m.sh)}`, hot: true });
    else if (f.to < f.from) t.push({ text: `受け入れ −${f.from - f.to}枚`, hot: f.cut >= 0.3 });
    if (f.m.dora > f.b.dora) t.push({ text: `ドラ −${f.m.dora}`, hot: false });
    return t;
  }

  // ---- 放銃したとき ----
  // x: 最後の打牌の直前の局面、id: 切った牌、q: 和了った相手、fell: 順位が下がったか、warned: 警告を無視したか
  function autopsy(x, id, q, warned, fell) {
    const f = x.pl[0].riichi ? null : (typeof Bark !== 'undefined' ? Bark : C).analyze(x, 0), risk = D.risks(x, 0), v = risk(kind(id)), mine = v.by.find(b => b.q === q), p = Math.round(v.v);
    const free = D.choice(x, 0, id), tight = !x.pl[0].riichi && free.tight; let taunt;
    if (x.pl[0].riichi) taunt = 'リーチ後の放銃だ。もう手は止められない。問うべきは、リー棒を出したあの瞬間の判断だ。';
    else if (tight && v.v >= 3) taunt = `放銃率は${p}%。だが、これより安全と言える牌は手の中になかった。責めるのはこの一打じゃない。安全な牌を残せなかった、その前の打牌だ。`;
    else if (warned && v.v >= RED) taunt = `だから言っただろ。放銃率${p}%の赤ランプを踏み抜いて、推しの${fell ? '順位' : '点棒'}まで道連れにしたな。`;
    else if (warned) taunt = `だから言っただろ。止めた牌がそのまま刺さった。推しの${fell ? '順位' : '点棒'}に謝っておけ。`;
    else if (v.v >= RED) taunt = `放銃率${p}%。危ないのは見えていたはずだ。押すと決めたなら、見合う手だったかを確かめろ。`;
    else if (v.v >= 3) taunt = `放銃率は約${p}%だった。油断した一枚が、推しの${fell ? '順位' : '点棒'}を削る。`;
    else taunt = `放銃率は${v.v < 1 ? '1%未満' : `約${p}%`}。これは事故だ。読みを責めずに、気持ちを切り替えろ。`;
    const o = f && f.list.find(a => a.k === kind(id)), safest = f && f.list.map(a => ({ k: a.k, id: a.id, v: risk(a.k).v, sh: a.sh })).sort((a, b) => a.v - b.v || a.sh - b.sh)[0];
    return { taunt, tight, v: v.v, why: mine?.why || v.by[0]?.why || '', guess: D.yaku(x, q).filter(y => y.pct >= 10).slice(0, 2), prog: D.progress(x, q), cut: o, best: f?.best, bestV: f && risk(f.best.k).v, safest, mode: f?.mode };
  }
  // 次の局の方針。点差を反映した一言
  function recover(g) {
    const n = g.result.next; if (g.result.over || !n) return null;
    const x = JSON.parse(JSON.stringify({ ...g, start: null, acts: null, book: null, log: null })); x.hand = n.hand; x.honba = n.honba;
    const rk = G.ranking(x), me = rk.indexOf(0);
    return { me: me + 1, gap: me ? x.scores[rk[me - 1]] - x.scores[0] : x.scores[0] - x.scores[rk[1]], title: A.target(x, 0).title };
  }
  return { RED, facts, big, lines, pick, tags, autopsy, recover, kname };
})();
if (typeof module !== 'undefined') module.exports = Nag;
