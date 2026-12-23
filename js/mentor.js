// 指導役。最強雀士(master.js)の見込みで一打、鳴き、リーチを決め、その理由を言葉にできる形で返す。
// 見込みは最終ポイント(順位点込み)。理由を説明できない一打(守りでも役でもないのに手を戻す、鳴いて役がなくなる、など)は、見込みが上でもすすめない
const Mentor = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const D = typeof Read !== 'undefined' ? Read : require('./read.js');
  const T = typeof Route !== 'undefined' ? Route : require('./route.js');
  const F = typeof Phase !== 'undefined' ? Phase : require('./phase.js');
  const M = typeof Master !== 'undefined' ? Master : (require('./master-net.js'), require('./master.js'));
  const { kind, count, kname } = R;
  const set = {
    late: 13, far: 3,  // この巡目と手数から先は、誰も攻めていなくても守りをすすめる
    safer: 1.5,        // 手を戻してよいのは、放銃率がこの%以上下がるとき
    value: 1.5,        // または、役の値打ち(和了率×点数)がこの倍以上になるとき
    alarm: 4,          // 誰もリーチしていないときに守りで手を戻すのは、進める牌の放銃率がこの%以上のときだけ
    calm: 3,           // 切る牌の放銃率がこの%未満なら、押しではなく回し打ちとみる
    near: 3,           // 回し打ちと呼ぶのは、この手数以内のとき。それより遠ければ降り
    call: 0.15,        // 鳴くのに要る見込みの差(pt)
    tie: 0.1,          // 見込みの差がこのpt以内なら、手が進むほう、安全なほうを選ぶ
    miss: 0.5,         // 見込みがこのpt以上下がる一打を、見直したい打牌に数える
    plain: 1.2,        // 枚数や危険度に出ない差だけのときは、このpt以上から
  };
  const one = v => Math.round(v * 10) / 10, rate = v => v < 1 ? 'ほぼ通る' : `放銃率は約${Math.round(v)}%`;

  // 一打を選ぶ。best.pt と list[].pt が見込み(いまの点数のままを0とした増減)
  function analyze(g, p = 0) {
    const r = C.analyze(g, p), P = g.pl[p]; if (P.riichi || !r.list.length) return r;
    T.refine(g, p, { ...r }); // 役の道筋(routes)と値打ち(value)を付ける
    const risk = D.risks(g, p), open = G.isOpen(P), c = count(P.hand), t = F.turnOf(g, p), by = new Map(r.list.map(o => [o.k, o]));
    for (const o of r.list) { const x = risk(o.k); o.danger = one(x.v); o.why = x.by[0]?.v >= 0.05 ? x.by[0].why : r.threats.length ? o.why : '誰にも当たりにくい牌'; o.pt = -1e9; o.reach = false; }
    for (const x of M.options(g, p, undefined, true)) { const o = by.get(kind(x.a.id)), v = M.total(x.f); if (o && v > o.pt) { o.pt = v; o.reach = x.a.t === 'riichi'; } }
    const L = r.list.filter(o => o.pt > -1e8), low = Math.min(...L.map(o => o.sh)), live = o => T.alive(o, open), front = L.filter(o => o.sh === low), has = front.some(live);
    const ref = front.filter(o => !has || live(o)).reduce((a, b) => b.pt > a.pt ? b : a), near = Math.min(...front.map(o => o.danger)), top = Math.max(...front.map(o => o.value));
    // 両面を壊して孤立した牌を残す一打か(孤立した牌を切っても、受け入れと値打ちがほとんど同じとき)
    const messy = o => T.breaks(c, o.k) && L.some(x => T.lone(c, x.k) && !x.dora && x.sh <= o.sh && (x.sh < o.sh || x.total >= o.total * 0.85) && x.value >= o.value * 0.9 && x.danger <= o.danger + 1);
    // すすめてよい理由。前に進む、守る、役を作る。どれでもなければ空
    const reason = o => {
      if (o.sh === low) return (has && !live(o)) || messy(o) ? '' : 'go';
      if (near - o.danger >= set.safer && (r.threats.length || near >= set.alarm)) return 'safe';
      if (!live(o) || !o.routes.length || messy(o)) return '';
      return (open ? !has : o.routes[0].key !== 'riichi' && o.value >= top * set.value) ? 'yaku' : '';
    };
    const ok = L.filter(o => o.say = reason(o)), pool = ok.length ? ok : [ref], peak = Math.max(...pool.map(o => o.pt));
    const best = pool.filter(o => o.pt >= peak - set.tie).sort((a, b) => a.sh - b.sh || (Math.abs(a.danger - b.danger) >= 1 ? a.danger - b.danger : b.pt - a.pt))[0];
    r.best = best; r.low = low; r.ref = ref;
    const hot = r.threats.length > 0, safest = Math.min(...L.map(o => o.danger)), calm = best.danger < set.calm;
    r.safest = L.filter(o => o.danger <= safest + 0.05).reduce((a, b) => b.pt > a.pt ? b : a);
    const dream = o => o.routes.some(x => x.pt >= 32000 && x.sh <= 1) && o.sh <= 1; // 役満が見えていれば、安全な牌でも押しとみる
    const give = low >= 2 && t >= set.late && best.danger <= safest + 1; // 遠い手で終盤。手は進んでも、狙いは守り
    if (best.sh > low && best.say === 'safe') r.mode = 'fold';
    else if (hot) r.mode = give ? 'fold' : best.sh > 0 && calm && best.say === 'go' && !dream(best) && r.threats.some(x => x.riichi) ? 'fold' : 'push';
    else r.mode = low >= set.far && give ? 'fold' : 'attack';
    if (r.mode === 'fold' && !hot) r.guard = true;
    if (r.mode === 'fold' && hot && !give && best.sh === low && low <= set.near) r.around = { gain: best.pt - r.safest.pt };
    if (best.say === 'yaku') r.turned = ref;
    r.riichi = best.sh === 0 && best.reach && best.total > 0 && !best.furiten;
    const rk = G.ranking(g), me = rk.indexOf(p);
    if (g.hand >= g.length - 1 && hot) r.end = { me, gap: me ? g.scores[rk[me - 1]] - g.scores[p] : g.scores[p] - g.scores[rk[1]] };
    r.mentor = true;
    return r;
  }

  // 鳴くか。鳴いたあとの形と見送った形の見込みを比べる。役が残らない鳴きはすすめない
  function call(g, p = 0) {
    const P = g.pl[p], q = T.scene(g, p), k = kind(g.react.id), O = M.options(g, p); let pass = 0, best = null, dead = false;
    for (const x of O) {
      const v = M.total(x.f); if (x.a.t === 'pass') { pass = v; continue; }
      if (best && v <= best.v) continue;
      const ids = P.hand.filter(i => !x.a.use.includes(i) && i !== x.cut), melds = [...P.melds, { type: x.a.t, k: x.a.t === 'chi' ? Math.min(k, ...x.a.use.map(kind)) : k, tiles: [g.react.id, ...x.a.use] }];
      const rs = T.aims(T.routes({ ...q, open: true }, ids, melds)), sh = R.shanten(count(ids), melds.length), way = rs.find(y => y.sh <= Math.max(0, sh) + 1);
      if (!way) { dead = true; continue; }
      best = { a: x.a, v, x: way, danger: D.risks(g, p)(kind(x.cut)).v };
    }
    const foe = C.threats(g, p).length > 0;
    if (!best) return { a: { t: 'pass' }, why: dead ? '鳴くと役が残らず、和了できなくなります。' : '鳴いて進める形がありません。' };
    const d = best.v - pass, w = best.x, form = `${w.label}で約${w.pt}点、${w.sh ? `あと${w.sh}手` : 'テンパイ'}`;
    if (d > set.call) return { a: best.a, gain: d, why: `${form}になります。最終ポイントの見込みは、見送るより約${one(d)}pt上です。` };
    const near = d > -set.call ? '見込みはほとんど変わりません。迷う場面なら、手を短くしないほうが守りやすくなります。' : `最終ポイントの見込みは、見送るより約${one(-d)}pt下です。`;
    return { a: { t: 'pass' }, gain: d, why: `鳴くと${form}ですが、${near}${foe && d <= -set.call ? '攻められているので、守る牌も減ります。' : ''}` };
  }

  // ---- 理由の文 ----
  const LAST = ['トップ', '2着', '3着', '4着'];
  function explain(g, r) {
    const b = r.best, s = [], who = r.threats.map(t => g.names[t.q] + (t.riichi ? 'のリーチ' : 'の仕掛け')).join('と'), diff = o => o && o !== b && b.pt - o.pt >= 0.1 ? one(b.pt - o.pt) : 0;
    const tile = `${kname(b.k)}は${b.why}で、${b.danger <= 0.1 ? 'まず当たりません' : `放銃率の目安は約${b.danger}%`}`;
    if (r.end) s.push(`${G.stage(g)}の${LAST[r.end.me]}です。`);
    if (r.mode === 'fold') {
      if (r.guard && r.low < set.far) return `${s.join('')}相手の仕掛けに対して、${kname(r.ref.k)}は放銃率が約${r.ref.danger}%あります。${tile}。${C.shName(r.low)}ですが、いったん手を戻して守ります。`;
      if (r.guard) return `${s.join('')}${C.shName(r.low)}で、あなたの番は残り約${Math.floor(G.left(g) / 4)}回です。${tile}。通りやすい牌から切ります。`;
      s.push(`${who}に対して、こちらは${C.shName(r.low)}。${r.around ? '安全な牌だけを切りながら、手を残す場面です。' : '無理をせず降りる場面です。'}${tile}。`);
      const d = !r.around && b.sh > r.low && r.ref.danger >= b.danger + 1 ? diff(r.ref) : 0; if (d) s.push(`${kname(r.ref.k)}(約${r.ref.danger}%)で手を進めるより、見込みは約${d}pt上です。`);
      return s.join('');
    }
    if (r.mode === 'push') { const d = diff(r.safest); s.push(`${who}を受けています。${tile}。`); if (d) s.push(`いちばん安全な${kname(r.safest.k)}を切るより、見込みは約${d}pt上です。`); }
    const x = r.aims?.[0];
    if (r.turned) { const o = r.turned; s.push(`枚数だけなら${kname(o.k)}切りですが、${o.routes.length && x ? `${x.label}で約${x.pt}点が見えるこちらをすすめます。` : 'それでは和了れる役が残りません。'}`); }
    else if (x) s.push(x.done ? `狙いは${x.label}。役は確定しています。` : `狙いは${x.label}で約${x.pt}点${G.isOpen(g.pl[0]) && x.sh > b.sh ? `、役を付けるにはあと${x.sh}手` : ''}。`);
    if (b.sh === 0) {
      s.push(`テンパイで、待ちは${b.uke.map(u => kname(u.k)).join('・')}の${b.total}枚です。`);
      s.push(b.noYaku ? 'ただし役がないので、このままでは和了できません。' : b.furiten ? 'フリテンなので、ツモでしか和了できません。' : r.riichi ? `リーチをかけましょう(ロンで平均${b.points}点の見込み)。` : G.actions(g, 0).some(a => a.t === 'riichi' && kind(a.id) === b.k) ? 'リーチはかけず、そのまま待つほうが見込みは上です。' : '');
      return s.join('');
    }
    s.push(`${kname(b.k)}を切ると${C.shName(b.sh)}、手が進む牌は${b.uke.filter(u => u.n).length}種${b.total}枚です。`);
    if (r.mode === 'attack' && !r.turned) { // 次点との差。理由になる数字を1つだけ
      const o = r.list.filter(o => o !== b && o.sh === b.sh && o.pt > -1e8).sort((a, b) => b.pt - a.pt)[0];
      if (o) s.push(o.total < b.total ? `次点の${kname(o.k)}切りより${b.total - o.total}枚広くなります。` : b.wait > o.wait ? `次点の${kname(o.k)}切りより、テンパイしたときの待ちが広くなります。` : o.dora > b.dora ? `${kname(o.k)}切りと比べて、ドラが残ります。` : diff(o) ? `次点の${kname(o.k)}切りより、打点と守りまで入れた見込みが約${diff(o)}pt上です。` : `${kname(o.k)}切りとの差はわずかです。`);
    }
    return s.join('');
  }

  // ---- 打牌の評価 ----
  // 見込みがどれだけ下がったかで決める。種類は、下がった理由のうちいちばん目立つもの
  function grade(g, r, id, riichi) {
    if (!r.mentor) return T.grade(g, r, id, riichi);
    const k = kind(id), m = r.list.find(o => o.k === k), b = r.best, loss = b.pt - m.pt;
    if (m === b && G.isRed(g, id) && !G.isRed(g, b.id)) return { rank: 'miss', type: 'red', text: '同じ牌なら、赤ではないほうを切りましょう。' };
    if (m === b) return r.riichi && !riichi ? { rank: 'good', text: '切る牌は最善。ここはリーチもかけたいところでした。' } : { rank: 'best', text: '' };
    if (loss < set.miss) return { rank: 'good', text: loss < 0.1 ? 'ほぼ同じ価値です。' : `大きな差ではありません。僅差で${kname(b.k)}切りが上でした。` };
    const x = r.aims?.[0], w = x && m.routes?.find(y => y.key === x.key), end = `見込みは約${one(loss)}pt下がります。`;
    if (m.danger >= b.danger + 2) return { rank: 'miss', type: r.mode === 'fold' ? 'fold' : 'risk', text: `${kname(k)}は${m.why}(約${m.danger}%)。${kname(b.k)}なら約${b.danger}%でした。` };
    if (m.sh > b.sh) return { rank: 'miss', type: 'back', text: `${kname(k)}切りは${C.shName(m.sh)}に後退します。${kname(b.k)}切りなら${C.shName(b.sh)}でした。` };
    if (x && x.key !== 'riichi' && (!w || w.sh > x.sh)) return { rank: 'miss', type: 'yaku', text: `${kname(k)}を切ると、狙いの${x.label}が遠のきます。${kname(b.k)}切りなら${x.sh ? `あと${x.sh}手` : 'テンパイ'}でした。` };
    if (m.dora > b.dora) return { rank: 'miss', type: 'dora', text: `ドラを手放しています。${kname(b.k)}切りなら打点を残せました。` };
    if (m.sh === b.sh && m.total < b.total) return { rank: 'miss', type: 'narrow', text: `手が進む牌は${m.total}枚。${kname(b.k)}切りなら${b.total}枚でした。` };
    if (b.wait > m.wait) return { rank: 'miss', type: 'shape', text: `テンパイ時の待ちが平均${m.wait}枚と狭めです。${kname(b.k)}切りなら${b.wait}枚でした。` };
    // 目に見える理由がない差は、大きいときだけ数える
    return { rank: loss < set.plain ? 'good' : 'miss', type: loss < set.plain ? undefined : 'shape', text: `${kname(b.k)}切りのほうが、打点と守りまで入れた手の価値を残せました。${end}` };
  }
  return { set, analyze, call, explain, grade, one, rate };
})();
if (typeof module !== 'undefined') module.exports = Mentor;
