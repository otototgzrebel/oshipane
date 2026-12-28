// 勝つためのデータ(Re:のモード)。いまの手が完成したときの高めと安め、順位を上げるのに要る点、手牌の危険牌と安全牌を出す。
// 使うのは自分の手と場に見えている牌だけ。相手の手や山は見ない。CPUの判断には関わらない
const Edge = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const A = typeof Aim !== 'undefined' ? Aim : require('./aim.js');
  const T = typeof Route !== 'undefined' ? Route : require('./route.js');
  const { kind, count } = R;
  const SAFE = 1, DANGER = 8; // 放銃率(%)がこれ未満なら安全牌、これ以上なら危険牌
  const TRY = 8;             // あと2手より遠い手で、狙いの役ごとに試す完成のしかたの数
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---- 完成したときの点数 ----
  // 手牌 ids(切ったあとの、3の倍数+1枚)が完成したときの点数。
  // { sh, low, high, need: リーチが要るか, exact: すべての進み方を数えたか } 和了れる役がなければ null
  function outlook(g, ids, melds = g.pl[0].melds, all = null) { // all: 完成のしかたを、すべて ends に付けて返す。{ key } なら、その役に向かう遠回りの形も試す
    const P = g.pl[0], nm = melds.length, seen = C.seenBy(g, 0), mine = [...P.hand, ...P.melds.flatMap(m => m.tiles)], out0 = seen.slice();
    for (const i of mine) out0[kind(i)]--; // 自分の手を除いて、見えている枚数
    const open = melds.some(m => m.type !== 'ankan'), sh = R.shanten(count(ids), nm); if (sh < 0) return null;
    const base = count([...mine]); // 捨てる牌も、もう引けない
    const left = (c, k) => 4 - out0[k] - Math.max(c[k] + melds.reduce((s, m) => s + m.tiles.filter(i => kind(i) === k).length, 0), base[k]);
    const x = { ...g, pl: g.pl.map((q, i) => i ? q : { ...q, melds, ippatsu: false, riichi: q.riichi || 0 }) }, calm = { chankan: false, rinshan: false, first: false, last: false, hideUra: true };
    // 引いてくる牌。赤い5は、まだ見えていなくても当てにしない
    const pick = (hand, k) => { for (let i = 3; i >= 0; i--) { const id = k * 4 + i; if (!G.isRed(g, id) && !hand.includes(id)) return id; } return k * 4; };
    const worth = (hand, id, tsumo) => { // 役がなければ、門前ならリーチをかけたことにする
      x.pl[0].riichi = P.riichi; let r = G.score(x, 0, hand, id, tsumo, calm), reach = false;
      if (!open && !P.riichi) { x.pl[0].riichi = 1; const s = G.score(x, 0, hand, id, tsumo, calm); if (s) { reach = true; r = { ...s, dama: r }; } }
      return r && { r, reach };
    };
    const ends = []; // 完成のしかた
    const tenpai = (hand, w) => { for (const k of R.waits(count(hand), nm)) { const n = left(count(hand), k); if (n <= 0) continue; const id = pick(hand, k), full = [...hand, id], v = worth(full, id, false); if (v) ends.push({ pt: v.r.total, w: w * n, k, hand, r: v.r, reach: v.reach, full, id }); else ends.push({ pt: 0, w: w * n, k }); } };
    const ukeOf = (c, f, now) => { const l = []; for (let k = 0; k < 34; k++) { if (c[k] >= 4) continue; const n = left(c, k); if (n <= 0) continue; c[k]++; if (f(c) < now) l.push([k, n]); c[k]--; } return l; };
    // 1枚引いたあとに切る牌の候補。手が進んだまま残る切り方だけ。ドラと赤は残すほうを先に
    const ds = G.indicators(g).map(i => R.doraOf(kind(i))), rich = i => G.isRed(g, i) + ds.filter(d => d === kind(i)).length;
    const cuts = (hand, f, now) => { const c = count(hand), done = new Set(), l = []; for (const i of hand) { const key = kind(i) + (G.isRed(g, i) ? 'r' : ''); if (done.has(key)) continue; done.add(key); c[kind(i)]--; if (f(c) <= now) l.push(i); c[kind(i)]++; } const low = Math.min(...l.map(rich)); return l.filter(i => rich(i) === low); };
    const normal = c => R.shanten(c, nm);
    if (sh === 0) tenpai(ids, 1);
    else if (sh === 1) {
      for (const [k, n] of ukeOf(count(ids), normal, 1)) {
        const hand = [...ids, pick(ids, k)]; let best = null;
        for (const i of cuts(hand, normal, 0)) { const at = ends.length; tenpai(hand.filter(j => j !== i), n); const l = ends.splice(at), v = l.reduce((s, e) => s + e.w * e.pt, 0); if (!best || v > best.v) best = { l, v }; }
        if (best) ends.push(...best.l);
      }
    }
    if (sh > 1 || all?.key) {
      const q = T.scene(g, 0), roads = sh > 1 ? [{ f: normal, sh }] : [], c0 = count(ids);
      const defs = new Map(T.defs(g, 0, melds).map(d => [d.key, d]));
      for (const a of T.aims(T.routes(q, ids, melds))) { const d = defs.get(a.key); if (d && a.key !== 'riichi' && (d.han < 13 || a.sh <= 2) && (sh > 1 || (a.key === all.key && a.sh > sh))) roads.push({ f: d.f, sh: d.f(c0) }); }
      const rnd = seeded(ids.reduce((s, i) => s * 31 + i | 0, 7));
      for (const road of roads) for (let t = 0; t < TRY; t++) {
        let hand = ids, now = road.sh, ok = true, guard = 0;
        while (now > 0 && ok && ++guard < 9) {
          const l = ukeOf(count(hand), road.f, now), sum = l.reduce((s, u) => s + u[1], 0); let z = rnd() * sum; const u = l.find(u => (z -= u[1]) < 0) || l[0]; if (!u) { ok = false; break; }
          const h2 = [...hand, pick(hand, u[0])], cs = cuts(h2, road.f, now - 1); if (!cs.length) { ok = false; break; }
          const out = cs[Math.floor(rnd() * cs.length)]; hand = h2.filter(i => i !== out); now--;
        }
        if (ok) { const at = ends.length; tenpai(hand, 1); const l = ends.splice(at), s = l.reduce((a, e) => a + e.w, 0); ends.push(...l.map(e => ({ ...e, w: e.w / s }))); }
      }
    }
    const good = ends.filter(e => e.pt).sort((a, b) => a.pt - b.pt); if (!good.length) return { sh, low: null, high: null, exact: sh < 2, ...(all && { ends: [] }) };
    // 遠い手では、めったにない両端(上下それぞれ1割)を除く
    const sum = good.reduce((s, e) => s + e.w, 0), at = v => { let s = 0; for (const e of good) if ((s += e.w) >= v * sum - 1e-9) return e; return good.at(-1); };
    const show = e => { const t = worth(e.full, e.id, true); return { pt: e.pt, k: e.k, limit: e.r.limit, han: e.r.han, yaku: e.r.yaku.map(y => y[0]), names: e.r.yaku, reach: e.reach && !P.riichi, dama: e.r.dama?.total || 0, tsumo: t ? { total: t.r.total, child: t.r.fromChild, dealer: t.r.fromDealer } : null }; };
    return { sh, low: show(sh < 2 ? good[0] : at(0.1)), high: show(sh < 2 ? good.at(-1) : at(0.9)), exact: sh < 2, dead: ends.some(e => !e.pt), ...(all && { ends: good.map(e => ({ e, show: () => show(e) })), left: k => 4 - out0[k] - base[k] }) };
  }

  // ---- 順位を上げるのに要る点 ----
  // 和了ったあとの順位(1〜4)。how: 'tsumo'、'other'(関係のない人からロン)、番号(その人からロン)
  function after(g, v, how) {
    const s = g.scores.slice(), d = G.dealer(g), h = g.honba; s[0] += g.sticks * 1000;
    if (how === 'tsumo') { for (let q = 1; q < 4; q++) { const pay = (q === d ? v.dealer ?? v.child : v.child) + h * 100; s[q] -= pay; s[0] += pay; } }
    else { s[0] += v + h * 300; if (how !== 'other') s[how] -= v + h * 300; }
    return G.ranking({ ...g, scores: s }).indexOf(0) + 1;
  }
  // 順位ごとの差と条件。上の人には追いつくのに要る和了、下の人には抜かれる和了を付ける
  function table(g) {
    const rk = G.ranking(g), me = rk.indexOf(0), last = g.hand >= g.length - 1;
    const rows = rk.map((q, i) => i === me ? { q, rank: i + 1, me: true, diff: 0 } : i < me
      ? { q, rank: i + 1, diff: g.scores[q] - g.scores[0], han: A.needFor(g, 0, q, 'tsumo')?.han ?? 99, ...A.climb(g, 0, q, i + 1) }
      : { q, rank: i + 1, diff: g.scores[q] - g.scores[0], ...A.passed(g, q, 0) });
    return { rank: me + 1, last, rows, up: me ? rows[me - 1] : null, down: rows[me + 1] || null };
  }
  // だれを相手に、いくら要るか。目標の札と「点差」の図の元になる
  // up: 上の人を抜く / top: いま1位で、2位に抜かれる点 / reach: 30000点に届かせる / null: まだ全員が並んでいる
  function chase(g, t = table(g)) {
    const late = t.last && g.ext && !G.finalHand(g) && Math.max(...g.scores) < G.GOAL;
    if (late && (G.extra(g) || t.rank === 1)) return { kind: 'reach', gap: G.GOAL - g.scores[0], tsumo: A.reachFor(g, 0, true), other: A.reachFor(g, 0, false) };
    if (!t.last && !t.rows.some(r => r.diff)) return null;
    if (t.rank === 1) return { kind: 'top', q: t.down.q, gap: -t.down.diff, direct: t.down.direct, tsumo: t.down.tsumo, other: t.down.other };
    const r = pickUp(t); return { kind: 'up', q: r.q, rank: r.rank, gap: r.diff, direct: r.direct, tsumo: r.tsumo, other: r.other };
  }
  // 満貫までのツモで届くなら、そのいちばん上の順位。なければ1つ上。Aim.target と同じ選び方
  const pickUp = t => t.rows.slice(0, t.rank - 1).find(r => r.han <= 5) || t.rows[t.rank - 2];
  // この局で目指す点。最終局は順位を上げるのに要る点(ロンならいくら)、それまでは目安
  function goal(g) {
    const t = table(g), a = A.target(g, 0), oya = G.dealer(g) === 0, pt = a.han >= 13 ? 32000 * (oya ? 1.5 : 1) : R.points(Math.max(1, a.han), 30, oya, false).total;
    const row = t.last && t.rank > 1 && !(g.ext && !G.finalHand(g) && Math.max(...g.scores) < G.GOAL && G.extra(g)) ? pickUp(t) : null;
    return { ...t, title: a.title, text: a.text, pt, row, to: chase(g, t) };
  }

  // ---- 目指す完成形 ----
  // 順位の条件 to(chase の戻り値)に、和了 e が届くか。{ other, tsumo, direct } はその和了り方で足りるか。条件のない局面では null
  function reach(g, e, to) {
    if (!to || to.kind === 'top') return null;
    if (to.kind === 'reach') { const v = e.pt + g.honba * 300; return { other: v >= to.gap - g.sticks * 1000, tsumo: !!e.tsumo && e.tsumo.total + g.honba * 300 >= to.gap - g.sticks * 1000, direct: v >= to.gap - g.sticks * 1000 }; }
    return { other: after(g, e.pt, 'other') <= to.rank, tsumo: !!e.tsumo && after(g, e.tsumo, 'tsumo') <= to.rank, direct: after(g, e.pt, to.q) <= to.rank };
  }
  // いまの手で目指す形を1つ選ぶ。残っている牌だけで作りやすさを見積もり、点数を掛ける。狙いの役 aim({ key, name })が入り、順位の条件に届く形を優先する
  // { sh, tiles: 鳴いた面子を除く完成形, need: まだ手にない牌(tiles の一部), win: 最後に来る牌, end: 点数と役, ok: reach の結果 }。和了れる形がなければ null
  function plan(g, ids, aim = null, melds = g.pl[0].melds) {
    const o = outlook(g, ids, melds, { key: aim?.key }); if (!o?.ends.length) return null;
    const to = chase(g), bare = n => n.replace(/^立直$/, 'リーチ').replace(/\(.*/, ''), want = bare(aim?.name || ''), tile = want.startsWith('役牌 ') ? want.slice(3) : '', gain = new Map();
    const worth = x => { const key = x.e.pt; if (!gain.has(key)) { const r = reach(g, x.show(), to); gain.set(key, !r ? 1 : r.other ? 1.6 : r.tsumo || r.direct ? 1.4 : 1); } return gain.get(key); };
    let best = null;
    const fits = e => want && e.r.yaku.some(y => tile ? y[0].endsWith(' ' + tile) : bare(y[0]) === want), meant = o.ends.filter(x => fits(x.e)); // 狙いの役が入る形があれば、その中から選ぶ
    for (const x of meant.length ? meant : o.ends) {
      const e = x.e, need = e.full.filter(i => !ids.includes(i)), used = Array(34).fill(0); let v = e.pt * worth(x);
      for (const i of need) v *= Math.max(0, o.left(kind(i)) - used[kind(i)]++) / 12; // 1種4枚が残る牌を、終わりまでに1枚引く見込みのおおよそ
      if (!best || v > best.v) best = { v, x, need };
    }
    if (!best.v) return null;
    const end = best.x.show(), { full, id } = best.x.e;
    return { sh: o.sh, tiles: [...full].sort((a, b) => a - b), need: best.need, win: id, end, ok: reach(g, end, to), to };
  }

  // ---- 親番を使う作戦 ----
  const MAN = 5; // 満貫。これより高い和了は、あてにしない
  const num = n => n.toLocaleString('ja-JP');
  // 自分の親番(1.5倍と連荘)と、抜く相手の親番(ツモれば倍払う)を、残りの局から探す。延長の局は数えない
  // { key, title, text, floor: この局で要る点。これより安い和了だと、残りの局に満貫をツモっても届かない }。言うことがなければ null
  function deal(g, to = chase(g)) {
    const at = h => ({ ...g, hand: h, honba: 0, sticks: 0 }), own = h => (g.first + h) % 4, d = own(g.hand), later = []; for (let h = g.hand + 1; h < g.length; h++) later.push(h);
    const say = (key, title, text, more = {}) => ({ key, title, text, ...more }), mine = later.find(h => own(h) === 0);
    if (!to) return d === 0 ? say('start', '親番だ。先に抜け出せ', '和了ると点は子の1.5倍で、もう1局続く。') : null;
    if (to.kind === 'reach') return d === 0 ? say('mine', '親番だ。続けて届かせろ', '点は子の1.5倍。1回で届かなくても、和了れば連荘でもう1局ある。') : null;
    const who = g.names[to.q];
    if (to.kind === 'top') return d === 0 ? say('keep', '親番のトップだ。守りを忘れるな', '和了れば連荘で伸びる。ただし、ツモられると子の倍を払う。')
      : d === to.q ? say('stop', `2位の${who}が親だ。流せ`, `1,000点でもいいので先に和了れ。${who}の親番が終わり、連荘で追いつかれる道が消える。`) : null;
    const gap = to.gap, near = (h, s = g.scores) => { const r = A.climb({ ...at(h), scores: s }, 0, to.q, to.rank).tsumo; return r && r.han <= MAN ? r : null; };
    if (d === 0) { const once = gap <= 16000;
      return say('mine', `親番だ。ここで${who}をまくれ`, `満貫ツモは4,000点オールで、${who}との差が16,000点縮まる。${once ? `差は${num(gap)}点なので、1回で届く。` : `差は${num(gap)}点。1回では足りないので、連荘で2回取れ。`}安い和了でも親は続くので、むだにならない。`); }
    if (mine !== undefined) { const r = near(mine), name = G.roundName(at(mine));
      return say('wait', `勝負は${name}の親番`, `${r ? `いまの差のままでも、親番に${r.text}をツモれば${to.rank}位になる。` : `親番の満貫ツモで縮まるのは16,000点。差は${num(gap)}点なので、それまでに詰めておけ。`}この局は、安くても早い和了で親番につなげ。`); }
    // もう自分の親番は来ない。安く和了ると、局だけが減る
    const floor = later.length ? A.pays(false, false).find(r => { const s = A.won(g, 0, r, 'other'); return G.ranking({ ...g, scores: s }).indexOf(0) < to.rank || later.some(h => near(h, s)); }) || null : to.other;
    const bite = d === to.q ? `${who}が親なので、満貫ツモなら${who}だけ4,000点払い、差は12,000点縮まる。` : (h => h !== undefined ? `${G.roundName(at(h))}は${who}が親。満貫をツモれば、差は12,000点縮まる。` : '')(later.find(h => own(h) === to.q));
    const least = floor && floor.total <= 1000 ? '' : later.length ? floor ? `この局は${num(floor.total)}点以上で和了れ。それより安いと、残りの局に満貫をツモっても${to.rank}位に届かない。` : `どの和了でも、残り${later.length}局の満貫1回では届かない。いちばん高い手を狙え。` : '';
    const text = least + bite, last = !later.length;
    if (last) return say(d === to.q ? 'bite' : 'last', d === to.q ? `最後の局は${who}が親だ。ツモで狙え` : `${G.roundName(g)}。届く形で和了れ`, `${bite}${to.rank}位に届かない安い和了では、順位は変わらない。`, { floor, last });
    return say(d === to.q ? 'bite' : 'gone', d === to.q ? `${who}の親番だ。ツモって差を詰めろ` : least ? '親番はもう来ない。安く和了るな' : '親番はもう来ない。1局ずつ詰めろ', text || `残り${later.length + 1}局。満貫ツモで差は10,000点縮まる。`, { floor, last });
  }

  // ---- 引くときの牌 ----
  // risk: Read.risks の戻り値。牌の種類ごとに、安全なほうから並べて3つに分ける
  function bins(ids, risk) {
    const l = [...new Set(ids.map(kind))].map(k => ({ k, n: ids.filter(i => kind(i) === k).length, ...risk(k) })).sort((a, b) => a.v - b.v || a.k - b.k);
    return { safe: l.filter(x => x.v < SAFE), mid: l.filter(x => x.v >= SAFE && x.v < DANGER), bad: l.filter(x => x.v >= DANGER).reverse() };
  }
  // 引くか押すか。r は指導役の分析
  const stance = r => !r ? '' : r.mode === 'fold' ? r.around ? 'around' : 'fold' : r.threats?.length ? 'push' : '';
  return { SAFE, DANGER, outlook, plan, reach, deal, after, table, chase, goal, bins, stance };
})();
if (typeof module !== 'undefined') module.exports = Edge;
