// オープニングの紙芝居漫画。絵はすべてこのゲームのための描き下ろし(SVG)で、画像ファイルは持たない
// Opening.play({ oshi, still, lead, done }) で始まる。oshi: 登録した推しの名前、still: 動きを減らす、lead: 最後の1枚に出すサブタイトル(HTML)、done: 終わったときに呼ぶ
// 台本は CARDS。1枚は横長(1600x900)と縦長(900x1350)の2通りのコマ割りを持ち、画面の形に合わせて選ぶ
const Opening = (() => {
  // 黒板と同じ緑の濃淡で描き、黄は推し、赤は親の跳満だけに使う。推しが悲しむ場面では、黄が抜ける
  const K = '#081a14', N1 = '#0d2a22', N2 = '#17493a', N3 = '#2b6b55', N4 = '#6fa38f', N5 = '#b9d3c6', CR = '#f4f0e0', SH = '#d9cfb4', Y = '#ffd34d', Y2 = '#e39a26', Y3 = '#fff0b3', R = '#e4452f', R2 = '#8f2016';
  // ---- 部品 ----
  const p = (d, f, w = 4, c = K) => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
  const s = (d, f, o = 1) => `<path d="${d}" fill="${f}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
  const l = (d, w = 4, c = K, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
  const e = (x, y, rx, ry, f, w = 0, c = K) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${w ? ` stroke="${c}" stroke-width="${w}"` : ''}/>`;
  const r = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
  const at = (x, y, k, d, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${d}</g>`;
  const both = f => f(-1) + f(1);
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }; // 毎回同じ絵になる乱数
  // 集中線。(cx,cy) を中心に、a から外へ向かう細い三角
  const burst = (cx, cy, a, n, c, seed = 0, far = 1500, fat = 1) => s(seq(n, i => {
    const t = (i + rnd(i + seed) * .8) / n * Math.PI * 2, d = (.3 + rnd(i * 3 + seed) * .9) * Math.PI / n * fat, q = a * (.8 + rnd(i * 7 + seed) * .7), f = (g, h) => `${(cx + Math.cos(g) * h).toFixed(1)} ${(cy + Math.sin(g) * h * .8).toFixed(1)}`;
    return `M${f(t, q)}L${f(t - d, far)}L${f(t + d, far)}Z`;
  }), c);
  const dots = (o = 1, x = -400, y = -400, w = 2400, h = 2400) => r(x, y, w, h, 'url(#opDot)', `opacity="${o}"`);
  const star = (x, y, q, f = Y) => p(`M${x} ${y - q} Q${x + q * .15} ${y - q * .15} ${x + q} ${y} Q${x + q * .15} ${y + q * .15} ${x} ${y + q} Q${x - q * .15} ${y + q * .15} ${x - q} ${y} Q${x - q * .15} ${y - q * .15} ${x} ${y - q}Z`, f, 0);
  // 牌。k: 画像の名前、w: 幅
  const tile = (k, x, y, w = 60, rot = 0, glow = '') => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="0" y="${w * .1}" width="${w}" height="${w * 1.36}" rx="${w * .13}" fill="${Y2}" stroke="${K}" stroke-width="${w * .05}"/><rect width="${w}" height="${w * 1.36}" rx="${w * .13}" fill="${CR}" stroke="${glow || K}" stroke-width="${w * (glow ? .09 : .05)}"/><image href="tiles/${k}.svg" x="${w * .08}" y="${w * .08}" width="${w * .84}" height="${w * 1.2}"/></g>`;
  const row = (ks, x, y, w, gap = 2) => ks.map((k, i) => tile(k, x + i * (w + gap), y, w)).join('');

  // ---- 推し。240四方に描く。dry: 色が抜けた姿 ----
  function oshi(m, dry = false) {
    const h = dry ? N4 : Y, hd = dry ? N3 : Y2, hi = dry ? N5 : Y3, sk = dry ? '#dfe3d3' : '#fff3df', sh = dry ? '#a9bcae' : '#f0cfa6', ir = dry ? N3 : '#c26a12', il = dry ? N5 : Y, rib = dry ? N3 : R;
    const eye = d => {
      const x = 120 + d * 26, y = 122, a = x - d * 14, b = x + d * 16;
      if (m === 'joy') return l(`M${a} ${y + 5} Q${x} ${y - 17} ${b} ${y + 4}`, 5.5) + l(`M${b} ${y + 4} l${d * 5} -3`, 4);
      if (m === 'hit') return l(`M${b} ${y - 11} L${a} ${y} L${b} ${y + 11}`, 5.5);
      if (m === 'cry') return l(`M${a} ${y + 2} Q${x} ${y + 13} ${b} ${y - 1}`, 5.5) + l(`M${x + d * 3} ${y + 8} l${d} 6 M${x + d * 10} ${y + 5} l${d * 4} 5`, 3.5);
      const q = m === 'worry' ? .8 : 1;
      return e(x, y + 1, 13.5, 17, '#fff') + e(x, y + 1, 12 * q, 16 * q, ir) + e(x, y + 8 * q, 8.5 * q, 7 * q, il) + e(x, y - 1, 5.5 * q, 7 * q, K) + e(x - 4, y - 7, 4.4, 5.2, '#fff') + e(x + 5, y + 7, 2.2, 2.4, '#fff')
        + l(m === 'worry' ? `M${a} ${y - 15} Q${x} ${y - 22} ${b} ${y - 5} l${d * 4} 4` : `M${a} ${y - 11} Q${x} ${y - 24} ${b} ${y - 9} l${d * 5} -4`, 5.5) + l(`M${a + d * 5} ${y + 18} Q${x} ${y + 21} ${b - d * 5} ${y + 16}`, 2.5);
    };
    const brow = d => { const x = 120 + d * 27, up = m === 'worry' || m === 'cry' || m === 'hit' || m === 'trust' ? 7 : -3; return l(`M${x - d * 10} ${95 - up} Q${x} ${91 - up * .3} ${x + d * 11} ${95 + up * .5}`, 4, hd); };
    const mouth = { joy: p('M104 147 Q120 153 136 147 Q134 167 120 168 Q106 167 104 147Z', '#8c2b2b', 3.5) + s('M111 160 Q120 154 129 160 Q126 166 120 166 Q114 166 111 160Z', '#f08a78'), smile: l('M108 150 Q120 160 132 150', 4.5), trust: p('M108 148 Q120 152 132 148 Q130 161 120 162 Q110 161 108 148Z', '#8c2b2b', 3.5), worry: l('M111 154 Q120 147 129 154', 4.5), hit: p('M106 158 Q108 144 120 144 Q132 144 134 158 Q120 152 106 158Z', '#8c2b2b', 3.5), cry: l('M108 156 Q113 149 118 154 Q123 158 132 151', 4.5) }[m];
    const tear = m === 'cry' ? both(d => p(`M${120 + d * 26 - 5} 134 Q${120 + d * 33} 152 ${120 + d * 30} 172 Q${120 + d * 22} 178 ${120 + d * 19} 168 Q${120 + d * 18} 150 ${120 + d * 26 - 5} 134Z`, '#e9fbff', 2.5, N3)) : m === 'trust' ? both(d => p(`M${120 + d * 40} 130 q8 11 0 17 q-8 -6 0 -17Z`, '#e9fbff', 2.5)) : '';
    return p('M164 74 C206 44 246 84 232 134 C226 166 240 178 246 188 C222 198 194 184 190 154 C188 126 184 104 160 98Z', h) + l('M184 80 C212 84 214 118 210 150', 5, hd) + l('M196 70 C214 76 222 92 222 110', 5, hi) // 横で結んだ髪
      + p('M58 108 C52 58 88 36 120 36 C152 36 188 58 182 108 C182 140 190 158 200 170 C186 182 170 180 160 172 H80 C70 180 54 182 40 170 C50 158 58 140 58 108Z', hd)
      + p('M38 246 C40 212 70 198 102 194 H138 C170 198 200 212 202 246Z', dry ? N2 : '#fff8e8') + both(d => p(`M${120 + d * 62} 206 C${120 + d * 86} 196 ${120 + d * 104} 214 ${120 + d * 98} 236 C${120 + d * 82} 244 ${120 + d * 64} 232 ${120 + d * 62} 206Z`, h)) + l('M84 214 Q120 232 156 214', 4, hd)
      + p('M104 160 H136 V194 Q120 210 104 194Z', sk, 3.5) + s('M106 170 Q120 184 134 170 V181 Q120 192 106 180Z', sh)
      + p('M118 208 L88 194 Q80 210 90 224Z M122 208 L152 194 Q160 210 150 224Z', rib, 3.5) + e(120, 209, 8, 8, rib, 3.5)
      + p('M66 104 C64 60 176 60 174 104 C176 142 152 167 120 176 C88 167 64 142 66 104Z', sk)
      + both(d => e(120 + d * 40, 143, 11, 6.5, dry ? '#b9c9bd' : '#ffb59a')) + both(eye) + mouth + tear
      + p('M55 122 C38 52 86 24 120 24 C154 24 202 52 185 122 C176 118 170 104 166 88 C160 98 152 102 142 104 C146 96 146 88 143 80 C132 98 112 106 90 106 C96 100 98 94 97 88 C88 102 74 112 68 112 C66 118 60 122 55 122Z', h) + l('M76 62 Q92 44 116 42', 6, hi) + l('M128 43 Q140 45 148 51', 6, hi)
      + both(brow) + p('M118 28 C108 8 124 -4 142 2 C130 4 126 14 130 27Z', h, 3.5) // 跳ねた毛
      + e(172, 78, 17, 17, CR, 4) + seq(8, i => e(172 + Math.cos(i * .785) * 10.5, 78 + Math.sin(i * .785) * 10.5, 3.4, 3.4, dry ? N3 : N2)) + e(172, 78, 5.5, 5.5, rib); // 一筒の髪どめ
  }
  // ---- 打ち手(プレイヤー)。誓うまで、目は前髪の影で見えない ----
  function me(m) {
    const sk = '#efe4cb', lit = m === 'vow', h = '#12382d';
    const eye = d => { const x = 120 + d * 26, y = 124; return e(x, y + 1, 12, 12, '#fff') + e(x + 1, y + 1, 9, 11.5, N3) + e(x + 1, y + 5, 6, 5, Y) + e(x + 1, y, 4.2, 5.4, K) + e(x + 4, y - 5, 3.4, 3.8, '#fff') + l(`M${x - d * 13} ${y - 5} Q${x} ${y - 13} ${x + d * 15} ${y - 13}`, 6) + l(`M${x - d * 14} ${y - 15} L${x + d * 14} ${y - 24}`, 6.5, h); };
    const mouth = { smirk: l('M106 154 Q122 160 134 149', 4.5), gasp: e(120, 156, 8, 10, '#5d1f1f', 3.5), grit: p('M103 149 H137 V160 H103Z', '#fff', 3.5) + l('M103 154.5 H137 M111 149 V160 M120 149 V160 M129 149 V160', 2.5), vow: p('M104 149 Q120 146 137 147 Q134 164 120 164 Q108 163 104 149Z', '#7c2626', 3.5) + s('M108 150 Q120 147.500 133 148.500 L131 153 H110Z', '#fff'), calm: l('M109 153 H131', 4.5) }[m];
    return p('M26 246 C30 212 66 198 98 192 H142 C174 198 210 212 214 246Z', N3) + p('M76 206 C74 184 96 176 120 176 C144 176 166 184 164 206 C152 222 134 230 120 230 C106 230 88 222 76 206Z', '#1f5544') + p('M104 160 H136 V196 Q120 212 104 196Z', sk, 3.5) + s('M106 170 Q120 184 134 170 V184 Q120 194 106 184Z', '#c3b795') + l('M102 224 V246 M138 224 V246', 4, CR)
      + p('M66 104 C64 60 176 60 174 104 C176 142 154 166 120 178 C86 166 64 142 66 104Z', sk)
      + (lit ? both(eye) : s('M68 96 H172 Q176 122 168 138 Q150 126 120 130 Q90 126 72 138 Q64 122 68 96Z', '#3b5a4c', .85)) + l('M120 134 l-4 9 h5', 3, '#a08f6a') + mouth
      + (m === 'gasp' || m === 'grit' ? p('M176 128 q9 13 0 20 q-9 -7 0 -20Z', '#dff6ff', 2.5) : '')
      + p(lit ? 'M52 128 C30 60 74 22 116 22 C166 16 206 58 188 128 C178 118 172 106 168 90 L156 104 L148 84 L130 101 L118 82 L104 104 L92 86 L80 106 C74 114 64 124 52 128Z' : 'M52 132 C30 60 74 22 116 22 C166 16 206 58 188 132 C180 126 174 116 170 100 L158 122 L148 98 L134 122 L120 98 L106 124 L93 98 L82 122 L70 106 C68 118 62 126 52 132Z', h) + l('M74 62 Q90 42 112 40', 6, N4) + p('M96 28 C88 10 96 0 108 -2 C104 8 112 14 122 22Z M132 22 C138 6 152 4 162 8 C152 14 150 22 152 30Z', h, 3.5);
  }
  // 後ろ姿。画面の光で縁が明るい
  const back = (rim = Y) => p('M-30 330 C-24 226 44 196 98 186 H142 C196 196 264 226 270 330Z', '#1b4c3d') + p('M66 200 C62 168 92 162 120 162 C148 162 178 168 174 200 C160 226 136 234 120 234 C104 234 80 226 66 200Z', '#143c30')
    + p('M54 122 C34 60 76 24 116 24 C164 18 204 58 186 122 C186 150 172 172 152 184 L144 172 L132 188 L120 174 L106 188 L96 172 L86 184 C66 172 54 150 54 122Z', K) + p('M96 30 C88 12 96 2 108 0 C104 10 112 16 122 24Z M132 24 C138 8 152 6 162 10 C152 16 150 24 152 32Z', K)
    + l('M58 116 C42 62 80 32 114 30 M126 29 C164 28 196 62 182 118', 5, rim, .9) + l('M-22 318 C-16 236 50 206 92 196 M148 196 C196 206 256 236 262 318', 5, rim, .7);
  const fist = (c = '#efe4cb', cuff = N3) => p('M-900 -60 L-40 -34 V44 L-900 80Z', cuff, 5) + p('M-52 -40 C-30 -56 20 -58 34 -46 C46 -38 46 40 34 50 C10 62 -34 58 -52 42Z', c, 5) + l('M34 -20 H4 M38 4 H4 M36 28 H4', 4.500) + p('M-30 -46 C-6 -40 14 -30 12 -14 C4 -4 -20 -14 -38 -18Z', c, 4.5);

  // ---- 場面。どれも 800x600 を中心に描き、コマの形に合わせて周りを切る(広めに描いておく) ----
  const room = (x, dawn) => r(-500, -500, 1900, 1700, dawn ? '#2a5e4d' : '#0b241d') + x;
  const windowPane = (x, y, dawn) => r(x, y, 230, 270, dawn ? '#f1c65e' : '#1c4a5a', `stroke="${K}" stroke-width="10"`) + (dawn ? e(x + 120, y + 250, 90, 90, Y3) : e(x + 150, y + 78, 38, 38, CR) + e(x + 134, y + 68, 34, 34, '#1c4a5a') + [[40, 50], [70, 120], [200, 150], [30, 160]].map(a => star(x + a[0], y + a[1], 9, N5)).join(''))
    + s(`M${x} ${y + 270} v-70 h40 v-40 h46 v60 h30 v-90 h42 v70 h30 v-30 h42 v100Z`, dawn ? N2 : K) + (dawn ? '' : seq(14, i => r(x + 12 + rnd(i) * 200, y + 205 + rnd(i + 40) * 52, 7, 9, Y, 'opacity=".8"'))) + l(`M${x + 115} ${y} v270 M${x} ${y + 120} h230`, 8);
  const shield = p('M400 90 L560 140 V300 C560 400 480 456 400 490 C320 456 240 400 240 300 V140Z', N4, 9) + p('M400 122 L530 162 V300 C530 382 464 430 400 458 C336 430 270 382 270 300 V162Z', N2, 5) + `<text x="400" y="330" text-anchor="middle" font-size="130" font-weight="700" fill="${CR}">段</text>` + p('M420 84 L392 190 L436 244 L380 330 L424 396 L396 500 L410 500 L444 396 L402 330 L458 240 L412 188 L442 92Z', K, 0);
  const arrow = p('M620 210 H680 V340 H724 L650 430 L576 340 H620Z', R, 7);
  const ART = {
    night: () => room(windowPane(20, 40) + r(500, 60, 250, 14, N3) + [[510, 40], [534, 52], [562, 34], [590, 44], [612, 36]].map(([x, h], i) => r(x, 60 - h - 24, 20, h + 24, [N3, N4, N2, N5, N3][i], `stroke="${K}" stroke-width="4"`)).join('')
      + `<g><ellipse cx="410" cy="300" rx="520" ry="360" fill="url(#opGlow)"/></g>` + r(-500, 520, 1900, 700, '#123a2f', `stroke="${K}" stroke-width="8"`)
      + r(150, 130, 520, 330, K, 'rx="16"') + r(168, 148, 484, 294, N2) + r(380, 460, 60, 60, K) + r(300, 510, 220, 18, K, 'rx="8"')
      + e(410, 285, 190, 110, N3) + dots(.35, 168, 148, 484, 294) + row(['Man3', 'Man4', 'Pin2', 'Pin7', 'Sou6', 'Sou8', 'Ton', 'Hatsu'], 206, 372, 34) + at(166, 160, .8, oshi('joy')) + at(228, 300, 1.45, back())),
    hello: () => r(-500, -500, 1900, 1700, '#e0a22e') + burst(400, 330, 210, 46, '#ffe79a', 3) + dots(.16) + [[90, 110, 34], [690, 90, 42], [730, 380, 26], [60, 420, 30], [180, 50, 18], [640, 500, 20]].map(a => star(...a, '#fffbe9')).join('') + at(120, 40, 2.35, oshi('joy')),
    riichi: () => r(-500, -500, 1900, 1700, K) + burst(410, 230, 150, 60, R2, 9) + p('M120 620 C130 440 250 380 340 360 H480 C570 380 690 440 700 620Z', '#04100c', 6, R) + p('M290 240 C280 130 340 90 410 90 C480 90 540 130 530 240 C526 320 470 370 410 380 C350 370 294 320 290 240Z', '#04100c', 6, R)
      + both(d => s(`M${410 + d * 22} 238 L${410 + d * 88} 206 Q${410 + d * 78} 250 ${410 + d * 40} 252Z`, R)) + l('M372 312 Q410 336 452 300', 7, R)
      + at(140, 480, 1, r(0, 0, 520, 26, CR, `rx="13" stroke="${K}" stroke-width="5"`) + e(260, 13, 9, 9, R), -7),
    think: () => r(-500, -500, 1900, 1700, N2) + dots(.25) + r(-500, 98, 1900, 146, '#0f3026') + `<text x="282" y="130" font-size="25" font-weight="700" fill="${N5}">親の捨て牌</text>` + row(['Pei', 'Haku', 'Pin1'], 282, 142, 62) + tile('Sou9', 474, 142, 62, 0, Y) + tile('Nan', 538, 142, 62) + tile('Man1', 692, 160, 62, 90)
      + row(['Man9', 'Pin7'], 270, 356, 96, 3) + tile('Sou6', 470, 306, 96, 0, Y) + row(['Sou8', 'Ton', 'Hatsu'], 574, 356, 96, 3) + p('M536 396 V486 L558 466 L574 502 L592 494 L576 459 L606 456Z', '#fff', 5),
    worry: () => r(-500, -500, 1900, 1700, '#8a6a22') + dots(.3) + s('M-500 -500 H1400 V60 Q400 200 -500 60Z', K, .35) + at(120, 50, 2.35, oshi('worry')) + p('M640 130 q34 50 0 78 q-34 -28 0 -78Z', '#e9fbff', 5),
    slam: () => r(-500, -500, 1900, 1700, CR) + burst(400, 320, 200, 90, N1, 21, 1500, 1.15) + p('M200 470 L270 430 L250 520 L350 470 L380 560 L440 476 L540 530 L520 440 L620 456 L540 390Z', '#fff', 6) + tile('Sou6', 300, 110, 240, 9),
    relief: () => r(-500, -500, 1900, 1700, N3) + dots(.3) + at(110, 20, 2.45, me('smirk')),
    ron: () => r(-500, -500, 1900, 1700, '#050d0a') + burst(400, 300, 330, 40, R2, 5) + both(d => s(`M${400 + d * 40} 306 L${400 + d * 200} 230 Q${400 + d * 178} 336 ${400 + d * 90} 340Z`, R)),
    yakuL: () => r(-500, -500, 2600, 1900, R2) + burst(800, 400, 260, 80, R, 13, 1900) + burst(800, 400, 420, 50, Y, 31, 1900, .5) + dots(.18, -500, -500, 2600, 1900) + `<g>${row(HAND, 118, 96, 96, 1)}${tile('Sou6', 1396, 78, 100, 0, Y)}</g>` + at(1140, 460, 1.9, oshi('hit'), 14),
    yakuP: () => r(-500, -500, 2000, 2400, R2) + burst(450, 620, 280, 70, R, 13, 1900) + burst(450, 620, 420, 46, Y, 31, 1900, .5) + dots(.18) + row(HAND.slice(0, 7), 42, 60, 114, 2) + row(HAND.slice(7), 42, 232, 114, 2) + tile('Sou6', 744, 224, 118, 0, Y) + at(240, 880, 2.05, oshi('hit'), 10),
    down: () => r(-500, -500, 1900, 1700, N1) + dots(.3) + seq(26, i => l(`M${-200 + i * 48} -300 V${120 + rnd(i) * 260}`, 3, N3)) + at(100, 80, .75, shield) + at(140, 60, .85, arrow),
    downT: () => r(-500, -500, 1900, 1700, N1) + dots(.3) + seq(26, i => l(`M${-200 + i * 48} -300 V${120 + rnd(i) * 260}`, 3, N3)) + at(168, 74, .58, shield) + at(-20, 262, .65, arrow),
    sorry: () => r(-500, -500, 1900, 1700, '#1f3f38') + s('M-500 -500 H1400 V700 H-500Z', '#6f8f86', .25) + seq(60, i => l(`M${-400 + rnd(i) * 1700} ${-300 + rnd(i + 99) * 1200} l-10 ${60 + rnd(i + 7) * 90}`, 3, N5, .35)) + at(110, 30, 2.45, oshi('cry', true)),
    mine: () => r(-500, -500, 1900, 1700, K) + dots(.5) + at(110, 20, 2.45, me('grit')) + r(-500, -500, 1900, 1700, K, 'opacity=".25"'),
    dark: () => r(-500, -500, 2600, 2400, '#04100c') + `<ellipse cx="400" cy="300" rx="640" ry="380" fill="url(#opDim)"/>` + at(280, 270, 1, me('calm')) + r(-500, 494, 2600, 1400, '#071a14') + l('M-500 494 H2100', 4, N3) + tile('Sou6', 474, 414, 62, 14),
    note: () => r(-500, -500, 1900, 1700, '#5f4023') + at(0, 0, 1, p('M20 20 H780 V580 H20Z', '#e6e7d3', 8) + seq(13, i => l(`M36 ${62 + i * 42} H764`, 2, '#a9c0ae')) + l('M92 24 V576', 3, '#d99a86') + `<text x="112" y="92" font-size="40" font-weight="700" fill="${N1}">6索は、なぜ当たった？</text>`
      + tile('Sou4', 300, 236, 96) + tile('Sou5', 402, 236, 96) + tile('Sou3', 122, 236, 96, 0, R) + tile('Sou6', 580, 236, 96, 0, R) + l('M288 306 H236 M250 292 L234 306 L250 320 M510 306 H562 M548 292 L564 306 L548 320', 8, R)
      + tile('Sou9', 122, 432, 74) + `<text x="216" y="474" font-size="35" font-weight="700" fill="${N1}">が切れていても、</text><text x="216" y="522" font-size="35" font-weight="700" fill="${R2}">3・6索待ちは残る！</text>`, 0) + at(580, 556, .78, p('M0 0 L18 -34 L170 -190 L206 -154 L48 0Z', Y, 6) + p('M0 0 L18 -34 L48 0Z', CR, 5) + s('M0 0 L7 -13 L18 0Z', K)),
    study: () => room(windowPane(500, 30, true) + dots(.18) + r(-500, 470, 1900, 800, '#123a2f', `stroke="${K}" stroke-width="8"`) + at(70, 90, 1.75, me('calm')) + seq(4, i => r(530 + (i % 2) * 14, 432 - i * 40, 190, 38, [N3, CR, Y2, N4][i], `rx="5" stroke="${K}" stroke-width="6"`)) + p('M100 480 L300 456 L320 520 L500 456 L520 486 L330 560 L290 560Z', CR, 6) + e(690, 496, 34, 14, CR, 5) + p('M656 496 V540 Q690 562 724 540 V496', CR, 5), true),
    vowL: () => r(-500, -500, 1300, 2400, '#e0a22e') + r(800, -500, 1300, 2400, N2) + burst(800, 520, 130, 90, '#ffe79a', 17, 1900, .8) + dots(.14, -500, -500, 2600, 2400) + at(60, 170, 2.9, oshi('trust')) + at(826, 176, 2.9, me('vow')) + l('M800 -100 V1000', 10, '#fff', .55) + at(738, 700, 1.3, fist('#fff3df', '#fff8e8'), -32) + `<g transform="translate(862 700) rotate(32) scale(-1.3 1.3)">${fist()}</g>` + star(800, 672, 90, '#fff'),
    vowP: () => r(-500, -500, 2000, 1175, N2) + r(-500, 675, 2000, 1300, '#e0a22e') + burst(450, 675, 130, 90, '#ffe79a', 17, 1900, .8) + dots(.14) + at(100, 80, 2.4, me('vow')) + at(90, 740, 2.45, oshi('trust')) + l('M-100 675 H1000', 10, '#fff', .55) + `<g transform="translate(742 606) rotate(-72) scale(-1.15 1.15)">${fist()}</g><g transform="translate(742 746) rotate(72) scale(-1.15 1.15)">${fist('#fff3df', '#fff8e8')}</g>` + star(728, 675, 84, '#fff'),
    endL: () => r(-500, -500, 2600, 2400, N2) + `<ellipse cx="1240" cy="500" rx="760" ry="620" fill="url(#opGlow)"/>` + dots(.12, -500, -500, 2600, 2400) + [[1000, 130, 30], [1500, 200, 38], [1530, 520, 22], [950, 470, 20]].map(a => star(...a)).join('') + at(960, 250, 2.7, oshi('joy')),
    endP: () => r(-500, -500, 2000, 2600, N2) + `<ellipse cx="450" cy="1050" rx="700" ry="560" fill="url(#opGlow)"/>` + dots(.12, -500, -500, 2000, 2600) + [[120, 760, 30], [790, 800, 38], [800, 1080, 22], [90, 1090, 20]].map(a => star(...a)).join('') + at(170, 790, 2.35, oshi('joy')),
  };
  // 親の手: 立直・一発・断么九・平和・ドラ1・赤1 で跳満、18000点(test/opening.js で確かめる)
  const HAND = ['Man2', 'Man3', 'Man4', 'Man6', 'Man7', 'Man8', 'Pin3', 'Pin4', 'Pin5-Dora', 'Sou4', 'Sou5', 'Sou8', 'Sou8'];

  // ---- 台本 ----
  // コマ: [場面, 横長での多角形, 縦長での多角形]。多角形は x,y を並べる。先頭が * の場面は、コマいっぱいの座標のまま描く
  // 文字: [種類, 文, 横長での位置 [x, y, 幅, 高さ, しっぽx, しっぽy], 縦長での位置]。種類は say(ふきだし) loud(叫び) think(心の声) box(語り) sfx(描き文字)
  const CARDS = [
    { panels: [['night', '796,20 1580,20 1580,880 716,880', '20,20 880,20 880,730 20,620'], ['hello', '20,20 770,20 690,880 20,880', '20,648 880,758 880,1330 20,1330']],
      text: [['box', '深夜二時。\n推しと打つ、段位戦。', [1388, 46, 166, 560], [716, 46, 140, 500]], ['say', '今日も、\nいっしょに\n勝とうね！', [500, 530, 226, 330, 440, 590], [652, 800, 212, 300, 600, 1010]]] },
    { se: 'riichi', panels: [['riichi', '1130,20 1580,20 1580,880 1070,880', '20,20 880,20 880,420 20,470'], ['think', '20,20 1104,20 1066,564 20,564', '20,498 880,448 880,960 20,910'], ['worry', '20,590 1064,590 1044,880 20,880', '20,938 880,988 880,1330 20,1330']],
      text: [['sfx', 'リーチ！', [1330, 846, 112, -6, R], [694, 150, 88, -6, R]], ['box', '親だ。', [1476, 44, 80, 180], [46, 46, 76, 170]], ['think', '9索が\n切れてる。\nなら、6索は\n通るだろ！', [40, 110, 276, 370], [36, 560, 250, 310]], ['say', '……ほんとに？', [890, 562, 124, 306, 760, 780], [716, 1000, 124, 300, 610, 1200]]] },
    { se: 'slam', panels: [['slam', '700,20 1580,20 1580,880 560,880', '20,20 880,20 880,600 20,700'], ['relief', '20,20 672,20 604,436 20,436', '468,678 880,630 880,1330 468,1330'], ['ron', '20,462 600,462 532,880 20,880', '20,730 440,682 440,1330 20,1330']],
      text: [['sfx', 'タンッ！', [1210, 800, 160, -8, Y], [580, 590, 136, -8, Y]], ['think', '通った\n……？', [36, 40, 170, 270], [694, 1112, 164, 204]], ['sfx', 'ロン。', [280, 830, 130, 0, '#fff'], [240, 1240, 118, 0, '#fff']]] },
    { se: 'lose', panels: [['*yakuL', '20,20 1580,20 1580,880 20,880', ''], ['*yakuP', '', '20,20 880,20 880,1330 20,1330']],
      text: [['sfx', '親っパネ', [600, 480, 230, -4, Y], [450, 670, 200, -4, Y]], ['sfx', '18000点', [560, 700, 170, -4, '#fff'], [450, 850, 156, -4, '#fff']], ['cap', '立直・一発・断么九・平和・ドラ1・赤1', [80, 780, 900, 70], [60, 408, 780, 68]], ['loud', 'きゃあっ！', [1370, 270, 170, 320], [64, 940, 170, 330]]] },
    { se: 'draw', panels: [['downT', '1262,20 1580,20 1580,880 1212,880', ''], ['down', '', '20,20 880,20 880,380 20,420'], ['sorry', '412,20 1236,20 1186,880 362,880', '20,448 880,408 880,990 20,950'], ['mine', '20,20 386,20 336,880 20,880', '20,978 880,1018 880,1330 20,1330']],
      text: [['sfx', '降段', [1420, 130, 92, 0, CR], [150, 140, 92, 0, CR]], ['say', 'ごめんね……\nわたしが、\n弱いからだよね', [400, 46, 252, 440, 640, 560], [36, 480, 224, 410, 300, 780]], ['think', '……ちがう。', [40, 520, 104, 330], [750, 1048, 104, 256]]] },
    { panels: [['dark', '20,20 1580,20 1580,880 20,880', '20,20 880,20 880,1330 20,1330']],
      text: [['mono', '切ったのは、\n自分だ。', [1180, 90, 260, 520], [640, 70, 220, 480]], ['mono', 'なぜ切ったのか、\n答えられない\n自分だ。', [150, 90, 330, 700], [60, 70, 280, 620]]] },
    { panels: [['study', '1010,20 1580,20 1580,880 930,880', '20,20 880,20 880,600 20,660'], ['note', '20,20 984,20 904,880 20,880', '20,688 880,628 880,1330 20,1330']],
      text: [['box', 'だから、牌理を学んだ。', [1464, 44, 92, 610], [786, 40, 78, 520]], ['box', '読みを、数えた。\n押し引きを、覚えた。', [1284, 330, 158, 520], [40, 190, 134, 440]]] },
    { se: 'win', panels: [['*vowL', '20,20 1580,20 1580,880 20,880', ''], ['*vowP', '', '20,20 880,20 880,1330 20,1330']],
      text: [['loud', 'もう二度と、\n推しを\n泣かせない！', [1286, 74, 262, 390], [48, 92, 236, 410]], ['say', 'うん。\n信じてる。', [40, 50, 180, 330, 270, 480], [40, 700, 170, 300, 260, 1060]]] },
    { panels: [['*endL', '20,20 1580,20 1580,880 20,880', ''], ['*endP', '', '20,20 880,20 880,1330 20,1330']], lead: [[80, 90, 900, 720], [50, 60, 800, 700]], text: [] },
  ];

  // ---- 組み立て ----
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const DEFS = `<svg class="opdefs" width="0" height="0" aria-hidden="true"><defs><pattern id="opDot" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="7" cy="7" r="3.4" fill="${K}"/></pattern><radialGradient id="opGlow"><stop stop-color="${Y}" stop-opacity=".6"/><stop offset="1" stop-color="${Y}" stop-opacity="0"/></radialGradient><radialGradient id="opDim"><stop stop-color="${N3}" stop-opacity=".8"/><stop offset="1" stop-color="${N3}" stop-opacity="0"/></radialGradient></defs></svg>`;
  // ふきだしの形
  function balloon(kind, [x, y, w, h, tx, ty]) {
    const cx = x + w / 2, cy = y + h / 2, a = w / 2, b = h / 2;
    if (kind === 'box') return r(x, y, w, h, CR, `stroke="${K}" stroke-width="5"`);
    if (kind === 'loud') return p('M' + seq(36, i => { const t = i / 36 * Math.PI * 2, q = i % 2 ? 1.02 : 1.2 + rnd(i + w) * .14; return `${(cx + Math.cos(t) * a * q).toFixed(1)} ${(cy + Math.sin(t) * b * q).toFixed(1)} `; }) + 'Z', '#fff', 6);
    if (kind === 'think') return r(x, y, w, h, '#0a211a', `rx="${Math.min(a, 46)}" stroke="${N5}" stroke-width="4" opacity=".93"`);
    if (kind !== 'say') return '';
    const box = `M${x} ${cy} C${x} ${y + b * .25} ${x + a * .3} ${y} ${cx} ${y} C${x + w - a * .3} ${y} ${x + w} ${y + b * .25} ${x + w} ${cy} C${x + w} ${y + h - b * .25} ${x + w - a * .3} ${y + h} ${cx} ${y + h} C${x + a * .3} ${y + h} ${x} ${y + h - b * .25} ${x} ${cy}Z`;
    const t = Math.atan2(ty - cy, tx - cx), n = [-Math.sin(t) * 26, Math.cos(t) * 26], q = [cx + Math.cos(t) * a * .6, cy + Math.sin(t) * b * .72], tail = `M${q[0] + n[0]} ${q[1] + n[1]} L${tx} ${ty} L${q[0] - n[0]} ${q[1] - n[1]}Z`;
    return p(tail, CR, 10) + p(box, CR, 5) + s(tail, CR);
  }
  function cardHtml(c, tall, o) {
    const W = tall ? 900 : 1600, H = tall ? 1350 : 900, z0 = tall ? 46 : 50;
    // 登録した名前を入れる。長い名前は、ふきだしの高さで折り返す
    const name = (t, h) => { if (!o.oshi) return t; const n = [...o.oshi], q = Math.max(4, Math.floor((h - 24) / z0)), parts = Array.from({ length: Math.ceil(n.length / q) }, (_, i) => n.slice(i * q, i * q + q).join('')).join('\n'); return t.split('推し').join(parts + (n.length > 4 && t.includes('と打つ') ? '\n' : '')); };
    const panels = c.panels.map(([k, L, P], i) => {
      const poly = tall ? P : L; if (!poly) return '';
      const n = poly.split(/[ ,]/).map(Number), xs = n.filter((_, j) => !(j % 2)), ys = n.filter((_, j) => j % 2), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, id = `opc${CARDS.indexOf(c)}-${i}`, full = k[0] === '*';
      return `<clipPath id="${id}"><polygon points="${poly}"/></clipPath><g clip-path="url(#${id})">${full ? ART[k.slice(1)]() : `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">${ART[k]()}</svg>`}</g><polygon points="${poly}" fill="none" stroke="${CR}" stroke-width="7"/>`;
    }).join('');
    let shapes = '', words = '';
    c.text.forEach(([kind, raw, L, P], i) => {
      const b = (tall ? P : L).slice(), t = name(raw, b[3] * (kind === 'loud' ? .8 : 1)), wide = kind === 'box' ? t.split('\n').length * z0 * 1.32 + 14 : 0, d = `style="--d:${.25 + i * .45}s"`;
      if (wide > b[2]) { b[0] -= wide - b[2]; b[2] = wide; } // 語りの枠は、行が増えたら左へ広げる
      if (kind === 'sfx') { const [x, y, z, rot, col] = b, dark = col !== N1 && col !== R; shapes += `<g class="t" ${d}><text class="sfx" x="${x}" y="${y}" font-size="${z}" text-anchor="middle" transform="rotate(${rot} ${x} ${y})" fill="${col}" stroke="${dark ? K : CR}" stroke-width="${z * .16}">${esc(t)}</text></g>`; return; }
      shapes += `<g class="t" ${d}>${balloon(kind, b)}</g>`;
      words += `<p class="t w-${kind}${kind === 'loud' && t.includes('\n') ? ' many' : ''}" style="--d:${.25 + i * .45}s;left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px"><span>${esc(t).replace(/\n/g, '<br>')}</span></p>`;
    });
    if (c.lead) { const b = c.lead[+tall]; words += `<div class="t oplead" style="--d:.2s;left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px"><div>${o.lead}</div></div>`; }
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${r(0, 0, W, H, '#0b211a')}${panels}${shapes}</svg>${words}`;
  }

  // ---- 上演。札を左へ抜くと、後ろの札が見える ----
  function play(o) {
    const root = document.createElement('dialog'); root.className = 'opening' + (o.still ? ' still' : ''); root.setAttribute('aria-label', 'オープニングの紙芝居');
    const COVER = `<div class="opdoor l"></div><div class="opdoor r"></div><button type="button" class="opgo"><svg viewBox="0 0 240 240" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${oshi('joy')}</svg><small>紙芝居</small><b>${esc((o.oshi || '推し') + 'と、あの夜の一打')}</b><em>はじまり、はじまり</em></button>`;
    root.innerHTML = `${DEFS}<div class="opstage"><div class="opcards"></div><div class="opcover">${COVER}</div></div><div class="opbar"><button type="button" class="opback">前の絵</button><span class="oppg" aria-live="polite"></span><button type="button" class="opskip">とばす</button><button type="button" class="opnext">次の絵</button></div>`;
    document.body.append(root);
    const q = c => root.querySelector(c), cards = q('.opcards'); let i = -1, tall = null, k = 1, busy = 0, over = false;
    const make = n => { const d = document.createElement('div'); d.className = 'opcard'; d.innerHTML = cardHtml(CARDS[n], tall, o); d.setAttribute('role', 'img'); d.setAttribute('aria-label', CARDS[n].text.map(t => t[1].replace(/\n/g, '')).join(' ') || q('.oppg').textContent); return d; };
    // 推しの名前が長いときなど、枠に入らない字は小さくする
    const trim = d => { for (const w of d.querySelectorAll('p.t,.oplead')) { const x = w.firstElementChild; let z = parseFloat(getComputedStyle(w).fontSize); while (z > 18 && (x.offsetHeight > w.clientHeight || x.offsetWidth > w.clientWidth)) w.style.fontSize = (z -= 2) + 'px'; } };
    function draw(done) { const d = make(Math.max(i, 0)); if (done) d.classList.add('all'); cards.replaceChildren(d); trim(d); return d; }
    function fit() {
      const W = innerWidth, H = innerHeight, bar = H < 480 ? 52 : 72, t = W < H * .95, was = tall, edge = Math.min(W, H) < 480 ? 9 : 20; tall = t;
      const w = t ? 900 : 1600, h = t ? 1350 : 900; k = Math.min((W - edge * 2 - 8) / w, (H - bar - edge * 2 - 8) / h);
      root.style.setProperty('--k', k); root.style.setProperty('--w', w * k + 'px'); root.style.setProperty('--h', h * k + 'px'); root.style.setProperty('--edge', edge + 'px'); root.style.setProperty('--bar', bar + 'px'); root.classList.toggle('tall', t);
      if (was !== t) draw(i >= 0);
    }
    function label() {
      const last = i === CARDS.length - 1; q('.oppg').textContent = i < 0 ? '' : `${i + 1} / ${CARDS.length}`; q('.opback').disabled = i <= 0; q('.opnext').hidden = i < 0; q('.opbar').classList.toggle('cover', i < 0);
      q('.opnext').textContent = last ? (o.end || 'タイトル画面へ') : '次の絵'; q('.opskip').hidden = last;
    }
    const sound = () => { const c = CARDS[i]; if (!c.se) return; Sound.play(c.se); if (c.se === 'riichi') Sound.say('リーチ', 1); if (c.se === 'slam') setTimeout(() => { if (!over && CARDS[i] === c) Sound.say('ロン', 1); }, o.still ? 300 : 1300); };
    function next() {
      const top = cards.lastElementChild; if (busy > Date.now()) return;
      if (i < 0) { i = 0; Sound.wake(); q('.opcover').classList.add('open'); draw(false); label(); q('.opnext').focus({ preventScroll: true }); return; }
      if (!top.classList.contains('all') && !o.still && top.dataset.t > Date.now()) { top.classList.add('all'); return; } // 出そろう前に押したら、まず全部出す
      if (i === CARDS.length - 1) return end();
      i++; const under = make(i); cards.prepend(under); trim(under); show(under);
      if (o.still) top.remove(); else { busy = Date.now() + 420; top.classList.add('out'); setTimeout(() => top.remove(), 620); }
      label(); sound();
    }
    const show = d => { d.dataset.t = Date.now() + CARDS[i].text.length * 450 + 250; };
    function prev() { if (i <= 0) return; i--; draw(true); if (!o.still) cards.lastElementChild.classList.add('in'); label(); }
    function end() { if (over) return; over = true; removeEventListener('resize', fit); root.close(); root.remove(); o.done?.(); }
    addEventListener('resize', fit); root.addEventListener('cancel', x => { x.preventDefault(); end(); });
    root.addEventListener('keydown', x => { if (x.key === 'ArrowRight') { x.preventDefault(); next(); } if (x.key === 'ArrowLeft') { x.preventDefault(); prev(); } });
    let sx = null; const stage = q('.opstage'); // 押すと次へ。横に払うと、その向きにめくる
    stage.addEventListener('pointerdown', x => { sx = x.clientX; }); stage.addEventListener('click', x => { const d = sx === null ? 0 : x.clientX - sx; sx = null; if (d > 50) prev(); else next(); });
    q('.opback').onclick = prev; q('.opnext').onclick = next; q('.opskip').onclick = end;
    fit(); root.showModal(); fit(); label(); q('.opgo').focus({ preventScroll: true });
    document.fonts?.ready.then(() => { if (!over) trim(cards.lastElementChild); });
    return { end, next, prev };
  }
  return { play, CARDS, HAND };
})();
if (typeof module !== 'undefined') module.exports = Opening;
