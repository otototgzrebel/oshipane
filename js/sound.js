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
    // 手牌をいっせいに倒す: 1枚ずつのパタパタのあとに、まとまって卓に当たる低い音
    fall: (c, o, t) => { for (let i = 0; i < 13; i++) tap(c, o, t + i * 0.026 + Math.random() * 0.008, 0.3 + i * 0.02); tone(c, o, t + 0.34, 120, 0.16, 0.3); tap(c, o, t + 0.35, 0.8); },
    fall2: (c, o, t) => { for (let i = 0; i < 6; i++) tap(c, o, t + i * 0.022, 0.4); tap(c, o, t + 0.14, 0.8); },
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
  // 読み上げの声は、麻雀の言葉を読み違える(白=しろ、中=なか、和了=わりょう など)。声に渡す前に、読みをかなで指定する。画面の文字は変えない
  // 上から順に置き換えるので、長い言葉を先に書く。セリフを足したら test/voice.js が、読みを確かめていない漢字を知らせる
  const TILE = { 東: 'トン', 南: 'ナン', 西: 'シャー', 北: 'ペー', 白: 'ハク', 發: 'ハツ', 発: 'ハツ', 中: 'チュン' }, SUIT = { 萬: 'マンズ', 筒: 'ピンズ', 索: 'ソーズ' }, NUM = ['', 'イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'キュー'];
  const KIND = { 萬: 'マン', 筒: 'ピン', 索: 'ソウ' }, SEAT = { 東: 'トン', 南: 'ナン', 西: 'シャー', 北: 'ペー' }, ROUND = ['', 'イッ', 'ニ', 'サン', 'ヨン'], DIGIT = { 一: 1, 二: 2, 三: 3, 四: 4 };
  const tiles = t => [...t].map(k => TILE[k]).join('、');
  // ロボットのせりふ(漢字とカタカナだけ)は、送りがなと助詞をひらがなに戻す。「染メ」「親ハ」のままでは読めない
  const robot = t => !/[ぁ-ん]/.test(t) && /デス|マス|マシ|マセ|[一-龠][ヲガハニデ]/.test(t) ? t.replace(/[ァ-ヴ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)) : t;
  const READ = [
    [/(\d),(?=\d{3})/g, '$1'],
    // 役
    [/(役牌|場風|自風) ?([東南西北白發中])/g, (_, y, k) => ({ 役牌: 'ヤクハイの', 場風: 'バカゼの', 自風: 'ジカゼの' })[y] + TILE[k]], [/三色同順\((\d)(\d)(\d)\)/g, (_, a, b, c) => `サンショク、${NUM[a]}${NUM[b]}${NUM[c]}`], [/(混一色|清一色)\(([萬筒索])\)/g, (_, y, k) => (y === '混一色' ? 'ホンイツ、' : 'チンイツ、') + SUIT[k]], [/一気通貫\(([萬筒索])\)/g, (_, k) => 'イッツウ、' + SUIT[k]],
    ['門前清自摸和', 'メンゼンツモ'], ['混全帯么九', 'チャンタ'], ['純全帯么九', 'ジュンチャン'], ['三色同刻', 'サンショクドウコウ'], ['三色同順', 'サンショク'], ['一気通貫', 'イッツウ'], ['ダブル立直', 'ダブリー'], ['立直', 'リーチ'], ['断么九', 'タンヤオ'], ['平和', 'ピンフ'], ['一盃口', 'イーペーコー'], ['二盃口', 'リャンペーコー'], ['七対子', 'チートイツ'], ['対々和', 'トイトイ'], ['三暗刻', 'サンアンコー'], ['四暗刻', 'スーアンコー'], ['三槓子', 'サンカンツ'], ['四槓子', 'スーカンツ'], ['小三元', 'ショウサンゲン'], ['大三元', 'ダイサンゲン'], ['小四喜', 'ショウスーシー'], ['大四喜', 'ダイスーシー'],
    ['混一色', 'ホンイツ'], ['清一色', 'チンイツ'], ['字一色', 'ツーイーソー'], ['緑一色', 'リューイーソー'], ['混老頭', 'ホンロートー'], ['清老頭', 'チンロートー'], ['国士無双', 'コクシムソウ'], ['国士', 'コクシ'], ['九蓮宝燈', 'チューレンポートー'], ['嶺上開花', 'リンシャンカイホウ'], ['嶺上', 'リンシャン'], [/海底(?:摸月)?/g, 'ハイテイ'], [/河底(?:撈魚)?/g, 'ホウテイ'], ['槍槓', 'チャンカン'], ['天和', 'テンホウ'], ['地和', 'チーホウ'], [/流し(?=役?満)/g, 'ナガシ'],
    // 点と局
    ['数え役満', 'カゾエヤクマン'], ['役満', 'ヤクマン'], ['三倍満', 'サンバイマン'], ['倍満', 'バイマン'], ['跳満', 'ハネマン'], ['満貫', 'マンガン'], [/千点二千点/g, 'センテン、ニセンテン'], ['点棒', 'テンボウ'], ['供託', 'キョウタク'], ['連荘', 'レンチャン'], ['東風戦', 'トンプウセン'], ['半荘', 'ハンチャン'], ['流局', 'リュウキョク'], ['九種九牌', 'キュウシュキュウハイ'],
    [/([東南西北])([一二三四1-4])局/g, (_, w, n) => SEAT[w] + ROUND[DIGIT[n] || n] + 'キョク'], [/([東南西北])場/g, (_, w) => SEAT[w] + 'バ'], [/([東南西北])家/g, (_, w) => SEAT[w] + 'チャ'], [/([南西北])入/g, (_, w) => SEAT[w] + 'ニュウ'],
    ['上家', 'カミチャ'], ['下家', 'シモチャ'], ['対面', 'トイメン'], ['他家', 'ターチャ'], ['自家', 'ジチャ'],
    [/1翻/g, 'イーハン'], [/2翻/g, 'リャンハン'], [/翻/g, 'ハン'], [/1本場/g, 'イッポンバ'], ['本場', 'ホンバ'], [/[1一]局/g, 'いっきょく'],
    // 手の形と打ち方
    ['一向聴', 'イーシャンテン'], ['二向聴', 'リャンシャンテン'], ['向聴', 'シャンテン'], ['聴牌', 'テンパイ'], ['振聴', 'フリテン'], ['門前', 'メンゼン'], ['副露', 'フーロ'], ['暗槓', 'アンカン'], ['明槓', 'ミンカン'], ['加槓', 'カカン'], ['暗刻', 'アンコー'], ['明刻', 'ミンコー'], ['刻子', 'コーツ'], ['順子', 'シュンツ'], ['対子', 'トイツ'], ['塔子', 'ターツ'], ['面子', 'メンツ'], ['雀頭', 'ジャントウ'], ['雀士', 'ジャンシ'], ['雀力', 'ジャンリョク'], ['雀卓', 'ジャンタク'],
    ['三面張', 'サンメンチャン'], ['両面', 'リャンメン'], ['嵌張', 'カンチャン'], ['辺張', 'ペンチャン'], ['双碰', 'シャンポン'], ['単騎', 'タンキ'], ['多面待ち', 'タメンまち'], ['現物', 'ゲンブツ'], ['放銃', 'ホウジュウ'], ['打点', 'ダテン'], ['打牌', 'ダハイ'], ['自摸', 'ツモ'], ['一発', 'イッパツ'], ['一打', 'いちだ'],
    // 牌。「牌」だけなら「パイ」
    ['配牌', 'ハイパイ'], ['手牌', 'テハイ'], ['役牌', 'ヤクハイ'], ['字牌', 'ジハイ'], ['数牌', 'シュウハイ'], ['風牌', 'カゼハイ'], ['三元牌', 'サンゲンパイ'], ['么九牌', 'ヤオチューハイ'], [/捨て?牌/g, 'ステハイ'], [/和了り?牌/g, 'アガリハイ'], ['安全牌', 'アンゼンパイ'], ['危険牌', 'キケンパイ'], ['牌理', 'パイリ'], ['牌効率', 'パイコウリツ'], ['牌山', 'パイヤマ'], ['牌', 'パイ'],
    ['あっはは', 'アッハハ'], ['まっ白', 'まっしろ'], ['真っ白', 'まっしろ'], [/白(?=[いくさ])/g, 'しろ'], ['背中', 'せなか'], ['夜中', 'よなか'], ['真ん中', 'まんなか'], ['の中', 'のなか'], ['中身は', 'なかみわ'], ['中身', 'なかみ'], ['途中', 'とちゅう'], [/(?<=[一-龠々])(?<![東南西北白發])中/g, 'ちゅう'], [/中(?=盤|心|央)/g, 'ちゅう'],
    [/((?:[1-9]、)+[1-9])([萬筒索])/g, (_, l, k) => l.replace(/[1-9]/g, n => NUM[n]) + KIND[k]], [/([1-9])([萬筒索])/g, (_, n, k) => NUM[n] + KIND[k]], [/萬子/g, 'マンズ'], [/筒子/g, 'ピンズ'], [/索子/g, 'ソーズ'],
    // 牌の名前。続けて並ぶときと、助詞や「だけ」などが付くとき
    [/[東南西北白發中]{2,}/g, tiles], [/[東南西北白發中](?=$|[をはがともにのへで、。！？…・]|だけ|だ|です|なら|まで|より|から|待ち|切り)/g, k => TILE[k]], [/發/g, 'ハツ'],
    // 助詞の「は」「へ」は、前の言葉とつながって「ハ」「ヘ」と読まれることがある(点数はいらない=入らない)。音のとおりに書く
    [/(?<=[一-龠々ァ-ヶー0-9]|[一-龠][いりちみきたくめ]|こ|それ|これ|あれ|それで|だけ|ぼく|わたし|あたし|今の|いまの)は(?!や|ず|い[、。！])/g, 'わ'], [/(?<=[一-龠々ァ-ヶー0-9]|こちら|こっち)へ/g, 'え'], [/(?<=[ぁ-んァ-ヶー一-龠])は(?=、)(?<!はは)/g, 'わ'],
    // 和了は、続く字で読みが変わる(和了る=あがる、和了です=アガリです)
    [/和了(?=[らりるれろっ])/g, 'あが'], ['和了', 'アガリ'],
    // 主役、役者などの「役」は、そのまま読ませる
    [/(?<![主])役(?![者目割所])/g, 'ヤク'], ['親番', 'オヤバン'], [/親(?!切|友|父|母)/g, 'オヤ'],
    ['ダ女神様', 'だめがみさま'], ['緋熊つばき', 'ひぐまつばき'], ['ぽん太', 'ぽんた'], ['三号', 'さんごう'], [/(きつね|ねこ|とり)面/g, '$1めん'], [/(この|その)面/g, '$1めん'], [/面(?=の)/g, 'めん'], ['油揚げ', 'あぶらあげ'], ['厠', 'かわや'],
    ['1.5倍', 'いってんごばい'], [/倍(?=払|痛|の|な|で|だ|を|です)/g, 'バイ'], [/(\d)位/g, (_, n) => ['', 'いち', 'に', 'さん', 'よん'][n] + 'い'], ['4着', 'よんちゃく'], [/([123])着/g, (_, n) => ['', 'いっ', 'に', 'さん'][n] + 'ちゃく'], ['1手', 'いって'], ['1色', 'いっしょく'], ['一色', 'いっしょく'], ['3色', 'さんしょく'], [/([1一])枚/g, 'いちまい'], [/2つ/g, 'ふたつ'], [/3つ/g, 'みっつ'], [/2重|二重/g, 'にじゅう'],
    ['耐えた', 'たえた'], ['通った', 'とおった'], ['来い', 'こい'], ['鳴', 'な'], ['引く', 'ひく'], ['引け', 'ひけ'], ['押せ', 'おせ'], ['降り', 'おり'], ['突っ張', 'つっぱ'], ['狙', 'ねら'], ['剛腕', 'ごうわん'], ['勇者', 'ゆうしゃ'], [/(?<![苦相勝派上下])手だ/g, 'てだ'], ['夜どおし', 'よどおし'], [/(?<!今)夜(?=[わは]|といえば)/g, 'よる'], ['帰さ', 'かえさ'], ['人助け', 'ひとだすけ'], ['下り', 'おり'], ['何でも', 'なんでも'], ['が空く', 'があく'], ['最適解', 'さいてきかい'], ['止まり木', 'とまりぎ'], ['濁る', 'にごる'], ['大トリ', 'おおとり'], ['大玉', 'おおだま'], ['下じき', 'したじき'],
  ];
  const read = t => READ.reduce((s, [a, b]) => typeof a === 'string' ? s.replaceAll(a, b) : s.replace(a, b), robot(t));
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
