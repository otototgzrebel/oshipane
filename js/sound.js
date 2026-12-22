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
    stop: (c, o, t) => [0, 0.13].forEach(d => tone(c, o, t + d, 740, 0.12, 0.16, 'square')),
    // 牌を台に叩きつける: 強い打牌の音に、台の低い響きを重ねる
    slam: (c, o, t) => { tap(c, o, t, 1.3); tone(c, o, t, 78, 0.4, 0.65); tone(c, o, t, 130, 0.22, 0.3, 'triangle'); tap(c, o, t + 0.09, 0.35); tap(c, o, t + 0.16, 0.2); },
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
  const PITCH = [1.05, 1.35, 0.7, 0.9];
  function say(text, seat = 0, vol = 1, after = false) { // vol: 小さな声にするとき 1 より下げる。after: いまの声が終わってから言う
    const vs = conf.voice && conf.vol ? voices() : [];
    if (!vs.length) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = vs[seat % vs.length]; u.lang = 'ja-JP'; u.pitch = PITCH[seat]; u.rate = 1.15; u.volume = conf.vol * vol;
    if (!after) synth.cancel(); synth.speak(u);
    return true;
  }
  synth?.getVoices(); // 声の一覧は遅れて届くので、先に頼んでおく
  return { SE, play, say, wake, set(c) { conf = { ...conf, ...c }; if (!conf.voice || !conf.vol) synth?.cancel(); }, hasVoice: () => voices().length > 0 };
})();
