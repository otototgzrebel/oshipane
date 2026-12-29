// 打牌の評価。CPU の思考と、プレイヤーへの指導の両方がこの同じ計算を使う。
// 見てよい情報(自分の手・捨て牌・副露・ドラ表示)だけで計算する。
const Coach = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const K = typeof Rank !== 'undefined' ? Rank : require('./rank.js');
  const { kind, count, isYao, isHonor, kname } = R;

  // 打ち手の型。push: 期待収支がこの点数を下回ったら降りる
  const STYLES = {
    std: { name: '標準', push: -500, call: 'normal', note: '期待値どおりに押し引きする' },
    atk: { name: '攻撃型', push: -3000, call: 'normal', note: '不利でもなかなか降りない' },
    def: { name: '守備型', push: 1200, call: 'normal', note: '明らかに得なときだけ押す' },
    call: { name: '鳴き型', push: -500, call: 'more', note: '役があれば積極的に鳴く' },
    menzen: { name: '門前型', push: -500, call: 'never', note: '鳴かずにリーチを狙う' },
    // ここから下は対局相手の個性。違うのは判断の基準だけで、見える情報も牌も全員同じ
    beta: { name: '石橋', push: 2500, call: 'normal', wary: true, note: '攻められるとすぐ降りる。2つ鳴かれただけでも警戒する' },
    big: { name: '勝負師', push: 0, bigPush: -9000, call: 'big', note: '安い手では引くが、3翻以上が見えると突っ張る' },
    fast: { name: '早あがり', push: -500, oyaPush: -4000, call: 'more', loose: true, note: '安くても鳴いて早く和了る。親番では特に押して連荘を狙う' },
    yaku: { name: '染め手職人', push: -1500, call: 'normal', fix: 'flush', note: '混一色と清一色にこだわり、遠回りでも1色に寄せる' },
    novice: { name: '素人', push: -1e9, call: 'more', loose: true, naive: true, note: '危険牌も点差も気にしない。大差の最下位でも、安い手でさっさと和了る' },
    dora: { name: 'ボマー', push: -500, doraPush: -6000, call: 'normal', keep: 'dora', note: 'ドラと赤を手放さず、ドラを増やすカンも好む。2枚以上あると強気に押す' },
    honor: { name: '字牌党', push: -500, call: 'normal', keep: 'honor', note: '字牌を抱えて重なるのを待ち、役牌はすぐ鳴く。白は降りるときも絶対に捨てない' },
    toitoi: { name: 'トイトイ党', push: -1500, call: 'normal', fix: 'pair', noChi: true, note: '対々和ばかり狙う。ポンはするが、チーはしない' },
    yakuman: { name: '役満狙い', push: -1500, call: 'never', fix: 'yakuman', note: '役満ばかり追う。緑の牌が多いと緑一色、ほかは国士無双や四暗刻など。見込みがなくなると門前でリーチを狙う' },
    // 判断を最強雀士(master.js)に任せる。見えるのは、ほかの相手と同じ手牌と公開情報だけ
    goddess: { name: '最強', push: -500, call: 'normal', master: true, note: '決まった型がない。和了る見込み、振り込む危険、点差をまとめて計算し、いちばん得な手を選ぶ' },
    trick: { name: 'だまし屋', push: -500, call: 'normal', sly: true, note: '役がある手はリーチせず、黙って待つ。自分の捨て牌のスジで待てるときは、わざとリーチして誘う(引っかけ)' },
  };
  const PERSONAS = ['std', 'beta', 'big', 'fast', 'yaku', 'novice', 'dora', 'honor', 'toitoi', 'yakuman', 'goddess', 'trick'];
  const HAKU = 31, GREEN = [19, 20, 21, 23, 25, 32]; // 緑一色に使う牌
  // こだわる役。{ name, f: 使う牌か, sh: 切ったあとの枚数配列から、その役までの遠さ }。狙える形でなければ null
  const pairSh = (c, nm) => { let t = nm, d = 0; for (const x of c) if (x >= 3) t++; else if (x === 2) d++; t = Math.min(4, t); return 8 - 2 * t - Math.min(Math.max(0, d - 1), 4 - t) - (d ? 1 : 0); };
  const TARGETS = {
    // 染め手。同じ色と字牌で8枚以上から狙う。その色だけで10枚以上あり、1手の遠回りまでなら清一色にする
    flush(c, melds) {
      let best = null; const nm = melds.length;
      for (let s = 0; s < 3; s++) {
        const own = k => k < 27 && R.suit(k) === s, f = k => k >= 27 || own(k);
        if (!melds.every(m => f(m.k))) continue;
        const sum = f => c.reduce((a, x, k) => a + (f(k) ? x : 0), 0), n = sum(f) + nm * 3;
        if (n < 8 || (best && n <= best.n)) continue;
        const mk = (name, f) => ({ name, n, f, flush: true, sh: c => R.shantenNormal(c.map((x, k) => f(k) ? x : 0), nm) }), hon = mk('混一色', f), chin = mk('清一色', own);
        best = melds.every(m => own(m.k)) && sum(own) + nm * 3 >= 10 && chin.sh(c) <= hon.sh(c) + 1 ? chin : hon;
      }
      return best;
    },
    // 対々和。対子と刻子が2組以上か、1つでもポンしていれば狙う
    pair(c, melds) {
      const nm = melds.length;
      if (melds.some(m => m.type === 'chi') || (!nm && c.filter(x => x >= 2).length < 2)) return null;
      return { name: '対々和', f: k => c[k] >= 2, pairs: true, sh: c => pairSh(c, nm) };
    },
    // 役満。いちばん近いものを選ぶが、緑の牌が3枚以上あれば緑一色を3手、国士無双を1手ひいきする。残りの巡目で届きそうになければあきらめる
    yakuman(c, melds, left) {
      const nm = melds.length, out = [], n = c.slice(); for (const m of melds) n[m.k] += 3;
      if (!nm) out.push({ name: '国士無双', f: isYao, sh: R.shantenKokushi, bias: 1 });
      if (melds.every(m => m.type === 'ankan')) out.push({ name: '四暗刻', f: k => c[k] >= 2, pairs: true, sh: c => pairSh(c, nm) });
      const D = [31, 32, 33], side = melds.filter(m => m.k < 31).length;
      if (side <= 1 && D.every(k => n[k])) out.push({ name: '大三元', f: k => k >= 31, open: true, sh: c => D.reduce((a, k) => a + Math.max(0, 3 - c[k] - (melds.some(m => m.k === k) ? 3 : 0)), 0) + R.shantenNormal(c.map((x, k) => k >= 31 ? 0 : x), 3 + side) });
      if (melds.every(m => m.k >= 27)) out.push({ name: '字一色', f: isHonor, open: true, pairs: true, sh: c => pairSh(c.map((x, k) => k >= 27 ? x : 0), nm) });
      const green = k => GREEN.includes(k);
      if (melds.every(m => m.type === 'chi' ? m.k === 19 : green(m.k)) && GREEN.reduce((a, k) => a + n[k], 0) >= 3) out.push({ name: '緑一色', f: green, open: true, sh: c => R.shantenNormal(c.map((x, k) => green(k) ? x : 0), nm), bias: 3 });
      const best = out.map(o => ({ o, d: o.sh(c) - (o.bias || 0) })).sort((a, b) => a.d - b.d)[0];
      return best && (best.d <= 1 + left / 10 || melds.some(m => m.type !== 'ankan')) ? best.o : null;
    },
  };
  const target = (g, p) => TARGETS[styleOf(g, p).fix](count(g.pl[p].hand), g.pl[p].melds, G.left(g));
  // 手放したくない牌。遠回りしてよい手数で返す
  function keepCost(g, p, o, c, seen) {
    const keep = styleOf(g, p).keep;
    if (keep === 'dora') return o.dora ? 3 : 0;
    if (keep !== 'honor' || !isHonor(o.k)) return 0;
    if (o.k === HAKU) return 1000;
    const y = yakuhai(g, p, o.k), left = G.left(g);
    return c[o.k] >= 3 ? 3 : seen[o.k] >= 4 - (c[o.k] === 1) ? 0 : c[o.k] === 2 ? (y ? 2 : left > 30 ? 1 : 0) : y && left > 40 ? 1 : 0;
  }
  // リーチ中は引いた牌をそのまま切るしかない。白を捨てない打ち手は、白を切らされるおそれがなくなるまでリーチしない
  const mayRiichi = (g, p, best, seen) => styleOf(g, p).keep !== 'honor' || seen[HAKU] >= 4 || best.uke.some(u => u.k === HAKU);
  // だまし屋の待ち。bait: 自分の捨て牌のスジになっていて、相手が安全だと思いそうな当たり牌の枚数。silent: リーチしなくても、どの当たり牌でも和了れるか
  function sly(g, p, o) {
    const P = g.pl[p], river = new Set([...P.river.map(d => kind(d.id)), o.k]), live = o.uke.filter(u => u.n), rest = P.hand.filter(i => i !== o.id);
    const suji = k => k < 27 && [k - 3, k + 3].filter(j => j >= 0 && j < 27 && R.suit(j) === R.suit(k)).every(j => river.has(j));
    const wins = k => { const w = k * 4 + (k < 27 && k % 9 === 4 ? 1 : 0); return !!G.score(g, p, [...rest, w], w, false, { hideUra: true, riichi: 0, ippatsu: false, last: false, rinshan: false, first: false }); };
    return { bait: live.filter(u => suji(u.k)).reduce((a, u) => a + u.n, 0), silent: live.length > 0 && live.every(u => wins(u.k)) };
  }
  const styleOf = (g, p) => STYLES[g.style?.[p]] || STYLES.std;

  // p から見えている枚数
  function seenBy(g, p) {
    const s = count(g.pl[p].hand);
    for (const P of g.pl) {
      for (const m of P.melds) for (const i of m.tiles) s[kind(i)]++;
      for (const d of P.river) if (!d.called) s[kind(d.id)]++;
    }
    for (const i of G.indicators(g)) s[kind(i)]++;
    return s;
  }

  // ---- 危険度(放銃率のおおよその目安、%) ----
  function threats(g, p) {
    const out = [];
    g.pl.forEach((P, q) => {
      if (q === p) return;
      if (P.riichi) out.push({ q, w: 1, riichi: true });
      else if (P.melds.filter(m => m.type !== 'ankan').length >= (styleOf(g, p).wary ? 2 : 3)) out.push({ q, w: 0.8, riichi: false });
    });
    return out;
  }
  // リーチ者への放銃率(%)の土台。CPU同士の自動対局で、実際に当たり牌だった割合を数えた値
  // (tools/measure.js と tools/reading.js で測り直せる。CPUの打ち筋での値なので、人間相手とは多少ずれる)
  const DANGER = { '字牌4枚見え': 0, '字牌3枚見え': 0.1, '字牌2枚見え': 2.2, '生牌の字牌': 2.7, 'スジ19': 0.7, 'スジ28': 4.1, 'スジ37': 6.1, 'スジ456': 5, 'カベ19': 4.2, 'カベ28': 3, 'カベ37': 4.7, 'カベ456': 3.5, '片スジ456': 9.2, '無スジ19': 6, '無スジ28': 7.6, '無スジ37': 10.3, '無スジ456': 11.7 };
  // 牌の種類分け。危険度はこの区分ごとの実測値を使う
  function category(g, q, k, seen) {
    const P = g.pl[q], safe = new Set([...P.river.map(d => kind(d.id)), ...P.safe]);
    if (safe.has(k)) return '現物';
    if (isHonor(k)) return seen[k] >= 4 ? '字牌4枚見え' : seen[k] === 3 ? '字牌3枚見え' : seen[k] === 2 ? '字牌2枚見え' : '生牌の字牌';
    const r = k % 9, base = k - r, dead = i => seen[base + i] >= 4;
    const lowSuji = r >= 3 && safe.has(k - 3), highSuji = r <= 5 && safe.has(k + 3);
    const lowDead = r < 3 || dead(r - 1) || dead(r - 2), highDead = r > 5 || dead(r + 1) || dead(r + 2);
    const low = lowDead || lowSuji, high = highDead || highSuji;
    const pos = ['19', '28', '37', '456'][Math.min(r, 8 - r, 3)];
    if (low && high) return (lowDead && highDead ? 'カベ' : 'スジ') + pos;
    if (pos === '456' && (low || high)) return '片スジ456';
    return '無スジ' + pos;
  }
  // まだ残っている両面待ちの筋。k は低いほうの牌(k と k+3 で待つ)。全部で18本
  function lines(g, q, seen) {
    const P = g.pl[q], safe = new Set([...P.river.map(d => kind(d.id)), ...P.safe]), out = [];
    for (let s = 0; s < 27; s += 9) for (let k = s; k < s + 6; k++) if (!safe.has(k) && !safe.has(k + 3) && seen[k + 1] < 4 && seen[k + 2] < 4) out.push(k);
    return out;
  }
  // リーチ前の早い5巡に切った牌より外側か。外側なら、切った牌の種類を返す
  function outside(g, q, k) {
    if (k >= 27) return null;
    const P = g.pl[q], ri = P.river.findIndex(d => d.riichi), r = k % 9;
    const hit = P.river.slice(0, Math.min(5, ri < 0 ? 5 : ri)).map(d => kind(d.id)).find(e => e < 27 && suitOf(e) === suitOf(k) && ((e % 9 < 4 && r < e % 9) || (e % 9 > 4 && r > e % 9)));
    return hit === undefined ? null : hit;
  }
  const suitOf = R.suit;
  // 残った筋が少ないほど、1本あたりの危険度は上がる(実測の比)
  const lineFactor = n => n <= 6 ? 1.5 : n <= 9 ? 1.07 : n <= 12 ? 0.86 : n <= 15 ? 0.73 : 0.62;
  // 相手 q がテンパイしているとして、牌 k が当たる率の目安
  function rate(g, q, k, seen, n = lines(g, q, seen).length) {
    const why = category(g, q, k, seen), base = DANGER[why] ?? 0, out = why.startsWith('無スジ') ? outside(g, q, k) : null;
    return { v: base * (k < 27 ? lineFactor(n) : 1) * (out === null ? 1 : 0.42), why: out === null ? why : why + '・早い' + kname(out) + 'の外側', out };
  }
  function danger(g, p, k, seen, th) {
    let live = 1, why = '', top = -1;
    for (const t of th) {
      const d = rate(g, t.q, k, seen, t.n ??= lines(g, t.q, seen).length), v = d.v * t.w;
      live *= 1 - v / 100;
      if (v > top) { top = v; why = d.why; }
    }
    return { v: Math.round((1 - live) * 1000) / 10, why };
  }

  // ---- 手役の方針(鳴いた手で役を残すため) ----
  const yakuhai = (g, p, k) => k >= 31 || k === 27 + G.roundWind(g) || k === 27 + G.seatWind(g, p);
  function plan(g, p, c, melds) {
    const slack = styleOf(g, p).loose ? 4 : 2; // 么九牌が何枚までならタンヤオを見て鳴くか
    const sets = melds.map(m => ({ k: m.k, chi: m.type === 'chi' }));
    if (sets.some(s => !s.chi && yakuhai(g, p, s.k))) return 'yakuhai';
    for (let k = 27; k < 34; k++) if (c[k] >= 3 && yakuhai(g, p, k)) return 'yakuhai';
    const yaoIn = s => s.chi ? s.k % 9 === 0 || s.k % 9 === 6 : isYao(s.k);
    if (!sets.some(yaoIn) && c.reduce((s, n, k) => s + (isYao(k) ? n : 0), 0) <= slack) return 'tanyao';
    const total = c.reduce((a, b) => a + b, 0);
    for (let s = 0; s < 3; s++) {
      if (sets.some(m => m.k < 27 && R.suit(m.k) !== s)) continue;
      if (total - c.reduce((a, n, k) => a + (k >= 27 || R.suit(k) === s ? n : 0), 0) <= (melds.length ? 2 : 1)) return 'honitsu' + s;
    }
    for (let k = 27; k < 34; k++) if (c[k] === 2 && yakuhai(g, p, k)) return 'yakupair';
    return '';
  }
  const offPlan = (pl, k) => pl === 'tanyao' ? isYao(k) : pl.startsWith('honitsu') ? k < 27 && R.suit(k) !== +pl[7] : false;

  // 手の大きさの目安(翻)
  function roughHan(g, p) {
    const P = g.pl[p], ids = [...P.hand, ...P.melds.flatMap(m => m.tiles)], c = count(ids);
    let han = ids.filter(i => G.isRed(g, i)).length;
    for (const i of G.indicators(g)) han += c[R.doraOf(kind(i))];
    for (let k = 27; k < 34; k++) if (c[k] >= 3 && yakuhai(g, p, k)) han++;
    if (!G.isOpen(P)) han++; // 立直
    if (c.every((n, k) => !n || !isYao(k))) han++;
    return han;
  }

  // ---- 点数を、最終順位まで含めた価値に直す(1000 = 1ポイント) ----
  // 今の点数状況のまま普通に打ったときの見込みを基準に、和了や放銃でどれだけ増減するかを返す
  function worth(g, p) {
    if (styleOf(g, p).naive) return { win: v => v, lose: v => v };
    const s = { sticks: g.sticks, first: g.first, length: g.length, ext: g.ext }, d = G.dealer(g), last = g.hand >= g.length - 1, N = 100;
    const base = K.points({ ...s, scores: g.scores, hand: g.hand }, p, N), memo = new Map();
    const to = (scores, winner, sticks) => {
      const stay = winner === d, over = g.ext ? G.isOver(g, scores, stay) : scores.some(x => x < 0) || (last && (!stay || scores.every((x, q) => q === d || x < scores[d])));
      return (K.points({ ...s, sticks, scores, hand: stay ? g.hand : g.hand + 1, over }, p, N) - base) * 1000;
    };
    return {
      win(v) { v = Math.round(v / 300) * 300; if (!memo.has(v)) memo.set(v, to(g.scores.map((x, q) => q === p ? x + v + g.sticks * 1000 : x - v / 3), p, 0)); return memo.get(v); },
      lose(v, q0) { const k = 'L' + v + q0; if (!memo.has(k)) memo.set(k, -to(g.scores.map((x, q) => q === p ? x - v : q === q0 ? x + v + g.sticks * 1000 : x), q0, 0)); return memo.get(k); },
    };
  }

  // ---- 和了率と期待値 ----
  // 残り巡目のあいだに「手が進む→テンパイ→和了」と移っていく確率を1巡ずつ計算する
  function outlook(g, p, o, han, seen, th, val) {
    const unseen = Math.max(1, 136 - seen.reduce((a, b) => a + b, 0)), turns = Math.floor(G.left(g) / 4), open = G.isOpen(g.pl[p]);
    const PTS = [0, 1300, 2600, 5200, 7900, 8000, 12000, 12000, 16000], dealer = p === G.dealer(g) ? 1.5 : 1;
    const V0 = o.sh === 0 ? o.points * (open ? 1 : 1.2) : PTS[Math.min(8, Math.max(1, han))] * dealer;
    const V = th.length ? val().win(V0) : V0;
    const LATER = [6, 18, 30, 40]; // その先の段階で見込む受け入れ枚数
    const n = i => i === o.sh ? (i === 0 ? (o.noYaku ? 0 : o.total) : o.total) : i === 0 ? o.wait || LATER[0] : LATER[Math.min(i, 3)];
    const cost = th.reduce((s, t) => Math.max(s, val().lose((t.riichi ? 6000 : 4500) * (t.q === G.dealer(g) ? 1.5 : 1), t.q)), 0);
    const st = new Array(o.sh + 1).fill(0); st[o.sh] = 1;
    let win = 0, risk = 0;
    for (let t = 0; t < turns; t++) {
      const live = st.reduce((a, b) => a + b, 0), lose = 0.02 + 0.06 * th.length;
      if (t) risk += live * 0.05 * cost;
      for (let i = 0; i <= o.sh; i++) {
        const r = Math.min(0.9, n(i) / unseen * (i === 0 ? (o.sh === 0 && o.furiten ? 1 : 2.3) : open ? 1.7 : 1)), mv = st[i] * r;
        st[i] -= mv;
        if (i) st[i - 1] += mv * (1 - lose); else win += mv;
        st[i] *= 1 - lose;
      }
    }
    return { win, ev: win * V - o.danger / 100 * cost - risk };
  }

  // ---- 何を切るか ----
  // 切れる牌の種類ごとに {k, id, sh, uke:[{k,n}], total, eff, danger, why}
  function analyze(g, p = g.turn) {
    const P = g.pl[p], c = count(P.hand), nm = P.melds.length, seen = seenBy(g, p), th = threats(g, p);
    const doras = G.indicators(g).map(i => R.doraOf(kind(i))), open = G.isOpen(P), mc = G.meldCount(P);
    const pl = plan(g, p, c, P.melds);
    const legal = G.actions(g, p).filter(a => a.t === 'discard'), list = [];
    let v = null; const val = () => v ??= worth(g, p);
    const byKind = new Map();
    for (const a of legal) { const k = kind(a.id), o = byKind.get(k); if (o === undefined || (G.isRed(g, o) && !G.isRed(g, a.id))) byKind.set(k, a.id); }
    // ツモ切りできるときは同じ種類ならツモ牌を切る(手の内を見せない)
    if (g.drawn !== null && byKind.has(kind(g.drawn)) && !G.isRed(g, g.drawn)) byKind.set(kind(g.drawn), g.drawn);
    for (const [k, id] of byKind) {
      c[k]--;
      const sh = R.shanten(c, nm), uke = [];
      for (let j = 0; j < 34; j++) {
        if (c[j] + mc[j] >= 4) continue;
        c[j]++;
        if (R.shanten(c, nm) < sh) uke.push({ k: j, n: Math.max(0, 4 - seen[j]) });
        c[j]--;
      }
      const total = uke.reduce((s, u) => s + u.n, 0), o = { k, id, sh, uke, total, eff: total };
      if (sh === 0) {
        const rest = P.hand.filter(i => i !== id);
        let han = 0, pts = 0, yaku = 0;
        for (const u of uke) {
          const w = u.k * 4 + (u.k < 27 && u.k % 9 === 4 ? 1 : 0);
          const r = G.score(g, p, [...rest, w], w, false, { hideUra: true, riichi: P.riichi || (open ? 0 : 1), ippatsu: false, last: false, rinshan: false, first: false });
          if (r) { pts += r.total * u.n; han += r.han * u.n; yaku += u.n; }
        }
        o.furiten = P.furiten || uke.some(u => u.k === k || P.river.some(d => kind(d.id) === u.k));
        o.points = yaku ? Math.round(pts / yaku / 100) * 100 : 0;
        o.noYaku = uke.length > 0 && !yaku && open;
        o.eff = yaku ? yaku * (1 + Math.max(-0.9, val().win(o.points) / 7000)) * (o.furiten ? 0.5 : 1) : 0;
      } else if (sh === 1 && total && !g.light) {
        // テンパイしたときの待ちの広さまで見る
        let s = 0;
        for (const u of uke) if (u.n) {
          c[u.k]++; seen[u.k]++;
          let best = 0;
          for (let d = 0; d < 34; d++) if (c[d]) {
            c[d]--;
            if (R.shanten(c, nm) === 0) { let n = 0; for (const w of R.waits(c, nm, mc)) n += Math.max(0, 4 - seen[w]); best = Math.max(best, n); }
            c[d]++;
          }
          c[u.k]--; seen[u.k]--;
          s += best * u.n;
        }
        o.wait = Math.round(s / total * 10) / 10;
        o.eff = total * (0.5 + Math.min(o.wait, 12) / 12);
      }
      const nd = doras.filter(d => d === k).length;
      o.dora = nd + (G.isRed(g, id) ? 1 : 0);
      o.eff -= o.dora * 5;
      if (open || pl.startsWith('honitsu')) { if (offPlan(pl, k)) o.eff += 12; }
      if (isHonor(k)) o.eff += c[k] ? 0 : yakuhai(g, p, k) ? 0.4 : 0.9; else o.eff += [0.6, 0.3, 0.1, 0][Math.min(k % 9, 8 - k % 9, 3)];
      const d = danger(g, p, k, seen, th);
      o.danger = d.v; o.why = d.why;
      list.push(o);
      c[k]++;
    }
    const st = styleOf(g, p), fix = st.fix && !P.riichi ? target(g, p) : null;
    if (fix) for (const o of list) { c[o.k]--; o.fix = fix.sh(c) + (fix.flush && fix.f(o.k) ? 0.5 : 0); if (fix.pairs) o.eff = c.reduce((s, x, k) => s + (x && x < 3 ? (4 - seen[k]) * (x === 2 ? 3 : 1) : 0), 0) - o.dora; c[o.k]++; if (!fix.f(o.k)) o.eff += 8; }
    const keep = st.keep && !P.riichi;
    if (keep) for (const o of list) { o.fix = o.sh + keepCost(g, p, o, c, seen); if (st.keep === 'dora' && o.k < 27 && doras.some(d => d !== o.k && d < 27 && R.suit(d) === R.suit(o.k) && Math.abs(d - o.k) <= 2)) o.eff -= 4; }
    if (st.sly && !open && !P.riichi) for (const o of list) if (o.sh === 0 && !o.furiten) { Object.assign(o, sly(g, p, o)); if (o.bait >= 2) o.eff *= 2.5; }
    list.sort((a, b) => (fix || keep ? a.fix - b.fix : 0) || a.sh - b.sh || b.eff - a.eff);
    // 押すか、降りるか
    let best = list[0], mode = 'attack';
    const han = roughHan(g, p);
    if (!g.light || th.length) for (const o of list) if (o.sh <= best.sh) Object.assign(o, outlook(g, p, o, han - o.dora, seen, th, val));
    if (th.length && !P.riichi) {
      // 進めたときの期待収支が、降りたときの目安(-500点)を上回るなら押す(値は打ち手の型による)
      const line = st.doraPush && P.hand.filter(i => G.isRed(g, i) || doras.includes(kind(i))).length >= 2 ? st.doraPush : st.bigPush && han >= 3 ? st.bigPush : st.oyaPush && p === G.dealer(g) ? st.oyaPush : st.push;
      const go = list.filter(o => o.sh === best.sh && o.fix === best.fix).sort((a, b) => b.ev - a.ev)[0];
      if (go.ev > line) { best = go; mode = 'push'; }
      else { const hold = o => st.keep === 'dora' ? (o.dora ? 6 : 0) : st.keep === 'honor' && o.k === HAKU ? 1000 : 0; best = list.slice().sort((a, b) => a.danger + hold(a) - b.danger - hold(b) || a.sh - b.sh || b.eff - a.eff)[0]; mode = 'fold'; }
    }
    const riichi = mode !== 'fold' && best.sh === 0 && best.total > 0 && !best.furiten && mayRiichi(g, p, best, seen) && !(st.sly && best.silent && best.bait < 2) && G.actions(g, p).some(a => a.t === 'riichi' && a.id === best.id);
    return { list, best, mode, riichi, threats: th, plan: pl, now: R.shanten(count(P.hand), nm) };
  }

  // ---- 槓してよいか ----
  function kanAdvice(g, p, a) {
    const P = g.pl[p], c = count(P.hand), before = R.shanten(c, P.melds.length);
    if (threats(g, p).length && !P.riichi && !(styleOf(g, p).keep === 'dora' && before <= 1)) return false;
    c[a.k] -= a.t === 'ankan' ? 4 : 1;
    return R.shanten(c, P.melds.length + (a.t === 'ankan' ? 1 : 0)) <= Math.max(before, 0);
  }

  // オーラスで和了ったときに何位で終わるか
  function endRank(g, p, id, from) {
    if (g.hand < g.length - 1) return '';
    const x = JSON.parse(JSON.stringify(g));
    if (from === null) G.act(x, p, { t: 'tsumo' }); else { x.react.opts = { [p]: x.react.opts[p] }; x.react.ans = {}; G.act(x, p, { t: 'ron' }); }
    return `${x.result.over ? '' : x.result.next.hand === g.hand ? '連荘になり、今の時点で' : `30000点に届かず${G.extra(g) ? '次の局へ進み' : G.extName(g) + 'になり'}、今の時点で`}${G.ranking(x).indexOf(p) + 1}位${x.result.over ? 'で終わります' : 'です'}。`;
  }

  // ---- 鳴くべきか ----
  function callAdvice(g, p) {
    const acts = G.actions(g, p), ron = acts.find(a => a.t === 'ron');
    if (ron) return { a: ron, why: '和了できます。' + endRank(g, p, g.react.id, g.react.from) };
    const me = styleOf(g, p), call = me.call, pon = acts.find(a => a.t === 'pon');
    if (me.keep === 'honor' && pon && kind(g.react.id) === HAKU) return { a: pon, why: '白は必ず鳴きます。' };
    if (me.fix === 'yakuman') { const t = target(g, p), k = kind(g.react.id), a = t?.open && t.f(k) && !threats(g, p).length && (pon || (t.name === '緑一色' && acts.find(a => a.t === 'chi' && a.use.every(i => t.f(kind(i)))))); if (a) return { a, why: `${t.name}に近づきます。` }; }
    if (call === 'never') return { a: { t: 'pass' }, why: '門前で進めます。' };
    if (call === 'big' && roughHan(g, p) < 4) return { a: { t: 'pass' }, why: '高い手でないので鳴きません。' };
    const fix = styleOf(g, p).fix ? target(g, p) : null;
    const P = g.pl[p], pass = { t: 'pass' }, k = kind(g.react.id), c = count(P.hand), nm = P.melds.length;
    if (threats(g, p).length && R.shanten(c, nm) > 0) return { a: pass, why: '攻めてきている相手がいます。手を短くすると守りにくくなるので、見送りが無難です。' };
    const now = R.shanten(c, nm), seen = seenBy(g, p), ukeOf = (c, nm, sh) => { let t = 0; for (let j = 0; j < 34; j++) { if (c[j] >= 4) continue; c[j]++; if (R.shanten(c, nm) < sh) t += Math.max(0, 4 - seen[j]); c[j]--; } return t; };
    // ボマーは、役が残って手が遠くならなければ、大明槓でもドラを増やす
    const kan = me.keep === 'dora' && acts.find(a => a.t === 'minkan');
    if (kan) { const h = c.slice(); h[k] = 0; if ((yakuhai(g, p, k) || (G.isOpen(P) && plan(g, p, h, [...P.melds, { type: 'minkan', k }]))) && R.shanten(h, nm + 1) <= now) return { a: kan, why: 'カンでドラを増やします。' }; }
    if (me.keep === 'honor' && pon && yakuhai(g, p, k)) return { a: pon, why: '役牌はすぐ鳴きます。' };
    let best = null, noYaku = false, noGain = false;
    for (const a of acts) if (a.t === 'pon' || (a.t === 'chi' && !me.noChi)) {
      const h = count(P.hand.filter(i => !a.use.includes(i)));
      const melds = [...P.melds, { type: a.t, k: a.t === 'chi' ? Math.min(k, ...a.use.map(kind)) : k }];
      let sh = 9, uke = 0;
      const pl = plan(g, p, h, melds);
      for (let d = 0; d < 34; d++) if (h[d] && d !== k) { h[d]--; const s = R.shanten(h, nm + 1); if (s <= sh) { const u = ukeOf(h, nm + 1, s); if (s < sh || u > uke) { sh = s; uke = u; } } h[d]++; }
      if (fix) { // こだわる役に近づく鳴きだけ
        if (![k, ...a.use.map(kind)].every(fix.f) && fix.flush) continue;
        if (a.t === 'chi' && !fix.flush) continue;
        let s2 = 9; for (let d = 0; d < 34; d++) if (h[d] && d !== k) { h[d]--; s2 = Math.min(s2, fix.flush ? R.shantenNormal(h.map((x, i) => fix.f(i) ? x : 0), nm + 1) : pairSh(h, nm + 1)); h[d]++; }
        if (s2 < fix.sh(c)) best ??= { a, sh: s2, uke: 0, pl: fix.name };
        continue;
      }
      if (me.keep === 'dora' && a.t === 'pon' && pl && pl !== 'yakupair' && G.indicators(g).some(i => R.doraOf(kind(i)) === k)) { best = { a, sh, uke: 99, pl: 'yakuhai' }; break; } // ドラは役が残るなら必ずポン
      if (sh >= now) { noGain = true; continue; }
      if (!pl || (pl === 'yakupair' && !styleOf(g, p).loose)) { noYaku = true; continue; }
      const redLoss = a.use.some(i => G.isRed(g, i)) ? 0.5 : 0; // 同じ形なら赤を見せて使っても打点は同じ。余らせないほうを選ぶ
      if (!best || sh < best.sh || (sh === best.sh && uke + redLoss > best.uke)) best = { a, sh, uke: uke + redLoss, pl };
    }
    if (!best) return { a: pass, why: noYaku ? '鳴くと役がなくなり、和了できなくなるおそれがあります。' : noGain ? '鳴いてもテンパイに近づきません。' : '見送って門前で進めるのがよいです。' };
    if (fix) return { a: best.a, why: `${best.pl}に近づきます。` };
    const late = G.left(g) < 30, cheap = best.pl !== 'yakuhai' && roughHan(g, p) < 3;
    if (call === 'normal' && !G.isOpen(P) && !late && cheap && now <= 1 && ukeOf(c, nm, now) >= 12) return { a: pass, why: '門前で受け入れが広い手です。リーチを狙うほうが高くなります。' };
    if (call === 'normal' && !G.isOpen(P) && !late && cheap && now >= 4) return { a: pass, why: 'まだ手が遠く、安い手です。早くから鳴くと守りが弱くなります。' };
    // オーラスで、和了っても順位の見込みがよくならない安い手なら、鳴かずに高い手を残す
    if (g.hand >= g.length - 1 && p !== G.dealer(g) && !styleOf(g, p).naive) {
      const v = [1000, 1000, 2000, 3900, 7700, 8000, 12000][Math.min(6, Math.max(1, roughHan(g, p) - (G.isOpen(P) ? 0 : 1)))];
      if (worth(g, p).win(v) < 0) return { a: pass, why: `鳴くと${v}点ほどの手です。${G.stage(g)}でこの点数では順位の見込みがよくならないので、門前で高い手を残します。` };
    }
    const name = { yakuhai: '役牌', tanyao: 'タンヤオ' }[best.pl] || '混一色';
    return { a: best.a, why: `${name}の役を残したまま、${best.sh === 0 ? 'テンパイ' : best.sh + 'シャンテン'}に進めます。` };
  }

  // 見送ったほうがよい安い和了か。オーラスのラス確定の和了は、まだ巡目があれば見送る(素人は気にせず和了る)
  const cheap = (g, p, r) => g.hand >= g.length - 1 && p !== G.dealer(g) && !styleOf(g, p).naive && !g.pl[p].riichi && G.left(g) >= 20 && worth(g, p).win(r.total) < -1000;

  // ---- CPU の手 ----
  // 最強雀士は後から読み込まれるので、使うときに探す。解析の裏方(Worker)のように読み込んでいない場所では、標準の打ち手で打つ
  const master = () => typeof Master !== 'undefined' ? Master : typeof require === 'function' ? (require('./master-net.js'), require('./master.js')) : null;
  const decide = (g, p) => (styleOf(g, p).master && master()?.decide(g, p)) || basic(g, p);
  // 個性の基準で決める一手。最強雀士も、和了とカンはこれで決める
  function basic(g, p) {
    const acts = G.actions(g, p);
    if (g.phase === 'react') {
      const a = callAdvice(g, p).a, id = g.react.id;
      return a.t === 'ron' && cheap(g, p, G.score(g, p, [...g.pl[p].hand, id], id, false, { chankan: g.react.chankan, rinshan: false, first: false })) ? { t: 'pass' } : a;
    }
    const tsumo = acts.find(a => a.t === 'tsumo');
    if (tsumo && !cheap(g, p, G.score(g, p, g.pl[p].hand, g.drawn, true))) return tsumo;
    if (acts.some(a => a.t === 'kyuushu') && R.shantenKokushi(count(g.pl[p].hand)) > 3) return { t: 'kyuushu' };
    const kan = acts.find(a => (a.t === 'ankan' || a.t === 'kakan') && kanAdvice(g, p, a));
    if (kan) return kan;
    if (acts.length === 1) return acts[0];
    const r = analyze(g, p);
    return { t: r.riichi ? 'riichi' : 'discard', id: r.best.id };
  }

  // ---- 文章にする ----
  const shName = n => n < 0 ? '和了' : n === 0 ? 'テンパイ' : n + 'シャンテン';
  const dangerName = v => v <= 0.1 ? '安全' : v < 3 ? '比較的安全' : v < 6 ? '注意' : '危険';
  function explain(g, r) {
    const b = r.best, top = r.list[0], s = [];
    if (r.mode === 'fold') {
      const who = r.threats.map(t => g.names[t.q] + (t.riichi ? 'のリーチ' : 'の仕掛け')).join('と');
      s.push(`${who}に対して、こちらは${shName(top.sh)}。無理をせず降りる場面です。`);
      s.push(b.danger <= 0.1 ? `${kname(b.k)}は${b.why}なので、${who}には当たりません。` : `${kname(b.k)}は${b.why}で、いちばん安全です(放銃率の目安 約${b.danger}%)。`);
      return s.join('');
    }
    if (r.mode === 'push') s.push(b.danger <= 0.1 ? '安全に手を進められます。' : `放銃率の目安は約${b.danger}%。和了率の目安が約${Math.round(b.win * 100)}%あり、進めて見合います。`);
    if (b.sh === 0) {
      s.push(`${kname(b.k)}を切るとテンパイ。待ちは${b.uke.map(u => kname(u.k)).join('・')}の${b.total}枚です。`);
      if (b.furiten) s.push('ただしフリテンなので、ツモでしか和了できません。');
      else if (b.noYaku) s.push('ただし役がないので、このままでは和了できません。');
      else if (r.riichi) s.push(`リーチをかけましょう(ロンで平均${b.points}点の見込み)。`);
      return s.join('');
    }
    const same = r.list.filter(o => o.sh === b.sh && o !== b), second = same.sort((x, y) => y.eff - x.eff)[0];
    s.push(`${kname(b.k)}を切ると${shName(b.sh)}で、手が進む牌は${b.uke.filter(u => u.n).length}種${b.total}枚。`);
    if (b.wait) s.push(`テンパイしたときの待ちは平均${b.wait}枚です。`);
    if (second && b.total > second.total) s.push(`次点の${kname(second.k)}切りより${b.total - second.total}枚広くなります。`);
    else if (second && b.wait && b.wait > second.wait) s.push(`${kname(second.k)}切りのほうが今は同じか広くても、最後の待ちが良くなるのはこちらです。`);
    else if (second && second.dora > b.dora) s.push('枚数が近いので、ドラを残すほうを選びます。');
    else if (second && isHonor(b.k)) s.push('枚数が並ぶので、使い道の少ない字牌から切ります。');
    return s.join('');
  }
  // 考えどころか。攻めを受けているか、テンパイ間近で上位2つの価値が近い場面
  function hard(r) {
    if (r.threats.length) return true;
    const b = r.best, o = r.list.filter(x => x !== b && x.sh === b.sh).sort((x, y) => y.eff - x.eff)[0];
    return b.sh <= 1 && !!o && o.eff >= b.eff * 0.85;
  }
  // 実際に切った牌の評価。rank: best/good/miss
  function grade(g, r, id, riichi) {
    const k = kind(id), m = r.list.find(o => o.k === k), b = r.best;
    if (m === b && G.isRed(g, id) && !G.isRed(g, b.id)) return { rank: 'miss', type: 'red', text: '同じ牌なら、赤ではないほうを切りましょう。' };
    if (m === b) return r.riichi && !riichi ? { rank: 'good', text: '切る牌は最善。ここはリーチもかけたいところでした。' } : { rank: 'best', text: '' };
    if (r.mode === 'fold') return m.danger <= b.danger + 1 ? { rank: 'good', text: `${kname(k)}もほぼ同じ安全度です。` }
      : { rank: 'miss', type: 'fold', text: `${kname(k)}は${m.why}(約${m.danger}%)。${kname(b.k)}なら${b.why}(約${b.danger}%)でした。` };
    if (m.sh > b.sh) return { rank: 'miss', type: 'back', text: `${kname(k)}切りは${shName(m.sh)}に後退します。${kname(b.k)}切りなら${shName(b.sh)}でした。` };
    if (r.mode === 'push' && m.danger > b.danger + 3) return { rank: 'miss', type: 'risk', text: `${kname(k)}は危険度が高めです(約${m.danger}%)。${kname(b.k)}なら約${b.danger}%でした。` };
    if (m.sh === b.sh && m.eff >= b.eff * 0.85 - 1) return { rank: 'good', text: `ほぼ同じ価値です。僅差で${kname(b.k)}切りが上でした。` };
    return { rank: 'miss', type: m.total < b.total ? 'narrow' : m.dora > b.dora ? 'dora' : 'shape', text: m.total < b.total ? `手が進む牌は${m.total}枚。${kname(b.k)}切りなら${b.total}枚でした。`
      : m.dora > b.dora ? `ドラを手放しています。${kname(b.k)}切りなら打点を残せました。`
      : b.wait > m.wait ? `枚数はありますが、テンパイ時の待ちが平均${m.wait}枚と狭めです。${kname(b.k)}切りなら${b.wait}枚でした。` : `${kname(b.k)}切りのほうが手の価値を残せました。` };
  }

  return { STYLES, PERSONAS, target, endRank, cheap, worth, analyze, callAdvice, kanAdvice, decide, basic, explain, grade, hard, shName, dangerName, seenBy, category, lines, outside, rate, threats, roughHan };
})();
if (typeof module !== 'undefined') module.exports = Coach;
