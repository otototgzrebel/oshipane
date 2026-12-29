// 新しい対戦相手の登場シーン。条件を満たした局の結果の前に流れ、「あなたの成績」の「相手」からいつでも見返せる
// Arrive.play({ list: [キー…], why: k => きっかけの文, still, done }) 。どこかを押すと、出そろう前なら全部出し、出そろっていれば次へ進む
const Arrive = (() => {
  // 登場のしかた(動きは style.css の .arv-キー)。se: 音、at: 音を出すまでの秒、lines: [表情, セリフ]
  const ACT = {
    fast: { se: 'fly', at: 0, lines: [['riichi', 'ピンポーン！ お届けものでーす！'], ['win', '中身はね、このチャキ！'], ['normal', 'すわっていい？ もう始めていい？ ねえ、まだ？']] },
    dora: { se: 'slam', at: .9, lines: [['worry', '3、2、1……'], ['win', 'ドッカーン！ 花火師ボマー、参上！'], ['normal', '光る牌は、ぜんぶこっちにちょうだいね。']] },
    honor: { se: 'aura', at: 0, lines: [['normal', 'ホウ。雪の森から、飛んできました。'], ['riichi', '白い牌があると聞いて、夜どおし。'], ['win', 'ほかの牌は、どうぞ。白だけは、わたくしに。']] },
    big: { se: 'drum', at: 0, lines: [['riichi', 'ドン、ドン、ドドン！ 待たせたね！'], ['win', '緋熊つばきだ。太鼓といっしょに覚えな！'], ['normal', '千点二千点の話は、よそでやっておくれよ？']] },
    trick: { se: 'fit', at: 1.5, lines: [['lose', '…………。'], ['win', '起きてるよ！ オイラはシレット、役者さ。'], ['normal', 'キミの味方だよ。しっぽ？ ぜんぜんかゆくないよ。']] },
    toitoi: { se: 'song', at: .2, lines: [['normal', 'あー、あー。マイクテスト、マイクテスト。'], ['win', '魔界から来た、トイだよ！ もう1回、トイだよ！'], ['riichi', '最前列はキミの席。最後まで帰さないからね？']] },
    yaku: { se: 'ask', at: 1.2, lines: [['normal', '起動。……起動。動作、良好。'], ['win', 'ソメイ三号、着任シマシタ。'], ['worry', 'アナタノ手牌、色ガ多スギマス。染メマスカ？']] },
    yakuman: { se: 'slam', at: .75, lines: [['riichi', 'がおー！ ……びっくりした？'], ['normal', 'ぼくはリュウイ。緑の宝物をさがしてるんだ。'], ['win', 'ねえ、きみの夢はどのくらいでっかい？']] },
    goddess: { se: 'aura', at: 0, lines: [['win', 'よくぞここまで来ました。わたしこそ、天の……'], ['riichi', '……天の……うぃっく。あれぇ、ここどこ？'], ['normal', 'すわっていい？ ねむいの。あと、お水……。']] },
  };
  const KEYS = Object.keys(ACT), GAP = 1.7, START = 1.1; // GAP: セリフの間、START: 最初のセリフまで(秒)
  const bits = Array.from({ length: 16 }, (_, i) => `<i style="--i:${i};--a:${i * 22.5}deg;--x:${(i * 37 + 11) % 100}%;--t:${(i * 53 % 17) / 17}"></i>`).join('');

  function play(o) {
    const list = o.list.filter(k => ACT[k]); if (!list.length) { o.done?.(); return null; }
    const root = document.createElement('dialog'), back = document.activeElement; root.className = 'arrive' + (o.still ? ' still' : ''); root.setAttribute('aria-label', '新しい対戦相手の登場');
    root.innerHTML = '<div class="arvs"></div><div class="arvft"><button type="button" class="arvskip">とばす</button><span>どこかを押すと次へ</span><button type="button" class="arvnext go">次へ</button></div>';
    document.body.append(root);
    const q = s => root.querySelector(s); let i = -1, n = 0, over = false, tms = [];
    const later = (f, s) => tms.push(setTimeout(f, s * 1000)), quiet = () => { tms.forEach(clearTimeout); tms = []; };
    // n番目のセリフまで出す。表情も、そのセリフのものにする
    function line(k, m) { n = m + 1; root.querySelectorAll('.arvt li').forEach((e, j) => e.classList.toggle('on', j <= m)); q('.arvp').innerHTML = Cast.svg(k, ACT[k].lines[m][0]); q('.arvs').dataset.n = n; }
    function show() {
      quiet(); Sound.hush(); i++; n = 0; const k = list[i], c = Cast.LIST[k], a = ACT[k], w = o.why?.(k), seat = 1 + KEYS.indexOf(k) % 3;
      const s = document.createElement('div'); s.className = `arvs arv-${k}`; s.dataset.n = 0; s.style.setProperty('--c', c.bg);
      s.innerHTML = `<div class="arvfx" aria-hidden="true">${bits}</div><div class="arvb"><div class="arvp">${Cast.svg(k, a.lines[0][0])}</div></div>
        <div class="arvt"><small>${list.length > 1 ? `新しい対戦相手 ${i + 1} / ${list.length}` : '新しい対戦相手'}</small><h2>${c.name}</h2><p>${c.pitch}</p><ul>${a.lines.map(l => `<li>${l[1]}</li>`).join('')}</ul>${w ? `<em>${w}</em>` : ''}</div>`;
      q('.arvs').replaceWith(s); q('.arvskip').hidden = i === list.length - 1; q('.arvnext').textContent = i === list.length - 1 ? (o.end || '卓に戻る') : '次の人へ';
      if (o.still) { line(k, 2); Sound.play(a.se); Sound.say(a.lines[1][1], seat); return; }
      later(() => Sound.play(a.se), a.at);
      a.lines.forEach((l, m) => later(() => { line(k, m); if (/[ぁ-んァ-ヶ]/.test(l[1])) Sound.say(l[1], seat, 1, true); }, START + m * GAP));
    }
    function next() {
      if (over) return; const k = list[i];
      if (n < 3) { quiet(); q('.arvs').classList.add('all'); line(k, 2); return; }
      if (i === list.length - 1) end(); else show();
    }
    function end() { if (over) return; over = true; quiet(); Sound.hush(); root.close(); root.remove(); if (o.done) o.done(); else back?.focus?.({ preventScroll: true }); }
    root.addEventListener('cancel', x => { x.preventDefault(); end(); });
    root.addEventListener('click', x => { if (x.target.closest('.arvskip')) end(); else next(); });
    root.addEventListener('keydown', x => { x.stopPropagation(); if ((x.key === 'Enter' || x.key === ' ') && x.target.closest?.('.arvskip')) return; if (['ArrowRight', 'Enter', ' '].includes(x.key)) { x.preventDefault(); if (!x.repeat) next(); } });
    root.showModal(); q('.arvnext').focus({ preventScroll: true }); show();
    return { next, end };
  }
  return { play, ACT, KEYS };
})();
if (typeof module !== 'undefined') module.exports = Arrive;
