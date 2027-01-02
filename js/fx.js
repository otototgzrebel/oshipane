// 対局中の演出。何が起きたかの判定と、卓に重ねる文字と牌の表示。勝負の中身には関わらない
const Fx = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const { kind, count } = R;
  const LUCK = ['天和', '地和', 'ダブル立直', '一発', '嶺上開花', '海底摸月', '河底撈魚', '槍槓'];

  // あなたが今引いた牌が、嵌張(4と6の間の5など)を埋めて手を進めたか。両面やペンチャンとしても使える引きは数えない
  function kanchan(g) {
    if (g.phase !== 'discard' || g.turn !== 0 || g.drawn === null) return false;
    const P = g.pl[0], k = kind(g.drawn), c = count(P.hand), n = P.melds.length, r = k % 9;
    if (k >= 27 || r < 1 || r > 7 || c[k] !== 1 || !c[k - 1] || !c[k + 1]) return false;
    const now = R.shanten(c, n);
    c[k]--; const was = R.shanten(c, n); if (now >= was) return false;
    // その並びで面子にしたとき、同じだけ進んでいるか
    const used = (x, y) => { if (!(c[x] > 0 && c[y] > 0)) return false; c[x]--; c[y]--; const s = R.shanten(c, n + 1); c[x]++; c[y]++; return s === now; };
    return used(k - 1, k + 1) && !(r > 1 && used(k - 2, k - 1)) && !(r < 7 && used(k + 1, k + 2));
  }
  // ペンチャン(12で3、89で7)を引いて手が進んだか。ほかの形としても使える引きは数えない
  function penchan(g) {
    if (g.phase !== 'discard' || g.turn !== 0 || g.drawn === null) return false;
    const P = g.pl[0], k = kind(g.drawn), c = count(P.hand), n = P.melds.length, r = k % 9, d = r === 2 ? -1 : r === 6 ? 1 : 0;
    if (k >= 27 || !d || c[k] !== 1 || !c[k + d] || !c[k + 2 * d]) return false;
    const now = R.shanten(c, n); c[k]--; if (now >= R.shanten(c, n)) return false;
    const used = (x, y) => { if (!(c[x] > 0 && c[y] > 0)) return false; c[x]--; c[y]--; const s = R.shanten(c, n + 1); c[x]++; c[y]++; return s === now; };
    return used(k + d, k + 2 * d) && !used(k - 1, k + 1) && !used(k - d, k - 2 * d);
  }
  // 雀頭がなくて困っていた手(引いてテンパイかあと1手)に、いま引いた牌で初めて対子ができて、手が進んだか
  function atama(g) {
    if (g.phase !== 'discard' || g.turn !== 0 || g.drawn === null) return false;
    const P = g.pl[0], k = kind(g.drawn), c = count(P.hand), n = P.melds.length;
    if (c[k] !== 2 || c.some((x, j) => j !== k && x > 1)) return false;
    const now = R.shanten(c, n); c[k]--; return now <= 1 && now < R.shanten(c, n);
  }
  // 引いた牌に添えるひとこと。[表示, 声]
  const pull = g => kanchan(g) ? ['ズッポリ！', 'ズッポリ'] : penchan(g) ? ['すみっこ、来たー！', 'すみっこ、きたー'] : atama(g) ? ['アタマ！', 'アタマ'] : null;
  // テンパイの待ちが何種類あるか。4枚とも見えている牌は数えない。テンパイでなければ 0
  function kinds(g, hand) {
    const c = count(hand), n = g.pl[0].melds.length; if (hand.length % 3 !== 1 || R.shanten(c, n) !== 0) return 0;
    if (R.waits(c, n).some(k => g.pl[0].river.some(d => kind(d.id) === k))) return 0; // フリテンは喜ばない
    const seen = c.slice(); for (const P of g.pl) { for (const d of P.river) if (!d.called) seen[kind(d.id)]++; for (const m of P.melds) for (const i of m.tiles) seen[kind(i)]++; }
    return R.waits(c, n).filter(k => seen[k] < 4).length;
  }
  // 3種以上の多面待ちになったときの声。was: 切る前の待ちの種類数
  const many = (n, was) => n >= 4 && was < 4 ? 'どこからでも来い！' : n === 3 && was < 3 ? '三面張！' : '';

  // 局の終わりの演出。win: 主役の和了、slam: 満貫以上なら点の呼び名、words: あなたの和了に添える掛け声 [大きな文字, 小さな文字]
  function finish(g) {
    if (g.phase !== 'end' || g.result.type !== 'win') return null;
    const win = g.result.wins.slice().sort((a, b) => b.r.base - a.r.base)[0], mine = g.result.wins.find(w => w.p === 0), words = [];
    if (mine) {
      const luck = mine.r.yaku.map(y => y[0]).filter(y => LUCK.includes(y)), dora = mine.r.yaku.filter(y => /ドラ/.test(y[0])).reduce((s, y) => s + y[1], 0);
      if (luck.length) words.push(['剛腕！', luck.join('・')]);
      if (!mine.r.yakuman && dora >= 4) words.push([dora >= 7 ? 'ドラ大噴火！' : 'ドラ祭りだ！', `ドラ${dora}枚`]);
    }
    return { win, slam: win.r.limit || '', words };
  }

  // ---- 表示 ----
  let timers = [];
  const box = () => document.getElementById('fx');
  function show(html, ms) {
    const t = document.createElement('template'); t.innerHTML = html; const n = t.content.firstElementChild;
    box().append(n); timers.push(setTimeout(() => n.remove(), ms));
  }
  const word = (big, small, cls = '') => { box().replaceChildren(); show(`<div class="fxw ${cls}"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</div>`, 1600); };
  // 引いた牌の上に、小さく出す
  function over(el, text, big = '') { show(`<div class="fxs ${big}" style="left:${Math.min(el.offsetLeft + el.offsetWidth / 2, 838 - text.length * (big ? 22 : 16))}px;top:${el.parentElement.offsetTop - 30}px">${text}</div>`, 1300); }
  // 牌を台に叩きつける
  function slam(tileHtml, text) {
    show(`<div class="fxt"><i></i>${tileHtml}<b>${text}</b></div>`, 2600);
    const s = document.getElementById('stage'); s.classList.remove('quake'); void s.offsetWidth; s.classList.add('quake');
  }
  // ---- 手牌を倒す。和了と、流局のテンパイで、伏せていた手を1枚ずつパタパタと開く ----
  // rows: [{ me, name, note, n: 手の中の枚数, tiles: [[表の牌の html, 左からの位置]], melds: html, w: 牌の幅, win: 和了牌の位置(なければ -1) }]。速さは時刻(ミリ秒)で返す
  const FALL = { start: 160, step: 26, drop: 300, win: 190, look: 480 };
  function openTime(rows, fast) {
    if (!rows.length) return { land: 0, done: 0, end: 0 };
    const k = fast ? 0.45 : 1, n = Math.max(...rows.map(r => r.n)), land = (FALL.start + n * FALL.step + FALL.drop) * k, done = land + (rows.some(r => r.win >= 0) ? FALL.win * k : 0);
    return { k, land, done, end: done + FALL.look * k };
  }
  function open(rows, fast) {
    shut(); if (!rows.length) return;
    const T = openTime(rows, fast), el = document.createElement('div'), up = rows.filter(r => !r.me), top = 600 - Math.max(0, up.length - 1) * 54; el.id = 'open'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `--drop:${FALL.drop * T.k}ms;--land:${T.land}ms;--win:${FALL.win * T.k}ms`;
    el.innerHTML = rows.map(r => `<div class="or${r.me ? ' me' : ''}" style="top:${r.me ? 794 : top + up.indexOf(r) * 108}px"><p><b>${r.name}</b>${r.note}</p>${r.tiles.map(([h, x], i) => `<span class="ot${i === r.win ? ' wt' : ''}" style="left:${x}px;--w:${r.w}px;--at:${Math.round((FALL.start + i * FALL.step) * T.k)}ms">${h}${r.me || i === r.win ? '' : '<span class="tile back"></span>'}</span>`).join('')}${r.melds}</div>`).join('');
    document.getElementById('stage').append(el);
  }
  const shut = () => document.getElementById('open')?.remove();

  // ---- 和了の得点移動。払う人から和了った人へ、画面全体を使って大きな矢印を飛ばし、点棒を流し込む ----
  // moves の v は、その和了の合計の点数。矢印の太さと派手さは、この点数で決まる。lv: 0=3900点未満、1=満貫未満、2=満貫、3=跳満、4=倍満以上、5=役満
  // d: { moves: [{ from, to, n, v }], lv, seats: [{ name, face, before, after, delta }], head, total, pot, fast, still, label }
  const payBase = d => d.fast ? { fly: 60, hit: 260, flow: 520, end: 1200 } : { fly: 160, hit: 480, flow: [900, 1050, 1150, 1300, 1500, 2100][d.lv ?? 2], end: [2200, 2300, 2500, 2700, 2900, 3700][d.lv ?? 2] };
  // 役の読み上げ(d.calls)があれば、読み終わる(go を呼ぶ)まで矢印を止めておく。時刻はどれも、動き出してからのミリ秒
  const payTime = d => { const t = payBase(d); return { ...t, end: t.end + (d.read || 0) }; };
  const payLevel = (v, yakuman) => yakuman ? 5 : v >= 16000 ? 4 : v >= 12000 ? 3 : v >= 7700 ? 2 : v >= 3900 ? 1 : 0;
  // 点数から太さ(画面の大きさに対する割合)を出す。1000点は細く、役満は画面をふさぐほど太い
  const THICK = [[1000, 0.016], [2000, 0.026], [3900, 0.042], [8000, 0.075], [12000, 0.1], [18000, 0.125], [24000, 0.145], [32000, 0.19], [48000, 0.215]];
  const thick = v => { const i = THICK.findIndex(x => v <= x[0]); if (i < 0) return THICK.at(-1)[1]; if (!i) return THICK[0][1]; const [a, x] = THICK[i - 1], [b, y] = THICK[i]; return x + (y - x) * (v - a) / (b - a); };
  const comma = n => n.toLocaleString('ja-JP');
  function road(p, q, S, W, H) {
    const A = S[p], B = S[q], mid = [W / 2, H / 2], opp = (p + q) % 2 === 0;
    // 向かい合う席は少しふくらませた線、隣の席は卓の角を回る線
    const c = opp ? (p % 2 ? [W / 2, H * 0.04] : [W / 2 + (p ? -1 : 1) * W * (W > H ? 0.38 : 0.4), H / 2]) : [(p % 2 ? A.x : B.x) * 0.72 + mid[0] * 0.28, (p % 2 ? B.y : A.y) * 0.72 + mid[1] * 0.28];
    const edge = (o, gap) => { const dx = c[0] - o.x, dy = c[1] - o.y, t = Math.min(o.w / 2 / Math.abs(dx || 1e-6), o.h / 2 / Math.abs(dy || 1e-6)), l = Math.hypot(dx, dy); return [o.x + dx * (t + gap / l), o.y + dy * (t + gap / l)]; };
    const a = edge(A, 6), b = edge(B, 8), P = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, u = 1 - t; P.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
    const L = [0]; for (let i = 1; i <= 40; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { a, b, c, P, L, len: L[40], d: `M${a.map(Math.round)}Q${c.map(Math.round)} ${b.map(Math.round)}` };
  }
  // 縦長の画面で、矢印に重ならない文字の場所。上半分がふさがっていれば下、片側だけに矢印があれば反対側
  function free(moves) {
    const has = (p, q) => moves.some(m => (m.from === p && m.to === q) || (m.from === q && m.to === p)), up = moves.some(m => m.from === 0 && m.to === 2), dn = moves.some(m => m.from === 2 && m.to === 0);
    const low = has(1, 3) || (has(2, 3) || dn) && (has(1, 2) || up), v = low ? 0 : 2, L = dn || has(v, 3), R = up || has(v, 1);
    return ` style="top:${low ? 63 : 33}%;left:${L === R ? 50 : L ? 66 : 34}%"`;
  }
  // 根もとが細く、先へ行くほど太い矢印の形
  function arrow(r, w) {
    const hl = Math.min(w * 1.9, r.len * 0.45), n = i => { const [x, y] = r.P[Math.max(0, i - 1)], [X, Y] = r.P[Math.min(40, i + 1)], l = Math.hypot(X - x, Y - y) || 1; return [-(Y - y) / l, (X - x) / l]; };
    let k = r.L.findIndex(l => l > r.len - hl); if (k < 1) k = 1;
    const l = [], m = [], f = (P, N, d) => `${(P[0] + N[0] * d).toFixed(1)} ${(P[1] + N[1] * d).toFixed(1)}`;
    for (let i = 0; i <= k; i++) { const d = w / 2 * (0.3 + 0.7 * r.L[i] / r.L[k]), N = n(i); l.push(f(r.P[i], N, d)); m.unshift(f(r.P[i], N, -d)); }
    return `M${[...l, f(r.P[k], n(k), w * 1.25), `${r.b[0].toFixed(1)} ${r.b[1].toFixed(1)}`, f(r.P[k], n(k), -w * 1.25), ...m].join('L')}Z`;
  }
  function pay(d, skip) {
    document.getElementById('pay')?.remove();
    const W = innerWidth, H = innerHeight, u = Math.min(W, H * 1.3), pw = Math.max(112, Math.min(290, u * 0.25)), ph = pw * 0.47, m = Math.max(13, u * 0.028), T = payTime(d);
    const S = [[W / 2, H - ph / 2 - m], [W - pw / 2 - m, H / 2], [W / 2, ph / 2 + m], [pw / 2 + m, H / 2]].map(([x, y]) => ({ x, y, w: pw, h: ph }));
    const el = document.createElement('div'); el.id = 'pay'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', d.label); el.style.cssText = `--fly:${T.fly}ms;--hit:${T.hit}ms;--flow:${T.flow}ms;--dash:${T.hit - T.fly}ms;--pw:${pw}px;--ph:${ph}px`; el.className = `lv${d.lv ?? 2}${d.still ? ' still' : ''}`;
    const lv = d.lv ?? 2, many = d.moves.length > 2, roads = d.moves.map(x => road(x.from, x.to, S, W, H)), wide = x => Math.max(11, u * thick(x.v) * (many ? 0.82 : 1)); // ツモは3本が集まるので、少し細くする
    const art = d.moves.map((x, i) => { const r = roads[i], w = wide(x), id = 'pm' + i; return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path class="wipe" d="${r.d}" pathLength="1" fill="none" stroke="#fff" stroke-width="${w * 4}"/></mask><linearGradient id="pg${i}" gradientUnits="userSpaceOnUse" x1="${r.a[0]}" y1="${r.a[1]}" x2="${r.b[0]}" y2="${r.b[1]}"><stop offset="0" stop-color="#e2553f"/><stop offset=".55" stop-color="#ff9d3c"/><stop offset="1" stop-color="#ffe06b"/></linearGradient><g mask="url(#${id})"><path class="arw" d="${arrow(r, w)}" fill="url(#pg${i})"/>${lv > 2 ? `<path class="core" d="${arrow(r, w * 0.42)}"/>` : ''}</g>`; }).join('');
    // 点棒と金貨。金額が多いほどたくさん流す
    const span = T.flow - T.hit, one = Math.min(480, span * 0.62), bits = d.still ? '' : d.moves.map((x, i) => { const n = Math.round([5, 12, 24, 34, 44, 72][lv] / (many ? 1.8 : 1)), w = wide(x); return Array.from({ length: n }, (_, k) => { const j = ((k * 37) % 17 / 16 - 0.5) * w * 1.5; return `<i class="${k % 3 ? 'stk s' + k % 4 : 'coin'}" style="offset-path:path('${roads[i].d}');--j:${j.toFixed(1)}px;--r:${(k * 73) % 360}deg;animation-duration:${one}ms;animation-delay:${Math.round(T.hit - 60 + (span - one + 60) * k / Math.max(1, n - 1))}ms"></i>`; }).join(''); }).join('');
    const seat = d.seats.map((s, p) => `<div class="pst ${s.delta > 0 ? 'got' : s.delta < 0 ? 'lost' : 'idle'}" style="left:${S[p].x}px;top:${S[p].y}px">${s.face ? `<span class="pf">${s.face}</span>` : ''}<span class="pn"><small>${s.name}</small><b data-p="${p}">${comma(s.before)}</b></span>${s.delta ? `<em>${s.delta > 0 ? '+' : '−'}${comma(Math.abs(s.delta))}</em>` : ''}${s.rank && s.rank[0] !== s.rank[1] ? `<strong class="rk ${s.rank[1] < s.rank[0] ? 'up' : 'down'}">${s.rank[0]}位<i>→</i>${s.rank[1]}位</strong>` : ''}</div>`).join('');
    const tags = d.moves.length > 1 ? d.moves.map((x, i) => { const q = roads[i].P[(x.from + x.to) % 2 ? 18 : 9]; return `<u style="left:${q[0]}px;top:${q[1]}px">${comma(x.n)}</u>`; }).join('') : '';
    const to = S[d.moves[0].to], rays = lv > 2 ? `<s class="rays" style="left:${to.x}px;top:${to.y}px"></s>` : ''; // 跳満から上は、和了った人から光が広がる
    el.innerHTML = `${rays}<svg width="${W}" height="${H}" aria-hidden="true">${art}</svg>${lv === 5 && !d.still ? '<s class="flash"></s>' : ''}${bits}${seat}${tags}<div class="pc"${H > W * 1.1 ? free(d.moves) : ''}><small>${d.head}</small><b>${comma(d.total)}<span>点</span></b>${d.pot ? `<small class="pot">供託 +${comma(d.pot)}</small>` : ''}${d.rise ? `<strong class="rise ${d.rise[1]}">${d.rise[0]}</strong>` : ''}</div>`;
    if (d.review) { const v = document.createElement('div'); v.className = `rev ${d.review.tone}`; v.innerHTML = `<b>${d.review.title}</b><span>${d.review.text}</span>`; el.append(v); }
    el.onclick = skip; document.body.append(el);
    if (d.calls?.length) { // 役を1つずつ出す。大きな帯を、矢印が飛ぶ直前に片付ける
      const y = document.createElement('div'); y.className = 'yell'; y.innerHTML = `<small>${d.head}</small><ul>${d.calls.filter(c => c.kind === 'yk').map(c => `<li class="${c.isNew ? 'new' : ''}${c.big ? ' ym' : ''}">${c.t}${c.sub ? `<b>${c.sub}</b>` : ''}</li>`).join('')}</ul>${d.calls.filter(c => c.kind !== 'yk').map(c => `<strong class="${c.kind}">${c.t}</strong>`).join('')}`; el.append(y);
      el.classList.add('wait');
    }
    // 持ち点の数字を、流れに合わせて動かす
    let t0 = 0; const nums = [...el.querySelectorAll('[data-p]')];
    const step = now => {
      if (!el.isConnected) return; const t = now - t0;
      for (const b of nums) { const s = d.seats[b.dataset.p], from = T.hit + (s.delta > 0 ? one * 0.6 : 0), k = d.still ? 1 : Math.max(0, Math.min(1, (t - from) / (T.flow - from))); b.textContent = comma(k === 1 ? s.after : Math.round((s.before + (s.after - s.before) * k) / 100) * 100); }
      if (t < T.flow + 60) requestAnimationFrame(step);
    };
    const y = el.querySelector('.yell'), l = y ? [...y.querySelectorAll('li'), ...y.querySelectorAll('strong')] : [], q = [...(d.calls || []).filter(c => c.kind === 'yk'), ...(d.calls || []).filter(c => c.kind !== 'yk')];
    const go = () => { y?.classList.add('bye'); el.classList.remove('wait'); el.classList.add('go'); t0 = performance.now(); requestAnimationFrame(step); };
    if (!y) go();
    return { el, go, light: c => l[q.indexOf(c)].classList.add('on') };
  }
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  function clear() { timers.forEach(clearTimeout); timers = []; box().replaceChildren(); shut(); document.getElementById('pay')?.remove(); document.getElementById('stage').classList.remove('quake'); }
  return { kanchan, penchan, atama, pull, kinds, many, finish, word, over, slam, open, openTime, shut, pay, payTime, payLevel, thick, later, clear };
})();
if (typeof module !== 'undefined') module.exports = Fx;
