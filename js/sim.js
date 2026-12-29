// 解析。見えない牌を配り直して最後まで打たせる、を繰り返して、選択肢ごとの平均収支を比べる
if (typeof importScripts === 'function') importScripts('rules.js', 'game.js', 'rank.js', 'coach.js');
const Sim = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const K = typeof Rank !== 'undefined' ? Rank : require('./rank.js');
  const { kind, count } = R;
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clone = g => { const { log, tally, start, acts, all, judge, obs, book, guess, times, sec, nags, loop, spots, purse, story, path, dream, ahead, ...rest } = g; return JSON.parse(JSON.stringify(rest)); };

  // ---- 棋譜: 局の始まりと操作の列だけを持ち、途中の局面は打ち直して作る ----
  function begin(g) { g.start = clone(g); g.acts = []; }
  function rebuild(start, acts, n = acts.length) {
    const g = clone(start);
    for (let i = 0; i < n; i++) G.act(g, acts[i][0], acts[i][1]);
    return g;
  }

  // ---- 見えない牌の配り直し ----
  // 他家の手の進み具合。配り直した手の平均シャンテン数が、自動対局の実測に合うように決めた巡目ごとの値(門前 / 鳴いた手)
  const SPEED = [3.6, 3.15, 2.6, 2.35, 2.1, 1.8, 1.6, 1.6], SPEED_OPEN = [2.3, 2, 1.6, 1.3, 1, 0.6, 0.5, 0.4];
  function pickWeighted(ws, rnd) { let t = 0; for (const w of ws) t += w[1]; t *= rnd(); for (const w of ws) if ((t -= w[1]) < 0) return w[0]; return null; }
  // リーチ者の手: 残り牌から和了形を組み、1枚抜いてテンパイにする。捨て牌でフリテンになる形は除く
  function tenpaiHand(pool, sets, ng, rnd) {
    for (let tries = 0; tries < 200; tries++) {
      const c = count(pool), h = new Array(34).fill(0);
      const take = (k, n) => { c[k] -= n; h[k] += n; };
      if (sets === 4 && rnd() < 0.04) {
        for (let i = 0; i < 7; i++) { const k = pickWeighted(c.map((n, k) => [k, n >= 2 && !h[k] ? n * (n - 1) : 0]), rnd); if (k !== null) take(k, 2); }
      } else {
        for (let i = 0; i < sets; i++) {
          const ws = [];
          for (let k = 0; k < 34; k++) {
            if (c[k] >= 3) ws.push([[k, 0], c[k] * (c[k] - 1) * (c[k] - 2) / 6]);
            if (k < 27 && k % 9 < 7) ws.push([[k, 1], c[k] * c[k + 1] * c[k + 2]]);
          }
          const s = pickWeighted(ws, rnd); if (!s) break;
          if (s[1]) { take(s[0], 1); take(s[0] + 1, 1); take(s[0] + 2, 1); } else take(s[0], 3);
        }
        const k = pickWeighted(c.map((n, k) => [k, n * (n - 1)]), rnd); if (k !== null) take(k, 2);
      }
      if (h.reduce((a, b) => a + b, 0) !== sets * 3 + 2) continue;
      const out = pickWeighted(h.map((n, k) => [k, n]), rnd); h[out]--;
      const w = R.waits(h, 4 - sets);
      if (!w.length || w.some(k => ng.has(k))) continue;
      const ids = [], left = pool.slice();
      for (let k = 0; k < 34; k++) for (let i = 0; i < h[k]; i++) { const m = left.map((id, j) => kind(id) === k ? j : -1).filter(j => j >= 0); ids.push(left.splice(m[Math.floor(rnd() * m.length)], 1)[0]); }
      return ids;
    }
    return null;
  }
  function redeal(g0, p, rnd) {
    const g = clone(g0); delete g.grow; const ind = new Set(Array.from({ length: g.doraN }, (_, i) => 4 + i * 2)), slots = [];
    g.wall.forEach((_, i) => { if ((i < 14 && i >= g.kans && !ind.has(i)) || (i >= g.pos && i < g.end)) slots.push(i); });
    let pool = slots.map(i => g.wall[i]);
    g.pl.forEach((P, q) => { if (q !== p) pool.push(...P.hand); });
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const drop = ids => { const s = new Set(ids); pool = pool.filter(i => !s.has(i)); };
    const others = [0, 1, 2, 3].filter(q => q !== p).sort((a, b) => !!g.pl[b].riichi - !!g.pl[a].riichi);
    for (const q of others) {
      const P = g.pl[q], n = P.hand.length, turn = P.river.length;
      let hand = P.riichi ? tenpaiHand(pool, 4 - P.melds.length, new Set([...P.river.map(d => kind(d.id)), ...P.safe]), rnd) : null;
      if (!hand && turn) {
        const mean = (G.isOpen(P) ? SPEED_OPEN : SPEED)[Math.min(7, turn - 1)], goal = Math.max(0, Math.floor(mean + (rnd() + rnd() - 1) + rnd()));
        let best = 9;
        for (let t = 0; t < 60 && best > goal; t++) {
          const at = Math.floor(rnd() * pool.length), h = []; let step = 1 + Math.floor(rnd() * (pool.length - 1));
          while (gcd(step, pool.length) > 1) step++;
          for (let i = 0; i < n; i++) h.push(pool[(at + i * step) % pool.length]);
          const s = R.shanten(count(h), P.melds.length);
          if (s < best) { best = s; hand = h; }
        }
      }
      hand ??= pool.slice(0, n);
      drop(hand); P.hand = hand.sort((a, b) => a - b);
    }
    // 他家の番なら、ツモ牌も配り直した手の中の1枚にする
    if (g.phase === 'discard' && g.turn !== p && g.drawn !== null) g.drawn = g.pl[g.turn].hand[Math.floor(rnd() * g.pl[g.turn].hand.length)];
    slots.forEach((i, j) => { g.wall[i] = pool[j]; });
    if (g.phase === 'react') { const { id, from, chankan } = g.react; G.offer(g, from, id, chankan); }
    return g;
  }
  const gcd = (a, b) => b ? gcd(b, a % b) : a;

  // ---- 局の終わりまで打たせる ----
  function finish(g, p, base) {
    let guard = 0;
    while (g.phase !== 'end') { if (++guard > 900) throw new Error('終わらない局'); const q = G.waitingFor(g)[0]; G.act(g, q, C.decide(g, q)); }
    const r = g.result, wins = r.wins || [], me = wins.find(w => w.p === p);
    return {
      pt: K.after(g, p), gain: r.before[p] + r.delta[p] - base, win: !!me, deal: wins.length > 0 && wins[0].from === p, draw: r.type !== 'win',
      text: r.type !== 'win' ? r.reason + (r.tenpai?.includes(p) ? '(テンパイ)' : '') : null,
      wins: wins.map(w => ({ p: w.p, from: w.from, total: w.r.total, limit: w.r.limit, yaku: w.r.yaku.map(y => y[0]) })),
    };
  }

  // ---- 比べる選択肢 ----
  const same = (a, b) => a.t === b.t && a.id === b.id && a.k === b.k && String(a.use || '') === String(b.use || '');
  function options(g, p, must, max = 4) {
    const acts = G.actions(g, p), out = [], add = a => { if (a && !out.some(o => same(o, a))) out.push(a); };
    if (g.phase === 'react') { if (must) add(must); add(C.callAdvice(g, p).a); add({ t: 'pass' }); acts.filter(a => a.t !== 'ron').forEach(a => out.length < max && add(a)); return out; }
    const r = C.analyze(g, p), can = id => acts.some(a => a.t === 'riichi' && a.id === id);
    if (must) add(must);
    if (acts.some(a => a.t === 'tsumo')) add({ t: 'tsumo' });
    add({ t: r.riichi ? 'riichi' : 'discard', id: r.best.id });
    if (can(r.best.id)) add({ t: r.riichi ? 'discard' : 'riichi', id: r.best.id });
    for (const o of r.list) if (out.length < max && !out.some(a => a.id !== undefined && kind(a.id) === o.k)) add({ t: can(o.id) && !o.furiten ? 'riichi' : 'discard', id: o.id });
    return out;
  }
  const stat = () => ({ n: 0, sum: 0, pt: 0, win: 0, deal: 0, draw: 0 });
  function add(s, r) { s.n++; s.sum += r.gain; s.pt += r.pt; s.win += r.win; s.deal += r.deal; s.draw += r.draw; }

  // 1回分: 同じ配り直しに対して全部の選択肢を試す(運をそろえて比べる)
  function trialMoves(g, p, opts, seed) {
    const base = g.scores[p], d = redeal(g, p, seeded(seed)); d.light = true;
    return opts.map(a => { const x = clone(d); x.style = {}; G.act(x, p, a); return finish(x, p, base); }); // 相手の個性は見えない情報なので、標準の打ち手とみなす
  }
  // 1回分: 自分の配牌はそのまま、山と他家の手を配り直して、型ごとに打たせる
  function trialStyles(start, p, styles, seed) {
    const base = start.scores[p], d = redeal(start, p, seeded(seed)); d.light = true;
    return styles.map(s => { const x = clone(d); x.style = { [p]: s }; return finish(x, p, base); });
  }
  // 実際の牌山のまま、型を変えて打ち直す
  function sameWall(start, p, styles) {
    return styles.map(s => { const x = clone(start); x.style = { ...start.style, [p]: s }; return finish(x, p, start.scores[p]); });
  }
  // 実際の牌山のまま、n手目だけ変えて続きを標準の打ち手に任せる
  function sameWallFrom(start, acts, n, p, opts) {
    return opts.map(a => { const x = rebuild(start, acts, n); G.act(x, p, a); return finish(x, p, start.scores[p]); });
  }
  // 仕事のまとまりを実行して、選択肢ごとの統計と、先頭の選択肢との差の統計を返す
  function run(job) {
    const N = job.kind === 'styles' ? job.styles.length : job.opts.length, st = Array.from({ length: N }, stat), rs = [];
    const g = job.kind === 'styles' ? job.start : rebuild(job.start, job.acts);
    for (let i = 0; i < job.count; i++) {
      const r = job.kind === 'styles' ? trialStyles(g, job.p, job.styles, job.seed + i) : trialMoves(g, job.p, job.opts, job.seed + i);
      r.forEach((x, j) => add(st[j], x)); rs.push(r.map(x => x.pt));
    }
    return { st, pts: rs };
  }
  // 試行ごとの最終ポイントから、2つの選択肢の差の標準誤差を出す
  function summary(pts, i, j) {
    const d = pts.map(r => r[i] - r[j]), m = d.reduce((a, b) => a + b, 0) / d.length;
    return { diff: m, se: Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, d.length - 1) / d.length) };
  }
  return { begin, rebuild, redeal, finish, options, same, run, sameWall, sameWallFrom, summary, seeded, clone, stat };
})();
if (typeof module !== 'undefined') module.exports = Sim;
if (typeof importScripts === 'function') self.onmessage = e => self.postMessage({ id: e.data.id, r: Sim.run(e.data) });
