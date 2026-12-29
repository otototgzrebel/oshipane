// 音と声。効果音はその場で合成し、声は端末の読み上げ機能を使う(音声ファイルは持たない)
const Sound = (() => {
  let ctx = null, conf = { se: true, voice: true, vol: 0.7 };
  const PAN = [0, 0.6, 0, -0.6]; // 席の方向から聞こえるようにする

  // ---- 効果音。c: AudioContext, out: 出力先, t: 開始時刻 ----
  function noise(c) {
    const b = c.createBuffer(1, c.sampleRate * 0.1, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function tone(c, out, t, freq, len, gain, type = 'sine') {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  // 硬い牌が卓に当たる音: 短い雑音と、牌と卓の響き
  function tap(c, out, t, power = 1) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), v = 0.94 + Math.random() * 0.12;
    s.buffer = noise(c); f.type = 'bandpass'; f.frequency.value = 3200 * v; f.Q.value = 0.9;
    g.gain.setValueAtTime(0.7 * power, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 0.05);
    tone(c, out, t, 1850 * v, 0.045, 0.22 * power, 'triangle');
    tone(c, out, t, 210 * v, 0.09, 0.38 * power);
  }
  const SE = {
    tile: tap,
    call: (c, o, t) => { tap(c, o, t, 0.9); tap(c, o, t + 0.07, 0.8); tap(c, o, t + 0.13, 0.7); },
    riichi: (c, o, t) => { tap(c, o, t, 1.2); tone(c, o, t + 0.1, 660, 0.35, 0.16, 'triangle'); tone(c, o, t + 0.2, 990, 0.5, 0.16, 'triangle'); },
    win: (c, o, t) => [523, 659, 784, 1047].forEach((f, i) => tone(c, o, t + i * 0.09, f, 0.6, 0.17, 'triangle')),
    lose: (c, o, t) => [392, 330, 262].forEach((f, i) => tone(c, o, t + i * 0.14, f, 0.5, 0.16, 'triangle')),
    draw: (c, o, t) => [440, 392].forEach((f, i) => tone(c, o, t + i * 0.18, f, 0.6, 0.15)),
    song: (c, o, t) => Cast.SONG.forEach(([f, at, len]) => { tone(c, o, t + 0.25 + at, f, len, 0.13, 'triangle'); tone(c, o, t + 0.25 + at, f * 2, len * 0.7, 0.04, 'square'); }), // 歌う悪魔の「トイトイトイ♪」
    aura: (c, o, t) => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(c, o, t + 0.35 + i * 0.07, f, 1.4 - i * 0.1, 0.07)); [262, 392].forEach(f => tone(c, o, t + 0.35, f, 1.8, 0.09, 'triangle')); }, // 女神が光を放つ
    spill: (c, o, t) => [0, 1, 2, 3, 4, 5].forEach(i => tone(c, o, t + 0.5 + i * 0.1, i % 2 ? 150 : 215 - i * 12, 0.13, 0.13, 'triangle')), // 女神が吐く。くぐもった泡の音
    stop: (c, o, t) => [0, 0.13].forEach(d => tone(c, o, t + d, 740, 0.12, 0.16, 'square')),
    // 牌を台に叩きつける: 強い打牌の音に、台の低い響きを重ねる
    slam: (c, o, t) => { tap(c, o, t, 1.2); tone(c, o, t, 78, 0.4, 0.6); tone(c, o, t, 130, 0.22, 0.3, 'triangle'); tap(c, o, t + 0.09, 0.35); tap(c, o, t + 0.16, 0.2); },
    drum: (c, o, t) => [0, 0.33, 0.7].forEach((d, i) => { tone(c, o, t + d, 82, 0.4, i > 1 ? 0.65 : 0.42); tone(c, o, t + d, 150, 0.16, 0.25, 'triangle'); }), // 太鼓
    // 大きな矢印が飛ぶ風切り音と、点棒がじゃらじゃら流れ込む音
    fly: (c, o, t) => { const w = c.createOscillator(), g = c.createGain(); w.type = 'sawtooth'; w.frequency.setValueAtTime(160, t); w.frequency.exponentialRampToValueAtTime(1100, t + 0.3); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); w.connect(g).connect(o); w.start(t); w.stop(t + 0.36); },
    pour: (c, o, t) => { for (let i = 0; i < 34; i++) { const at = t + i * 0.025 + Math.random() * 0.02, f = 2300 + Math.random() * 2600; tone(c, o, at, f, 0.06, 0.055, 'triangle'); if (i % 3 === 0) tap(c, o, at, 0.16); } },
    pour2: (c, o, t) => { for (let i = 0; i < 13; i++) tone(c, o, t + i * 0.022, 2300 + Math.random() * 2600, 0.05, 0.055, 'triangle'); },
    brave: (c, o, t) => [392, 523, 659, 784].forEach((f, i) => tone(c, o, t + i * 0.07, f, i === 3 ? 0.7 : 0.16, 0.15, 'sawtooth')),
    fit: (c, o, t) => { tone(c, o, t, 300, 0.07, 0.16); tone(c, o, t + 0.05, 520, 0.09, 0.14); },
    ask: (c, o, t) => tone(c, o, t, 880, 0.16, 0.12),
  };
  function play(name, seat = 0) {
    // ブラウザは、操作があるまで音を出せない。止まっている間の音はためずに捨てる
    if (!conf.se || !conf.vol || ctx?.state !== 'running') return false;
    const g = ctx.createGain(), p = ctx.createStereoPanner();
    g.gain.value = conf.vol; p.pan.value = PAN[seat];
    g.connect(p).connect(ctx.destination);
    SE[name](ctx, g, ctx.currentTime + 0.005);
    return true;
  }
  function wake() {
    const A = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!A) return;
    ctx ??= new A();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  // ---- 声 ----
  const synth = globalThis.speechSynthesis;
  // 端末の中だけで読み上げる日本語の声。なければ使わない(文字を外へ送る声は選ばない)
  const voices = () => synth ? synth.getVoices().filter(v => /^ja/i.test(v.lang) && v.localService) : [];
  // 全員を女の子らしい声にする。声の性別はブラウザから分からないので、名前で見分ける(一覧: github.com/readium/speech の json/ja.json)
  const GIRL = /kyoko|o-?ren|nanami|ayumi|sayaka|haruka|x-htm|x-jab|ja-jp-language|日本語 1 \(|Chrome OS 日本語 2|女性/i, FLAT = /^(flo|sandy|shelley)\b/i; // FLAT は機械っぽい女性の声。ほかにないときだけ使う
  const MAN = /ichiro|keita|otoya|hattori|x-jac|x-jad|日本語 [23] \(|Chrome OS 日本語 [34]|男性|^(eddy|reed|rocko|grandpa|grandma)\b/i;
  // 使う声と、席ごとの高さ。女性の声がなければ、性別の分からない声、男性の声の順に選び、低い声ほど高さを上げて近づける
  function cast() {
    const vs = voices(), is = r => vs.filter(v => r.test(v.name) || r.test(v.voiceURI || '')), girl = is(GIRL), flat = is(FLAT), man = is(MAN), other = vs.filter(v => !girl.includes(v) && !flat.includes(v) && !man.includes(v));
    const one = l => l.length ? [l.find(v => v.default) || l[0]] : null;
    if (girl.length || flat.length) return { vs: girl.length ? girl : flat, pitch: [1.2, 1.5, 1.3, 1.4] };
    return { vs: one(other) || one(man) || [], pitch: other.length ? [1.3, 1.6, 1.4, 1.5] : [1.8, 2, 1.7, 1.9] };
  }
  // 読み上げの声は、麻雀の言葉を読み違える(中=なか、和了=わりょう など)。声に渡す前にかなにする。画面の文字は変えない
  const TILE = { 東: 'トン', 南: 'ナン', 西: 'シャー', 北: 'ペー', 白: 'ハク', 發: 'ハツ', 中: 'チュン' }, SUIT = { 萬: 'マンズ', 筒: 'ピンズ', 索: 'ソーズ' }, NUM = ['', 'イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'キュー'];
  const READ = [
    ['連荘', 'レンチャン'], ['上家', 'カミチャ'], ['下家', 'シモチャ'], ['対面', 'トイメン'],
    [/役牌 ?([東南西北白發中])/g, (_, k) => 'ヤクハイの' + TILE[k]], [/三色同順\((\d)(\d)(\d)\)/g, (_, a, b, c) => `サンショク、${NUM[a]}${NUM[b]}${NUM[c]}`], [/一色\(([萬筒索])\)/g, (_, k) => '一色、' + SUIT[k]], [/一気通貫\(([萬筒索])\)/g, (_, k) => 'イッツウ、' + SUIT[k]],
    [/([1-9])([萬筒索])/g, (_, n, k) => NUM[n] + { 萬: 'マン', 筒: 'ピン', 索: 'ソウ' }[k]], [/[東南西北白發中](?=$|[をはがと、。！])/g, k => TILE[k]],
    // 助詞の「は」「へ」は、前の言葉とつながって「ハ」「ヘ」と読まれることがある(点数はいらない=入らない)。音のとおりに書く
    [/(?<=[一-龠々ァ-ヶー0-9]|[一-龠][いりちみき]|こ|それ|これ|それで)は/g, 'わ'], [/(?<=[一-龠々ァ-ヶー0-9])へ/g, 'え'],
    ['混一色', 'ホンイツ'], ['清一色', 'チンイツ'], ['対々和', 'トイトイ'], ['七対子', 'チートイツ'], ['国士無双', 'コクシムソウ'], ['四暗刻', 'スーアンコー'], ['大三元', 'ダイサンゲン'], ['字一色', 'ツーイーソー'], ['緑一色', 'リューイーソー'], ['断么九', 'タンヤオ'], ['立直', 'リーチ'], ['平和', 'ピンフ'],
    ['役満', 'ヤクマン'], ['三面張', 'サンメンチャン'], ['耐えた', 'たえた'], ['通った', 'とおった'], ['来い', 'こい'], ['満貫', 'マンガン'], ['跳満', 'ハネマン'], ['倍満', 'バイマン'], ['流局', 'リュウキョク'], ['嶺上開花', 'リンシャンカイホウ'], ['海底', 'ハイテイ'], ['河底', 'ホウテイ'], ['槍槓', 'チャンカン'], ['一発', 'イッパツ'],
    ['和了ろう', 'あがろう'], ['和了', 'あが'], ['鳴', 'な'], ['引く', 'ひく'], ['引け', 'ひけ'], ['押せ', 'おせ'], ['降り', 'おり'], ['突っ張', 'つっぱ'], ['狙', 'ねら'], ['打点', 'だてん'], ['剛腕', 'ごうわん'], ['勇者', 'ゆうしゃ'], ['一打', 'いちだ'], ['牌', 'ハイ'], ['1手', 'いって'], ['4着', 'よんちゃく'], ['手だ', 'てだ'],
  ];
  const read = t => READ.reduce((s, [a, b]) => typeof a === 'string' ? s.replaceAll(a, b) : s.replace(a, b), t);
  let last = null;
  // 声の長さの見積もり。mora: 速さ1のときの、1音あたりのミリ秒
  const length = (text, rate, mora = 145) => { const s = read(text), n = s.replace(/[、。！ャュョァィゥェォ\s]/g, '').length, stop = (s.match(/、/g) || []).length; return { n: n + stop * 1.5, ms: 120 + (n + stop * 1.5) * mora / rate }; };
  function say(text, seat = 0, vol = 1, after = false, rate = 1.15, done = null) { // done(ミリ秒): 言い終わったときに、実際にかかった長さを渡す。途中で止まったときは 0。 vol: 小さな声にするとき 1 より下げる。after: いまの声が終わってから言う
    const { vs, pitch } = conf.voice && conf.vol ? cast() : { vs: [] };
    if (!vs.length) return false;
    const u = new SpeechSynthesisUtterance(read(text));
    u.voice = vs[seat % vs.length]; u.lang = 'ja-JP'; u.pitch = pitch[seat]; u.rate = rate; u.volume = conf.vol * vol;
    if (done) { let t0 = 0; u.onstart = () => { t0 = performance.now(); }; u.onend = () => done(t0 ? performance.now() - t0 : 0); u.onerror = () => done(0); }
    if (!after) synth.cancel(); synth.speak(u); last = u; // 参照を残さないと、終わりの知らせが届かないブラウザがある
    return true;
  }
  synth?.getVoices(); // 声の一覧は遅れて届くので、先に頼んでおく
  return { SE, play, say, length, read, wake, set(c) { conf = { ...conf, ...c }; if (!conf.voice || !conf.vol) synth?.cancel(); }, hush: () => synth?.cancel(), hasVoice: () => voices().length > 0 };
})();
