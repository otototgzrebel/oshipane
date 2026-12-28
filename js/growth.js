// 成績のグラフ: 6つの軸のレーダー(はじめと最近)、いまの割合の円グラフ、伸びの折れ線。保存してある対局の記録だけから作る
const Growth = (() => {
  const J = typeof Judge !== 'undefined' ? Judge : require('./judge.js');
  const pc = v => `${Math.round(v * 100)}%`, num = v => Math.round(v).toLocaleString('ja-JP');
  // at: [0点, 50点, 100点] になる値。50点は「ふつう」。和了率、放銃率、和了の平均点は、CPU同士の約1,450局の平均(tools/bench.js)。
  // 降りは CPU 6人の平均(judge.js の MEAN)、正確さは3級の真ん中、順位は2.5位。0点と100点は、見やすさのために決めた幅
  const AXES = [
    { key: 'acc', name: '正確さ', what: '最善かよい一打の割合', at: [0.7, 0.8275, 0.955], show: pc },
    { key: 'win', name: '和了', what: '1局ごとの和了率', at: [0, 0.192, 0.32], show: pc },
    { key: 'pts', name: '打点', what: '和了1回の平均点', at: [2000, 5950, 10000], show: v => `${num(v)}点` },
    { key: 'rank', name: '順位', what: '平均順位', at: [3.3, 2.5, 1.7], show: v => `${v.toFixed(2)}位` },
    { key: 'fold', name: '降り', what: 'リーチを受けて、安全な牌を選べた割合', at: [0.6, 0.82, 1], show: pc },
    { key: 'deal', name: '守り', what: '1局ごとの放銃率(低いほど良い)', at: [0.2, 0.116, 0.03], show: pc },
  ];
  const ok = r => r.filter(x => x && x.rank >= 1 && x.rank <= 4 && !x.redone), n0 = v => Number.isFinite(v) ? v : 0;
  const point = (a, v) => { const [lo, mid, hi] = a.at, up = (v - mid) * (hi - lo) >= 0, t = up ? 50 + 50 * (v - mid) / (hi - mid) : 50 * (v - lo) / (mid - lo); return Math.max(0, Math.min(100, t)); };
  // 対局の集まり l の、軸ごとの値。数えられるものがない軸は null。own: 正確さを、おすすめを見ずに切った打牌だけで出す
  function values(l, own = false) {
    const s = f => l.reduce((a, x) => a + n0(f(x)), 0), o = k => s(x => x.obs?.[k]), h = o('h'), win = o('win'), pick = o('pick');
    const n = own ? s(x => x.judge?.n) : s(x => n0(x.tally?.best) + n0(x.tally?.good) + n0(x.tally?.miss)), miss = own ? s(x => x.judge?.miss) : s(x => x.tally?.miss);
    return { acc: n ? 1 - miss / n : null, win: h ? win / h : null, pts: win ? o('pts') / win : null, rank: l.length ? s(x => x.rank) / l.length : null, fold: pick >= 5 ? o('ok') / pick : null, deal: h ? o('deal') / h : null, h };
  }
  // はじめと最近の比べ方。20対局までは半分ずつ、それ以上は10対局ずつ
  function split(rec) {
    const r = ok(rec), k = Math.min(10, Math.floor(r.length / 2)), a = r.slice(0, k), b = k ? r.slice(-k) : r, judged = l => l.reduce((s, x) => s + n0(x.judge?.n), 0), own = judged(b) >= 20 && (!k || judged(a) >= 20);
    return { n: r.length, k, own, old: k ? values(a, own) : null, now: values(b, own) };
  }
  // いちばん伸びた軸と、いちばん低い軸。差が小さいときは言わない
  function words(d) {
    const pt = AXES.map(a => ({ a, now: d.now[a.key], old: d.old?.[a.key] })).filter(x => x.now !== null).map(x => ({ ...x, p: point(x.a, x.now), up: x.old === null || x.old === undefined ? null : point(x.a, x.now) - point(x.a, x.old) }));
    const best = pt.filter(x => x.up !== null).sort((x, y) => y.up - x.up)[0], low = pt.slice().sort((x, y) => x.p - y.p)[0], out = [];
    if (best && best.up >= 5) out.push(`いちばん伸びたのは<b>${best.a.name}</b>(${best.a.show(best.old)}から${best.a.show(best.now)})。`);
    if (low && low.p < 50 && low !== best) out.push(`次に伸ばすなら<b>${low.a.name}</b>。`);
    return out.join('');
  }
  const f1 = v => +v.toFixed(1);
  function radar(d) {
    const CX = 180, CY = 146, R = 92, at = (i, p) => { const t = -Math.PI / 2 + i * Math.PI / 3; return [f1(CX + Math.cos(t) * R * p / 100), f1(CY + Math.sin(t) * R * p / 100)]; };
    const ring = p => AXES.map((_, i) => at(i, p)).join(' '), pts = v => AXES.map((a, i) => v[a.key] === null ? null : at(i, Math.max(4, point(a, v[a.key])))).filter(Boolean);
    const shape = (v, c) => { const l = pts(v); return `<polygon class="${c}" points="${l.join(' ')}"/>`; };
    const lab = AXES.map((a, i) => {
      const [x, y] = at(i, 113), side = i === 0 || i === 3 ? 'middle' : i < 3 ? 'start' : 'end', dy = i === 0 ? -20 : i === 3 ? 14 : -4, v = d.now[a.key], u = d.old?.[a.key], diff = v === null || u === null || u === undefined ? null : point(a, v) - point(a, u);
      const mark = diff === null || a.show(v) === a.show(u) ? '' : diff > 0 ? '<tspan class="up"> ▲</tspan>' : '<tspan class="dn"> ▼</tspan>';
      return `<g text-anchor="${side}"><title>${a.what}${v === null ? '' : ` ${a.show(v)}`}${diff === null ? '' : `(はじめ ${a.show(u)})`}</title><text class="an" x="${x}" y="${y + dy}">${a.name}</text><text class="av" x="${x}" y="${y + dy + 18}">${v === null ? 'まだ' : a.show(v)}${mark}</text></g>`;
    }).join('');
    return `<svg viewBox="0 0 360 296" role="img" aria-label="${AXES.map(a => `${a.name} ${d.now[a.key] === null ? 'まだ' : a.show(d.now[a.key])}`).join('、')}">${[25, 75, 100].map(p => `<polygon class="ring" points="${ring(p)}"/>`).join('')}${AXES.map((_, i) => `<path class="ring" d="M${CX} ${CY}L${at(i, 100).join(' ')}"/>`).join('')}<polygon class="mid" points="${ring(50)}"/>${d.old ? shape(d.old, 'was') : ''}${shape(d.now, 'now')}${pts(d.now).map(p => `<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="4"/>`).join('')}${lab}</svg>`;
  }
  // 円グラフ。list: [名前, 数, 色のクラス]。真ん中に大事な数字を1つ
  function pie(list, big, small, unit) {
    const all = list.reduce((s, x) => s + x[1], 0); if (!all) return ''; let t = 0;
    const arc = ([name, n, c]) => { if (!n) return ''; const a = t / all * 2 * Math.PI, b = (t += n) / all * 2 * Math.PI, P = (r, x) => `${f1(60 + r * Math.sin(x))} ${f1(60 - r * Math.cos(x))}`, tip = `<title>${name} ${n}${unit} ${pc(n / all)}</title>`; if (n === all) return `<circle class="ln ${c}" cx="60" cy="60" r="43">${tip}</circle>`; const L = b - a > Math.PI ? 1 : 0; return `<path class="sl ${c}" d="M${P(56, a)}A56 56 0 ${L} 1 ${P(56, b)}L${P(30, b)}A30 30 0 ${L} 0 ${P(30, a)}Z">${tip}</path>`; };
    return `<div class="pie"><svg viewBox="0 0 120 120" role="img" aria-label="${list.map(x => `${x[0]} ${pc(x[1] / all)}`).join('、')}">${list.map(arc).join('')}<text class="pb" x="60" y="62">${big}</text><text class="ps" x="60" y="77">${small}</text></svg><ul>${list.map(([name, n, c]) => `<li><i class="${c}"></i>${name}<b>${pc(n / all)}</b><small>${n}${unit}</small></li>`).join('')}</ul></div>`;
  }
  // いまの状態: 最近20対局の、着順の割合と、局の結果の割合
  function pies(rec) {
    const r = ok(rec).slice(-20), v = values(r), o = k => r.reduce((s, x) => s + n0(x.obs?.[k]), 0), c = k => r.filter(x => x.rank === k).length, rest = Math.max(0, o('h') - o('win') - o('deal'));
    return { n: r.length, rank: pie([1, 2, 3, 4].map(k => [`${k}位`, c(k), 'k' + k]), v.rank.toFixed(2), '平均順位', '回'), hand: o('h') ? pie([['和了', o('win'), 'k1'], ['放銃', o('deal'), 'k4'], ['ほか', rest, 'k0']], pc(v.win), '和了率', '局') : '' };
  }
  // 折れ線の点。5対局ずつまとめて、1対局ずつずらす。最近の30点まで
  const SPAN = 5;
  function series(rec, key, own = false) {
    const r = ok(rec).filter(x => key !== 'acc' || !own || n0(x.judge?.n) > 0), out = [];
    for (let i = Math.min(SPAN, r.length) - 1; i >= 0 && i < r.length; i++) { const v = values(r.slice(Math.max(0, i - SPAN + 1), i + 1), own)[key]; if (v !== null) out.push({ v, at: r[i].at, no: i + 1 }); }
    return out.slice(-30);
  }
  function line(rec, key, own) {
    const a = AXES.find(x => x.key === key), l = series(rec, key, own); if (l.length < 2) return { l, html: '<p class="note few">対局が6回たまると、ここに線が出ます。</p>' };
    const X0 = 8, X1 = 292, Y0 = 16, Y1 = 104, up = a.at[2] > a.at[0], vs = l.map(p => p.v), mid = a.at[1], span = Math.abs(a.at[2] - a.at[0]), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = Math.max((hi0 - lo0) * 0.15, span * 0.12), lo = lo0 - pad, hi = hi0 + pad;
    const y = v => { const t = (v - lo) / (hi - lo); return f1(Y1 - (up ? t : 1 - t) * (Y1 - Y0)); }, x = i => f1(X0 + i / (l.length - 1) * (X1 - X0)), P = l.map((p, i) => [x(i), y(p.v)]), last = P.at(-1), inside = mid > lo && mid < hi;
    const html = `<svg viewBox="0 0 360 124" role="img" aria-label="${a.what}。${a.show(l[0].v)}から${a.show(l.at(-1).v)}"><path class="ring" d="M${X0} ${Y1 + 4}H${X1}"/>${inside ? `<path class="mid" d="M${X0} ${y(mid)}H${X1}"/>` : ''}<path class="fill" d="M${P.join('L')}L${X1} ${Y1 + 4}L${X0} ${Y1 + 4}Z"/><path class="ln1" d="M${P.join('L')}"/><path class="cur" d="M0 0"/><circle class="dot" cx="${last[0]}" cy="${last[1]}" r="4.5"/><text class="av" x="${X1 + 8}" y="${Math.max(18, last[1] + 5)}">${a.show(l.at(-1).v)}</text><text class="ax" x="${X0}" y="121">${l[0].no}対局目</text><text class="ax" text-anchor="end" x="${X1}" y="121">${l.at(-1).no}対局目</text></svg>`;
    return { l, html, P, show: a.show };
  }
  return { AXES, SPAN, ok, point, values, split, words, radar, pies, series, line };
})();
if (typeof module !== 'undefined') module.exports = Growth;
