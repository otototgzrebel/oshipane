// 中身を縦スクロールさせずに見せる部品。札(タブ)で切り替え、入りきらない分は段組みにしてページをめくる。
// root の中に .tabs、.bd(中に .pg)、.pgr を置く。cap() を渡すと、その高さを上限に中身へ合わせて縮む。
// stack なら、全部が一度に収まるときは札を使わずに並べて見せる。
const Book = (root, cap, stack) => {
  const q = s => root.querySelector(s), tabs = q('.tabs'), bd = q('.bd'), pgr = q('.pgr'), GAP = 32;
  let cur = null, auto = true, page = 0, n = 1, step = 1, busy = 0;
  const filled = p => [...p.children].some(c => !c.hidden && (c.children.length || c.textContent.trim()));
  const all = () => [...bd.children].filter(filled);
  const css = (p, s) => { p.style.cssText = s; };
  function tall(p, cols) { css(p, `position:absolute;visibility:hidden;display:block;width:${bd.clientWidth}px;${cols > 1 ? `column-count:2;column-gap:${GAP}px` : ''}`); const h = p.scrollHeight; css(p, ''); return h; }
  function move(anim) {
    page = Math.max(0, Math.min(n - 1, page));
    if (cur) { cur.style.transition = anim ? '' : 'none'; cur.style.transform = page ? `translateX(${-page * step}px)` : ''; }
    const ps = all(), i = ps.indexOf(cur);
    pgr.classList.toggle('none', n < 2); pgr.children[0].disabled = !page && i <= 0; pgr.children[2].disabled = page >= n - 1 && i >= ps.length - 1;
    pgr.children[1].textContent = `${page + 1} / ${n}`;
  }
  const frame = () => q('.hd').offsetHeight + q('.ft').offsetHeight + parseFloat(getComputedStyle(bd).marginTop);
  function layout(again) {
    if (!cur || !bd.clientWidth) return;
    const ps = all(), W = bd.clientWidth, two = W >= 640, cols = p => two && !p.classList.contains('one') ? 2 : 1;
    root.classList.remove('all');
    if (cap) {
      let need = 0; if (again !== true) pgr.classList.add('none'); const max = Math.max(90, cap() - frame());
      for (const p of ps) { const a = tall(p, 1); need = Math.max(need, cols(p) < 2 ? a : p.classList.contains('split') ? tall(p, 2) : a <= 400 ? a : Math.max(400, tall(p, 2))); }
      bd.style.height = Math.min(max, 660, need + 2) + 'px';
    }
    const H = bd.clientHeight;
    if (stack) { const sum = ps.reduce((s, p) => s + tall(p, 1) + 22, 0); if (sum <= H + 22) { root.classList.add('all'); ps.forEach(p => css(p, '')); n = 1; page = 0; move(); return; } }
    const h1 = tall(cur, 1), c = cols(cur) > 1 && (cur.classList.contains('split') || h1 > H) ? 2 : 1;
    const cs = getComputedStyle(cur), pad = parseFloat(cs.paddingLeft), inner = W - 2 * pad; step = inner + GAP;
    if (c === 1 && h1 <= H) { css(cur, ''); n = 1; }
    else {
      css(cur, `width:${W}px;height:${H}px;column-count:${c};column-gap:${GAP}px;column-fill:auto`);
      const w = (inner - (c - 1) * GAP) / c; n = Math.max(1, Math.ceil(Math.round((cur.scrollWidth - pad + GAP) / (w + GAP)) / c));
    }
    move();
    if (cap && again !== true && frame() + bd.offsetHeight > cap()) layout(true); // めくるボタンが増えた分だけ縮める
  }
  function pick(p, at = 0) {
    cur = p; page = at; for (const x of bd.children) { x.classList.toggle('on', x === p); if (x !== p) css(x, ''); }
    for (const b of tabs.children) b.setAttribute('aria-pressed', b._p === p);
    layout();
  }
  // 中身が変わったあとに呼ぶ。空の札は出さない
  function sync() {
    const ps = all(), key = ps.map(p => p.dataset.tab || '').join();
    if (tabs._k !== key) {
      tabs._k = key; tabs.replaceChildren(...(ps.length > 1 ? ps.map(p => { const b = document.createElement('button'); b.type = 'button'; b.textContent = b.dataset.tab = p.dataset.tab; b._p = p; b.onclick = () => { auto = false; pick(p); }; return b; }) : []));
    }
    tabs.classList.toggle('none', ps.length < 2);
    for (const p of bd.children) p.classList.toggle('mt', !ps.includes(p));
    if (!ps.includes(cur) || (auto && cur !== ps[0])) { auto = true; pick(ps[0] || null); } else { for (const b of tabs.children) b.setAttribute('aria-pressed', b._p === cur); layout(); }
  }
  function turn(d) {
    const ps = all(), i = ps.indexOf(cur);
    if (page + d >= 0 && page + d < n) { page += d; move(true); }
    else if (ps[i + d] && !root.classList.contains('all')) { auto = false; pick(ps[i + d], d < 0 ? 99 : 0); }
  }
  pgr.innerHTML = '<button type="button" aria-label="前のページ">‹</button><span></span><button type="button" aria-label="次のページ">›</button>';
  pgr.children[0].onclick = () => turn(-1); pgr.children[2].onclick = () => turn(1);
  new MutationObserver(() => { if (!busy) { busy = 1; queueMicrotask(() => { busy = 0; if (root.isConnected) sync(); }); } }).observe(bd, { childList: true, subtree: true, characterData: true });
  // 牌の画像は1手で100枚以上読み込まれるので、測り直しは1コマに1回へまとめる
  let due = 0; bd.addEventListener('load', () => { due ||= requestAnimationFrame(() => { due = 0; if (root.isConnected) layout(); }); }, true);
  let last = 0;
  bd.addEventListener('wheel', e => { if (Math.abs(e.deltaY) < 8 || e.target.closest('textarea') || Date.now() - last < 220) return; last = Date.now(); turn(Math.sign(e.deltaY)); }, { passive: true });
  let x0 = null; bd.addEventListener('touchstart', e => { x0 = e.target.closest('#moves,input,textarea') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  bd.addEventListener('touchend', e => { if (!x0) return; const dx = e.changedTouches[0].clientX - x0[0], dy = e.changedTouches[0].clientY - x0[1]; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx < 0 ? 1 : -1); }, { passive: true });
  // Tabキーなどで見えないページの部品に移ったら、そのページを開く
  bd.addEventListener('scroll', () => { if (bd.scrollLeft) { const d = Math.round(bd.scrollLeft / step); bd.scrollLeft = 0; page += d; move(); } bd.scrollTop = 0; });
  root.addEventListener('keydown', e => { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(-1); });
  return { sync, layout, turn, show: name => { const p = all().find(p => p.dataset.tab === name); if (p) { auto = false; pick(p); } } };
};
