// 「推しとごほうび麻雀」の配牌。いじるのは、あなたの最初の13枚と、最初のドラ表示牌だけ。
// 公平に切った山の中で牌を入れ替えるので、ツモと相手の配牌はくじ引きのまま。相手の打ち手には何も教えない
// 「大化け」だけは別で、配牌は平凡なまま、あなたのツモに役満の材料が混ざる(grow)。となりの推しも行き先は知らず、手牌だけを見て助言する(guide)
const Joy = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const { kind, count } = R;
  // 配牌の気前のよさ。away: テンパイまでの手数
  const LEVELS = [
    { key: 'nice', name: 'ごきげん', note: 'あと2手', away: 2 },
    { key: 'rich', name: 'ごほうび', note: 'あと1手', away: 1 },
    { key: 'wild', name: 'やりたい放題', note: '最初からテンパイ', away: 0 },
    { key: 'grow', name: '大化け', note: 'ツモで役満に育つ', away: 5 },
  ];
  const int = (r, n) => Math.floor(r() * n), pick = (r, l) => l[int(r, l.length)];
  const mix = (r, l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = int(r, i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const run = k => [k, k + 1, k + 2], tri = k => [k, k, k], two = k => [k, k];
  const okay = l => Math.max(...count4(l)) <= 4;
  const count4 = l => { const c = new Array(34).fill(0); for (const k of l) c[k]++; return c; };
  // 和了形を作る。suits の中から面子を選び、ok を満たす牌だけを使う
  const any = (r, n, set) => { const l = []; while (l.length < n) l.push(set(r)); return l; };
  const runIn = (r, s, lo = 0, hi = 6) => run(s * 9 + lo + int(r, hi - lo + 1));
  const GREEN = [19, 20, 21, 23, 25, 32];

  // 和了形(14枚)の作り方。dora: ドラにする牌、w: おまかせで出る割合、yk: 役満
  const HANDS = {
    bomb: { name: 'ドラ爆弾', say: 'ドラが3枚もある！', w: 4, make(r) { const d = int(r, 3) * 9 + 1 + int(r, 7); return { l: [...tri(d), ...any(r, 3, r => runIn(r, int(r, 3), 1, 5)).flat(), ...two(int(r, 3) * 9 + 1 + int(r, 7))], dora: d }; } },
    clean: { name: '清一色', say: 'ほとんど同じ色だよ！', w: 3, make(r) { const s = int(r, 3); return { l: [...any(r, 3, r => runIn(r, s)).flat(), ...(r() < 0.5 ? runIn(r, s) : tri(s * 9 + int(r, 9))), ...two(s * 9 + int(r, 9))] }; } },
    half: { name: '混一色', say: '一色と字牌で染まるよ！', w: 2, make(r) { const s = int(r, 3), h = mix(r, [27, 31, 32, 33]); return { l: [...tri(h[0]), ...any(r, 3, r => runIn(r, s)).flat(), ...two(r() < 0.5 ? h[1] : s * 9 + int(r, 9))] }; } },
    three: { name: '三色同順', say: '同じ並びが3色そろいそう！', w: 2, make(r) { const n = int(r, 7), s = int(r, 3), l = [...run(n), ...run(n + 9), ...run(n + 18), ...runIn(r, s), ...two(int(r, 3) * 9 + 1 + int(r, 7))]; return { l, dora: pick(r, l) }; } },
    line: { name: '一気通貫', say: '1から9までつながりそう！', w: 2, make(r) { const s = int(r, 3), l = [...run(s * 9), ...run(s * 9 + 3), ...run(s * 9 + 6), ...runIn(r, (s + 1 + int(r, 2)) % 3), ...two(int(r, 27))]; return { l, dora: pick(r, l) }; } },
    pon: { name: '対々和', say: 'お友だちがいっぱい！', w: 2, make(r) { const h = mix(r, [27, 31, 32, 33])[0], o = mix(r, Array.from({ length: 27 }, (_, k) => k)).slice(0, 4); return { l: [...tri(h), ...o.slice(0, 3).flatMap(tri), ...two(o[3])], dora: pick(r, o) }; } },
    dragon: { name: '大三元', say: '白、發、中が集まってる！', w: 1, yk: 1, make(r) { return { l: [...tri(31), ...tri(32), ...tri(33), ...runIn(r, int(r, 3)), ...two(int(r, 27))] }; } },
    orphan: { name: '国士無双', say: '端っこの牌ばっかり！ これは……！', w: 1, yk: 1, make(r) { return { l: [...R.YAO, pick(r, R.YAO)] }; } },
    quiet: { name: '四暗刻', say: '同じ牌がどんどん重なってる！', w: 1, yk: 1, make(r) { const o = mix(r, Array.from({ length: 34 }, (_, k) => k)).slice(0, 5); return { l: [...o.slice(0, 4).flatMap(tri), ...two(o[4])] }; } },
    green: { name: '緑一色', say: '全部みどり！ きれい！', w: 1, yk: 1, make(r) { const p = mix(r, [23, 25, 32]); return { l: [...run(19), ...run(19), ...tri(p[0]), ...tri(p[1]), ...two(p[2])] }; } },
    wind: { name: '小四喜', say: '風がこっちに吹いてる！', w: 1, yk: 1, make(r) { const f = mix(r, [27, 28, 29, 30]); return { l: [...f.slice(0, 3).flatMap(tri), ...two(f[3]), ...runIn(r, int(r, 3))] }; } },
  };
  // 好みの手。おまかせは全部の中から、気前のよさに合わせて選ぶ
  const WISHES = [
    { key: 'any', name: 'おまかせ', of: Object.keys(HANDS) },
    { key: 'dora', name: 'ドラどっさり', of: ['bomb'] },
    { key: 'color', name: '染め手', of: ['clean', 'half'] },
    { key: 'neat', name: 'きれいな並び', of: ['three', 'line'] },
    { key: 'pon', name: '対子いっぱい', of: ['pon', 'quiet'] },
    { key: 'yk', name: '役満だけ', of: Object.keys(HANDS).filter(k => HANDS[k].yk) },
  ];
  function choose(r, wish, last) {
    let l = (WISHES.find(w => w.key === wish) || WISHES[0]).of; if (l.length > 1) l = l.filter(k => k !== last); // 同じ手を続けて配らない
    let t = l.reduce((a, k) => a + HANDS[k].w, 0) * r(); for (const k of l) if ((t -= HANDS[k].w) < 0) return k; return l.at(-1);
  }
  // 13枚の種類とドラを決める。和了形から何枚か抜き、関係のない牌に替えて、ちょうど away 手にする
  function plan(r, key, away) {
    for (let n = 0; n < 4000; n++) {
      const x = HANDS[key].make(r); if (!okay(x.l)) continue;
      const keep = mix(r, x.l).slice(away + 1), used = count4([...x.l, ...(x.dora === undefined ? [] : [])]);
      const spare = mix(r, Array.from({ length: 136 }, (_, i) => i >> 2)).filter(k => !x.l.includes(k)).slice(0, away), h = [...keep, ...spare];
      if (key === 'bomb' && keep.filter(k => k === x.dora).length < 3) continue; // ドラは3枚とも最初から持たせる
      const c = count4(h); if (R.shanten(c, 0) !== away) continue;
      if (!away && !R.waits(c, 0, new Array(34).fill(0)).length) continue;
      return { kinds: h, dora: x.dora, need: used };
    }
    return null;
  }
  const before = d => { for (let k = 0; k < 34; k++) if (R.doraOf(k) === d) return k; };
  // 配り終わった局 g の配牌を差し替える。あなた(0番)が親で、まだだれも打っていないこと
  function stack(g, { level = 'rich', wish = 'any', last, random = Math.random } = {}) {
    const key = choose(random, wish, last), p = plan(random, key, LEVELS.find(l => l.key === level)?.away ?? 1); if (!p) return null;
    const w = g.wall, put = (i, j) => { [w[i], w[j]] = [w[j], w[i]]; }, fixed = new Set();
    if (p.dora !== undefined) { const k = before(p.dora), j = w.findIndex(id => kind(id) === k); put(4, j); fixed.add(4); }
    p.kinds.forEach((k, i) => {
      const at = 14 + i, js = w.flatMap((id, j) => kind(id) === k && !fixed.has(j) ? [j] : []); if (!js.length) return;
      put(at, js[int(random, js.length)]); fixed.add(at);
    });
    for (let q = 0; q < 4; q++) g.pl[q].hand = w.slice(14 + q * 13, 27 + q * 13).sort((a, b) => a - b);
    g.drawn = w[g.pos - 1]; g.pl[0].hand.push(g.drawn);
    return key;
  }

  // ---- 大化け: 平凡な配牌が、ツモで役満に育つ ----
  const sum = l => l.reduce((a, b) => a + b, 0), NORMAL = (c, f, nm) => R.shantenNormal(c.map((x, k) => f(k) ? x : 0), nm);
  // 刻子を n 組と対子1つまでの遠さ
  const trips = (c, nm) => { let best = 99; const v = c.map(x => Math.min(3, x)).sort((a, b) => b - a), n = 4 - nm; for (let i = 0; i <= n; i++) best = Math.min(best, n * 3 + 2 - sum(v.filter((_, j) => j !== i).slice(0, n)) - Math.min(2, v[i])); return best - 1; };
  // must の牌を need 枚ずつ持ち、残りは何でもよい形までの遠さ。pair: 頭にする牌
  const forced = (c, melds, must, pair) => {
    const rest = c.slice(); let lack = 0, own = 0, side = 0; for (const m of melds) if (must.includes(m.k)) own++; else side++;
    for (const k of must) { if (melds.some(m => m.k === k)) continue; lack += Math.max(0, 3 - c[k]); rest[k] = 0; }
    if (side + must.length > 4) return 99;
    if (pair === undefined) return lack + R.shantenNormal(rest, must.length + side);
    lack += Math.max(0, 2 - c[pair]); rest[pair] = 0; if (side) return lack - 1; // 頭まで決まるので、残りは1面子
    let d = 3; for (let k = 0; k < 34; k++) { d = Math.min(d, 3 - Math.min(3, rest[k])); if (k < 27 && k % 9 < 7) d = Math.min(d, 3 - [0, 1, 2].filter(i => rest[k + i]).length); } return lack + d - 1;
  };
  const NINE = [3, 1, 1, 1, 1, 1, 1, 1, 3], WINDS = [27, 28, 29, 30], shut = melds => melds.every(m => m.type === 'ankan');
  // 役満ごとの遠さ(0でテンパイ、-1で完成)。c: 手の中の枚数、melds: 鳴いた組。作れなければ 99
  const YK = {
    orphan: { name: '国士無双', far: (c, m) => m.length ? 99 : R.shantenKokushi(c), cue: '端っこの牌と字牌、捨てないで集めよう！' },
    quiet: { name: '四暗刻', far: (c, m) => shut(m) ? trips(c, m.length) : 99, cue: '並びより、同じ牌を重ねよう！' },
    dragon: { name: '大三元', open: 1, far: (c, m) => forced(c, m, [31, 32, 33]), cue: '白、發、中は1枚でも切らないで！' },
    wind: { name: '小四喜', open: 1, far: (c, m) => Math.min(...WINDS.map(p => m.some(x => x.k === p) ? 99 : forced(c, m, WINDS.filter(k => k !== p), p))), cue: '東南西北を、ぜんぶ残そう！' },
    honor: { name: '字一色', open: 1, far: (c, m) => m.every(x => x.k >= 27) ? trips(c.map((x, k) => k >= 27 ? x : 0), m.length) : 99, cue: '字牌だけ残して、数字は全部さようなら！' },
    green: { name: '緑一色', open: 1, far: (c, m) => m.every(x => x.type === 'chi' ? x.k === 19 : GREEN.includes(x.k)) ? NORMAL(c, k => GREEN.includes(k), m.length) : 99, cue: '2、3、4、6、8索と發。緑だけ残そう！' },
    nine: { name: '九蓮宝燈', far: (c, m) => m.length ? 99 : Math.min(...[0, 1, 2].map(s => { let have = 0, more = 0; NINE.forEach((n, i) => { const x = c[s * 9 + i]; have += Math.min(n, x); if (x > n) more = 1; }); return 13 - have - more; })), cue: '1と9を大事に、1色に染めよう！' },
  };
  const tiles = l => { const c = new Array(34).fill(0); for (const id of l) c[kind(id)]++; return c; };
  const meldsOf = P => P.melds.map(m => ({ k: m.k ?? kind(m.tiles[0]), type: m.type }));
  // 育てる役満の形(14枚)
  const GROW = {
    orphan: HANDS.orphan.make, quiet: HANDS.quiet.make, dragon: HANDS.dragon.make, green: HANDS.green.make, wind: HANDS.wind.make,
    honor: r => { const o = mix(r, [27, 28, 29, 30, 31, 32, 33]).slice(0, 5); return { l: [...o.slice(0, 4).flatMap(tri), ...two(o[4])] }; },
    nine: r => { const s = int(r, 3); return { l: [...NINE.flatMap((n, i) => Array(n).fill(s * 9 + i)), s * 9 + int(r, 9)] }; },
  };
  const DRAWS = 8, NEED = 6; // 8回のツモのうち6枚が役満の材料。最後の1枚で完成する
  // g に平凡な配牌を配り、これから引く牌を g.grow に並べる。引く牌は山のいちばん後ろに置いてあり、あなたのツモの番に前の牌と入れ替わる(game.js の draw)
  function grow(g, { last, random: r = Math.random } = {}) {
    const key = pick(r, Object.keys(GROW).filter(k => k !== last));
    for (let n = 0; n < 6000; n++) {
      const l = mix(r, GROW[key](r).l); if (!okay(l)) continue;
      const need = l.slice(0, NEED), hold = l.slice(NEED), t = count4(l), others = mix(r, Array.from({ length: 136 }, (_, i) => i >> 2)).filter(k => !t[k]);
      const junk = others.slice(0, 5), spare = others.slice(5, 5 + DRAWS - NEED), h = [...hold, ...junk], c = count4(h); if (Math.max(...count4([...l, ...junk, ...spare])) > 4) continue;
      const sh = R.shantenNormal(c, 0); if (sh < 3 || sh > 5 || YK[key].far(c, []) < 5) continue; // どこから見ても平凡で、九種九牌でもない
      const line = [...mix(r, [...need.slice(1), ...spare]), need[0]]; if (new Set(R.YAO.filter(k => c[k] || k === line[0])).size > 8) continue;
      const w = g.wall, fixed = new Set();
      const put = (at, k) => { const js = w.flatMap((id, j) => kind(id) === k && !fixed.has(j) ? [j] : []), j = js[int(r, js.length)]; [w[at], w[j]] = [w[j], w[at]]; fixed.add(at); };
      fixed.add(4); if (h.concat(line).filter(k => k === kind(w[4])).length > 3) continue;
      h.forEach((k, i) => put(14 + i, k)); put(g.pos - 1, line[0]); line.slice(1).forEach((k, i) => put(g.end - 1 - i, k));
      for (let q = 0; q < 4; q++) g.pl[q].hand = w.slice(14 + q * 13, 27 + q * 13).sort((a, b) => a - b);
      g.drawn = w[g.pos - 1]; g.pl[0].hand.push(g.drawn); g.grow = line.slice(1).map((_, i) => w[g.end - 1 - i]);
      return { key, goal: t };
    }
    return null;
  }

  // 推しの勘。eye: その役満まであと何手で気づくか。気づくまでは、自分の打ち方で「ふつうの手」をすすめる。-9 は最後まで気づかない
  const EYES = { goddess: 9, yakuman: 9, big: 4, trick: 4, std: 3, honor: 3, yaku: 3, toitoi: 3, dora: 2, beta: 1, fast: 0, novice: -9 };
  // すすめどおりに打ったときに、役満になった割合(%)。node tools/joy-grow.js 200 all 2000 で測った値
  const RATE = { std: 53, beta: 15, big: 69, fast: 9, yaku: 65, novice: 7, dora: 34, honor: 57, toitoi: 65, yakuman: 78, goddess: 73, trick: 69 };
  const sense = face => RATE[face] >= 60 ? '役満の気配に、とても鋭い' : RATE[face] >= 30 ? '近づけば、役満に気づく' : '役満を見落としがち';
  // 手牌から見える、いちばん近い役満。was: 前に見えていた役満(同じ近さなら変えない)
  function aim(g, face, was) {
    const P = g.pl[0], c = tiles(P.hand), m = meldsOf(P), turns = Math.floor((g.end - g.pos) / 4);
    let best = null; for (const key in YK) { const far = YK[key].far(c, m), v = far - (key === was ? 0.5 : 0); if (!best || v < best.v) best = { key, far, v }; }
    return best.far <= EYES[face] && best.far <= turns ? best : null;
  }
  // 推しのすすめる一手。見てよいのは、あなたの手牌と、場に見えている牌だけ
  function guide(g, face, acts, was) {
    const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js'), G = typeof Game !== 'undefined' ? Game : require('./game.js');
    const P = g.pl[0], a = aim(g, face, was), win = acts.find(x => x.t === 'tsumo' || x.t === 'ron'), own = () => { const x = { ...g, style: { ...g.style, 0: face } }; delete x.grow; return C.decide(x, 0); };
    if (win) { const id = win.t === 'ron' ? g.react.id : g.drawn, s = G.score(g, 0, win.t === 'ron' ? [...P.hand, id] : P.hand, id, win.t === 'tsumo', { rinshan: false }); if (!a || s?.yakuman || a.far > 1 || g.end - g.pos < 16) return { a: win, aim: a }; }
    if (!a) return { a: own(), aim: null };
    const f = YK[a.key].far, m = meldsOf(P), seen = C.seenBy(g, 0);
    if (g.phase === 'react') {
      const c = tiles(P.hand), now = f(c, m); let best = null;
      if (YK[a.key].open) for (const x of acts) if (x.t === 'pon' || x.t === 'chi') {
        const d = c.slice(); for (const id of x.use) d[kind(id)]--; const ks = [kind(g.react.id), ...x.use.map(kind)].sort((p, q) => p - q), far = Math.min(...d.map((n, k) => { if (!n) return 99; d[k]--; const v = f(d, [...m, { k: ks[0], type: x.t }]); d[k]++; return v; }));
        if (far < now && (!best || far < best.far)) best = { a: x, far };
      }
      return { a: best?.a || { t: 'pass' }, aim: a };
    }
    const c = tiles(P.hand), opts = new Map();
    for (const x of acts) if (x.t === 'discard') {
      const k = kind(x.id), old = opts.get(k); if (old && !(G.isRed(g, old.a.id) && !G.isRed(g, x.id))) continue;
      c[k]--; const far = f(c, m); let live = 0; for (let j = 0; j < 34; j++) if (c[j] < 4) { c[j]++; if (f(c, m) < far) live += Math.max(0, 4 - seen[j]); c[j]--; }
      // 同じ近さなら、ほかの役満の材料と、つながりのある牌を残す
      const side = Math.min(...Object.keys(YK).filter(y => y !== a.key).map(y => YK[y].far(c, m))); c[k]++;
      opts.set(k, { a: x, v: far * 1000 - live * 4 + side });
    }
    const l = [...opts.values()].sort((x, y) => x.v - y.v); return { a: l.length ? l[0].a : own(), aim: a };
  }
  // 大化けの局で、役満の材料を最初に手放した場面。at: 何手目か。全部残していれば null
  function slip(start, acts, goal, act) {
    const g = start; for (let i = 0; i < acts.length; i++) {
      const [p, a] = acts[i];
      if (p === 0 && (a.t === 'discard' || a.t === 'riichi')) {
        const k = kind(a.id), P = g.pl[0], have = [...P.hand, ...P.melds.flatMap(m => m.tiles)].filter(id => kind(id) === k).length - 1, later = (g.grow || []).filter(id => kind(id) === k).length;
        if (have + later < goal[k]) return { at: i, id: a.id, turn: P.river.length + 1 };
      }
      act(g, p, a);
    }
    return null;
  }

  // 隣の推しのひとこと。{n} には数字が入る
  const LINES = {
    deal: ['いい配牌、もらっちゃったね！', 'これ、いけるんじゃない？', 'となりで見てるからね！', 'わくわくする手だね！'],
    ready: ['テンパイだ！ あと1枚！', '来るよ、来るよ……！', 'もう和了ったも同然だね！'],
    reach: ['リーチ！ かっこいい！', 'いっけー！', '次、引ける気がする！'],
    call: ['いいね、どんどん行こう！', 'ナイス！', '進んだ進んだ！'],
    win: ['やったー！ 最高！', '気持ちいいー！', 'さすが！ 見とれちゃった！', 'もう1回！ もう1回見せて！'],
    big: ['すごい、すごい、すごい！', 'こんな手、見たことない！', '一生ついていく！'],
    yakuman: ['や、役満！？ 伝説だよ！！', '夢じゃないよね！？ 役満だよ！'],
    run: ['{n}連勝！ 止まらないね！', '{n}回続けて！ 無敵だ！'],
    grow: ['ふつうの手だね。何に育つかな？', '見た目は平凡……でも、何か来る気がする！', 'ここからが腕の見せどころだよ！'],
    blind: ['まずは早くあがれる形にしよう！', 'きれいな並びを作ろうよ！', 'ふつうにテンパイを目指そう！'],
    missed: ['あれ？ もしかして、すごい手だった……？', 'もう1回、同じ配牌でやってみない？'],
    deal_in: ['ドンマイ！ 点は減らないから平気だよ。', '気にしない、気にしない！ 次いこ！', '今のは相手がうまかっただけ！'],
    lost: ['先に和了られちゃった。次の配牌、もっといいよ！', 'おしい！ 次はうちらの番！'],
    draw: ['流れちゃったね。次いこ、次！', 'あと1枚だったのにね。次は来るよ！'],
  };
  const line = (key, r = Math.random, not) => { const l = LINES[key].filter(t => t !== not); return l[int(r, l.length)]; };
  // 局の結果にかけるひとことの種類
  function mood(res, streak) {
    const w = res.wins?.find(x => x.p === 0);
    if (w) return w.r.yakuman ? 'yakuman' : streak >= 3 ? 'run' : w.r.total >= 18000 ? 'big' : 'win';
    return !res.wins ? 'draw' : res.wins[0].from === 0 ? 'deal_in' : 'lost';
  }
  // これまでの楽しい記録。負けは数えない
  const blank = () => ({ n: 0, win: 0, sum: 0, best: 0, bestName: '', run: 0, yk: 0 });
  // 局の終わりに数える。j: この席での記録 {n, win, sum, streak}
  function tally(j, rec, res) {
    const w = res.wins?.find(x => x.p === 0); j.n++; rec.n++;
    if (!w) { j.streak = 0; return; }
    j.win++; j.streak++; j.sum += w.r.total; rec.win++; rec.sum += w.r.total; rec.run = Math.max(rec.run, j.streak); if (w.r.yakuman) rec.yk++;
    if (w.r.total > rec.best) { rec.best = w.r.total; rec.bestName = w.r.yaku.filter(y => !/ドラ/.test(y[0])).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; }
  }
  return { YK, EYES, RATE, sense, grow, aim, guide, slip, LEVELS, WISHES, HANDS, LINES, stack, plan, line, mood, tally, blank };
})();
if (typeof module !== 'undefined') module.exports = Joy;
