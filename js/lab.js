// シミュレーションを裏で並列に動かす係。Worker が使えない場所(ファイルを直接開いた場合など)では、画面の合間に少しずつ進める
const Lab = (() => {
  const SIZE = 8; // 1回に渡す試行数
  let pool = null, serial = 0;
  function workers() {
    if (pool) return pool;
    pool = [];
    if (location.protocol === 'file:') return pool;
    try { for (let i = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)); i > 0; i--) pool.push(new Worker('js/sim.js')); } catch { pool = []; }
    return pool;
  }
  function run(job, total, onUpdate) {
    const ws = workers(), parts = [], jobs = Math.ceil(total / SIZE), seed = 1 + Math.floor(Math.random() * 1e9);
    let next = 0, done = 0, stopped = false, shown = 0;
    const part = i => ({ ...job, count: SIZE, seed: seed + i * SIZE });
    const got = (i, r) => {
      if (stopped) return;
      parts[i] = r; done++;
      const now = Date.now(), end = done === jobs;
      if (!end && now - shown < 400) return;
      shown = now;
      const st = r.st.map(() => Sim.stat()), pts = [];
      for (const p of parts) if (p) { pts.push(...p.pts); p.st.forEach((s, j) => { for (const k in s) st[j][k] += s[k]; }); }
      onUpdate({ st, pts }, end);
    };
    const local = () => { if (stopped || next >= jobs) return; const i = next++; got(i, Sim.run(part(i))); setTimeout(local, 0); };
    if (!ws.length) setTimeout(local, 0);
    else for (const w of ws) {
      let cur = -1;
      // 番号を付けて、止めた計算の結果があとから届いても無視する
      const feed = () => { if (stopped || next >= jobs) return; cur = next++; const i = cur, id = ++serial; w.onmessage = e => { if (e.data.id !== id) return; got(i, e.data.r); feed(); }; w.postMessage({ ...part(i), id }); };
      // Worker を読み込めなかったら、画面側の計算に切り替える
      w.onerror = () => { w.terminate(); const at = pool.indexOf(w); if (at >= 0) pool.splice(at, 1); if (cur >= 0 && !parts[cur] && !stopped) { const i = cur; setTimeout(() => { if (!stopped) got(i, Sim.run(part(i))); }, 0); if (!pool.length) local(); } };
      feed();
    }
    return { stop() { stopped = true; } };
  }
  return { run };
})();
