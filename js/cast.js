// 対戦相手の名前、紹介、セリフ、キャラ絵。絵はすべてこのゲームのための描き下ろし(SVG)
// Cast.svg(key, mood) が絵のSVG文字列、Cast.line(key, mood) がセリフを返す。key は coach.js の PERSONAS と同じ
const Cast = (() => {
  const K = '#2b2230'; // 線の色
  const MOODS = { normal: 'ふだん', riichi: 'リーチ', win: '和了', lose: '放銃', worry: '攻められた' };
  const LIST = {
    std: {
      name: '常盤木 しおり', short: 'しおり', kana: 'ときわぎ しおり', kind: '女の子', bg: '#bfe0d6',
      intro: '図書室の窓ぎわで牌譜を読むのが日課。勝っても負けても、同じ顔で帰っていく。',
      lines: { normal: '次の一枚、もう決めてあります。', riichi: '計算どおり。リーチです。', win: '和了です。端数まで合いました。', lose: '……想定の範囲内です。たぶん。', worry: '押すか、引くか。数えます。' },
    },
    beta: {
      name: 'かめのもなか', short: 'もなか', kana: 'かめのもなか', kind: '動物', bg: '#f6dfae',
      intro: '甲羅の中がいちばん好き。こわい音がすると、すぐに首をひっこめる。',
      lines: { normal: 'ゆっくりで、いいですか……？', riichi: 'い、いまだけ、出ます！', win: 'わあ……長生きは、するものです。', lose: 'だから出たくなかったのにぃ。', worry: 'あ、もう帰ります。甲羅に。' },
    },
    big: {
      name: '緋熊 つばき', short: 'つばき', kana: 'ひぐま つばき', kind: '女の子', bg: '#f7c2b0',
      intro: '祭りの太鼓と大きな数字が好き。小さな当たりには、あくびで返す。',
      lines: { normal: '安い手？ いらないね。', riichi: 'でっかいの、いくよ！', win: 'これこれ！ この重さ！', lose: 'あっはは、派手に散った！', worry: 'へえ、受けて立とうじゃん。' },
    },
    fast: {
      name: 'うさぎのチャキ', short: 'チャキ', kana: 'うさぎのチャキ', kind: '動物', bg: '#bcdcf5',
      intro: '配達の仕事を終えて、駆け足で卓につく。じっとしている時間が苦手。',
      lines: { normal: 'はやくはやく、次！', riichi: 'もう着いちゃった。リーチ！', win: 'お届け完了！ もう一局！', lose: '転んだー！ でも次いこう！', worry: '走れば間に合うって！' },
    },
    yaku: {
      name: 'ソメイ三号', short: 'ソメイ', kana: 'そめい さんごう', kind: 'ロボット', bg: '#e2d2f2',
      intro: '元は着物の染め工場の機械。美しくない手は、部品が受けつけない。',
      lines: { normal: '色ムラ、検出。整エマス。', riichi: '仕上ゲ工程ニ、入リマス。', win: '完成。美シイ、デス。', lose: '工程ヲ、間違エマシタ……。', worry: '途中デ止メルト、色ガ濁ル。' },
    },
    novice: {
      name: 'たぬきのぽん太', short: 'ぽん太', kana: 'たぬきのぽんた', kind: '動物', bg: '#d8e8a6',
      intro: '先週、麻雀をおぼえた。頭の葉っぱは、本人いわくお守り。',
      lines: { normal: 'これ、鳴いていいやつ？', riichi: '言ってみたかったんだ、リーチ！', win: 'あがれた！ ねえ、あがれたよ！', lose: 'え、今のだめだったの？', worry: 'みんな顔がこわいよ？' },
    },
    // 個性を伏せて当てる対局のときの姿。席ごとに面が違うだけで、中身の手がかりにはならない
    mask1: { name: 'きつね面の客', short: 'きつね面', kana: 'きつねめんのきゃく', kind: '覆面', bg: '#c9ccd8', lines: { normal: '……。', riichi: '……参る。', win: '……いただく。', lose: '……っ。', worry: '……。' } },
    mask2: { name: 'ねこ面の客', short: 'ねこ面', kana: 'ねこめんのきゃく', kind: '覆面', bg: '#c9ccd8', lines: { normal: '……。', riichi: '……参る。', win: '……いただく。', lose: '……っ。', worry: '……。' } },
    mask3: { name: 'とり面の客', short: 'とり面', kana: 'とりめんのきゃく', kind: '覆面', bg: '#c9ccd8', lines: { normal: '……。', riichi: '……参る。', win: '……いただく。', lose: '……っ。', worry: '……。' } },
  };
  const KEYS = ['std', 'beta', 'big', 'fast', 'yaku', 'novice'], MASKS = ['mask1', 'mask2', 'mask3'];

  // ---- 部品。p: 塗りと線, s: 塗りだけ, l: 線だけ ----
  const p = (d, f, w = 4) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
  const s = (d, f) => `<path d="${d}" fill="${f}"/>`;
  const l = (d, w = 4, c = K) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  const e = (x, y, rx, ry, f, w = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${w ? ` stroke="${K}" stroke-width="${w}"` : ''}/>`;
  const both = f => f(-1) + f(1); // 左右対称の部品
  const flip = d => `<g transform="translate(240 0) scale(-1 1)">${d}</g>`;
  const mirror = d => d + flip(d);

  // 目。x は顔の中心からの距離、o: { dx, y, rx, ry, iris, light, slant(つり目+), lash }
  function eyes(m, o) {
    const { dx, y, rx, ry, iris, light, slant = 0, lash = 0 } = o;
    return both(d => {
      const x = 120 + d * dx, a = x - d * rx * 1.15, b = x + d * rx * 1.2; // a: 目頭, b: 目尻
      if (m === 'win') return l(`M${a} ${y + 5} Q${x} ${y - ry * .95} ${b} ${y + 5}`, 5.5);
      if (m === 'lose') return l(`M${b} ${y - ry * .6} L${a} ${y} L${b} ${y + ry * .6}`, 5.5);
      const t = m === 'riichi' ? 4 : 0, sm = m === 'worry' ? .62 : 1, top = y - ry + t;
      const iy = y + (m === 'riichi' ? 2 : 0), lid = `M${a} ${top + 5 + slant * .5 + t} Q${x} ${top - 5} ${b} ${top + 6 - slant - t * .4}`;
      return e(x, y + 1, rx * 1.12, ry - t * .5, '#fff') + (m === 'worry' ? `<ellipse cx="${x}" cy="${y + 1}" rx="${rx * 1.12}" ry="${ry}" fill="none" stroke="${K}" stroke-width="2.5"/>` : '')
        + e(x, iy, rx * .92 * sm, (ry - t * .8) * .94 * sm, iris) + e(x, iy + ry * .42 * sm, rx * .62 * sm, ry * .38 * sm, light) + e(x, iy - ry * .08, rx * .42 * sm, ry * .42 * sm, K)
        + e(x - rx * .34 * sm, iy - ry * .42 * sm, rx * .32 * sm, ry * .24 * sm, '#fff') + e(x + rx * .36 * sm, iy + ry * .36 * sm, rx * .15, ry * .12, '#fff')
        + l(lid, 5.5) + (lash ? l(`M${b - d} ${top + 6 - slant} l${d * 6} ${-4}`, 4) : '');
    });
  }
  function brows(m, dx, y, w = 11, c = K, th = 4) {
    const [i, o] = { normal: [0, 1], riichi: [6, -5], win: [-3, 0], lose: [-6, 4], worry: [-7, 3] }[m]; // 眉頭と眉尻の上下
    return both(d => l(`M${120 + d * (dx - w)} ${y + i} Q${120 + d * dx} ${y - 4 + (i + o) / 2} ${120 + d * (dx + w)} ${y + o}`, th, c));
  }
  function mouth(m, y, o = {}) {
    const f = o.fang ? s(`M${120 + 7} ${y - 1} l8 -1 l-4 9z`, '#fff') : '';
    if (m === 'win') return p(`M102 ${y - 4} Q120 ${y + 2} 138 ${y - 4} Q137 ${y + 18} 120 ${y + 19} Q103 ${y + 18} 102 ${y - 4}Z`, '#8d2f3c', 3.5) + s(`M109 ${y + 13} Q120 ${y + 5} 131 ${y + 13} Q120 ${y + 21} 109 ${y + 13}Z`, '#f08a8a') + f;
    if (m === 'riichi') return o.shy ? p(`M110 ${y} Q120 ${y - 3} 130 ${y} Q129 ${y + 11} 120 ${y + 11} Q111 ${y + 11} 110 ${y}Z`, '#8d2f3c', 3.5) : p(`M105 ${y} Q122 ${y + 5} 137 ${y - 5} Q135 ${y + 12} 120 ${y + 12} Q108 ${y + 11} 105 ${y}Z`, '#8d2f3c', 3.5) + f;
    if (m === 'lose') return p(`M106 ${y + 9} Q109 ${y - 3} 120 ${y - 3} Q131 ${y - 3} 134 ${y + 9} Q127 ${y + 5} 120 ${y + 9} Q113 ${y + 5} 106 ${y + 9}Z`, '#8d2f3c', 3.5);
    if (m === 'worry') return l(`M106 ${y + 4} q4.7 -7 9.3 0 t9.3 0 t9.4 0`, 3.5);
    return o.flat ? l(`M112 ${y + 1} Q120 ${y + 5} 128 ${y + 1}`, 3.5) : l(`M108 ${y} Q120 ${y + 10} 132 ${y}`, 3.5) + (o.fang ? s(`M124 ${y + 5} l7 -3 l-2 8z`, '#fff') : '');
  }
  const blush = (dx, y, c = '#f59a8f') => both(d => `<ellipse cx="${120 + d * dx}" cy="${y}" rx="11" ry="6" fill="${c}" opacity=".6"/>`);
  // 気分の記号。背景と、手前
  const rays = Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, r = x => `${(120 + 210 * Math.cos(x)).toFixed(0)} ${(120 + 210 * Math.sin(x)).toFixed(0)}`; return `M120 120 L${r(a)} L${r(a + .26)}Z`; }).join('');
  const back = (m, bg) => `<rect width="240" height="240" fill="${{ riichi: '#f2b233', lose: '#8a93b5' }[m] || bg}"/>`
    + (m === 'win' ? s(rays, '#ffffff90') : m === 'riichi' ? s(rays, '#ffd976') : m === 'lose' ? [20, 48, 76, 164, 192, 220].map((x, i) => l(`M${x} 0 V${[70, 44, 26, 26, 44, 70][i]}`, 4, '#5f688c')).join('') : e(120, 236, 128, 74, '#ffffff66'));
  const star = (x, y, r) => p(`M${x} ${y - r} Q${x + r * .2} ${y - r * .2} ${x + r} ${y} Q${x + r * .2} ${y + r * .2} ${x} ${y + r} Q${x - r * .2} ${y + r * .2} ${x - r} ${y} Q${x - r * .2} ${y - r * .2} ${x} ${y - r}Z`, '#ffe06b', 3);
  const drop = (x, y) => p(`M${x} ${y} q11 16 0 22 q-13 -5 0 -22Z`, '#8fd3f7', 3);
  const front = m => m === 'win' ? star(30, 50, 17) + star(212, 34, 13) + star(218, 150, 10) : m === 'worry' ? drop(204, 62) : m === 'lose' ? drop(36, 92) + drop(208, 104) : '';

  // ---- 体 ----
  const DRAW = {
    std(m) {
      const hair = '#2f5d5a', hi = '#4f8a83', sk = '#ffe3d0', sh = '#f3bfa8';
      return p('M62 108 C58 66 90 44 120 44 C150 44 182 66 178 108 C184 150 194 176 188 206 C160 216 80 216 52 206 C46 176 56 150 62 108Z', hair)
        + p('M40 244 C42 206 74 194 104 190 L136 190 C166 194 198 206 200 244Z', '#34466f') + p('M104 160 H136 V190 Q120 206 104 190Z', sk, 3.5) + s('M106 172 Q120 184 134 172 V180 Q120 190 106 178Z', sh)
        + mirror(p('M103 184 L84 200 L106 222 L120 202Z', '#fff', 3.5)) + p('M112 204 h16 l6 26 l-14 12 l-14 -12Z', '#c9514b', 3.5)
        + p('M66 104 C64 60 176 60 174 104 C176 142 152 166 120 175 C88 166 64 142 66 104Z', sk)
        + blush(38, 142) + eyes(m, { dx: 25, y: 121, rx: 11, ry: 15, iris: '#27736a', light: '#7fd1bd', slant: 2, lash: 1 }) + brows(m, 26, 93, 10, hair) + mouth(m, 152, { flat: 1 })
        // 眼鏡
        + both(d => `<rect x="${120 + d * 26 - 21}" y="102" width="42" height="38" rx="15" fill="#ffffff28" stroke="#a3413b" stroke-width="4"/>`) + l('M115 118 Q120 114 125 118', 4, '#a3413b')
        // 前髪。きっちり切りそろえる
        + p('M58 116 C44 48 86 22 120 22 C154 22 196 48 182 116 C172 108 169 98 167 88 L158 97 L150 86 L139 98 L128 86 L117 98 L105 86 L95 98 L84 86 L74 94 C71 102 68 110 58 116Z', hair) + l('M78 62 Q96 44 122 45', 6, hi) + l('M134 47 Q146 49 154 55', 6, hi)
        + mirror(p('M62 104 C52 132 54 164 62 188 C74 178 76 140 70 112Z', hair))
        // しおりの形の髪どめ
        + p('M158 38 l24 -8 l-2 24 l-10 -7 l-9 9Z', '#e7b23c', 3.5);
    },
    beta(m) {
      const g = '#9ccf7c', gd = '#79b05e', hide = m === 'worry' || m === 'lose' ? 26 : 0; // こわいと首をひっこめる
      const head = p('M58 116 C56 58 88 40 120 40 C152 40 184 58 182 116 C182 152 156 172 120 172 C84 172 58 152 58 116Z', g) + s('M88 60 q14 -10 30 -8 q-6 12 -20 14Z M126 52 q16 0 26 8 q-10 8 -20 4Z M106 70 q12 -6 24 0 q-6 10 -14 10 q-8 -2 -10 -10Z', gd)
        + e(120, 148, 36, 19, '#d8eeb4') + blush(47, 138, '#f28f7a') + eyes(m, { dx: 33, y: 113, rx: 12, ry: 15, iris: '#5a3a22', light: '#b9834e', slant: -4 }) + brows(m === 'normal' ? 'worry' : m, 33, 86, 9, '#4e7a3a') + both(d => e(120 + d * 5, 136, 1.8, 2.4, K)) + mouth(m, 146, { shy: 1 });
      return p('M14 246 C8 150 60 92 120 92 C180 92 232 150 226 246Z', '#a9713f') + p('M30 246 C28 166 70 112 120 112 C170 112 212 166 210 246Z', '#c88f55', 3.5)
        + mirror(l('M52 150 L72 176 L44 206 M72 176 L98 176', 4, '#8a5a30'))
        + `<g transform="translate(0 ${hide})">${head}</g>`
        + p('M22 246 C28 196 74 180 120 180 C166 180 212 196 218 246Z', '#a9713f') + p('M44 246 C52 212 84 200 120 200 C156 200 188 212 196 246Z', '#f3dfa6', 3.5) + l('M120 200 V246 M74 214 L82 246 M166 214 L158 246', 3, '#cfae69')
        + mirror(p(hide ? 'M62 190 C60 172 84 168 90 182 C94 196 70 206 62 190Z' : 'M34 214 C22 200 40 182 56 194 C68 206 48 228 34 214Z', g));
    },
    big(m) {
      const hair = '#d8432f', hd = '#a92c22', hi = '#f47c58', sk = '#ffdcc2', sh = '#efb192';
      return mirror(p('M46 74 C28 46 50 18 78 28 C96 36 92 66 76 78Z', hair) + e(62, 50, 11, 11, hd)) // くまの耳のようなおだんご
        + p('M58 116 C56 76 84 50 120 50 C156 50 184 76 182 116 L204 146 L190 146 L202 178 L182 170 L184 200 L160 184 H80 L56 200 L58 170 L38 178 L50 146 L36 146Z', hair)
        + p('M36 246 C38 206 74 194 104 190 H136 C166 194 202 206 204 246Z', '#2b3a6b') + mirror(p('M100 188 L78 198 L112 246 H126Z', '#fff', 3.5)) + l('M56 218 q10 -8 20 0 M50 234 q12 -8 24 0 M164 218 q10 -8 20 0 M166 234 q12 -8 24 0', 4, '#7e93d6')
        + p('M104 160 H136 V192 L120 212 L104 192Z', sk, 3.5) + s('M106 172 Q120 184 134 172 V181 Q120 191 106 179Z', sh)
        + p('M66 104 C64 60 176 60 174 104 C176 142 152 166 120 176 C88 166 64 142 66 104Z', sk)
        + blush(39, 143) + eyes(m, { dx: 26, y: 122, rx: 11.5, ry: 14.5, iris: '#a8571a', light: '#ffc14d', slant: 7, lash: 1 }) + brows(m === 'normal' ? 'riichi' : m, 27, 95, 12, hd, 5.5) + mouth(m, 151, { fang: 1 })
        + `<rect x="69" y="149" width="21" height="9" rx="4" transform="rotate(24 79 153)" fill="#fff" stroke="${K}" stroke-width="2.5"/>` // 頬のばんそうこう
        + p('M54 122 C40 54 84 28 120 28 C156 28 200 54 186 122 C172 112 168 104 164 90 L152 108 L144 84 L126 104 L118 80 L100 106 L92 86 L76 102 C72 110 66 116 54 122Z', hair) + l('M80 56 Q94 43 112 42', 6, hi)
        + p('M54 84 C82 56 158 56 186 84 L187 99 C154 72 86 72 53 99Z', '#fff', 3.5) + s('M112 63 h16 v14 h-16Z', hair); // はちまき
    },
    fast(m) {
      const f = '#fffaf2', d = '#e6ddd6', pk = '#f7b0b4', up = m !== 'lose' && m !== 'worry';
      const ear = up ? p('M70 70 C44 30 48 -4 66 2 C90 10 104 44 102 66Z', f) + s('M75 56 C60 30 60 12 67 14 C82 20 92 42 92 56Z', pk) : p('M80 62 C46 44 16 62 16 96 C16 122 36 124 44 106 C54 88 74 88 92 74Z', f) + s('M70 70 C46 60 28 74 27 96 C28 108 34 106 38 98 C46 82 62 80 76 78Z', pk);
      return `<g transform="translate(0 ${up ? 6 : 0})">${mirror(ear)}</g>` + p('M48 246 C50 204 82 188 120 188 C158 188 190 204 192 246Z', '#3a78c2') + p('M112 190 h16 V246 h-16Z', '#ffd257', 3.5)
        + p('M54 120 C52 72 86 50 120 50 C154 50 188 72 186 120 C186 160 156 180 120 180 C84 180 54 160 54 120Z', f) + s('M62 142 C72 168 98 176 120 176 C142 176 168 168 178 142 C160 162 140 166 120 166 C100 166 80 162 62 142Z', d)
        + blush(46, 145, pk) + eyes(m, { dx: 32, y: 120, rx: 12, ry: 16, iris: '#b8323f', light: '#ff9a8c', slant: 4 }) + brows(m, 32, 93, 8) + p('M114 138 Q120 134 126 138 Q124 145 120 145 Q116 145 114 138Z', '#e8707c', 3) + mouth(m, 152)
        // 配達用のゴーグルと、なびくスカーフ
        + p('M58 88 C80 62 160 62 182 88 L180 74 C158 46 82 46 60 74Z', '#6d4a33', 3.5) + both(k => e(120 + k * 25, 66, 21, 17, '#e0a33a', 4) + e(120 + k * 25, 66, 14, 11, '#8fdcf0', 3) + l(`M${113 + k * 25} 65 l8 -6`, 4, '#fff'))
        + p('M74 180 C100 198 140 198 166 180 L176 194 C146 214 94 214 64 194Z', '#e4572e') + p('M164 192 C190 184 206 200 232 184 C226 208 206 218 172 208Z', '#e4572e');
    },
    yaku(m) {
      const b = '#f4a9c4', bd = '#d9799d', st = '#8d8fa8', on = { normal: '#ffe48a', riichi: '#ff9d3c', win: '#a5f58c', lose: '#8fb4ff', worry: '#ffe48a' }[m];
      const E = { // 画面の目。点と線だけで表情を出す
        normal: d => `<rect x="${120 + d * 29 - 9}" y="98" width="18" height="24" rx="6" fill="${on}"/>`,
        riichi: d => s(`M${120 + d * 14} 104 L${120 + d * 44} 92 V114 Q${120 + d * 29} 126 ${120 + d * 14} 116Z`, on),
        win: d => l(`M${120 + d * 16} 118 L${120 + d * 29} 100 L${120 + d * 42} 118`, 8, on),
        lose: d => l(`M${120 + d * 18} 99 l${d * 22} 22 m0 -22 l${d * -22} 22`, 7, on),
        worry: d => `<circle cx="${120 + d * 29}" cy="110" r="11" fill="none" stroke="${on}" stroke-width="6"/>`,
      }[m];
      const M = { normal: 'M106 138 H134', riichi: 'M100 136 L110 143 L120 136 L130 143 L140 136', win: 'M102 132 Q120 150 138 132', lose: 'M104 143 Q120 128 136 143', worry: 'M102 139 h8 v-5 h10 v8 h10 v-5 h8' }[m];
      return l(m === 'lose' ? 'M120 50 Q124 26 146 30' : 'M120 50 V24', 6, K) + (m === 'lose' ? [[150, 32]] : [[120, 25]]).map(([x, y]) => [0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${y - 10}" rx="7.5" ry="10" transform="rotate(${a} ${x} ${y})" fill="#ffd3e1" stroke="${K}" stroke-width="3"/>`).join('') + e(x, y, 4.5, 4.5, '#e4572e')).join('')
        + p('M50 246 V218 Q50 196 74 196 H166 Q190 196 190 218 V246Z', b) + p('M88 246 V216 H152 V246Z', '#fff8ef', 3.5) + [['#d8432f', 100], ['#3a78c2', 120], ['#3f9a5a', 140]].map(([c, x]) => e(x, 231, 7, 7, c, 3)).join('')
        + p('M98 172 H142 V198 H98Z', st) + l('M98 181 H142 M98 190 H142', 3)
        + mirror(p('M42 94 H30 Q20 94 20 106 V130 Q20 142 30 142 H42Z', bd) + e(31, 118, 5, 5, '#fff', 3))
        + p('M40 84 Q40 50 76 50 H164 Q200 50 200 84 V146 Q200 176 164 176 H76 Q40 176 40 146Z', b) + s('M46 140 V146 Q46 170 76 170 H164 Q194 170 194 146 V140 Q188 158 160 158 H80 Q52 158 46 140Z', bd) + l('M58 72 Q64 62 78 61', 6, '#ffe0ea')
        + `<rect x="60" y="80" width="120" height="74" rx="22" fill="#33283f" stroke="${K}" stroke-width="4"/>` + s('M72 92 Q76 86 86 86 H104 L80 118 Q70 118 70 106Z', '#ffffff18') + both(E) + l(M, 5.5, on)
        + mirror(e(54, 164, 3, 3, K)) + (m === 'win' ? e(76, 134, 8, 4, '#ff8fb0') + e(164, 134, 8, 4, '#ff8fb0') : '');
    },
    novice(m) {
      const f = '#c08a55', d = '#6b4630', c = '#fbe9cd';
      return mirror(p('M58 84 C40 50 52 30 70 36 C90 44 100 58 100 68Z', f) + s('M64 72 C54 54 60 44 69 48 C80 54 86 62 86 68Z', d))
        + p('M44 246 C46 206 80 188 120 188 C160 188 194 206 196 246Z', f) + p('M74 246 C76 214 98 200 120 200 C142 200 164 214 166 246Z', c, 3.5)
        + p('M46 124 C46 72 84 52 120 52 C156 52 194 72 194 124 C200 136 194 148 184 152 C168 174 144 182 120 182 C96 182 72 174 56 152 C46 148 40 136 46 124Z', f)
        + s('M56 146 C70 128 100 134 120 134 C140 134 170 128 184 146 C168 172 144 178 120 178 C96 178 72 172 56 146Z', c)
        + both(k => `<ellipse cx="${120 + k * 36}" cy="121" rx="27" ry="20" fill="${d}" transform="rotate(${k * 18} ${120 + k * 36} 121)"/>`)
        + blush(55, 150) + (m === 'win' || m === 'lose' ? both(k => e(120 + k * 33, 118, 18, 16, c)) : '') + eyes(m, { dx: 33, y: 118, rx: 13, ry: 15, iris: '#33221a', light: '#8f6844', slant: 0 }) + brows(m, 32, 90, 8, d, 5)
        + p('M110 138 Q120 131 130 138 Q127 148 120 148 Q113 148 110 138Z', K, 2) + e(117, 138, 3, 2, '#fff') + mouth(m, 155)
        // 頭の葉っぱ
        + `<g transform="rotate(${m === 'lose' ? 34 : m === 'win' ? -10 : 0} 120 56)">` + p('M120 56 C96 52 86 30 94 10 C116 12 126 32 120 56Z', '#ffd23e') + p('M120 56 C114 32 124 12 146 10 C154 30 144 52 120 56Z', '#4fae4a') + l('M120 56 Q112 36 102 22 M120 56 Q128 36 138 22', 3) + '</g>'
        + p('M76 182 C104 196 136 196 164 182 L168 194 C138 210 102 210 72 194Z', '#3f9a5a') + e(120, 203, 9, 9, '#ffd23e', 3.5);
    },
  };
  const hood = '#3b3a55', hood2 = '#54527a', w = '#fdf8ee', red = '#cf3b32';
  function masked(m, face) {
    const tilt = { normal: 0, riichi: 0, win: -5, lose: 9, worry: 4 }[m];
    return p('M20 246 C24 196 66 182 120 182 C174 182 216 196 220 246Z', hood) + `<g transform="rotate(${tilt} 120 180)">` + p('M120 14 C62 20 38 72 42 124 C44 162 70 194 120 196 C170 194 196 162 198 124 C202 72 178 20 120 14Z', hood) + s('M120 34 C78 38 58 78 60 122 C62 158 84 184 120 186 C156 184 178 158 180 122 C182 78 162 38 120 34Z', '#22213a') + face + '</g>'
      + l('M66 200 Q120 224 174 200', 5, hood2) + p('M112 206 Q120 200 128 206 L134 230 L120 224 L106 230Z', red, 3.5);
  }
  const slit = (m, y, sl) => both(d => m === 'win' ? l(`M${120 + d * 13} ${y + 4} Q${120 + d * 27} ${y - 14} ${120 + d * 41} ${y + 2}`, 5) : m === 'lose' ? l(`M${120 + d * 39} ${y - 9} L${120 + d * 17} ${y} L${120 + d * 39} ${y + 9}`, 5) : m === 'worry' ? e(120 + d * 27, y, 7, 7, K) : s(`M${120 + d * 13} ${y + 5} Q${120 + d * 24} ${y - 10} ${120 + d * 43} ${y - sl} Q${120 + d * 32} ${y + 9} ${120 + d * 13} ${y + 5}Z`, m === 'riichi' ? red : K));
  Object.assign(DRAW, {
    mask1: m => masked(m, p('M74 88 L66 34 L102 62 Q120 56 138 62 L174 34 L166 88 C172 122 146 146 130 170 Q120 178 110 170 C94 146 68 122 74 88Z', w) + mirror(s('M77 76 L73 48 L92 64Z', red) + l('M76 122 L98 132 M82 136 L102 140', 4, red)) + slit(m, 104, 12) + s('M120 74 q8 9 0 18 q-8 -9 0 -18Z', red) + p('M112 158 Q120 153 128 158 L120 167Z', K, 2)),
    mask2: m => masked(m, p('M72 84 L74 38 L102 58 Q120 54 138 58 L166 38 L168 84 C180 124 158 166 120 168 C82 166 60 124 72 84Z', w) + s('M79 70 L80 50 L93 60Z M161 70 L160 50 L147 60Z', '#f2a93b') + s('M140 60 L165 42 L167 84 C160 92 146 84 140 60Z', '#f2a93b') + slit(m, 106, 5) + p('M114 124 h12 l-6 8Z', red, 2.5) + l('M104 136 Q112 146 120 134 Q128 146 136 136', 4) + mirror(l('M88 128 L68 124 M88 138 L70 142', 3.5))),
    mask3: m => masked(m, p('M120 44 C80 46 66 78 68 112 C70 142 92 166 120 168 C148 166 170 142 172 112 C174 78 160 46 120 44Z', w) + s('M120 46 C104 50 92 58 86 70 Q104 78 120 98 Q136 78 154 70 C148 58 136 50 120 46Z', '#3a78c2') + slit(m, 104, 3) + p('M102 126 Q120 108 138 126 Q134 152 120 160 Q106 152 102 126Z', '#f2a93b') + l('M103 130 Q120 140 137 130', 3.5) + blush(37, 132, red)),
  });

  const known = m => MOODS[m] ? m : 'normal';
  const svg = (key, mood = 'normal') => { const m = known(mood), c = LIST[key]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="${c.name}(${MOODS[m]})" stroke-linecap="round" stroke-linejoin="round">${back(m, c.bg)}${DRAW[key](m)}${front(m)}</svg>`; };
  return { LIST, KEYS, MASKS, MOODS, svg, line: (key, mood) => LIST[key].lines[known(mood)] };
})();
if (typeof module !== 'undefined') module.exports = Cast;
