// 麻雀のルール計算(画面にも対局の進行にも依存しない純粋な関数だけ)
// 牌の種類 k: 0-8 萬子, 9-17 筒子, 18-26 索子, 27-30 東南西北, 31 白, 32 發, 33 中
// 牌の個体 id: 0-135。種類は id>>2。赤五は 16(萬) 52(筒) 88(索)
const Rules = (() => {
  const RED = new Set([16, 52, 88]);
  const kind = id => id >> 2;
  const isRed = id => RED.has(id);
  const isHonor = k => k >= 27;
  const isYao = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
  const suit = k => Math.floor(k / 9);
  const count = ids => { const c = new Array(34).fill(0); for (const i of ids) c[i >> 2]++; return c; };
  const HONORS = '東南西北白發中';
  const kname = k => k >= 27 ? HONORS[k - 27] : (k % 9 + 1) + '萬筒索'[suit(k)];
  const YAO = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const doraOf = k => k < 27 ? suit(k) * 9 + (k % 9 + 1) % 9 : k < 31 ? 27 + (k - 26) % 4 : 31 + (k - 30) % 3;

  // ---- シャンテン数 ----
  // 色ごとに「雀頭の有無 p × 面子数 m → 搭子の最大数」を求めて記憶し、最後に4色を合成する
  const memo = [new Map(), new Map()];
  function suitTable(c, from, len, honor) {
    let key = 0;
    for (let i = 0; i < len; i++) key = key * 5 + c[from + i];
    const mm = memo[honor ? 1 : 0], hit = mm.get(key);
    if (hit !== undefined) return hit;
    const a = c.slice(from, from + len), best = new Int8Array(10).fill(-1);
    const seen = new Set();
    const go = (i, m, t, p) => {
      while (i < len && !a[i]) i++;
      if (i >= len) { const j = p * 5 + Math.min(m, 4); if (t > best[j]) best[j] = t; return; }
      const sk = a.join('') + i + '/' + m + t + p;
      if (seen.has(sk)) return;
      seen.add(sk);
      if (a[i] >= 3) { a[i] -= 3; go(i, m + 1, t, p); a[i] += 3; }
      if (a[i] >= 2) {
        a[i] -= 2;
        if (!p) go(i, m, t, 1);
        go(i, m, t + 1, p);
        a[i] += 2;
      }
      if (!honor) {
        if (i + 2 < len && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; go(i, m + 1, t, p); a[i]++; a[i + 1]++; a[i + 2]++; }
        if (i + 1 < len && a[i + 1]) { a[i]--; a[i + 1]--; go(i, m, t + 1, p); a[i]++; a[i + 1]++; }
        if (i + 2 < len && a[i + 2]) { a[i]--; a[i + 2]--; go(i, m, t + 1, p); a[i]++; a[i + 2]++; }
      }
      a[i]--; go(i, m, t, p); a[i]++;
    };
    go(0, 0, 0, 0);
    const id = intern(best);
    mm.set(key, id);
    return id;
  }
  // 中身が同じ表には同じ番号を付け、2つの表の合成も番号の組で記憶する(シミュレーションで何百万回も呼ばれるため)
  const tables = [], ids = new Map(), merged = new Map(), final = new Map();
  function intern(t) { const s = t.join(); let i = ids.get(s); if (i === undefined) { i = tables.length; tables.push(t); ids.set(s, i); } return i; }
  function merge(i, j) {
    const key = i * 65536 + j, hit = merged.get(key);
    if (hit !== undefined) return hit;
    const a = tables[i], b = tables[j], n = new Int8Array(10).fill(-1);
    for (let x = 0; x < 10; x++) if (a[x] >= 0) for (let y = 0; y < 10; y++) if (b[y] >= 0) {
      const p = (x > 4) + (y > 4), m = x % 5 + y % 5;
      if (p < 2 && m < 5) n[p * 5 + m] = Math.max(n[p * 5 + m], a[x] + b[y]);
    }
    const id = intern(n);
    merged.set(key, id);
    return id;
  }
  function shantenNormal(c, melds) {
    const i = merge(suitTable(c, 0, 9, false), suitTable(c, 9, 9, false)), j = merge(suitTable(c, 18, 9, false), suitTable(c, 27, 7, true));
    const key = (i * 65536 + j) * 5 + melds, hit = final.get(key);
    if (hit !== undefined) return hit;
    const t = tables[merge(i, j)];
    let best = 8;
    for (let x = 0; x < 10; x++) if (t[x] >= 0) {
      const m = x % 5 + melds;
      if (m <= 4) best = Math.min(best, 8 - 2 * m - Math.min(t[x], 4 - m) - (x > 4));
    }
    final.set(key, best);
    return best;
  }
  function shantenChiitoi(c) {
    let pairs = 0, kinds = 0;
    for (const n of c) { if (n) kinds++; if (n >= 2) pairs++; }
    return 6 - pairs + Math.max(0, 7 - kinds);
  }
  function shantenKokushi(c) {
    let kinds = 0, pair = 0;
    for (const k of YAO) { if (c[k]) kinds++; if (c[k] >= 2) pair = 1; }
    return 13 - kinds - pair;
  }
  const shanten = (c, melds = 0) => melds ? shantenNormal(c, melds)
    : Math.min(shantenNormal(c, 0), shantenChiitoi(c), shantenKokushi(c));

  // 13枚(+副露)の手の待ち。自分で4枚使い切っている牌は待ちに数えない
  function waits(c, melds, usedInMelds) {
    const out = [];
    if (shanten(c, melds) !== 0) return out;
    for (let k = 0; k < 34; k++) {
      if (c[k] + (usedInMelds ? usedInMelds[k] : 0) >= 4) continue;
      c[k]++;
      if (shanten(c, melds) === -1) out.push(k);
      c[k]--;
    }
    return out;
  }

  // ---- 和了形の分解 ----
  function decompose(c) {
    const a = c.slice(), out = [];
    const sets = [];
    const go = (i, pair) => {
      while (i < 34 && !a[i]) i++;
      if (i === 34) { if (pair >= 0) out.push({ pair, sets: sets.map(s => ({ ...s })) }); return; }
      if (pair < 0 && a[i] >= 2) { a[i] -= 2; go(i, i); a[i] += 2; }
      if (a[i] >= 3) { a[i] -= 3; sets.push({ t: 'kou', k: i }); go(i, pair); sets.pop(); a[i] += 3; }
      if (i < 27 && i % 9 < 7 && a[i + 1] && a[i + 2]) {
        a[i]--; a[i + 1]--; a[i + 2]--; sets.push({ t: 'shun', k: i }); go(i, pair); sets.pop(); a[i]++; a[i + 1]++; a[i + 2]++;
      }
    };
    go(0, -1);
    return out;
  }

  // ---- 役と点数 ----
  // h: {conc:和了牌込みの門前部分の枚数配列, melds:[{type,k}], win, tsumo, seat, round, dealer,
  //     riichi(0/1/2), ippatsu, last, rinshan, chankan, first, dora, red, ura}
  // 役がなければ null
  function evaluate(h) {
    const { conc, melds, win, tsumo } = h;
    const open = melds.some(m => m.type !== 'ankan');
    const all = conc.slice();
    for (const m of melds) {
      if (m.type === 'chi') { all[m.k]++; all[m.k + 1]++; all[m.k + 2]++; }
      else all[m.k] += 3; // 槓も判定上は3枚扱い
    }
    const used = all.map((n, k) => n ? k : -1).filter(k => k >= 0);
    const suits = new Set(used.filter(k => k < 27).map(suit));
    const honors = used.some(isHonor);

    const ym = []; // 形によらない役満
    if (h.first && tsumo) ym.push([h.dealer ? '天和' : '地和', 1]);
    if (used.every(isHonor)) ym.push(['字一色', 1]);
    if (used.every(k => k < 27 && isYao(k))) ym.push(['清老頭', 1]);
    if (used.every(k => [19, 20, 21, 23, 25, 32].includes(k))) ym.push(['緑一色', 1]);

    const common = [];
    if (h.riichi === 2) common.push(['ダブル立直', 2]);
    else if (h.riichi) common.push(['立直', 1]);
    if (h.ippatsu) common.push(['一発', 1]);
    if (tsumo && !open) common.push(['門前清自摸和', 1]);
    if (h.rinshan) common.push(['嶺上開花', 1]);
    if (h.chankan) common.push(['槍槓', 1]);
    if (h.last && !h.rinshan) common.push([tsumo ? '海底摸月' : '河底撈魚', 1]);
    if (used.every(k => !isYao(k))) common.push(['断么九', 1]);
    if (used.every(isYao)) common.push(['混老頭', 2]);
    if (suits.size === 1) common.push(honors ? ['混一色', open ? 2 : 3] : ['清一色', open ? 5 : 6]);

    let best = null;
    const consider = (yaku, fu, yakuman) => {
      let r;
      if (yakuman.length) {
        const n = yakuman.reduce((s, y) => s + y[1], 0);
        r = { yaku: yakuman.map(y => [y[0], 13 * y[1]]), yakuman: n, han: 13 * n, fu: 0, base: 8000 * n };
      } else {
        if (!yaku.length) return;
        const list = yaku.slice();
        if (h.dora) list.push(['ドラ', h.dora]);
        if (h.red) list.push(['赤ドラ', h.red]);
        if (h.ura) list.push(['裏ドラ', h.ura]);
        const han = list.reduce((s, y) => s + y[1], 0);
        r = { yaku: list, yakuman: 0, han, fu, base: basePoints(han, fu) };
      }
      if (!best || r.base > best.base || (r.base === best.base && (r.han > best.han || (r.han === best.han && r.fu > best.fu)))) best = r;
    };

    if (!melds.length) {
      if (shantenKokushi(conc) === -1) consider([], 0, [...ym, ['国士無双', 1]]);
      if (shantenChiitoi(conc) === -1) consider([...common, ['七対子', 2]], 25, ym);
    }

    for (const d of decompose(conc)) {
      if (d.sets.length + melds.length !== 4) continue;
      const places = [];
      if (d.pair === win) places.push(-1);
      d.sets.forEach((s, i) => { if (s.t === 'kou' ? s.k === win : win >= s.k && win <= s.k + 2 && win < 27) places.push(i); });
      for (const at of places) {
        const gs = d.sets.map((s, i) => ({ ...s, conc: !(i === at && !tsumo), kan: false }));
        for (const m of melds) gs.push(m.type === 'chi' ? { t: 'shun', k: m.k, conc: false }
          : { t: 'kou', k: m.k, conc: m.type === 'ankan', kan: m.type !== 'pon' });
        const kou = gs.filter(g => g.t === 'kou'), shun = gs.filter(g => g.t === 'shun');
        const ankou = kou.filter(g => g.conc).length, kans = kou.filter(g => g.kan).length;
        const hasKou = k => kou.some(g => g.k === k);
        // 符
        let wait = 0;
        if (at < 0) wait = 2;
        else if (d.sets[at].t === 'shun') {
          const o = win - d.sets[at].k, r = d.sets[at].k % 9;
          if (o === 1 || (o === 2 && r === 0) || (o === 0 && r === 6)) wait = 2;
        }
        let pairFu = d.pair >= 31 ? 2 : 0;
        if (d.pair === 27 + h.seat) pairFu += 2;
        if (d.pair === 27 + h.round) pairFu += 2;
        const pinfu = !open && shun.length === 4 && !wait && !pairFu;
        let fu = 20 + wait + pairFu;
        for (const g of kou) fu += 2 * (g.conc ? 2 : 1) * (isYao(g.k) ? 2 : 1) * (g.kan ? 4 : 1);
        if (tsumo) { if (!pinfu) fu += 2; } else if (!open) fu += 10;
        fu = Math.ceil(fu / 10) * 10;
        if (open && fu === 20) fu = 30;

        const y = common.slice(), Y = ym.slice();
        if (pinfu) y.push(['平和', 1]);
        const dragons = kou.filter(g => g.k >= 31).length, winds = kou.filter(g => g.k >= 27 && g.k < 31).length;
        if (hasKou(27 + h.round)) y.push(['場風 ' + HONORS[h.round], 1]);
        if (hasKou(27 + h.seat)) y.push(['自風 ' + HONORS[h.seat], 1]);
        for (let k = 31; k < 34; k++) if (hasKou(k)) y.push(['役牌 ' + HONORS[k - 27], 1]);
        if (!open) {
          const n = {}; for (const s of shun) n[s.k] = (n[s.k] || 0) + 1;
          const pp = Object.values(n).reduce((s, v) => s + (v >> 1), 0);
          if (pp === 2) y.push(['二盃口', 3]); else if (pp === 1) y.push(['一盃口', 1]);
        }
        if (kou.length === 4) y.push(['対々和', 2]);
        if (ankou === 3) y.push(['三暗刻', 2]);
        if (kans === 3) y.push(['三槓子', 2]);
        if (dragons === 2 && d.pair >= 31) y.push(['小三元', 2]);
        const hasShun = k => shun.some(g => g.k === k);
        for (let r = 0; r < 7; r++) if (hasShun(r) && hasShun(r + 9) && hasShun(r + 18)) { y.push(['三色同順', open ? 1 : 2]); break; }
        for (let r = 0; r < 9; r++) if (hasKou(r) && hasKou(r + 9) && hasKou(r + 18)) { y.push(['三色同刻', 2]); break; }
        for (let s = 0; s < 27; s += 9) if (hasShun(s) && hasShun(s + 3) && hasShun(s + 6)) { y.push(['一気通貫', open ? 1 : 2]); break; }
        if (shun.length && isYao(d.pair) && gs.every(g => g.t === 'kou' ? isYao(g.k) : g.k % 9 === 0 || g.k % 9 === 6))
          y.push(honors ? ['混全帯么九', open ? 1 : 2] : ['純全帯么九', open ? 2 : 3]);

        if (ankou === 4) Y.push(['四暗刻', 1]);
        if (dragons === 3) Y.push(['大三元', 1]);
        if (winds === 4) Y.push(['大四喜', 1]);
        else if (winds === 3 && d.pair >= 27 && d.pair < 31) Y.push(['小四喜', 1]);
        if (kans === 4) Y.push(['四槓子', 1]);
        if (!melds.length && suits.size === 1 && !honors) {
          const s = suit(used[0]) * 9;
          if ([3, 1, 1, 1, 1, 1, 1, 1, 3].every((n, i) => conc[s + i] >= n)) Y.push(['九蓮宝燈', 1]);
        }
        consider(y, fu, Y);
      }
    }
    if (!best) return null;
    Object.assign(best, payment(best.base, h.dealer, tsumo));
    best.limit = limitName(best);
    return best;
  }
  function basePoints(han, fu) {
    if (han >= 13) return 8000;
    if (han >= 11) return 6000;
    if (han >= 8) return 4000;
    if (han >= 6) return 3000;
    if (han >= 5) return 2000;
    return Math.min(2000, fu * 2 ** (2 + han));
  }
  const up = n => Math.ceil(n / 100) * 100;
  function payment(base, dealer, tsumo) {
    if (!tsumo) return { total: up(base * (dealer ? 6 : 4)) };
    if (dealer) return { total: up(base * 2) * 3, fromChild: up(base * 2) };
    return { total: up(base * 2) + up(base) * 2, fromDealer: up(base * 2), fromChild: up(base) };
  }
  const limitName = r => r.yakuman > 1 ? r.yakuman + '倍役満' : r.yakuman ? '役満' : r.base >= 8000 ? '数え役満'
    : r.base >= 6000 ? '三倍満' : r.base >= 4000 ? '倍満' : r.base >= 3000 ? '跳満' : r.base >= 2000 ? '満貫' : '';

  return { kind, isRed, isHonor, isYao, suit, count, kname, doraOf, YAO, HONORS, shanten, shantenNormal, shantenChiitoi, shantenKokushi, waits, decompose, evaluate, points: (han, fu, dealer, tsumo) => payment(basePoints(han, fu), dealer, tsumo) };
})();
if (typeof module !== 'undefined') module.exports = Rules;
