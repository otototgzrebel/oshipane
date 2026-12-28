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
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  function clear() { timers.forEach(clearTimeout); timers = []; box().replaceChildren(); document.getElementById('stage').classList.remove('quake'); }
  return { kanchan, penchan, atama, pull, kinds, many, finish, word, over, slam, later, clear };
})();
if (typeof module !== 'undefined') module.exports = Fx;
