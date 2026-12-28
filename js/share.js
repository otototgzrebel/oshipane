// 結果をXに投稿するための文章と画像。投稿画面を開くだけで、こちらからは何も送らない
const Share = (() => {
  // d: {rank, score, length, level(判定モードだけ), type, provisional, redone, oshi, fate, quip(ひとこと), more(添える事実の候補)}
  function text(d) {
    const game = d.length === 4 ? '東風戦' : '半荘', join = tail => [...(d.dream?.final ? [`指導打ち麻雀『${About.title}』の「${About.dreamName(d.oshi)}」東風戦で${d.dream.final.rank}位、${d.dream.final.score}点。`, `つかんだ未来は合計${d.dream.total}点${d.dream.bent ? ` ※運命を${d.dream.bent}回変えた` : ''}`] : d.dream ? [`指導打ち麻雀『${About.title}』の「${About.dreamName(d.oshi)}」で${d.dream.limit ? d.dream.limit + '、' : ''}${d.dream.total}点を和了。`, `${d.dream.yaku}${d.dream.sure ? `(皮算用の${d.dream.pct}%を実現)` : ''}${d.dream.again ? ` ※${d.dream.again + 1}回目の挑戦` : ''}${d.dream.bent ? ` ※運命を${d.dream.bent}回変えた` : ''}`] : d.fate ? [`指導打ち麻雀『${About.title}』の「運命の一局」を突破。`, `「${d.fate.title}」${d.fate.want}`] : head), tail, '#' + About.title].join('\n');
    const head = [
      d.level ? `指導打ち麻雀『${About.title}』の${About.exam}で【${d.level}・${d.type}】${d.provisional ? '(暫定)' : ''}` : `指導打ち麻雀『${About.title}』で打ってきた。${d.type ? `打ち方は【${d.type}】` : ''}`,
      `${d.guard ? `${d.guard.pass ? '推しを守りきって合格' : '推しを守れず不合格'}(盾${d.guard.left}/3) ` : ''}${game} ${d.rank}位 ${d.score.toLocaleString('ja-JP')}点${d.redone ? ' ※局のやり直しあり' : ''}`,
    ];
    // 長さに余裕があれば、2つ目の出来事も1つだけ添える
    const more = (d.more || []).find(m => weight(join(d.quip + m), About.url) <= 280);
    return join(d.quip + (more || ''));
  }
  // 未来予測のモードのひとこと。win は画像に載せる和了形
  const dreams = (x, name) => { const o = name || '推し'; return [
    `未来を予測して、${o}との明るい未来を皮算用した結果がこちら。`,
    ...(x.final?.rank === 1 ? [`未来が見えれば負けない。${o}、見ていてくれたか。`] : x.final ? [`未来は見えていた。なのに${x.final.rank}位。${o}には黙っておく。`] : []),
    ...(x.sure && x.pct >= 100 ? [`皮算用、満額回収。${o}との未来は明るい。`] : x.sure ? [`皮算用の${x.pct}%は現実になった。残りは${o}に貢いだと思うことにする。`] : []),
    `山は全部見えていた。見えていないのは、${o}との将来だけ。`, 'ツモる牌が全部見えていても、鳴かれた瞬間に人生設計は崩れる。', ...(x.total ? [`${o}との将来設計、まずは${x.total}点から。`] : []),
  ].map((text, i) => ({ id: 'dream' + i, text, more: [], win: x.win || null })); };
  // ゲームの宣伝。最新版の名前と更新内容は、更新履歴のいちばん上から取る
  const promos = () => [
    `切る前に「ちょっとまて！」と止めてくれる、指導打ち麻雀『${About.title}』。ブラウザだけで遊べます。`,
    `${About.subtitle.replace(/^――/, '')}。指導打ち麻雀『${About.title}』、ブラウザで遊べます。`,
    `その牌を切った理由、言えますか。放銃率と受け入れ枚数で答え合わせができる、指導打ち麻雀『${About.title}』。`,
    `これからツモる牌が全部見えている。それでも和了れるとは限らない。指導打ち麻雀『${About.title}』の「${About.dream.title}」。`,
  ].map(t => `${t}\n\n【最新版 v${About.version}】${About.news[0].post}\n#${About.title} #麻雀`);
  // Xの数え方: 日本語などは2、英数字は1。URLは23。合計280まで
  const weight = (t, url) => [...t].reduce((n, c) => n + (c.codePointAt(0) <= 0x10ff ? 1 : 2), 0) + (url ? 24 : 0);
  const link = (t, url) => `https://x.com/intent/post?text=${encodeURIComponent(t)}${url ? '&url=' + encodeURIComponent(url) : ''}`;

  const load = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = src; });
  // d.tiles: 和了の手牌の画像の場所。[[門前の牌…], [和了牌], [鳴いた面子…]…]。読めないとき(ファイルを直接開いたときなど)は牌なしで作る
  async function image(d) {
    if (d.tiles) { try { return await draw(d, await Promise.all(d.tiles.map(t => Promise.all(t.map(load))))); } catch { /* 牌なしで作り直す */ } }
    return draw(d, null);
  }
  async function draw(d, tiles) {
    const c = document.createElement('canvas'), W = c.width = 1200, H = c.height = 675, x = c.getContext('2d'), F = '"Yomogi","Klee One","Hiragino Maru Gothic ProN","Yu Gothic UI",sans-serif', S = '"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif';
    const big = d.dream?.final ? `${d.dream.final.rank}位` : d.dream ? `${d.dream.total}点` : d.fate ? '突破' : d.level || `${d.rank}位`, words = `${About.title}指導打ち麻雀${big}${d.type}${d.quip}${d.fate?.title || ''}${d.dream ? About.dreamName(d.oshi) + d.dream.limit : ''}`;
    await Promise.race([Promise.all([document.fonts.load(`40px ${F}`, words), document.fonts.load(`700 40px ${S}`, words)]).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
    const g = x.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H / 2, 760); g.addColorStop(0, '#1d5444'); g.addColorStop(0.5, '#143c30'); g.addColorStop(1, '#0f3026');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#8b6239'; x.lineWidth = 28; x.strokeRect(14, 14, W - 28, H - 28); // 木の縁
    const put = (t, y, size, color, font = F, w = 400) => { x.font = `${w} ${size}px ${font}`; while (x.measureText(t).width > W - 140 && size > 16) x.font = `${w} ${--size}px ${font}`; x.fillStyle = color; x.textAlign = 'center'; x.fillText(t, W / 2, y); };
    put('指導打ち麻雀', 78, 24, '#bdd3c9', S, 700); put(About.title, 138, 58, '#fff');
    put(d.dream ? About.dreamName(d.oshi) : d.fate ? '運命の一局' : d.level ? `${About.exam}${d.provisional ? '(暫定)' : ''}` : '対局の結果', 186, 28, '#bdd3c9', S, 700);
    const up = tiles ? 1 : 0;
    put(big, up ? 296 : 354, up ? 112 : 168, '#ffe07a');
    if (d.dream) put(d.dream.final ? `${d.dream.final.score}点` : d.dream.limit || '和了', up ? 352 : 430, up ? 36 : 50, '#fff'); else if (d.fate) put(`「${d.fate.title}」${d.fate.want}`, 440, 36, '#fff'); else if (d.type) put(d.type, up ? 352 : 430, up ? 36 : 50, '#fff');
    if (d.dream) put(d.dream.final ? `東風戦　つかんだ未来 合計${d.dream.total}点` : d.dream.yaku, up ? 398 : 492, up ? 28 : 34, '#fff', S, 700); else if (!d.fate) put(`${d.length === 4 ? '東風戦' : '半荘'}　${d.rank}位　${d.score.toLocaleString('ja-JP')}点${d.redone ? '　※局のやり直しあり' : ''}`, up ? 398 : 492, up ? 28 : 34, '#fff', S, 700);
    if (tiles) {
      const n = tiles.flat().length, gap = 14, w = Math.min(64, (W - 120 - gap * (tiles.length - 1)) / n), h = w * 4 / 3; let at = (W - n * w - gap * (tiles.length - 1)) / 2;
      for (const t of tiles) { for (const i of t) { x.fillStyle = '#c79a3a'; x.beginPath(); x.roundRect(at + 1, 428, w - 2, h + 5, 6); x.fill(); x.fillStyle = '#fffdf6'; x.beginPath(); x.roundRect(at + 1, 428, w - 2, h, 6); x.fill(); x.drawImage(i, at + w * 0.09, 428 + h * 0.07, w * 0.82, h * 0.86); at += w; } at += gap; }
    }
    // ひとことは、長ければ文の切れ目で2行に分ける
    const q = d.quip, cut = [...q.matchAll(/[。、]/g)].map(m => m.index + 1).filter(i => i < q.length).sort((a, b) => Math.abs(a - q.length / 2) - Math.abs(b - q.length / 2))[0];
    if (q.length > 24 && cut) { put(q.slice(0, cut), up ? 568 : 560, 36, '#fff'); put(q.slice(cut), up ? 614 : 608, 36, '#fff'); } else put(q, up ? 592 : 586, 40, '#fff');
    return c.toDataURL('image/png');
  }
  return { text, dreams, promos, weight, link, image };
})();
if (typeof module !== 'undefined') module.exports = Share;
