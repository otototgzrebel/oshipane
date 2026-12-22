// 役の道筋: 手牌から狙える役ごとに「何手でテンパイするか、進む牌は何枚か、和了ったら何点か」を出し、役に向かう一打を選ぶ。
// 指導だけに使う。CPUの判断(coach.js)は変えない
const Route = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const { kind, count, isYao, suit, kname, HONORS } = R, S = R.shantenNormal;
  // narrow: 手が進んだあとの受け入れが、ふつうの手と比べてどれだけ狭いか。keep: ドラを使える見込み
  const set = {
    mix: 0.25,       // 2番目以降の候補も残していることの値打ち
    ura: 0.7,        // リーチしたときの、一発・ツモ・裏ドラの平均の翻
    late: [30, 18, 6].reverse(), // テンパイ、1手前、2手前で見込む受け入れ枚数
    call: 1.7,       // 鳴けるときに、手が進む速さの倍率
    lose: 0.045,     // 1巡のあいだに、ほかの誰かが局を終わらせる割合
    // いちばん速い一打から外れるのに要る、値打ちの差(倍)。同じ手数、門前で1手戻る、鳴いた手の同じ手数、鳴いた手で1手戻る(tools/route.js で決めた)
    // 戻ってよいのは、鳴いた手では「速いほうに役がない」ときだけ。役があるのに戻ると平均約700点の損だった(tools/back.js)
    same: 1.2, back: 2.5, sameOpen: 1.02, backOpen: 1.02,
    cap: 1, // 降りる場面でも、放銃率がこの%以下の牌の中からは、手がいちばん進む牌を選ぶ
    // 回し打ちにする手数と巡目(何巡目まで)、ベタオリとの差の平均(点)。リーチを受けた場面を同じ山で打ち比べた(tools/around.js)。これより遠い、遅い場面は差がないか損
    turn: { 1: [12, 440], 2: [9, 140], 3: [6, 190] },
    hold: [6, 1, 0.5], // 降りるとき、放銃率の差がこの%以内なら手を崩さない牌を選ぶ。[テンパイ, あと1手, それより遠い]
    take: 1.4, leave: 0.8, // 速さだけの判断を、鳴くほう・見送るほうに変えるのに要る差
    big: 7700, huge: 11000, line: 0, // 攻められていても押す道の、最低の点数と、期待収支の線(tools/push.js で決めた)
  };
  const PTS = [[0, 0], [1, 1000], [2, 2000], [3, 3900], [4, 7700], [5, 8000], [6, 12000], [7, 12000], [8, 16000], [10, 16000], [11, 24000], [13, 32000], [40, 32000]];
  const points = h => { for (let i = 1; i < PTS.length; i++) if (h <= PTS[i][0]) { const [a, x] = PTS[i - 1], [b, y] = PTS[i]; return x + (y - x) * (h - a) / (b - a); } return 32000; };

  // 役の候補の定義。f(c) はその役でテンパイするまでの手数、use(k) は使う牌か
  function defs(g, p, melds) {
    const nm = melds.length, open = melds.some(m => m.type !== 'ankan'), out = [];
    const tiles = m => m.type === 'chi' ? [m.k, m.k + 1, m.k + 2] : [m.k], fits = f => melds.every(m => tiles(m).every(f)), only = (c, f) => c.map((n, k) => f(k) ? n : 0);
    const put = (key, name, han, openHan, f, o = {}) => out.push({ key, name, han, openHan, f, narrow: 1, keep: 0.85, ...o });
    if (!open) put('riichi', '立直', 0, null, c => R.shanten(c, nm));
    const simple = k => !isYao(k);
    if (fits(simple)) put('tanyao', '断么九', 1, 1, c => S(only(c, simple), nm), { use: simple, narrow: 0.9 });
    for (let k = 27; k < 34; k++) {
      const n = (k === 27 + G.seatWind(g, p)) + (k === 27 + G.roundWind(g)) + (k >= 31); if (!n) continue;
      if (melds.some(m => m.k === k && m.type !== 'chi')) put('yaku' + k, '役牌 ' + HONORS[k - 27], n, n, c => S(c, nm), { done: true });
      else if (nm < 4) put('yaku' + k, '役牌 ' + HONORS[k - 27], n, n, c => { if (c[k] < 2) return 9; const x = c[k], y = c.slice(); y[k] = 0; return Math.max(0, 3 - x) + S(y, nm + 1); }, { narrow: 0.75, pair: k });
    }
    for (let s = 0; s < 3; s++) {
      const hon = k => k >= 27 || suit(k) === s, chin = k => k < 27 && suit(k) === s;
      if (fits(hon)) put('hon' + s, `混一色(${'萬筒索'[s]})`, 3, 2, c => S(only(c, hon), nm), { use: hon, narrow: 0.5 });
      if (fits(chin)) put('chin' + s, `清一色(${'萬筒索'[s]})`, 6, 5, c => S(only(c, chin), nm), { use: chin, narrow: 0.5 });
    }
    const sets = c => { let k3 = nm, k2 = 0; for (const n of c) if (n >= 3) k3++; else if (n === 2) k2++; k3 = Math.min(4, k3); return 8 - 2 * k3 - Math.min(Math.max(0, k2 - 1), 4 - k3) - (k2 ? 1 : 0); };
    const runs = (key, name, ks) => {
      const need = ks.slice(); let free = 1;
      for (const m of melds) { const i = m.type === 'chi' ? need.indexOf(m.k) : -1; if (i >= 0) need.splice(i, 1); else free--; }
      if (free < 0) return;
      put(key, name, 2, 1, c => { const y = c.slice(); let miss = 0; for (const k of need) for (const t of [k, k + 1, k + 2]) if (y[t]) y[t]--; else miss++; return miss > 4 ? 9 : miss + S(y, 4 - free); }, { narrow: 0.4, keep: 0.7 });
    };
    for (let r = 0; r < 7; r++) runs('san' + r, `三色同順(${r + 1}${r + 2}${r + 3})`, [r, r + 9, r + 18]);
    for (let s = 0; s < 3; s++) runs('itsu' + s, `一気通貫(${'萬筒索'[s]})`, [s * 9, s * 9 + 3, s * 9 + 6]);
    if (!melds.some(m => m.type === 'chi')) put('toitoi', '対々和', 2, 2, c => sets(c), { narrow: 0.35 });
    // 役満。四暗刻はツモか単騎でしか和了れないので、シャンポン待ちのロンの分を引く(solo)
    const own = c => melds.reduce((a, m) => { a[m.k] += 3; return a; }, c.slice()), side = melds.filter(m => m.k < 31).length;
    if (!open) put('suanko', '四暗刻', 13, null, c => sets(c), { narrow: 0.3, solo: true });
    if (side <= 1) put('sangen', '大三元', 13, 13, c => { const a = own(c); if (a[31] < 1 || a[32] < 1 || a[33] < 1) return 9; const y = c.slice(); y[31] = y[32] = y[33] = 0; return [31, 32, 33].reduce((t, k) => t + Math.max(0, 3 - a[k]), 0) + S(y, 3 + side); }, { narrow: 0.4 });
    if (fits(k => k >= 27)) put('tsuiso', '字一色', 13, 13, c => sets(only(c, k => k >= 27)), { use: k => k >= 27, narrow: 0.3 });
    const green = k => [19, 20, 21, 23, 25, 32].includes(k);
    if (fits(green)) put('ryuiso', '緑一色', 13, 13, c => S(only(c, green), nm), { use: green, narrow: 0.3 });
    if (!nm) {
      put('chiitoi', '七対子', 2, null, c => R.shantenChiitoi(c), { narrow: 0.3 });
      put('kokushi', '国士無双', 13, null, c => R.shantenKokushi(c), { use: isYao, narrow: 0.6 });
    }
    return out;
  }

  // テンパイまで sh 手、進む牌が n 枚の道で、残り turns 巡のうちに和了る割合
  function chance(sh, n, narrow, turns, unseen, fast) {
    const st = new Array(sh + 1).fill(0); st[sh] = 1; let win = 0;
    const r = st.map((_, i) => Math.min(0.9, (i === sh ? n : (set.late[i] ?? 36) * narrow) / unseen * (i === 0 ? 2.3 : fast ? set.call : 1)));
    for (let t = 0; t < turns; t++) for (let i = 0; i <= sh; i++) { const mv = st[i] * r[i]; st[i] = (st[i] - mv) * (1 - set.lose); if (i) st[i - 1] += mv * (1 - set.lose); else win += mv; }
    return win;
  }

  // 状況。1回の判断のあいだ使い回す
  function scene(g, p) {
    const seen = C.seenBy(g, p), P = g.pl[p];
    return { g, p, seen, doras: G.indicators(g).map(i => R.doraOf(kind(i))), unseen: Math.max(1, 136 - seen.reduce((a, b) => a + b, 0)), turns: Math.floor(G.left(g) / 4), dealer: p === G.dealer(g) ? 1.5 : 1, open: G.isOpen(P) };
  }
  // 手牌 ids(切ったあと)と副露から、道筋ごとの値打ちを高い順に返す
  function routes(q, ids, melds, wide = 0, turns = q.turns) { // wide: 手全体の受け入れ。最後の待ちの良さまで足し引きした値があるときに渡す
    const c = count(ids), nm = melds.length, open = melds.some(m => m.type !== 'ankan'), all = [], base = R.shanten(c, nm);
    const fixed = melds.flatMap(m => m.tiles || []), dora = i => (G.isRed(q.g, i) ? 1 : 0) + q.doras.filter(d => d === kind(i)).length, md = fixed.reduce((s, i) => s + dora(i), 0);
    const yh = k => (k === 27 + G.seatWind(q.g, q.p)) + (k === 27 + G.roundWind(q.g)) + (k >= 31), yao = c.reduce((s, n, k) => s + (isYao(k) ? n : 0), 0) + melds.filter(m => m.type === 'chi' ? m.k % 9 === 0 || m.k % 9 === 6 : isYao(m.k)).length * 3;
    for (const d of defs(q.g, q.p, melds)) {
      const sh = d.f(c); if (sh > Math.max(0, base) + (d.han >= 5 ? 3 : 2) || sh > 6 || sh < 0) continue;
      let n = 0; const uke = [];
      for (let j = 0; j < 34; j++) { const left = 4 - q.seen[j]; if (left <= 0 || c[j] >= 4) continue; c[j]++; if (d.f(c) < sh) { n += left; uke.push(j); } c[j]--; }
      if (!n) continue;
      if (d.solo && !sh && c.filter(x => x >= 3).length + nm < 4) n *= 0.45;
      if (wide > 0 && sh === base && (d.key === 'riichi' || d.done)) n = wide;
      let extra = md; for (const i of ids) extra += dora(i) * (d.use && !d.use(kind(i)) ? 0 : d.keep);
      for (let k = 27; k < 34; k++) if (yh(k) && d.pair !== k && !(d.use && !d.use(k)) && (c[k] >= 3 || melds.some(m => m.k === k && m.type !== 'chi')) && !d.done) extra += yh(k);
      if (d.key !== 'tanyao' && !d.use && yao <= 1) extra += yao ? 0.4 : 0.8;
      const val = (han, fast) => { const w = chance(sh, n, d.narrow, turns, q.unseen, fast), pt = points(han) * q.dealer; return { win: w, pt, ev: w * pt }; };
      const shut = open ? null : val(d.han + extra + 1 + set.ura, false), cry = d.openHan === null ? null : val(d.openHan + extra, true);
      const b = !shut ? cry : !cry || shut.ev >= cry.ev ? shut : cry;
      if (b) all.push({ key: d.key, name: d.name, han: b === cry ? d.openHan : d.han || 1, narrow: d.narrow, sh, n, uke, done: !!d.done || (d.pair !== undefined && c[d.pair] >= 3), cry: b === cry && !open, off: d.use ? [...new Set(ids.map(kind))].filter(k => !d.use(k)) : [], ...b });
    }
    return all.sort((a, b) => b.ev - a.ev);
  }
  const worthOf = rs => rs.length ? rs[0].ev + set.mix * rs.slice(1).reduce((s, r) => s + r.ev, 0) / Math.max(1, rs.length - 1) * Math.min(3, rs.length - 1) / 3 : 0;

  // ---- 攻められているときに、高い手で押すか ----
  // 相手に振り込んだときの痛さ。最終順位まで含めた値打ち(Coach.worth)で測る
  const pain = (g, p, val, th) => th.reduce((s, t) => Math.max(s, val.lose((t.riichi ? 6000 : 4500) * (t.q === G.dealer(g) ? 1.5 : 1), t.q)), 0);
  // 道 x を最後まで追ったときの、和了る割合と期待収支。danger はいま切る牌の放銃率(%)
  function fight(q, x, danger, th, val, cost) {
    const lose = 0.02 + 0.06 * th.length, narrow = x.narrow, st = new Array(x.sh + 1).fill(0); st[x.sh] = 1; let win = 0, risk = 0;
    const r = st.map((_, i) => Math.min(0.9, (i === x.sh ? x.n : (set.late[i] ?? 36) * narrow) / q.unseen * (i === 0 ? 2.3 : x.cry || q.open ? set.call : 1)));
    for (let t = 0; t < q.turns; t++) { if (t) risk += st.reduce((a, b) => a + b, 0) * 0.05 * cost; for (let i = 0; i <= x.sh; i++) { const mv = st[i] * r[i]; st[i] = (st[i] - mv) * (1 - lose); if (i) st[i - 1] += mv * (1 - lose); else win += mv; } }
    return { win, danger, ev: win * val.win(x.pt) - danger / 100 * cost - risk, x };
  }
  // 最終局で攻められているときに、順位と点差から必ずすること。数字は、必ず押す・必ず降りるを同じ山で打ち比べた差(pt)の平均(tools/last.js)
  // [テンパイ, あと1手, あと2手]。up: いまの手の和了で順位が上がるとき、far: 届かないとき。はっきり差が出なかった場面は null にして、ふだんの判断に任せる
  const DUTY = {
    push: { 1: { up: [9.8, null, null], far: [3.7, null, null] }, 2: { up: [12.1, 4.2, 2.9], far: [3.6, null, null] }, 3: { up: [11.9, 3.9, 2.4], far: [2.5, 1.5, 1] } },
    near: 3.9,                                   // トップで2位と5000点差未満のテンパイは押す
    fold: [null, 3.3, 2.2],                      // トップで2位との差が5000〜11900点なら降りる。もっと離れていると差が出ないので、ふだんの判断に任せる
  };
  const HAND = [1000, 1300, 2600, 5200, 7900, 8000, 12000, 12000, 16000];
  function duty(q, r) {
    const { g, p } = q, sh = Math.max(0, r.now), rk = G.ranking(g), me = rk.indexOf(p); if (g.hand < g.length - 1 || sh > 2) return r;
    const low = r.list[0].sh, go = r.list.filter(o => o.sh === low).sort((a, b) => b.ev - a.ev);
    if (!me) {
      const lead = g.scores[p] - g.scores[rk[1]];
      if (lead < 5000) return sh ? r : press(g, p, r, go[0], { me, lead, up: false, pt: DUTY.near });
      const pt = lead < 12000 && DUTY.fold[sh]; if (!pt) return r;
      r.best = r.list.reduce((a, b) => b.danger < a.danger ? b : a); r.mode = 'fold'; r.riichi = false; r.duty = { me, lead, pt }; return r;
    }
    const pts = sh ? HAND[Math.min(8, C.roughHan(g, p))] : Math.max(0, ...go.map(o => o.points || 0)), gap = g.scores[rk[me - 1]] - g.scores[p], up = pts * 1.2 >= gap;
    const pt = DUTY.push[me][up ? 'up' : 'far'][sh]; return pt ? press(g, p, r, go[0], { me, gap, up, pt }) : r;
  }
  function press(g, p, r, o, d) {
    if (o.sh === 0 && (!o.total || o.noYaku)) return r; // 和了れない形は押さない
    r.best = o; r.mode = 'push'; r.duty = d; r.riichi = o.sh === 0 && !o.furiten && G.actions(g, p).some(a => a.t === 'riichi' && a.id === o.id); return r;
  }
  // Coach の押し引きは、テンパイ前の手の点数をドラと簡単な役だけで見積もる。役の道筋から見て高い手なら、その値打ちで決め直す
  // 画面に出す和了の見込みは、打ち比べで実際に和了った割合に合わせる(tools/push.js)
  const real = x => x.pt >= 32000 ? (x.sh > 1 ? 0.7 : 1) : x.sh > 1 ? 0.4 : 0.55;
  function brave(q, r) {
    if (r.mode !== 'fold') return r;
    const { g, p } = q, val = C.worth(g, p), cost = pain(g, p, val, r.threats); let top = null;
    const rk = G.ranking(g); if (g.hand >= g.length - 1 && rk[0] === p && g.scores[p] - g.scores[rk[1]] >= 5000) return r; // 最終局で差のあるトップは、打点を上げても順位が上がらない
    for (const o of r.list) for (const x of o.routes) if (x.pt >= set.big && x.sh >= 1 && x.sh <= (x.pt >= set.huge ? 2 : 1)) { const f = fight(q, x, o.danger, r.threats, val, cost); if (!top || f.ev > top.ev) top = { ...f, o }; }
    if (!top || top.ev <= set.line) return r;
    r.best = top.o; r.mode = 'push'; r.brave = top; top.win *= real(top.x); top.o.win = top.win; top.o.ev = top.ev;
    top.o.routes = [top.x, ...top.o.routes.filter(x => x !== top.x)];
    r.riichi = top.o.sh === 0 && top.o.total > 0 && !top.o.furiten && G.actions(g, p).some(a => a.t === 'riichi' && a.id === top.o.id);
    return r;
  }

  // その一打の速さのままで、和了れる役が残るか
  const alive = (o, open) => o.sh === 0 ? o.total > 0 && !o.noYaku : !open || o.routes.some(x => x.sh <= o.sh && x.ev > 0);
  // 降りるとき、放銃率がほとんど変わらないなら、手を崩さない牌にする
  function keep(r) {
    if (r.mode !== 'fold') return r;
    const b = r.best, low = r.list.reduce((m, o) => Math.min(m, o.sh), 9), gap = set.hold[Math.min(2, Math.max(0, low))];
    const near = r.list.filter(o => o.sh < b.sh && o.danger <= b.danger + (o.sh === low ? gap : set.hold[2])).sort((x, y) => x.sh - y.sh || x.danger - y.danger)[0];
    const safe = near?.sh === 0 || r.guard || r.duty ? [] : r.list.filter(o => o.danger <= (r.now <= 3 ? set.cap : 0)).sort((x, y) => x.sh - y.sh || y.eff - x.eff || x.danger - y.danger);
    if (safe.length) { if (safe[0] !== b) { r.best = safe[0]; if (safe[0].danger > b.danger + 0.05) r.held = b; } return r; }
    if (!near || (near.sh === 0 && (!near.total || near.noYaku || !near.points))) return r;
    r.best = near; r.held = b; if (near.sh === 0) r.mode = 'push'; // テンパイを保つのは、降りるのではなく押し
    return r;
  }
  // 両面の形を壊して孤立した牌を残す一打は、孤立した牌を切っても受け入れと値打ちがほとんど同じなら、そちらに替える
  const at = (c, k, d) => k < 27 && k + d >= 0 && k + d < 27 && suit(k) === suit(k + d) ? c[k + d] : 0;
  const lone = (c, k) => c[k] === 1 && ![-2, -1, 1, 2].some(d => at(c, k, d));
  const breaks = (c, k) => k < 27 && c[k] === 1 && [k - 1, k].some(a => a >= 0 && a % 9 >= 1 && a % 9 <= 6 && c[a] === 1 && at(c, a, 1) === 1 && !at(c, a, -1) && !at(c, a, 2));
  function tidy(c, list, b) {
    if (!breaks(c, b.k)) return b;
    const o = list.filter(o => lone(c, o.k) && !o.dora && o.sh <= b.sh && (o.sh < b.sh || o.total >= b.total * 0.85) && o.value >= b.value * 0.9).sort((x, y) => x.sh - y.sh || y.value - x.value)[0];
    return o || b;
  }

  // 何を切るか。Coach.analyze の結果 r に、役の道筋から見た値打ちを足して並べ直す。攻められているときは守りとの比べ合いなので変えない
  function refine(g, p, r) {
    const q = scene(g, p), P = g.pl[p];
    for (const o of r.list) {
      o.routes = routes(q, P.hand.filter(i => i !== o.id), P.melds, o.sh > 0 ? o.eff + o.dora * 5 : 0);
      o.value = o.sh === 0 && o.points && !o.noYaku ? Math.max(worthOf(o.routes), chance(0, o.total, 1, q.turns, q.unseen, false) * o.points * (q.open ? 1 : 1.2) * (o.furiten ? 0.5 : 1)) : worthOf(o.routes);
    }
    if (r.threats.length) return P.riichi ? r : brave(q, keep(duty(q, r)));
    if (r.guard) return keep(r);
    const old = r.best, has = alive(old, q.open), need = o => o === old ? 1 : o.sh <= old.sh ? q.open ? set.sameOpen : set.same : o.sh > old.sh + 1 || o.routes[0]?.key === 'riichi' || (q.open && has) ? 1e9 : q.open ? set.backOpen : set.back;
    let top = r.list.reduce((a, b) => b.value / need(b) > a.value / need(a) ? b : a, old);
    top = tidy(count(P.hand), r.list, top);
    if (top !== old && (top.sh !== old.sh || top.value > old.value * 1.02 || top.total < old.total)) r.turned = old;
    if (top !== old) { r.best = top; r.riichi = top.sh === 0 && top.total > 0 && !top.furiten && G.actions(g, p).some(a => a.t === 'riichi' && a.id === top.id); }
    return r;
  }
  // 鳴くか。鳴いたあとの道筋と、見送ったままの道筋の値打ちを比べる。a: 速さと役の残りだけで見た判断
  function weigh(g, p) {
    const q = scene(g, p), P = g.pl[p], k = kind(g.react.id), pass = worthOf(routes(q, P.hand, P.melds)); let best = null;
    for (const a of G.actions(g, p)) if (a.t === 'pon' || a.t === 'chi') {
      const rest = P.hand.filter(i => !a.use.includes(i)), melds = [...P.melds, { type: a.t, k: a.t === 'chi' ? Math.min(k, ...a.use.map(kind)) : k, tiles: [g.react.id, ...a.use] }];
      for (const id of new Map(rest.map(i => [kind(i), i])).values()) if (kind(id) !== k) { const rs = routes({ ...q, open: true }, rest.filter(i => i !== id), melds), v = worthOf(rs); if (!best || v > best.v) best = { a, v, rs }; }
    }
    return { pass, best };
  }
  function call(g, p, a) {
    if (a.t === 'ron' || a.t === 'minkan') return a;
    if (C.threats(g, p).length) return a.t === 'pass' ? dare(g, p)?.a || a : a;
    const { pass, best } = weigh(g, p); if (!best) return a;
    if (a.t === 'pass') return best.v > pass * set.take && best.v > 0 ? best.a : a;
    return best.v < pass * set.leave ? { t: 'pass' } : a;
  }

  // 攻められていても、役満まであと1手以内になる鳴きは、期待収支が見送りを上回れば鳴く
  function dare(g, p) {
    const q = scene(g, p), P = g.pl[p], k = kind(g.react.id), th = C.threats(g, p), val = C.worth(g, p), cost = pain(g, p, val, th), last = G.ranking(g); let best = null;
    if (g.hand >= g.length - 1 && last[0] === p && g.scores[p] - g.scores[last[1]] >= 5000) return null;
    const risk = j => 100 * (1 - th.reduce((s, t) => s * (1 - C.rate(g, t.q, j, q.seen).v * t.w / 100), 1)), top = (rs, d, q) => rs.filter(x => x.pt >= 32000).map(x => fight(q, x, d, th, val, cost)).sort((a, b) => b.ev - a.ev)[0];
    const stay = top(routes(q, P.hand, P.melds), 0, q);
    for (const a of G.actions(g, p)) if (a.t === 'pon' || a.t === 'chi') {
      const rest = P.hand.filter(i => !a.use.includes(i)), melds = [...P.melds, { type: a.t, k: a.t === 'chi' ? Math.min(k, ...a.use.map(kind)) : k, tiles: [g.react.id, ...a.use] }], o = { ...q, open: true };
      for (const id of new Map(rest.map(i => [kind(i), i])).values()) if (kind(id) !== k) { const f = top(routes(o, rest.filter(i => i !== id), melds).filter(x => x.sh <= 1), risk(kind(id)), o); if (f && (!best || f.ev > best.ev)) best = { ...f, a }; }
    }
    return best && best.ev > Math.max(set.line, stay ? stay.ev : 0) ? best : null;
  }

  // ---- 狙い ----
  const label = n => n.replace('立直', 'リーチ').replace('断么九', 'タンヤオ');
  // いま見込みのある役。先頭が本命。形は Aim.yaku と同じで、sh は何手でテンパイするか、extra は最短より何手多いか
  function aims(rs) {
    const live = rs.filter(r => r.ev > 0), low = Math.min(...live.map(r => r.sh)), seen = new Set();
    return live.filter(r => r.ev >= live[0].ev * 0.25).filter(r => { const c = r.key.match(/^(?:hon|chin)(\d)/)?.[1]; if (!c) return true; if (seen.has(c)) return false; seen.add(c); return true; })
      .slice(0, 3).map(r => ({ key: r.key, name: r.name, label: label(r.name), han: r.han, sh: r.sh, extra: r.sh - low, done: r.done, off: r.off, n: r.n, pt: Math.round(r.pt / 100) * 100, cry: r.cry }));
  }
  // 局のあいだの狙いの流れ。前の狙いより、はっきり良くなったときだけ切り替える。g.path = { at, list: [{turn, key, name, sh, pt, drawn}] }
  function follow(g, r) {
    const at = g.hand + '.' + g.honba, turn = g.pl[0].river.length + 1, rs = (r.best.routes || []).filter(x => x.ev > 0);
    const list = g.path?.at === at ? g.path.list.filter(x => x.turn < turn) : [], was = list.at(-1), now = was && rs.find(x => x.key === was.key);
    g.path = { at, list };
    const top = now && rs[0].ev < now.ev * 1.3 ? now : rs[0];
    if (!top) { if (was?.key) list.push({ turn, key: '', name: '' }); return null; }
    if (was?.key !== top.key) list.push({ turn, key: top.key, name: label(top.name), sh: top.sh, pt: Math.round(top.pt / 100) * 100, drawn: g.drawn === null ? undefined : kind(g.drawn) });
    rs.splice(rs.indexOf(top), 1); rs.unshift(top); r.aims = aims([top, ...rs.slice(1).filter(x => x.ev >= top.ev * 0.25)]);
    return { ...r.aims[0], fresh: was?.key !== top.key, from: was?.name, drawn: g.drawn === null ? undefined : kind(g.drawn) };
  }
  // 切った牌の評価。狙いの役を外す一打を見直したい打牌に数える。ほかは Coach.grade と同じ
  function grade(g, r, id, riichi) {
    const m = r.list.find(o => o.k === kind(id)), b = r.best, x = r.aims?.[0], old = C.grade(g, r, id, riichi);
    if (m !== b && r.brave && !m.routes.some(y => y.key === r.brave.x.key && y.sh <= r.brave.x.sh)) { const w = r.brave.x; return { rank: 'miss', type: 'yaku', text: `${label(w.name)}まであと${w.sh}手、約${Math.round(w.pt / 100) * 100}点の手です。攻められていても、降りるより${kname(b.k)}切りで押すほうが見合いました。` }; }
    if (m !== b && r.duty && r.mode === 'push' && m.sh > b.sh) return { rank: 'miss', type: 'back', text: `最終局の${r.duty.me + 1}着で、降りても順位は上がりません。${kname(b.k)}切りで${b.sh ? `あと${b.sh}手を保って` : 'テンパイして'}押す場面でした。` };
    if (!x || r.mode !== 'attack' || m === b || m.value === undefined || old.type === 'red') return old;
    const has = m.routes.find(y => y.key === x.key), lost = !has || has.sh > x.sh;
    if (m.value < b.value * 0.45 && lost) return { rank: 'miss', type: 'yaku', text: m.routes.length ? `${kname(m.k)}を切ると、狙いの${x.label}が遠のきます。${kname(b.k)}切りなら${x.sh ? `あと${x.sh}手` : 'テンパイ'}でした。` : `${kname(m.k)}を切ると、和了れる役が残りません。${kname(b.k)}切りなら${x.label}が残りました。` };
    if (!r.turned) return old;
    if (m.value >= b.value * 0.7) return { rank: 'good', text: m === r.turned ? `進む牌の枚数はこちらが上です。役まで見ると、${x.label}に向かう${kname(b.k)}切りが上でした。` : `ほぼ同じ価値です。${x.label}に向かう${kname(b.k)}切りが上でした。` };
    if (m.sh <= b.sh) return { rank: 'miss', type: 'yaku', text: `${kname(m.k)}切りは速くても、${lost ? `狙いの${x.label}が遠のきます` : '打点が残りません'}。${kname(b.k)}切りなら約${x.pt}点が見えました。` };
    return old;
  }
  // なぜその一打か。役の側からの理由を、Coach.explain の前に添える
  function reason(g, r) {
    if (r.brave) { const w = r.brave.x; return `${label(w.name)}まであと${w.sh}手で、約${Math.round(w.pt / 100) * 100}点の手です。`; }
    if (r.duty) return r.mode === 'fold' ? `${G.stage(g)}のトップ目です。` : r.duty.me ? `${G.stage(g)}の${r.duty.me + 1}着です。${r.duty.up ? '和了れば順位が上がります。' : ''}` : '';
    const x = r.aims?.[0]; if (!x || r.mode !== 'attack') return '';
    const way = x.done ? `${x.label}は確定。` : `${x.label}まで${x.sh ? `あと${x.sh}手` : 'テンパイ'}で、`;
    if (r.turned) { const o = r.turned, b = r.best; return `枚数だけなら${kname(o.k)}切りですが、${o.routes.length ? `${way.replace(/で、$/, 'です。')}約${x.pt}点が見える${kname(b.k)}切りをすすめます。` : `それでは和了れる役が残りません。${x.label}が残る${kname(b.k)}を切ります。`}`; }
    if (G.isOpen(g.pl[0]) && x.sh > r.best.sh) return `狙いは${x.label}。形だけなら${r.best.sh ? `あと${r.best.sh}手` : 'テンパイ'}でも、役を付けるにはあと${x.sh}手です。`;
    return `狙いは${x.label}。`;
  }
  // 回し打ちの場面か。リーチを受けていて、安全な牌が切れて、まだ追いつく見込みがある
  function around(g, p, r) {
    const w = set.turn[r.now], t = g.pl[p].river.length + 1;
    return r.mode === 'fold' && !r.duty && !r.guard && w && t <= w[0] && r.best.danger <= 3 && r.threats.some(x => x.riichi) ? { gain: w[1] } : null;
  }
  return { around, label, aims, follow, grade, reason, set, weigh, call, defs, routes, scene, refine, DUTY, dare, worthOf, chance, points, alive, breaks, lone };
})();
if (typeof module !== 'undefined') module.exports = Route;
