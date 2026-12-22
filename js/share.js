// 結果をXに投稿するための文章と画像。投稿画面を開くだけで、こちらからは何も送らない
const Share = (() => {
  // d: {rank, score, length, level(判定モードだけ), type, provisional, redone, oshi}
  function text(d) {
    const who = d.oshi || '推し', game = d.length === 4 ? '東風戦' : '半荘';
    return [
      d.level ? `指導打ち麻雀『${About.title}』の級の判定は【${d.level}・${d.type}】${d.provisional ? '(暫定)' : ''}` : `指導打ち麻雀『${About.title}』で打ってきた。${d.type ? `打ち方は【${d.type}】` : ''}`,
      `${game} ${d.rank}位 ${d.score.toLocaleString('ja-JP')}点${d.redone ? ' ※局のやり直しあり' : ''}`,
      d.rank === 4 ? `また${who}を最下位に沈めた。次こそ雪辱を果たす。` : d.rank === 1 ? `勝つ理由は、牌理にある。もう${who}に親っパネを振り込ませない。` : `もう${who}に親っパネを振り込ませない。`,
      '#' + About.title,
    ].join('\n');
  }
  // Xの数え方: 日本語などは2、英数字は1。URLは23。合計280まで
  const weight = (t, url) => [...t].reduce((n, c) => n + (c.codePointAt(0) <= 0x10ff ? 1 : 2), 0) + (url ? 24 : 0);
  const link = (t, url) => `https://x.com/intent/post?text=${encodeURIComponent(t)}${url ? '&url=' + encodeURIComponent(url) : ''}`;

  async function image(d) {
    const c = document.createElement('canvas'), W = c.width = 1200, H = c.height = 675, x = c.getContext('2d'), F = '"Yomogi","Klee One","Hiragino Maru Gothic ProN","Yu Gothic UI",sans-serif', S = '"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif';
    const who = d.oshi || '推し', big = d.level || `${d.rank}位`, words = `${About.title}指導打ち麻雀${big}${d.type}${who}`;
    await Promise.race([Promise.all([document.fonts.load(`40px ${F}`, words), document.fonts.load(`700 40px ${S}`, words)]).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
    const g = x.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H / 2, 760); g.addColorStop(0, '#1d5444'); g.addColorStop(0.5, '#143c30'); g.addColorStop(1, '#0f3026');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#8b6239'; x.lineWidth = 28; x.strokeRect(14, 14, W - 28, H - 28); // 木の縁
    const put = (t, y, size, color, font = F, w = 400) => { x.font = `${w} ${size}px ${font}`; while (x.measureText(t).width > W - 140 && size > 16) x.font = `${w} ${--size}px ${font}`; x.fillStyle = color; x.textAlign = 'center'; x.fillText(t, W / 2, y); };
    put('指導打ち麻雀', 78, 24, '#bdd3c9', S, 700); put(About.title, 138, 58, '#fff');
    put(d.level ? `級の判定${d.provisional ? '(暫定)' : ''}` : '対局の結果', 186, 28, '#bdd3c9', S, 700);
    put(big, 372, 180, '#ffe07a');
    if (d.type) put(d.type, 456, 54, '#fff');
    put(`${d.length === 4 ? '東風戦' : '半荘'}　${d.rank}位　${d.score.toLocaleString('ja-JP')}点${d.redone ? '　※局のやり直しあり' : ''}`, 530, 34, '#fff', S, 700);
    put(d.rank === 4 ? `次こそ、${who}の雪辱を果たす。` : `もう${who}に親っパネを振り込ませない。`, 598, 30, '#bdd3c9', S, 700);
    return c.toDataURL('image/png');
  }
  return { text, weight, link, image };
})();
if (typeof module !== 'undefined') module.exports = Share;
