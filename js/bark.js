// 指導の声: いまやることを、ひとことで言い切る。言い切るのは計算が支える場面だけで、理由の数字を短く添える
const Bark = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const D = typeof Read !== 'undefined' ? Read : require('./read.js');
  const A = typeof Aim !== 'undefined' ? Aim : require('./aim.js');
  const T = typeof Route !== 'undefined' ? Route : require('./route.js');
  const F = typeof Phase !== 'undefined' ? Phase : require('./phase.js');
  const { kind, kname } = R;
  const FAR = 3, LATE = 13; // 誰も攻めていなくても、この手数とこの巡目から先は和了を追わない(tools/guard.js で確かめた)

  // あなたへの助言に使う分析。CPUの判断(Coach.analyze)に、終盤で遠い手なら守る、役に向かう一打を選ぶ、を足す
  function analyze(g, p = 0) {
    const r = T.refine(g, p, guard(g, p, C.analyze(g, p))); r.around = T.around(g, p, r); r.aim = T.follow(g, r); return r;
  }
  function guard(g, p, r) {
    const t = F.turnOf(g, p);
    if (r.threats.length || t < LATE || r.now < FAR) return r;
    const risk = D.risks(g, p);
    for (const o of r.list) { const x = risk(o.k); o.danger = Math.round(x.v * 10) / 10; o.why = x.by[0]?.v >= 0.05 ? x.by[0].why : '誰にも当たりにくい牌'; }
    r.best = r.list.reduce((a, b) => b.danger < a.danger - 0.05 ? b : a);
    r.mode = 'fold'; r.riichi = false; r.guard = true;
    return r;
  }
  // 鳴くか、和了るか。順位の見込みが下がる安い和了は見送りをすすめる
  function call(g, p = 0) {
    const r = C.callAdvice(g, p);
    if (r.a.t !== 'ron') {
      const a = T.call(g, p, r.a); if (a === r.a) return r;
      if (C.threats(g, p).length) { const f = T.dare(g, p); return { a, brave: f, why: `${T.label(f.x.name)}が${f.x.sh ? `あと${f.x.sh}手` : 'テンパイ'}になります。攻められていても、約${Math.round(f.x.pt / 100) * 100}点なら見合います。` }; }
      const w = T.weigh(g, p), x = T.aims(w.best.rs)[0];
      return a.t === 'pass' ? { a, why: `鳴いても${x ? `${x.label}で約${x.pt}点` : '役が残りません'}。門前のまま進めるほうが、和了の見込みと点数の掛け算で上です。` } : { a, why: `${x.label}で約${x.pt}点が見え、${x.sh ? `あと${x.sh}手` : 'テンパイ'}になります。` };
    }
    const s = G.score(g, p, [...g.pl[p].hand, g.react.id], g.react.id, false, { chankan: g.react.chankan, rinshan: false, first: false });
    return s && C.cheap(g, p, s) ? { a: { t: 'pass' }, cheap: s.total, why: C.endRank(g, p, g.react.id, g.react.from) } : r;
  }
  // ツモで和了れるとき、見送ったほうがよい安さなら点数を返す
  function cheapTsumo(g, p = 0) { const s = G.score(g, p, g.pl[p].hand, g.drawn, true); return s && C.cheap(g, p, s) ? s.total : 0; }

  const explain = (g, r) => { const s = basic(g, r); return r.around ? s.replace('無理をせず降りる場面です。', '安全な牌だけを切りながら、手を残す場面です。') : s; };
  const basic = (g, r) => r.guard ? `${C.shName(r.now)}で、あなたの番は残り約${Math.floor(G.left(g) / 4)}回です。手を崩してよいので、${kname(r.best.k)}のような通りやすい牌から切ります(放銃率の目安 約${r.best.danger}%)。` : r.held && r.mode === 'fold' ? C.explain(g, r).replace('で、いちばん安全です(', `です。いちばん安全な${kname(r.held.k)}との差が小さいので、手を崩さずに切れます(`) : (r.held && r.mode === 'push' ? `いちばん安全なのは${kname(r.held.k)}ですが、差は${Math.max(0.1, Math.round((r.best.danger - r.held.danger) * 10) / 10)}%です。テンパイを崩すほどではありません。` : '') + T.reason(g, r) + C.explain(g, r);

  const pct = v => v < 0.01 ? '1%未満' : `約${Math.round(v * 100)}%`;
  // 上との差。「トップと20400点差」
  const gap = g => { const rk = G.ranking(g), me = rk.indexOf(0); return me ? `トップと${g.scores[rk[0]] - g.scores[0]}点差` : `2位と${g.scores[0] - g.scores[rk[1]]}点差`; };
  // {key, text: 言い切り, why: 理由の数字}。言うことがなければ null
  const say = (key, text, why) => ({ key, text, why });
  const passWin = (g, n, end) => say('cheapwin', `${n}点で和了るな！`, `${gap(g)}。${end}見送って高い手を待つほうが、順位の見込みは上です。`);

  // 暗槓。新しいドラは全員に増えるので、場面で損得が変わる。
  // 数字は、槓した場合としない場合を同じ山で打ち比べた、最終順位込みの差(pt)の平均(tools/kan.js)。差がはっきりした場面だけ言い切る
  const KAN = { mine: 2.7, far: 0.8, lead: 1.6, top: 1.7, last: 3.1, chase: 1.5, even: 1.2 };
  function kan(g) {
    const a = G.actions(g, 0).find(x => x.t === 'ankan'), P = g.pl[0]; if (!a) return null;
    if (g.drawn !== null && P.river.length && kind(g.drawn) !== a.k) return null; // 見送ったあとの番では、もう言わない
    const th = C.threats(g, 0), ri = th.some(x => x.riichi), sh = Math.max(0, R.shanten(R.count(P.hand), P.melds.length)), rk = G.ranking(g), me = rk.indexOf(0), last = g.hand >= g.length - 1, back = g.scores[rk[0]] - g.scores[0], lead = g.scores[0] - g.scores[rk[1]];
    const no = (key, why) => say('nokan', 'カンするな。やめろ！', `${why}打ち比べでは平均${KAN[key]}pt損。`), go = (key, why) => say('kan', 'カンしろ！', `${why}打ち比べでは平均${KAN[key]}pt得。`);
    if (P.riichi) return last && me === 0 ? null : go('mine', 'リーチ中。増えたドラと裏ドラが自分の打点になる。');
    if (me === 0 && lead >= 15000 && th.length) return no('lead', `2位に${lead}点差。増えたドラは、攻めている相手の逆転の種になる。`);
    if (last && me === 0) return lead < 15000 ? no('top', `${G.stage(g)}で2位と${lead}点差。増えたドラは逆転の種になる。`) : null;
    if (ri && sh >= 2) return no('far', `リーチを受けて${C.shName(sh)}。増えたドラは相手の打点になる。`);
    if (!th.length && C.kanAdvice(g, 0, a)) {
      if (me > 0 && back >= 15000) return go(last ? 'last' : 'chase', `トップと${back}点差。打点を上げる場面だ。`);
      if (g.hand === 0 && Math.max(...g.scores) - Math.min(...g.scores) < 8000) return go('even', 'まだ誰も攻めていない。ドラと符が増える。');
    }
    return null;
  }

  function discard(g, r) {
    const t = F.turnOf(g), late = t >= LATE, sh = Math.max(0, r.now), b = r.best, top = r.list[0], me = G.ranking(g).indexOf(0), last = g.hand >= g.length - 1;
    if (G.actions(g, 0).some(a => a.t === 'tsumo')) { const n = cheapTsumo(g); return n ? passWin(g, n, C.endRank(g, 0, g.drawn, null)) : null; }
    const k = kan(g); if (k) return k;
    // 順位と点差から、必ずすること
    if (r.duty) {
      const d = r.duty, at = G.stage(g), n = sh ? `あと${sh}手` : 'テンパイ', gain = `打ち比べでは、押すほうが平均${d.pt}pt得。`;
      if (r.mode === 'fold') return say('dutyfold', 'トップだ。勝負するな、降りろ！', `${at}で2位と${d.lead}点差。${n}から押すと、打ち比べでは平均${d.pt}pt損。${kname(b.k)}なら${b.danger < 1 ? 'ほぼ通る' : `放銃率は約${Math.round(b.danger)}%`}。`);
      if (!d.me) return say('dutytop', 'トップを守りきれ。押せ！', `${at}で2位と${d.lead}点差のテンパイ。${gain}`);
      return d.me === 3 ? say('duty4', '4着だ。降りるな、押せ！', `${at}の4着に、失う順位はない。${d.up ? `${n}で、和了れば順位が上がる。` : `いま${n}。`}${gain}`) : say('duty' + (d.me + 1), d.up ? '和了れば順位が上がる。押せ！' : 'テンパイだ。降りるな、押せ！', `${at}の${d.me + 1}着で、上と${d.gap}点差。${n}。${gain}`);
    }
    if (r.brave) { const x = r.brave.x, big = x.pt >= 32000; return say(big ? 'yakuman' : 'bigpush', big ? '役満だ。突っ張れ！' : '高い手だ。引くな、押せ！', `${T.label(x.name)}まであと${x.sh}手、約${Math.round(x.pt / 100) * 100}点。和了の見込みは${pct(r.brave.win)}、放銃率は${b.danger < 1 ? '1%未満' : `約${Math.round(b.danger)}%`}。見合う勝負だ。`); }
    if (r.around) return say('around' + sh, '回し打ちだ。安全に手を残せ！', `${t}巡目で${C.shName(sh)}、まだ間に合う。${kname(b.k)}なら${b.danger < 1 ? 'ほぼ通る' : `放銃率は約${Math.round(b.danger)}%`}。安全な牌がなくなったら降りろ。打ち比べでは、ベタオリより平均${r.around.gain}点得。`);
    if (r.mode === 'fold') {
      const o = F.odds(t, sh, r.threats.some(x => x.riichi)), win = o ? pct(o.win / 100) : top.win !== undefined ? pct(top.win) : '', safe = b.danger < 1 ? 'ほぼ通る' : `放銃率は約${Math.round(b.danger)}%`;
      const why = `${t}巡目で${C.shName(sh)}${win ? `、和了の見込みは${win}` : ''}${sh >= 2 ? '' : 'で、損に見合わない'}。${kname(b.k)}なら${safe}。`;
      if (sh >= 2 && late) return say('beta', 'あがりを目指すな。ベタオリだ！', why);
      if (sh >= 2) return say('fold', '降りろ！その手で戦うな。', why);
      return say('fold1', sh ? 'あと1手でも、ここは引け！' : 'テンパイでも、ここは引け！', why);
    }
    if (r.mode === 'push' && r.held) return say('hold', 'テンパイは崩すな！', `${kname(b.k)}の放銃率は${b.danger < 1 ? '1%未満' : `約${Math.round(b.danger)}%`}。いちばん安全な${kname(r.held.k)}と差が小さい。崩すと、打ち比べでは平均約700点損。`);
    if (r.mode === 'push') return b.danger >= 3 && sh <= 1 ? say('push', '引くな。押せ！', `和了の見込みは${pct(b.win)}、放銃率は約${Math.round(b.danger)}%。見合う勝負だ。`) : null;
    if (b.sh === 0 && b.noYaku) return say('noyaku', '役がない。それでは和了れないぞ！', '鳴いた手は、役がなければテンパイしても和了できません。');
    // いまの手のまま和了ったら、順位の見込みがどう動くか
    const have = C.roughHan(g, 0), pts = b.sh === 0 ? b.points : R.points(Math.max(1, have), 30, G.dealer(g) === 0, false).total;
    if (me > 0 && sh <= 2 && g.scores[G.ranking(g)[0]] - g.scores[0] >= 8000 && pts && pts <= 2600 && G.dealer(g) !== 0 && C.worth(g, 0).win(pts) < -300) return say('cheap', `${pts}点で和了ろうとするな！`, `${gap(g)}。${pts}点ほどの和了では、順位の見込みが下がる。`);
    if (r.riichi) return say('riichi', 'リーチだ。迷うな！', `待ちは${b.total}枚、ロンで平均${b.points}点。`);
    if (last && me === 0 && A.target(g, 0).han === 1) return say('top', '点数はいらない。早く和了れ！', `${gap(g)}のトップ目。安くても和了れば終わりです。`);
    if (b.sh === 0 && b.furiten) return say('furiten', 'フリテンだ。ロンはできないぞ！', '自分で切った牌が待ちに入っています。');
    if (!r.aim && G.isOpen(g.pl[0])) return say('noyaku', '役がない。それでは和了れないぞ！', '鳴いた手は、役がなければテンパイしても和了できません。');
    if (r.aim?.fresh) {
      const x = r.aim, n = x.sh ? `あと${x.sh}手` : 'テンパイ', d = x.drawn;
      return x.from ? say('aim' + x.key, `狙いを${x.label}に変えろ！`, `${d === undefined ? '' : `${kname(d)}を引いて、`}${x.label}まで${n}。約${x.pt}点が見える。`) : say('aim' + x.key, x.key === 'riichi' ? '鳴かずにリーチを狙え！' : `${x.label}を狙え！`, `${x.done ? '役は確定。' : ''}テンパイまで${n === 'テンパイ' ? '0手' : n}で、約${x.pt}点が見える。${x.key === 'riichi' && r.aims[1] ? `${r.aims[1].label}も候補。` : ''}`);
    }
    if (r.turned) return say('yaku', r.turned.routes.length ? r.aim?.key === 'riichi' ? '枚数より打点だ！' : '枚数より役だ！' : '役を捨てるな！', T.reason(g, r));
    if (t >= 7 && sh >= 3) { const o = F.odds(t, sh, false); return o ? say('far', '遅れている。安全な牌を残せ！', `${t}巡目で${C.shName(sh)}。CPU同士の平均では、和了は${pct(o.win / 100)}、放銃は約${o.deal}%。`) : null; }
    if (t <= 6 && sh <= 1) return say('fast', '速い手だ。まっすぐ進め！', `${t}巡目で${C.shName(sh)}。手が進む牌は${b.total}枚。`);
    return null;
  }
  const react = (g, r) => r.cheap ? passWin(g, r.cheap, r.why) : r.a.t === 'ron' ? null : r.a.t === 'pass' ? say('nocall', '鳴くな！', r.why) : say('call', '鳴け！', r.why);
  const line = (g, r) => g.phase === 'discard' && g.turn === 0 && g.pl[0].riichi ? (G.actions(g, 0).some(a => a.t === 'tsumo') ? null : kan(g)) : !r ? null : g.phase === 'react' ? r.a && react(g, r) : r.list ? discard(g, r) : null;
  return { FAR, LATE, KAN, kan, analyze, call, cheapTsumo, explain, line };
})();
if (typeof module !== 'undefined') module.exports = Bark;
