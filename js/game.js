// 対局の進行。状態 g はただの JSON なので、そのまま保存・再開・サーバー送信ができる
const Game = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const { kind, count, isYao } = R;
  const isRed = (g, id) => g.red && R.isRed(id);
  const sum = a => a.reduce((s, n) => s + n, 0);

  function create({ length = 4, red = true, names = ['あなた', 'CPU 南', 'CPU 西', 'CPU 北'], random = Math.random, ext = true } = {}) {
    const g = { v: 1, length, red, ...(ext && { ext }), names, scores: [25000, 25000, 25000, 25000], hand: 0, honba: 0, sticks: 0, first: Math.floor(random() * 4), phase: 'end' };
    deal(g, random);
    return g;
  }
  const dealer = g => (g.first + g.hand) % 4;
  const seatWind = (g, p) => (p - dealer(g) + 4) % 4;
  const roundWind = g => Math.floor(g.hand / 4) % 4;
  // 延長(東風戦の南入、半荘の西入)。最終局が終わって誰も30000点に届いていなければ、もう1場まで続ける。
  // 延長中は、誰かが30000点に届いた局で終わる。g.ext が無い対局(以前からの途中の対局、運命の一局)では延長しない
  const GOAL = 30000, extra = g => !!g.ext && g.hand >= g.length;
  const stage = g => g.hand < g.length - 1 ? '' : extra(g) ? R.HONORS[g.length / 4] + '入' : 'オーラス';
  const extName = g => R.HONORS[g.length / 4] + '入', finalHand = g => g.hand >= g.length - 1 + (g.ext ? 4 : 0);
  // 局が終わって点数が scores になったとき、対局も終わるか。s は {hand, length, first, ext}、stay は連荘
  function isOver(s, scores, stay, abort) {
    if (scores[0] < 0 || scores[1] < 0 || scores[2] < 0 || scores[3] < 0) return true;
    if (s.hand < s.length - 1) return false;
    if (s.ext && Math.max(scores[0], scores[1], scores[2], scores[3]) < GOAL) return !stay && s.hand + 1 >= s.length + 4;
    if (!stay || (s.ext && s.hand >= s.length)) return true;
    const d = (s.first + s.hand) % 4; if (abort) return false;
    for (let q = 0; q < 4; q++) if (q !== d && (scores[q] > scores[d] || (scores[q] === scores[d] && (q - s.first + 4) % 4 < (d - s.first + 4) % 4))) return false;
    return true; // 親がトップの連荘(アガリやめ)
  }
  const roundName = g => R.HONORS[roundWind(g)] + (g.hand % 4 + 1) + '局';

  function deal(g, random = Math.random) {
    const w = Array.from({ length: 136 }, (_, i) => i);
    for (let i = 135; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; }
    // 先頭14枚が王牌: 0-3 嶺上牌, 4,6,8,10,12 ドラ表示, 5,7,9,11,13 裏
    g.wall = w; g.pos = 14; g.end = 136; g.kans = 0; g.doraN = 1; g.pendingDora = 0;
    g.pl = [0, 1, 2, 3].map(() => ({ hand: w.slice(g.pos, g.pos += 13).sort((a, b) => a - b), melds: [], river: [], riichi: 0, ippatsu: false, furiten: false, safe: [] }));
    g.turn = dealer(g); g.drawn = null; g.calls = 0; g.result = null; g.kuikae = []; g.rinshan = false; g.react = null; g.riichiPending = null;
    draw(g);
  }
  const left = g => g.end - g.pos;
  const indicators = g => Array.from({ length: g.doraN }, (_, i) => g.wall[4 + i * 2]);
  const uraIndicators = g => Array.from({ length: g.doraN }, (_, i) => g.wall[5 + i * 2]);

  function draw(g, rinshan = false) {
    if (!rinshan && left(g) <= 0) return exhaust(g);
    // ごほうび麻雀の「大化け」だけ: あなたが引く牌を、並べておいた牌と入れ替える。ほかのモードに g.grow はない
    if (g.grow?.length && g.turn === 0 && !rinshan) { const j = g.wall.indexOf(g.grow.shift(), g.pos); if (j >= 0 && j < g.end) [g.wall[g.pos], g.wall[j]] = [g.wall[j], g.wall[g.pos]]; }
    const id = rinshan ? g.wall[g.kans - 1] : g.wall[g.pos++];
    g.pl[g.turn].hand.push(id);
    g.drawn = id; g.rinshan = rinshan; g.phase = 'discard'; g.kuikae = [];
  }

  const isOpen = P => P.melds.some(m => m.type !== 'ankan');
  function meldCount(P) { return count(P.melds.flatMap(m => m.tiles)); }
  const waitsOf = P => R.waits(count(P.hand), P.melds.length, meldCount(P));
  const isFuriten = (g, p, w = waitsOf(g.pl[p])) => {
    const P = g.pl[p];
    return P.furiten || w.some(k => P.river.some(d => kind(d.id) === k));
  };

  // 手 hand(和了牌込み)で和了したときの点。役なしは null
  function score(g, p, hand, win, tsumo, over = {}) {
    const P = g.pl[p], ids = [...hand, ...P.melds.flatMap(m => m.tiles)];
    const d = indicators(g).map(i => R.doraOf(kind(i))), u = uraIndicators(g).map(i => R.doraOf(kind(i)));
    const cnt = ds => sum(ds.map(k => ids.filter(i => kind(i) === k).length));
    return R.evaluate({
      conc: count(hand), melds: P.melds, win: kind(win), tsumo, seat: seatWind(g, p), round: roundWind(g), dealer: p === dealer(g),
      riichi: P.riichi, ippatsu: P.ippatsu, last: left(g) === 0, rinshan: tsumo && g.rinshan, chankan: false,
      first: tsumo && !g.calls && !P.river.length && !P.melds.length,
      dora: cnt(d), red: ids.filter(i => isRed(g, i)).length, ura: P.riichi && !over.hideUra ? cnt(u) : 0, ...over,
    });
  }

  // ---- 手番でできること ----
  function turnActions(g) {
    const p = g.turn, P = g.pl[p], acts = [], c = count(P.hand), after = g.drawn === null; // after: 鳴いた直後
    if (!after && R.shanten(c, P.melds.length) === -1 && score(g, p, P.hand, g.drawn, true)) acts.push({ t: 'tsumo' });
    if (P.riichi) acts.push({ t: 'discard', id: g.drawn });
    else for (const id of P.hand) if (!g.kuikae.includes(kind(id))) acts.push({ t: 'discard', id });
    if (after) return acts;
    if (!P.riichi && !isOpen(P) && g.scores[p] >= 1000 && left(g) >= 4 && R.shanten(c, P.melds.length) <= 0) {
      const mc = meldCount(P);
      for (const id of P.hand) {
        c[kind(id)]--;
        if (R.waits(c, P.melds.length, mc).length) acts.push({ t: 'riichi', id });
        c[kind(id)]++;
      }
    }
    if (left(g) > 0 && g.kans < 4) {
      for (let k = 0; k < 34; k++) if (c[k] === 4) {
        if (P.riichi) { // リーチ後は待ちが変わらない暗槓だけ
          if (kind(g.drawn) !== k) continue;
          c[k] = 3; const a = R.waits(c, P.melds.length).join(); c[k] = 0; const b = R.waits(c, P.melds.length + 1).join(); c[k] = 4;
          if (a !== b) continue;
        }
        acts.push({ t: 'ankan', k });
      }
      for (const m of P.melds) if (m.type === 'pon' && c[m.k]) acts.push({ t: 'kakan', k: m.k });
    }
    if (!g.calls && !P.river.length && R.YAO.filter(k => c[k]).length >= 9) acts.push({ t: 'kyuushu' });
    return acts;
  }

  // ---- 他家の捨て牌に対してできること ----
  function reactActions(g, p, id, from, chankan) {
    const P = g.pl[p], k = kind(id), c = count(P.hand), acts = [];
    const w = waitsOf(P);
    if (w.includes(k) && !isFuriten(g, p, w) && score(g, p, [...P.hand, id], id, false, { chankan, rinshan: false, first: false })) acts.push({ t: 'ron' });
    if (chankan || P.riichi || left(g) <= 0) return acts;
    const okAfter = (use, banned) => { const h = P.hand.filter(i => !use.includes(i)); return h.some(i => !banned.includes(kind(i))); };
    const pick = k => { // 赤あり・なしの組を区別して選べるように
      const s = P.hand.filter(i => kind(i) === k); return { red: s.filter(i => isRed(g, i)), norm: s.filter(i => !isRed(g, i)) };
    };
    if (c[k] >= 2) {
      const { red, norm } = pick(k);
      const opts = [];
      if (red.length && norm.length) opts.push([red[0], norm[0]]);
      if (norm.length >= 2) opts.push([norm[0], norm[1]]);
      for (const use of opts) if (okAfter(use, [k])) acts.push({ t: 'pon', use });
    }
    if (c[k] === 3 && g.kans < 4) acts.push({ t: 'minkan', use: P.hand.filter(i => kind(i) === k) });
    if (p === (from + 1) % 4 && k < 27) {
      for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
        const r = k % 9;
        if (r + a < 0 || r + b > 8 || !c[k + a] || !c[k + b]) continue;
        const A = pick(k + a), B = pick(k + b), one = x => [x.red[0], x.norm[0]].filter(i => i !== undefined);
        for (const i of one(A)) for (const j of one(B)) {
          const use = [i, j], banned = kuikaeOf(k, use);
          if (okAfter(use, banned)) acts.push({ t: 'chi', use });
        }
      }
    }
    return acts;
  }
  function kuikaeOf(k, use) {
    const [a, b] = use.map(kind).sort((x, y) => x - y), out = [k];
    if (b === a + 1) { if (k === a - 1 && b % 9 < 8) out.push(b + 1); if (k === b + 1 && a % 9 > 0) out.push(a - 1); }
    return out;
  }

  // 今その人が選べる手。空なら待つ番ではない
  function actions(g, p) {
    if (g.phase === 'discard') return g.turn === p ? turnActions(g) : [];
    if (g.phase === 'react' && g.react.opts[p] && !g.react.ans[p]) return [...g.react.opts[p], { t: 'pass' }];
    return [];
  }
  const waitingFor = g => [0, 1, 2, 3].filter(p => g.phase === 'discard' ? g.turn === p : g.phase === 'react' && g.react.opts[p] && !g.react.ans[p]);

  function act(g, p, a) {
    const legal = actions(g, p).some(x => x.t === a.t && x.id === a.id && x.k === a.k && String(x.use || '') === String(a.use || ''));
    if (!legal) throw new Error('できない操作です: ' + JSON.stringify(a));
    if (g.phase === 'react') { g.react.ans[p] = a; if (!waitingFor(g).length) resolve(g); return; }
    const P = g.pl[p];
    if (a.t === 'tsumo') return win(g, [p], null, g.drawn);
    if (a.t === 'kyuushu') return abort(g, '九種九牌');
    if (a.t === 'discard' || a.t === 'riichi') return discard(g, p, a.id, a.t === 'riichi');
    if (a.t === 'ankan') {
      const tiles = P.hand.filter(i => kind(i) === a.k);
      P.hand = P.hand.filter(i => kind(i) !== a.k).sort((x, y) => x - y);
      P.melds.push({ type: 'ankan', k: a.k, tiles });
      return kanDraw(g, true);
    }
    if (a.t === 'kakan') {
      const id = P.hand.find(i => kind(i) === a.k), m = P.melds.find(m => m.type === 'pon' && m.k === a.k);
      P.hand = P.hand.filter(i => i !== id).sort((x, y) => x - y);
      m.type = 'kakan'; m.tiles.push(id); m.added = id;
      return offer(g, p, id, true);
    }
  }

  function discard(g, p, id, riichi) {
    const P = g.pl[p], tsumogiri = id === g.drawn;
    P.hand = P.hand.filter(i => i !== id).sort((a, b) => a - b);
    if (!P.riichi) P.furiten = false;
    P.ippatsu = false;
    if (riichi) { P.riichi = !g.calls && !P.river.length ? 2 : 1; g.riichiPending = p; }
    P.river.push({ id, tsumogiri, riichi });
    g.drawn = null; g.rinshan = false; g.kuikae = [];
    while (g.pendingDora) { g.pendingDora--; g.doraN++; }
    offer(g, p, id, false);
  }

  function offer(g, from, id, chankan) {
    const opts = {};
    for (let i = 1; i < 4; i++) { const q = (from + i) % 4, a = reactActions(g, q, id, from, chankan); if (a.length) opts[q] = a; }
    g.react = { id, from, chankan, opts, ans: {} };
    g.phase = 'react';
    if (!Object.keys(opts).length) resolve(g);
  }

  function resolve(g) {
    const { id, from, chankan, ans } = g.react, k = kind(id);
    const order = [1, 2, 3].map(i => (from + i) % 4);
    const rons = order.filter(q => ans[q]?.t === 'ron');
    if (rons.length) { if (g.riichiPending !== null) g.riichiPending = null; return win(g, rons, from, id); }
    // 見逃し・役なしの和了牌は同巡フリテン(リーチ後はその局ずっと)
    for (const q of order) { if (waitsOf(g.pl[q]).includes(k)) g.pl[q].furiten = true; if (g.pl[q].riichi && !chankan) g.pl[q].safe.push(k); }
    g.react = null;
    if (g.riichiPending !== null) {
      g.scores[g.riichiPending] -= 1000; g.sticks++; g.pl[g.riichiPending].ippatsu = true; g.riichiPending = null;
      if (g.pl.every(P => P.riichi)) return abort(g, '四家立直');
    }
    if (chankan) return kanDraw(g, false);
    if (g.kans === 4 && new Set(g.pl.flatMap((P, i) => P.melds.filter(m => m.type !== 'chi' && m.type !== 'pon').map(() => i))).size > 1) return abort(g, '四槓散了');
    const caller = order.find(q => ans[q]?.t === 'pon' || ans[q]?.t === 'minkan') ?? order.find(q => ans[q]?.t === 'chi');
    if (caller === undefined) {
      if (!g.calls && k >= 27 && k < 31 && g.pl.every(P => P.river.length === 1 && kind(P.river[0].id) === k)) return abort(g, '四風連打');
      g.turn = (from + 1) % 4;
      return draw(g);
    }
    const a = ans[caller], P = g.pl[caller];
    g.pl[from].river.at(-1).called = true;
    P.hand = P.hand.filter(i => !a.use.includes(i));
    P.melds.push({ type: a.t, k: a.t === 'chi' ? Math.min(k, ...a.use.map(kind)) : k, tiles: [...a.use, id], called: id, from });
    g.turn = caller; g.drawn = null;
    if (a.t === 'minkan') return kanDraw(g, false);
    clearFirst(g);
    g.kuikae = a.t === 'chi' ? kuikaeOf(k, a.use) : [k];
    g.phase = 'discard';
  }
  function clearFirst(g) { g.calls++; for (const P of g.pl) P.ippatsu = false; }
  function kanDraw(g, concealed) {
    clearFirst(g); g.kans++; g.end--; g.react = null;
    if (concealed) g.doraN++; else g.pendingDora++;
    draw(g, true);
  }

  // ---- 局の終わり ----
  function win(g, ps, from, id) {
    const delta = [0, 0, 0, 0], wins = [], d = dealer(g);
    ps.forEach((p, i) => {
      const P = g.pl[p], tsumo = from === null, hand = tsumo ? P.hand : [...P.hand, id];
      const r = score(g, p, hand, id, tsumo, tsumo ? {} : { chankan: g.react.chankan, rinshan: false, first: false });
      const honba = i === 0 ? g.honba : 0;
      if (tsumo) for (let q = 0; q < 4; q++) { if (q !== p) { const pay = (q === d ? r.fromDealer : r.fromChild) + honba * 100; delta[q] -= pay; delta[p] += pay; } }
      else { const pay = r.total + honba * 300; delta[from] -= pay; delta[p] += pay; }
      if (i === 0) { delta[p] += g.sticks * 1000; g.sticks = 0; }
      wins.push({ p, from, id, hand: hand.filter(x => x !== id), melds: P.melds, r, riichi: !!P.riichi });
    });
    finish(g, { type: 'win', wins, delta, ura: wins.some(w => w.riichi) ? uraIndicators(g) : null }, ps.includes(d), true);
  }
  function exhaust(g) {
    const tenpai = [0, 1, 2, 3].filter(p => waitsOf(g.pl[p]).length), delta = [0, 0, 0, 0], d = dealer(g);
    const nagashi = [0, 1, 2, 3].filter(p => g.pl[p].river.every(x => isYao(kind(x.id)) && !x.called));
    if (nagashi.length) for (const p of nagashi) for (let q = 0; q < 4; q++) { if (q !== p) { const pay = p === d || q === d ? 4000 : 2000; delta[q] -= pay; delta[p] += pay; } }
    else if (tenpai.length % 4) for (let p = 0; p < 4; p++) delta[p] = tenpai.includes(p) ? 3000 / tenpai.length : -3000 / (4 - tenpai.length);
    finish(g, { type: 'draw', reason: nagashi.length ? '流し満貫' : '流局', tenpai, nagashi, delta }, tenpai.includes(d), false);
  }
  const abort = (g, reason) => finish(g, { type: 'abort', reason, delta: [0, 0, 0, 0] }, true, false);

  function finish(g, result, stay, won) {
    g.result = result; g.phase = 'end'; g.react = null;
    result.before = g.scores.slice();
    g.scores = g.scores.map((s, i) => s + result.delta[i]);
    const top = ranking(g)[0];
    result.next = stay ? { hand: g.hand, honba: g.honba + 1 } : { hand: g.hand + 1, honba: won ? 0 : g.honba + 1 };
    result.over = isOver(g, g.scores, stay, result.type === 'abort');
    if (result.over && g.sticks) { g.scores[top] += g.sticks * 1000; g.sticks = 0; }
  }
  function next(g, random) {
    if (g.phase !== 'end') return;
    if (g.result.over) { g.phase = 'over'; return; }
    g.hand = g.result.next.hand; g.honba = g.result.next.honba;
    deal(g, random);
  }
  // 同点は起家に近いほうが上
  const ranking = g => [0, 1, 2, 3].sort((a, b) => g.scores[b] - g.scores[a] || (a - g.first + 4) % 4 - (b - g.first + 4) % 4);
  // 25000点持ち30000点返し、順位点 20-10
  function finalPoints(g) {
    const pt = [0, 0, 0, 0];
    ranking(g).forEach((p, i) => { pt[p] = Math.round((g.scores[p] - 30000) / 100) / 10 + [40, 10, -10, -20][i]; });
    return pt;
  }

  return { isRed, offer, create, deal, next, actions, act, waitingFor, dealer, seatWind, roundWind, roundName, GOAL, extra, extName, stage, finalHand, isOver, left, indicators, waitsOf, isFuriten, isOpen, meldCount, score, ranking, finalPoints };
})();
if (typeof module !== 'undefined') module.exports = Game;
