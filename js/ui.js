// 画面と操作。ルールは rules.js / game.js、助言は coach.js に任せる
{
  const { kind, kname } = Rules, $ = id => document.getElementById(id);
  const NAMES = ['あなた', '下家', '対面', '上家'];
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  const set = Store.settings({ length: 4, red: true, hint: 'before', phase: true, fast: false, skipCall: false, stop: true, mark: true, auto: false, persona: 'guess', bub: true, anal: true, pops: true, exam: false, sound: true, se: true, voice: true, vol: 0.7, teach: true, nag: 'big', oshi: '', fates: [], quips: [], fx: true, bark: true, dream: { n: 0, win: 0, best: 0 }, calm: { n: 0, win: 0, best: 0 }, still: false, lead: true, opened: false, span: 'game', tour: { n: 0, top: 0, best: 0 }, hide: [] });
  set.joy = { level: 'rich', wish: 'any', face: 'std', tip: true, ...set.joy }; set.joy.rec = { ...Joy.blank(), ...set.joy.rec }; // 「推しとごほうび麻雀」の設定と記録
  // 時間で消える表示のうち、設定で出さないことにしたもの。[キー, 名前, 説明]
  if (!Array.isArray(set.mates)) set.mates = Unlock.BASE.slice(); // 対局に来る相手。unlock.js
  const TOASTS = [['say', 'コーチのひとこと', '出さなくても、同じ内容が「一手」の欄に出ます'], ['lesson', '指導の卒業と復活'], ['step', '1手戻る、進むの説明'], ['call', 'ポン、チー、カン、リーチの大きな文字', '出さないときは、相手の手牌に小さな札を付けます'], ['gasp', '危険牌を通したときの相手の驚き', `${About.exam}だけ`], ['plan', '作戦ボード(だれに何をすれば勝てるか)', '出さなくても、卓の左下の札を押すと開きます'], ['tora', 'リーチをかけたあとの皮算用', '出さなくても、卓の左下の札を押すと出ます'], ['oya', '親番、連荘、親流れのひとこと'], ['join', '新しい対戦相手の登場シーン', '出さなくても、「あなたの成績」の「相手」で見られます'], ['joy', `${About.joy.title}の、配牌の知らせ`], ['mad', '長く止まっているときの、相手の催促', '「トイレ」を押している間は出ません'], ['pay', '和了したときに、点が流れる大きな矢印', '出さなくても、結果の画面に同じ動きの図が出ます'], ['yell', '和了したときの、役と「倍満！」などの読み上げ', '矢印の前に出ます。画面を押すと飛ばせます']];
  const off = k => Array.isArray(set.hide) && set.hide.includes(k);
  // 指導の要素。前の版の設定で消してあったものは、手動で消したものとして固定する
  set.dan ??= set.bub;
  if (!set.lesson) { set.lesson = Lesson.fresh(); for (const k of Lesson.KEYS) if (!set[k]) set.lesson.pin[k] = true; }
  const panel = Book($('panel')), side = Book($('side'), null, true);
  const touch = matchMedia('(pointer:coarse)').matches;
  let buttons = []; // 操作の帯に出ているボタン
  let g, skipWin = false, picking = false, sel = null, timer = 0, advice = null, lastGrade = null, shout = null, peek = false, choosing = false, looking = false;
  // Re:モードの画面にするか。Re:モードの対局、通常の対局で引き返した局、引き返す場所を選んでいるとき
  const looped = () => !!g.loop?.loops, re = () => !!g.re || looped() || choosing;
  // 対局後の見直しで、間違えた場面から打ち直しているとき。{back: 終わった対局, i: g.all の番号}。保存はしないので、閉じても終わった対局に戻る
  let drill = null;
  let atHome = Store.home(); // タイトル画面にいるか。開き直したときに、同じ画面から始める
  const saveG = x => { if (!drill) x?.joy ? Store.saveJoy(x) : Store.saveGame(x); }; // ごほうび麻雀は終わりがないので「続きから」を作らず、ほかのモードの途中の対局も消さない
  const on = k => !!g.ace || !!set[k]; // 指導の要素を出すか。Re: では、いつも全部出す
  const hint = () => g.ace ? 'before' : g.exam || g.re || g.dream || g.joy || looped() ? 'off' : set.hint; // 推し守り検定中は、指導をすべて出さない。Re: では代わりに記憶を出す
  // おしパネ(指導を受けながら、1手ずつ行き来できる対局)か。g.exam は推し守り検定、ほかは別のモードと、前の版の打ちかけの対局
  const guided = () => !g.exam && !g.re && !g.ace && !g.dream && !g.joy && !g.fate && !looped();
  const again = () => !!(g.retry || g.mat || g.ahead); // 打ち直している局。打牌を等級や判定に数えない
  const shown = () => g.joy ? set.joy.tip : hint() === 'before' && (on('mark') || peek); // おすすめを見せてよいか

  // 登録した名前があれば、文中の「推し」を置き換える。名前はこのブラウザの設定にだけ残し、AI用の文章には入れない
  const esc = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  // サブタイトル。文節の途中では改行せず、題名のもとになった文字の色を変える
  const lead = () => About.lead.split('/').map(w => `<span>${(set.oshi ? w.replace('[推し]キャラ', () => `[${esc(set.oshi)}]`) : w).replace('[', '<em>').replace(/\](?!.*\])/, '</em>')}</span>`).join('');
  const oshi = t => set.oshi ? t.split(/推しキャラ|推し/).join(esc(set.oshi)) : t;

  // ---- 対戦相手のキャラ ----
  // キャラは打ち方の個性と対になっている。個性を伏せている間と推し守り検定中は面をかぶり、対局が終わると素顔になる
  const castOf = q => ((g.persona === 'show' && !g.exam) || g.phase === 'over') && g.style?.[q] || Cast.MASKS[q - 1];
  const moodOf = q => { const w = g.phase === 'end' || g.phase === 'over' ? g.result?.wins : null; return w?.some(x => x.p === q) ? 'win' : w?.some(x => x.from === q) ? 'lose' : g.pl[q].riichi ? 'riichi' : g.pl.some((P, i) => i !== q && P.riichi) ? 'worry' : 'normal'; };
  const faceHtml = (q, note = '') => `<b class="who1">${Cast.svg(castOf(q), moodOf(q))}<span>${Cast.LIST[castOf(q)].short}<small>${NAMES[q]}${note}</small></span></b>`;
  // 局の結果に出す、和了したCPUと放銃したCPUの顔とセリフ
  const saidHtml = ps => { const qs = ps.filter(q => q); return qs.length ? `<div class="said">${qs.map(q => `<div>${faceHtml(q)}<p>「${Cast.line(castOf(q), moodOf(q))}」</p></div>`).join('')}</div>` : ''; };
  // 局の結果のいちばん上に、何の役で和了ったかを大きく出す。ドラは役ではないので小さくする
  const yakuHead = r => `<ul class="yaku">${r.yaku.map(y => `<li${/ドラ/.test(y[0]) ? ' class="dr"' : ''}>${y[0]}<small>${r.yakuman ? '役満' : y[1] + '翻'}</small></li>`).join('')}</ul>`;
  // 待ち時間なしで進んだ間の、相手の鳴きとリーチ。その席の手牌の上に小さく出し、あなたが次に切るまで残す
  let news = [], since = null; // since: 前にあなたが切ったときの、全員の捨て牌の枚数
  const newsHtml = () => g.phase === 'end' || g.phase === 'over' ? '' : [1, 2, 3].map(q => { const l = news.filter(x => x.p === q); return l.length ? `<span class="news n${q}">${l.map(x => x.text).join('<br>')}</span>` : ''; }).join('');
  function callHtml() {
    if (!shout) return newsHtml();
    const p = shout.p, m = p && moodOf(p);
    const at = q => `style="left:${[430, 690, 430, 170][q]}px;top:${[650, 400, 150, 400][q]}px"`;
    // 振り込んだときに顔を出す相手(ダ女神様)。お面の間は castOf が面を返すので出ない
    const from = g.phase === 'end' ? g.result.wins?.[0]?.from : null, spill = from && Cast.LIST[castOf(from)].spill, aside = spill ? `<span class="cutin spill c${from}" ${at(from)}>${Cast.svg(castOf(from), 'lose')}<b>${spill}</b></span>` : '';
    return aside + (p ? `<span class="cutin c${p}${m === 'win' && Cast.LIST[castOf(p)].aura ? ' aura' : ''}" ${at(p)}>${Cast.svg(castOf(p), m)}<b>${shout.text}</b>${m === 'win' || (m === 'riichi' && shout.text === 'リーチ') ? `<small>${Cast.line(castOf(p), m)}</small>` : shout.text === 'ポン' && Cast.pon(castOf(p)) ? `<small>${Cast.pon(castOf(p))}</small>` : ''}</span>` : `<span ${at(p)}>${shout.text}</span>`);
  }

  // ---- 音 ----
  const tuneSound = () => { Sound.set({ se: set.sound && set.se, voice: set.sound && set.voice, vol: set.vol }); $('mute').setAttribute('aria-pressed', set.sound); $('mute').title = set.sound ? '音を消す' : '音を出す'; };
  // 歌う打ち手は、ポンと和了で歌う。お面の間は castOf が面を返すので歌わない(正体が分かってしまうため)
  const sing = () => { if (shout?.p && Cast.pon(castOf(shout.p))) Sound.play('song', shout.p); };
  // 1手ごとの音。shout は画面に出す発声(ポン、リーチなど)
  function sounds(p, a) {
    if (g.phase === 'end') {
      const wins = g.result.wins;
      if (wins) { Sound.say(shout.text + '！', shout.p); Sound.play(wins.some(w => w.p === 0) ? 'win' : wins[0].from === 0 ? 'lose' : 'draw'); sing(); if (shout.p && Cast.LIST[castOf(shout.p)].aura) Sound.play('aura', shout.p); if (wins[0].from && Cast.LIST[castOf(wins[0].from)].spill) Sound.play('spill', wins[0].from); }
      else { if (a.t === 'discard') Sound.play('tile', p); Sound.play('draw'); Sound.say('流局', 0); }
      return;
    }
    if (shout) { Sound.play(a.t === 'riichi' ? 'riichi' : 'call', shout.p); if (shout.text === 'ポン') sing(); Sound.say(shout.text + '！', shout.p); }
    else if (a.t === 'discard') Sound.play('tile', p);
  }

  // ---- 牌 ----
  const FILE = k => k < 27 ? ['Man', 'Pin', 'Sou'][Rules.suit(k)] + (k % 9 + 1) : ['Ton', 'Nan', 'Shaa', 'Pei', 'Haku', 'Hatsu', 'Chun'][k - 27];
  const face = id => `<img src="tiles/${FILE(kind(id))}${Game.isRed(g, id) ? '-Dora' : ''}.svg" alt="${Game.isRed(g, id) ? '赤' : ''}${kname(kind(id))}" decoding="sync">`;
  const isDora = id => Game.isRed(g, id) || Game.indicators(g).some(i => Rules.doraOf(kind(i)) === kind(id));
  const tile = (id, x, y, cls = '', w = '') => `<span class="tile ${cls}" style="left:${x}px;top:${y}px${w && ';--w:' + w + 'px'}">${id === null ? '' : face(id)}</span>`;
  const mini = id => `<span class="mini"><span class="tile">${face(id)}</span></span>`;
  const plain = k => k * 4 + 1; // 赤ではない代表の牌
  // 変わった子要素だけ差し替える(牌の画像がちらつかないように)
  function patch(el, list) {
    list.forEach((h, i) => {
      const c = el.children[i];
      if (c && c._h === h) return;
      const t = document.createElement('template'); t.innerHTML = h;
      const n = t.content.firstElementChild; n._h = h;
      c ? c.replaceWith(n) : el.append(n);
    });
    while (el.children.length > list.length) el.lastChild.remove();
  }

  // 副露。鳴いた相手の位置の牌を横に向ける。戻り値は [html, 幅]
  function meldHtml(m, p, x0, y, w) {
    const h = w * 1.36, out = []; let x = x0;
    const put = (id, side, back) => {
      if (side) { out.push(tile(id, x + (h - w) / 2, y + (h - w) / 2, 'side', w)); const at = x; x += h; return at; }
      out.push(tile(back ? null : id, x, y, back ? 'back' : '', w)); x += w;
    };
    if (m.type === 'ankan') m.tiles.forEach((id, i) => put(id, false, i === 0 || i === 3));
    else {
      const rest = m.tiles.filter(i => i !== m.called && i !== m.added), rel = (m.from - p + 4) % 4; // 3=上家 2=対面 1=下家
      const at = rel === 3 ? 0 : rel === 2 ? 1 : rest.length;
      rest.splice(at, 0, m.called);
      for (const id of rest) { const sx = put(id, id === m.called); if (id === m.called && m.added !== undefined) out.push(tile(m.added, sx + (h - w) / 2, y + (h - w) / 2 - w, 'side', w)); }
    }
    return [out, x - x0];
  }

  function seatHtml(p) {
    const P = g.pl[p], out = [], w = 40, h = 54.4;
    if (P.riichi && g.riichiPending !== p) out.push('<span class="stick"></span>');
    const xs = [280, 280, 280], over = P.river.length - 12, tight = over > 6 ? 205 / (over - 1) : 41; // 3段目が6枚を超えたら、少しずつ重ねて吹き出しにかからないようにする
    P.river.forEach((d, i) => {
      const r = Math.min(2, Math.floor(i / 6)), y = 526 + r * 58, last = g.react ? g.react.id === d.id : i === P.river.length - 1 && g.lastFrom === p && !d.called;
      const cls = (d.tsumogiri ? 'giri ' : '') + (d.called ? 'called ' : '') + (last ? 'last ' : p && turbo() && !d.called && i >= (since ? since[p] : g.pl[0].river.length ? 99 : 0) ? 'new ' : '') + (isDora(d.id) ? 'dora ' : '');
      if (d.riichi) { out.push(tile(d.id, xs[r] + (h - w) / 2, y, cls + 'side', w)); xs[r] += r === 2 ? tight + h - w : h + 1; }
      else { out.push(tile(d.id, xs[r], y, cls, w)); xs[r] += r === 2 ? tight : w + 1; }
    });
    if (p) {
      const res = g.phase === 'end' && g.result, open = (looped() && Memory.knows(g.loop, p).hand) || res && (res.wins?.some(x => x.p === p) || res.tenpai?.includes(p));
      const drew = g.phase === 'discard' && g.turn === p && g.drawn !== null;
      P.hand.forEach((id, i) => {
        const x = 130 + i * 30 + (drew && i === P.hand.length - 1 ? 10 : 0);
        out.push(open ? tile(id, x, 742, '', 30) : tile(null, x, 742, 'back', 30));
      });
      // 上家の鳴いた牌は、言い切りの帯の上に出るところまで寄せる
      const end = 180 + P.hand.length * 30, wide = P.melds.reduce((a, m) => a + meldHtml(m, p, 0, 0, 30)[1] + 8, 0);
      let x = p === 3 ? Math.min(770, Math.max(640, end + wide)) : 770;
      for (const m of P.melds) { const wd = meldHtml(m, p, 0, 0, 30)[1]; x -= wd; out.push(...meldHtml(m, p, x, 742, 30)[0]); x -= 8; }
    }
    return out;
  }

  function centerHtml() {
    const on = p => g.phase === 'discard' ? g.turn === p : g.phase === 'react' && g.react.from === p;
    const out = [0, 1, 2, 3].map(p => `<div class="pt ${on(p) ? 'on' : ''}${p === Game.dealer(g) ? ' od' : ''}" style="transform:rotate(${-90 * p}deg)"><b><i class="${p === Game.dealer(g) ? 'oya' : ''}">${Rules.HONORS[Game.seatWind(g, p)]}</i>${g.scores[p]}</b>${p === Game.dealer(g) ? '<u class="oyam">親</u>' : ''}</div>`);
    const ind = Game.indicators(g);
    out.push(`<div class="mid"><strong>${Game.roundName(g)}</strong><span>${g.honba}本場 供託${g.sticks}</span><span>残り ${Game.left(g)}枚</span><div class="doras" role="img" aria-label="ドラ表示牌">${[0, 1, 2, 3, 4].map(i => ind[i] !== undefined ? tile(ind[i], i * 29, 2, '', 28) : tile(null, i * 29, 2, 'back', 28)).join('')}</div></div>`);
    return out;
  }

  function myActs() { return Game.actions(g, 0).filter(a => !(skipWin && (a.t === 'ron' || a.t === 'tsumo')) && !(set.skipCall && ['pon', 'chi', 'minkan'].includes(a.t))); }

  // ---- 吹き出しと、危ない牌の印 ----
  const inHand = () => !!g.started && g.phase !== 'end' && g.phase !== 'over', playing = () => hint() !== 'off' && inHand();
  const SHORT = y => y.name.replace('染め手(', '染め手 ').replace('子)', '').replace('断么九', 'タンヤオ');
  function bubHtml(q) {
    const P = g.pl[q], s = Read.progress(g, q), ys = Read.yaku(g, q, believed(q)).filter(y => y.pct >= 15).slice(0, 2), dora = Read.openHan(g, q).dora;
    const om = Read.omen(g, q);
    const state = om ? 'あがりの予感' : s.riichi ? 'リーチ' : !P.river.length && !s.n ? '様子見' : s.ten >= 5 ? `テンパイ ${Math.round(s.ten)}%` : `あと1手 ${s.near}%`;
    const more = [...ys.map(y => `${SHORT(y)}${y.pct >= 100 ? '' : ` ${y.pct}%`}`), ...(dora ? [`ドラ${dora}枚`] : [])];
    if (s.riichi && more.length < 2) { const l = Read.waits(g, 0, q).lines, n = [0, 1, 2].map(c => l.filter(k => Rules.suit(k) === c).length); more.push(`筋 ${n.map((x, c) => '萬筒索'[c] + x).join(' ')}`); }
    if (!more.length) more.push(s.n ? '役は不明' : '門前');
    if (s.run && !s.riichi) more.push('ツモ切り続き');
    if (om) more.unshift(`${om.name} ${om.v}%`);
    return `<button type="button" data-q="${q}" class="bub b${q} ${om ? 'omen ' : ''}${s.riichi || s.ten >= 60 ? 'hot' : s.ten >= 25 ? 'mid2' : ''}" aria-label="${NAMES[q]}の手を読む。${state}、${more.join('、')}">${faceHtml(q, q === Game.dealer(g) ? ' <em class="odc">親</em>' : '')}<strong>${state}</strong><i><u style="width:${om ? om.v : s.riichi ? 100 : s.ten}%"></u></i>${more.slice(0, 3).map(m => `<span>${m}</span>`).join('')}</button>`;
  }
  // 予感の説明。数字の出どころと、どう備えるか
  function omenHtml() {
    if (hint() === 'off' || !inHand() || !on('bub')) return '';
    return [1, 2, 3].map(q => [q, Read.omen(g, q)]).filter(x => x[1]).map(([q, o]) => `<p class="tl om"><b>${NAMES[q]}にあがりの予感</b> ツモ切り${o.run}回のあと、手の中から${kname(o.k)}を切った。手が動いた合図だ。${o.name}の見込みは約${o.v}%で、ふだんの手出し(約${o.base}%)より高い。${o.n ? '鳴いた色と役に合う牌を、軽く切るな。' : 'リーチに備えて、安全な牌を1枚残せ。'}</p>`).join('');
  }
  // 「一手」の欄に添える1行。横向きのスマホでは1ページに収まらないので、吹き出しと「相手」の欄だけに出す
  function omenLine() {
    if (slim() || !on('bub')) return '';
    const o = [1, 2, 3].map(q => Read.omen(g, q)).filter(Boolean).sort((a, b) => b.v - a.v)[0];
    return o ? `<p class="tl om"><b>${NAMES[o.q]}にあがりの予感</b> ツモ切り${o.run}回のあとに手出し。${o.name}${o.v}%(ふだんの手出しは${o.base}%)</p>` : '';
  }
  // 予感が出た最初の1回だけ、小さく声で知らせる
  let omened = '';
  function feel(p) {
    if (!p || !guided() || !playing() || !on('bub') || rush() || riding() || !Read.omen(g, p)) return;
    const key = [g.started, g.hand, g.honba, p].join(); if (omened.includes(`<${key}>`)) return; omened += `<${key}>`;
    Sound.say(`${NAMES[p]}に、あがりの予感。`, 0, 0.7, true);
  }
  let risk = null; // 牌の種類 → 放銃率。描画のたびに作り直す
  const dirt = v => v >= Nag.RED ? 'sus2' : v >= 4 ? 'sus1' : '';
  function tip(id) {
    if (dreamOn()) return dreamTip(id);
    if (!risk || !on('dan')) return '';
    const r = risk(kind(id)), a = r.by[0], who = r.by.filter(x => x.v >= 1).map(x => NAMES[x.q]).join('と');
    return !a ? `${kname(kind(id))}: まだ誰も攻めていません` : r.v < 1 ? `${kname(kind(id))}: まず当たりません` : `${kname(kind(id))}: ${who}に当たる見込み 約${r.v.toFixed(0)}%(${a.why})`;
  }
  // 卓の上の半透明の説明。牌を指しているときは「それを切るとどうなるか」、ふだんはコーチの意見
  let hov = null;
  const myTurn = () => g.phase === 'discard' && g.turn === 0 && !g.pl[0].riichi && !!advice?.list;
  function cutHtml(id) {
    const o = advice.list.find(x => x.k === kind(id)); if (!o) return '';
    const live = o.uke.filter(u => u.n), li = [], back = o.sh > advice.now, du = dutyNow()?.of.get(id);
    if (du) li.push(['役目', `<b>${du.title}</b>。${du.text}`]);
    if (o.sh === 0) li.push(['待ち', `${live.map(u => mini(plain(u.k))).join('') || 'なし'} ${o.total}枚${o.noYaku ? '。<em>役がなく和了れません</em>' : o.furiten ? '。<em>フリテン(ツモのみ)</em>' : o.points ? `。ロンで平均${o.points}点` : ''}`]);
    else li.push(['進む牌', `${live.length}種${o.total}枚 <small>${live.slice(0, 9).map(u => kname(u.k)).join(' ')}${live.length > 9 ? ' ほか' : ''}</small>`]);
    if (o.win !== undefined && o.sh <= 1) li.push(['和了率', `約${Math.round(o.win * 100)}%`]);
    const r = risk(o.k), who = r.by.filter(x => x.v >= 1).map(x => NAMES[x.q]).join('と');
    li.push(['放銃', !r.by.length ? 'まだ誰も攻めていません' : r.v < 1 ? `ほぼなし(${r.by[0].why})` : `<b class="${r.v >= 8 ? 'pr' : r.v >= 4 ? 'pw' : ''}">約${r.v.toFixed(0)}%</b> ${who}(${r.by[0].why})`]);
    if (aceOn()) { const e = look(id); if (e) li.push(['点数', !e.high ? '<em>役がなく和了れません</em>' : e.low.pt === e.high.pt ? `${e.high.pt}点` : `安め ${e.low.pt}点、高め <b class="plus">${e.high.pt}点</b>`]); }
    const ways = advice.aims || [], far = ways.filter(w => !((o.routes?.find(a => a.key === w.key)?.sh ?? 99) <= w.sh)), dora = Game.isRed(g, id) || o.dora;
    if (ways.length) li.push(['役', `${far.length ? far.map(w => w.label).join('、') + 'が遠のく' : `${ways.map(w => w.label).join('、')}は残る`}${dora ? '。<em>ドラを手放す</em>' : ''}`]);
    else if (dora) li.push(['打点', '<em>ドラを手放す</em>']);
    const v = shown() ? Bark.grade(g, advice, id, picking) : null;
    return `<div class="pop cut"><h4>${mini(id)}を切ると ${Coach.shName(o.sh)}${back ? '<em>(後退)</em>' : ''}</h4><dl>${li.map(x => `<dt>${x[0]}</dt><dd>${x[1]}</dd>`).join('')}</dl>${v ? `<p class="${v.rank}">${v.rank === 'best' ? 'コーチのおすすめです。' : ''}${v.text.replace(/でした。$/, 'です。').replace(/ました。$/, 'ます。')}</p>` : ''}</div>`;
  }
  // 指導の声。結論をひとことで大きく、理由の数字をその下に短く
  const order = () => shown() && !picking && (advice || g.pl[0].riichi) ? Bark.line(g, advice) : null;
  const orderHtml = (o, pic = '') => `<div class="pop op bark">${pic}<p><b>${o.text}</b><small>${o.why}</small></p></div>`;
  let said = ''; // 同じ局で同じことを、声では繰り返さない
  function bark() {
    const o = set.bark && playing() && order(), key = o && [g.hand, g.honba, g.retry || 0, o.key].join(); if (!o || key === said) return;
    said = key; Sound.say(o.text.replace(/！/g, '。'), 0, 1, true);
  }
  function popHtml(acts) {
    if (!playing() || !on('pops')) return '';
    if (board.open && (hov ?? sel) === null) return ''; // 作戦ボードを読んでいる間は、ひとことを重ねない
    const o = order();
    if (myTurn()) {
      const id = hov ?? sel;
      if (id !== null && g.pl[0].hand.includes(id)) return cutHtml(id);
      if (o) return orderHtml(o, acts.some(a => a.t === 'tsumo') ? '' : mini(advice.best.id));
      return shown() && !acts.some(a => a.t === 'tsumo') ? `<div class="pop op"><p>${mini(advice.best.id)}${Bark.explain(g, advice)}</p></div>` : '';
    }
    if (g.phase === 'react' && acts.length > 1 && advice?.a) return o ? orderHtml(o) : shown() ? `<div class="pop op"><p><b>${advice.a.t === 'pass' ? '見送り' : LABEL[advice.a.t]}</b> ${advice.why}</p></div>` : '';
    if (o) return orderHtml(o); // リーチ中の暗槓
    return lastGrade?.rank === 'miss' && !g.pl[0].riichi ? `<div class="pop op"><p>前の打牌: ${lastGrade.text}</p></div>` : '';
  }
  let told = '', turnTo = ''; // リーチの読み方を、もう出した相手
  // 狙う役。先頭が本命。自分の番に計算し、ほかの人の番のあいだは前の内容を残す
  let kept = null;
  function aims() {
    const at = [g.hand, g.honba, g.retry || 0, g.pl[0].melds.length].join();
    if (advice?.aims) kept = { at, list: advice.aims };
    return kept?.at === at ? kept.list : Route.aims(Route.routes(Route.scene(g, 0), g.pl[0].hand, g.pl[0].melds));
  }
  // 配牌からの狙いの流れ
  function pathHtml() {
    const l = g.path?.at === g.hand + '.' + g.honba ? g.path.list : []; if (!l.length) return '';
    return `<h3>狙いの流れ</h3><ol class="path">${l.slice(-4).map(x => `<li><small>${x.turn === 1 ? '配牌' : x.turn + '巡目'}</small> ${x.key ? `<b>${x.name}</b><small>${x.turn > 1 && x.drawn !== undefined ? kname(x.drawn) + 'を引いて' : ''}${x.sh ? `あと${x.sh}手` : 'テンパイ'}、約${x.pt}点</small>` : '<b>役なし</b><small>役を作り直す</small>'}</li>`).join('')}</ol>`;
  }
  // 狙う役と点数の札。局のあいだ出し続ける
  function goalHtml() {
    if (g.dream) return dreamGoal(); if (g.joy) return joyGoal();
    if (!guided() || !playing() || !on('anal')) return aceGoal(); // 推し守り検定では、点数だけを出す
    const P = g.pl[0], ys = aims(), names = P.riichi ? ['リーチ'] : ys.slice(0, 2).map(y => y.label.replace(/\((.)\)$/, ' $1')), t = Edge.goal(g), e = lookNow(), n = x => x.pt.toLocaleString('ja-JP');
    if (t.to) return `<div class="goal to"><b class="gl">あなたの狙い</b><strong>${names.length ? names.join('・') : 'まず手を進める'}</strong>${needHtml(t, e)}<span>${!e ? '' : !e.high ? '今の手 役なし' : `今の手 ${e.high.pt === e.low.pt ? n(e.high) : `${n(e.low)}〜${n(e.high)}`}`}</span></div>`;
    return `<div class="goal"><b>あなたの狙い</b><strong>${names.length ? names.join('<br>') : 'まず手を進める'}</strong><span>${t.row ? `${t.row.rank}位まで` : needName(t)} <u>${t.row ? yen(t.row.diff) : needText(t)}</u></span>${!e?.high ? `<span>${e ? '今の手 役なし' : '点数は計算できません'}</span>` : e.high.pt === e.low.pt ? `<span>今の手 ${n(e.high)}</span>` : `<span>高め ${n(e.high)}</span><span>安め ${n(e.low)}</span>`}</div>`;
  }
  // 卓の上の文は捨て牌にかかることがあるので、数秒で消す。同じ場面では出し直さず、結論はコーチの欄に残す
  const STAY = 5000, CALL = 2500, FADE = 300;
  let popKey = '', faded = '', popTimer = 0;
  const quiet = () => popKey !== '' && faded === popKey;
  function fading(h) {
    if (!h.includes('pop op')) return h;
    const key = [g.started, g.hand, g.honba, g.retry || 0, g.acts?.length, h].join();
    if (off('say')) { clearTimeout(popTimer); popKey = faded = key; return ''; }
    if (key !== popKey) {
      popKey = key; clearTimeout(popTimer);
      popTimer = setTimeout(() => {
        if (key !== popKey) return; $('pop').querySelector('.op')?.classList.add('bye');
        popTimer = setTimeout(() => { if (key !== popKey) return; faded = key; redraw(); }, FADE);
      }, STAY + (shout ? CALL + FADE : 0)); // リーチなどの大きな札の間は隠れているので、そのぶん長く出す
    }
    return quiet() ? '' : h;
  }
  const redraw = () => { drawPop(); raise(); drawAdvice(myActs()); squeeze(); panel.sync(); };
  // 時間で消える表示を、待たずに消す。何か消したら true
  function sweep() {
    const some = q => !!document.querySelector(q), had = some('#notice p,#pop .op,#call span:not(.news),.gasp,#fx>*,#ops .board'); if (!had) return false;
    $('notice').innerHTML = ''; Fx.clear(); if (g.phase !== 'end') { shout = null; $('call').innerHTML = newsHtml(); }
    if (some('.gasp')) { gasp = talk = null; drawBubs(); }
    if (some('#ops .board')) shutPlan(); // 待たせていたひとことも、続けて消す(結論は「一手」の欄に残る)
    if (some('#pop .op')) { clearTimeout(popTimer); faded = popKey; redraw(); }
    return true;
  }
  // 発声(リーチ、ポンなど)も、あなたが考えている間に残り続けないように消す。和了の発声は結果の画面まで残す
  function hush() {
    $('call').classList.remove('bye'); const s = shout; if (!s || g.phase === 'end' || s.timer || stay) return;
    s.timer = setTimeout(() => { if (shout !== s) return; $('call').classList.add('bye'); setTimeout(() => { if (shout === s) { shout = null; $('call').innerHTML = ''; } }, FADE); }, CALL);
  }
  // ---- 作戦ボード: だれを相手に、何をすれば勝てるか。目指す完成形と、和了ったあとの順位。大きく出して、数秒で1行に縮む ----
  const board = { key: '', open: false, turn: -9, hand: '' }, BOARD = 7000; let boardTimer = 0;
  const plans = new Map();
  const planOn = () => (guided() || g.exam) && inHand();
  // おすすめを切ったあとの手で、目指す形を1つ選ぶ。おすすめを伏せている間は出さない
  function planNow() {
    if (!guided() || !shown()) return null;
    const P = g.pl[0], cut = g.phase === 'discard' && g.turn === 0 ? P.riichi || !advice?.best ? g.drawn : advice.best.id : null, ids = P.hand.filter(i => i !== cut); if (ids.length % 3 !== 1) return null;
    const aim = P.riichi ? null : aims()[0] || null, key = [g.started, g.hand, g.honba, g.sticks, g.doraN, P.riichi, aim?.key, g.pl.map(p => p.river.length + '.' + p.melds.length), ids].join();
    if (!plans.has(key)) { if (plans.size > 20) plans.clear(); plans.set(key, Edge.plan(g, ids, aim)); }
    return plans.get(key);
  }
  // 手牌の1枚ずつの役目。自分の番に決め、ほかの人の番のあいだは、手が変わらないかぎり同じ内容を残す
  let duty = null;
  function dutyNow() {
    if (!guided() || !shown() || !inHand() || picking || g.pl[0].riichi) return null;
    const P = g.pl[0], mine = g.phase === 'discard' && g.turn === 0, at = [g.started, g.hand, g.honba, g.retry || 0, P.melds.length].join();
    if (mine ? !advice?.list : duty?.at === at && duty.left === P.hand.join()) return mine ? null : duty;
    const cut = mine ? advice.best.id : null, left = P.hand.filter(i => i !== cut).join(), key = [at, cut, left, g.pl.map(p => p.river.length)].join(); if (duty?.key === key) return duty;
    const fold = mine && stance() === 'fold', plan = fold ? null : planNow(), aim = aims()[0] || null, o = mine && advice.best;
    return duty = { key, at, left, fold, ...(plan ? Role.read(g, { cut, plan, aim, risk, uke: o && o.sh === 0 ? o.uke.map(u => u.k) : null }) : { of: new Map(), groups: [] }) };
  }
  // 役目の欄。手放す牌、待っている組、残す組の順に並べる
  function dutyHtml() {
    const d = dutyNow(); if (!d) return '';
    if (d.fold) return '<h2>牌の役目</h2><p>いまは降りる場面です。形や役より、放銃しない牌から切ります。</p>';
    if (!d.groups.length) return '';
    const row = x => `<li class="r-${x.key}"><span class="ts">${x.ids.map(mini).join('')}</span><b>${x.title}</b>${slim() ? '' : `<small>${x.text}</small>`}</li>`, part = (h, ks) => { const l = d.groups.filter(x => ks.includes(x.key)); return l.length ? `<h3>${h}</h3><ul class="duty${slim() ? ' two' : ''}">${l.map(row).join('')}</ul>` : ''; };
    return part('手放す牌', ['cut', 'soon', 'late']) + part('来るのを待っている牌', ['wait', 'seed']) + part('崩さない牌', ['set', 'head']) + part('守りに残す牌', ['keep']);
  }
  // どう和了れば届くか。ok は、その和了り方で足りるか
  function howText(p, to) {
    const w = NAMES[to.q], o = p.ok; if (!o) return '';
    if (o.other && o.tsumo) return 'ツモでもロンでも届く';
    if (to.kind === 'reach') return o.other ? 'ロンで届く' : o.tsumo ? 'ツモで届く' : '';
    if (o.other) return 'だれからのロンでも届く';
    return o.tsumo && o.direct ? `ツモるか、${w}からロンしろ` : o.tsumo ? 'ツモで決めろ' : o.direct ? `${w}からロンしろ` : '';
  }
  function planHtml() {
    const t = Edge.goal(g), to = t.to, p = planNow(), d = guided() ? Edge.deal(g, to) : null, fold = guided() && shown() && stance() === 'fold', who = to && to.q ? NAMES[to.q] : '';
    const two = !to ? ['先に和了って', '抜け出せ'] : to.kind === 'up' ? [`${who}を抜けば`, `${to.rank}位`] : to.kind === 'top' ? [`${who}から`, '逃げ切れ'] : ['30,000点に', '乗せれば1位'], head = two.join(to ? '' : '、');
    const gap = !to ? 'まだ点差はない' : to.kind === 'reach' ? `あと${yen(to.gap)}` : to.gap ? `${to.kind === 'top' ? 'リード' : '差は'}${yen(to.gap)}` : '同点';
    const how = fold ? 'いまは引け。振り込んだら遠のく' : p && to && to.kind !== 'top' ? howText(p, to) || (t.last ? 'この形では足りない。手を高くしろ' : 'この局で差を詰めろ') : to?.kind === 'top' ? '安くても和了れば、逃げ切りに近づく' : !to && p ? '和了ればトップに立つ' : '';
    const v = r => !r ? '役満でも不足' : r.text.replace(/\d+/g, n => num(+n)), cell = (n, r, c, ok) => `<li class="${ok === undefined ? '' : ok ? 'yes' : 'no'}"><small>${n}</small>${v(r)}</li>`, o = p?.ok || {};
    const ways = !to ? '' : to.kind === 'top' ? `<ul>${cell(`${who}に振ると抜かれる点`, to.direct)}${cell(`${who}のツモで抜かれる点`, to.tsumo)}</ul>` : to.kind === 'reach' ? `<ul>${cell('ツモなら', to.tsumo, '', o.tsumo)}${cell('ロンなら', to.other, '', o.other)}</ul>` : `<ul>${cell(`${who}からロン`, to.direct, '', o.direct)}${cell('ツモ', to.tsumo, '', o.tsumo)}${cell('ほかの人からロン', to.other, '', o.other)}</ul>`;
    const lead = !to ? gap : to.kind === 'reach' ? `30,000点まで、${gap}` : !to.gap ? `${who}と同点` : to.kind === 'top' ? `${who}に${yen(to.gap)}のリード` : `${to.rank}位の${who}まで、あと${yen(to.gap)}`;
    return { head, two, gap, lead, how, ways, d, p: fold ? null : p, face: to?.q || 0, fold };
  }
  // 和了ったあとの点と順位。ロンは、点を減らす相手を決めずに見る
  function resultHtml(p) {
    const e = p.end, now = Game.ranking(g).indexOf(0) + 1, even = g.scores.every(v => v === g.scores[0]), q = p.to?.kind === 'up' ? p.to.q : 0, ts = p.ok && !p.ok.other && p.ok.tsumo, dir = p.ok && !p.ok.other && !ts && p.ok.direct;
    const add = (ts ? e.tsumo.total : e.pt) + g.honba * 300 + g.sticks * 1000, rank = Edge.after(g, ts ? e.tsumo : e.pt, ts ? 'tsumo' : dir ? q : 'other');
    return `<p class="res"><b>${yakuOf(e)}</b><span>${ts ? 'ツモ' : dir ? `${NAMES[q]}からロン` : 'ロン'} <em>${yen(ts ? e.tsumo.total : e.pt)}</em></span><span>${num(g.scores[0])}→<em>${num(g.scores[0] + add)}</em></span><strong>${even ? `${rank}位に立つ` : now === rank ? `${now}位のまま` : `${now}位→${rank}位`}</strong></p>`;
  }
  function boardHtml() {
    // 合言葉(「逃げ切れ」など)は、縮んだあとに枠なしの大きな文字で出る。同じ言葉が2度出ないよう、枠の中には点差だけを書く
    const solo = !guided() || g.pl[0].riichi || off('plan') || planHtml().fold;
    const x = planHtml(), p = x.p, need = new Set(p?.need), names = p && [...new Set(p.need.map(kind))].map(k => { const n = p.need.filter(i => kind(i) === k).length; return kname(k) + (n > 1 ? `${n}枚` : ''); }).join('・'), melds = g.pl[0].melds;
    return `<div class="board" role="status"><div class="bh">${x.face ? Cast.svg(castOf(x.face), moodOf(x.face)) : ''}<h3>${solo ? `${x.head}<small>${x.gap}</small>` : x.lead}</h3></div>${x.how ? `<p class="how">${x.how}</p>` : ''}${x.ways}${x.d ? `<p class="deal"><b>${x.d.title}</b><span>${x.d.text}</span></p>` : ''}${p ? `<div class="form"><h4>目指す形<small>あと${p.need.length}枚: ${names}</small></h4><div class="tl14">${p.tiles.map(i => `<span class="${need.has(i) ? 'nd' : ''}">${mini(i)}</span>`).join('')}${melds.map(m => `<span class="ml">${m.tiles.map(mini).join('')}</span>`).join('')}</div>${resultHtml(p)}</div>` : ''}</div>`;
  }
  // 縮んだあとの合言葉。枠を付けず、捨て牌の上に透かして重ねる。枠つきの札にかからない大きさのまま、出た直後だけ濃くする
  let lined = '', lineAt = 0; // 同じ局で同じ合言葉を、何度も光らせない
  function lineHtml() {
    const x = planHtml(); if (x.fold) return '';
    const now = [g.started, g.hand, g.honba, x.two].join(), fresh = (now !== lined && (lined = now, lineAt = Date.now()), Date.now() - lineAt < 2300);
    return `<div class="pline${fresh ? ' new' : ''}" style="--n:${x.two[1].length}"><span>${x.two[0]}</span><b>${x.two[1]}</b></div>`;
  }
  function drawPlan() {
    const el = $('ops'); if (tora && toraOn() && !myActs().some(a => a.t === 'ron' || a.t === 'tsumo')) { const h = toraHtml(); if (el._h !== h || !el.innerHTML) el.innerHTML = el._h = h; $('stage').classList.add('planning'); return; }
    tora = false; if (!planOn() || off('plan') && !board.open) { el.innerHTML = ''; return; }
    if (board.open && board.hand !== [g.started, g.hand, g.honba, g.retry || 0].join()) board.open = false;
    const h = board.open ? boardHtml() : guided() && !g.pl[0].riichi ? lineHtml() : ''; if (el._h !== h || !el.innerHTML) el.innerHTML = el._h = h;
    $('stage').classList.toggle('planning', board.open);
  }
  function openPlan() {
    board.open = true; board.hand = [g.started, g.hand, g.honba, g.retry || 0].join(); clearTimeout(boardTimer);
    boardTimer = setTimeout(() => { $('ops').querySelector('.board')?.classList.add('bye'); boardTimer = setTimeout(shutPlan, FADE); }, BOARD);
  }
  // 縮める。待たせていたコーチのひとことは、このあとに出る
  function shutPlan() { clearTimeout(boardTimer); board.open = tora = false; drawPlan(); redraw(); if (held1) { const l = held1; held1 = null; notify(...l); } }
  // ---- 皮算用: リーチをかけたら、和了ると何点かを並べる。しばらくで消え、左下の札を押すとまた出る ----
  let tora = false; const TORA = 9000;
  const toraOn = () => inHand() && !!g.pl[0].riichi && !g.dream;
  const ptText = (s, tsumo) => !s ? '役なし' : tsumo ? s.fromDealer ? `${num(s.fromChild)}・${num(s.fromDealer)}` : `${num(s.fromChild)}オール` : num(s.total);
  const hanText = s => !s ? '' : s.yakuman ? s.limit : `${s.han}翻${s.limit ? ` ${s.limit}` : ` ${s.fu}符`}`;
  function toraHtml(small) {
    const t = Tora.read(g); if (!t) return ''; const tiles = x => x.ks.slice(0, 5).map(k => mini(plain(k))).join('') + (x.ks.length > 5 ? `<small>ほか${x.ks.length - 5}種</small>` : ''), rows = t.rows.slice(0, small ? 3 : 4);
    const list = `<table class="tora"><tr><th>待ち</th><th>ロン</th><th>ツモ</th></tr>${rows.map(x => `<tr><td>${tiles(x)}<small>残り${x.n}枚</small></td><td>${t.furiten ? '<small>フリテンで不可</small>' : `<b>${ptText(x.ron)}</b><small>${hanText(x.ron)}</small>`}</td><td><b>${ptText(x.tsumo, true)}</b><small>${hanText(x.tsumo)}</small></td></tr>`).join('')}</table>`;
    const steps = t.steps.length > 1 ? `<ol class="rise">${t.steps.map(x => `<li${x.limit ? ' class="lim"' : ''}><small>${x.add ? `あと${x.add}翻` : 'いま'}</small><b>${x.limit || `${x.han}翻`}</b><em>${num(x.total)}</em></li>`).join('')}</ol>` : '';
    const luck = t.best.tsumo.yakuman ? t.best.ron && !t.best.ron.yakuman ? '<p>ツモなら役満です。ロンのときは、一発と裏ドラで翻が増えます。</p>' : '<p>役満です。一発や裏ドラが付いても、点は変わりません。</p>' : `<p>一発、ツモ、裏ドラ1枚で、それぞれ1翻増えます。裏ドラが乗る見込みは約${Math.round(t.ura * 100)}%。</p>`;
    if (small) return `<h2>皮算用</h2>${list}${steps}${luck}`;
    const now = Game.ranking(g).indexOf(0) + 1, to = Edge.after(g, t.best.tsumo, 'tsumo');
    return `<div class="board torab" role="status"><h3>皮算用<small>${g.joy ? '和了ったら、この点' : `ツモなら${now === to ? `${now}位のまま` : `${now}位→${to}位`}`}</small></h3>${list}${steps}${luck}</div>`;
  }
  // リーチのあとは一瞬で局が進むので、読む間だけ止める。右下の秒数が尽きるか、どこかを押すと続きへ進む
  let toraDue = false;
  function openTora() {
    toraDue = false; clearTimeout(boardTimer); board.open = false; if (!Tora.read(g)) return false;
    tora = true; $('notice').innerHTML = ''; stayOn(TORA, () => { shutPlan(); tick(); }); render(); return true;
  }
  // 局の最初と、相手、親番、狙いの役が変わったときと、テンパイしたときに、自分で開く。続けて出ないよう、3巡はあける
  function autoPlan() {
    if ($('notice').innerHTML) return; // 知らせが出ている間は開かず、消えてからの番に開く
    if (off('plan') || !planOn() || !myTurn() || g.pl[0].riichi || turbo() || !advice && !g.exam || (guided() && stance()) || myActs().some(a => ['tsumo', 'ankan', 'kakan'].includes(a.t))) return; // 攻められている間と、和了やカンを選ぶ場面では、コーチのひとことを先に見せる
    const at = [g.started, g.hand, g.honba, g.retry || 0].join(), n = g.pl[0].river.length, first = at !== board.at, p = first || g.exam ? null : planNow();
    const key = g.exam ? at : [at, p?.sh === 0, aims()[0]?.key].join(), ready = !g.exam && p?.sh === 0;
    if (first) { Object.assign(board, { at, key: g.exam ? at : [at, planNow()?.sh === 0, aims()[0]?.key].join(), turn: n, ready: planNow()?.sh === 0 }); openPlan(); return; }
    if (key === board.key || g.exam || (n < board.turn + 3 && !(ready && !board.ready))) return;
    Object.assign(board, { key, turn: n, ready }); openPlan();
  }
  // 安い和了だと、残りの局で逆転できなくなるとき、その事実を理由に足す。すすめる手は変えない
  function thinWin(acts) {
    if (!guided() || !acts.some(a => a.t === 'ron')) return; const d = Edge.deal(g), s = Game.score(g, 0, [...g.pl[0].hand, g.react.id], g.react.id, false, { chankan: g.react.chankan, rinshan: false, first: false });
    if (d?.floor && !d.last && s && s.total < d.floor.total && Edge.after(g, s.total, g.react.from) > Edge.chase(g).rank) advice = { ...advice, why: `${advice.why ? advice.why.replace(/。?$/, '。') : ''}${yen(s.total)}で和了ると、親番のない残りの局に満貫をツモっても${Edge.chase(g).rank}位に届かない。` };
  }
  // 指した牌に合わせて、点数の札と欄も書き換える
  const aimAt = () => { drawPop(); if (aceOn()) { $('goal').innerHTML = goalHtml(); $('win').innerHTML = winHtml(); panel.sync(); clear(); } };
  const drawPop = () => { $('pop').innerHTML = fading(popHtml(myActs())); $('stage').classList.toggle('cutting', !!$('pop').querySelector('.cut')); clear(); };
  // 言い切りの帯が左右の札にかかるときは、札の下のほうの行をたたむ(同じ中身は「狙い」と「相手」の欄にある)
  function clear() {
    const s = $('stage'), b = $('pop').querySelector('.op'), cards = [...s.querySelectorAll('.goal,.b1')]; s.classList.remove('tight'); for (const e of cards) e.style.visibility = e.style.transform = ''; if (!b) return;
    const top = b.getBoundingClientRect().top, over = e => (e.getBoundingClientRect().bottom - top) * 860 / s.getBoundingClientRect().width;
    s.classList.toggle('tight', cards.some(e => over(e) > 1)); for (const e of cards) { const o = over(e); if (e.matches('.goal') && o > 1 && o <= 80) e.style.transform = `translate(-88px,${-o - 4}px)`; else if (o > 18) e.style.visibility = 'hidden'; } // 点数の札は、上へずらして見せる。 // たたんでも大きくかかる狭い画面では、出している間だけ隠す
  }
  // 自分の手で、放銃しそうな牌と通りやすい牌
  function riskHtml(all = true) {
    const ks = [...new Set(g.pl[0].hand.map(kind))].map(k => ({ k, ...risk(k) })).sort((a, b) => b.v - a.v);
    if (!ks[0].by.length) return '<p>リーチも鳴きもまだないので、気にせず切れます。</p>';
    const bad = ks.filter(x => x.v >= 2).slice(0, 5), ok = ks.filter(x => x.v < 1).reverse().slice(0, 6);
    return (bad.length ? `<ul class="rk">${bad.map(x => `<li>${mini(plain(x.k))}<div><b class="${x.v >= 8 ? 'risk' : x.v >= 4 ? 'warn' : ''}">約${x.v.toFixed(0)}%</b><small>${x.by.filter(y => y.v >= 0.5).slice(0, 2).map(y => `${NAMES[y.q]}: ${y.why}`).join('、')}</small></div></li>`).join('')}</ul>` : '<p>今のところ、目立って危ない牌はありません。</p>')
      + (all && ok.length ? `<p class="okp">通りやすい牌: ${ok.map(x => mini(plain(x.k))).join(' ')}</p>` : '');
  }

  function handHtml(acts) {
    const P = g.pl[0], out = [], drew = g.phase === 'discard' && g.turn === 0 && g.drawn !== null;
    const ok = new Set(acts.filter(a => a.t === (picking ? 'riichi' : 'discard')).map(a => a.id));
    const led = dreamOn() && set.lead && advice?.a, lit = led && advice.plan ? new Set(advice.plan.ids) : null, to = led && ['discard', 'riichi'].includes(advice.a.t) ? advice.a.id : null;
    const rec = to !== null ? to : shown() && advice?.best && g.phase === 'discard' && !P.riichi ? advice.best.id : null;
    const mine = g.phase === 'discard' && g.turn === 0 && !P.riichi && on('dan') && risk;
    const pull = (g.ace || (guided() && hint() === 'before')) && ['fold', 'around'].includes(stance());
    const du = off('role') ? null : dutyNow()?.of, same = (a, b) => du && a !== undefined && b !== undefined && du.get(a) && du.get(a) === du.get(b);
    P.hand.forEach((id, i) => {
      const rk = mine ? risk(kind(id)) : null, sus = rk ? dirt(rk.v) : '', ok1 = rk && pull && rk.v < Edge.SAFE;
      const x = 18 + i * 58 + (drew && i === P.hand.length - 1 ? 12 : 0);
      const [mk, em] = markOf(kind(id));
      out.push(`<button type="button" class="tile ${isDora(id) ? 'dora ' : ''}${id === rec ? 'rec ' : ''}${sus}${mk} ${!lit ? '' : lit.has(id) && id !== to ? 'fut' : 'nofut'} ${id === sel ? 'up' : ''}" data-id="${id}" style="left:${x}px;top:4px" ${ok.has(id) ? '' : 'disabled'}>${face(id)}${sus ? `<em>${rk.v.toFixed(0)}%</em>` : ok1 ? '<em class="okm">安全</em>' : em}${du?.has(id) ? `<i class="du r-${du.get(id).key}${same(P.hand[i - 1], id) ? ' jl' : ''}${same(id, P.hand[i + 1]) ? ' jr' : ''}">${du.get(id).tag}</i>` : ''}</button>`);
    });
    let x = 846;
    for (const m of P.melds) { const wd = meldHtml(m, 0, 0, 0, 40)[1]; x -= wd; out.push(...meldHtml(m, 0, x, 28, 40)[0]); x -= 8; }
    return out;
  }

  // マウスを乗せた所を中心に、手牌をなだらかな山のように大きくする。swellAt はマウスの横位置(卓の座標)。
  // 牌は下の辺を基準に大きくなり、左右へ少しずつよける。マウスの下にある牌は変わらないので、狙った牌がずれない
  let swellAt = null; const SWELL = { size: 0.32, wide: 150, push: 16, rise: 4 }, calmly = matchMedia('(prefers-reduced-motion:reduce)');
  function swell() {
    const at = touch || calmly.matches ? null : swellAt, size = buttons.length ? SWELL.size * 0.4 : SWELL.size; // 操作のボタンが出ている間は、重ならないように低くする
    $('hand').classList.toggle('swell', at !== null);
    for (const b of $('hand').querySelectorAll('button.tile')) {
      if (at === null) { b.style.transform = b.style.zIndex = ''; b.style.removeProperty('--in'); continue; }
      const t = Math.max(-1, Math.min(1, (parseFloat(b.style.left) + 29 - at) / SWELL.wide)), w = Math.cos(t * Math.PI / 2) ** 2, k = 1 + size * w;
      b.style.transform = `translate(${(SWELL.push * size / SWELL.size * Math.sin(t * Math.PI / 2)).toFixed(2)}px,${(-SWELL.rise * w).toFixed(2)}px) scale(${k.toFixed(3)})`;
      b.style.zIndex = Math.round(w * 100); b.style.setProperty('--in', (1 / k).toFixed(3));
    }
  }

  const LABEL = { tsumo: 'ツモ', ron: 'ロン', riichi: 'リーチ', pon: 'ポン', chi: 'チー', minkan: 'カン', ankan: 'カン', kakan: 'カン', kyuushu: '九種九牌で流す', pass: 'スキップ' };
  function barHtml(acts) {
    buttons = [];
    if (looking && g.phase === 'end') { buttons = [{ t: 'result' }]; return ['<button type="button" class="win" data-i="0">結果に戻る</button>']; }
    if (picking) { buttons = [{ t: 'cancel' }]; return ['<p style="margin:0">リーチ宣言牌を選んでください</p>', '<button type="button" class="pass" data-i="0">やめる</button>']; }
    if (fresh1()) buttons.push({ t: 'bend' });
    if (acts.some(a => a.t === 'riichi')) buttons.push({ t: 'riichi' });
    for (const a of acts) if (a.t !== 'discard' && a.t !== 'riichi') buttons.push(a);
    if (buttons.length === 1 && buttons[0].t === 'pass') buttons = [];
    if (!buttons.length) {
      const mine = g.phase === 'discard' && g.turn === 0 && !g.pl[0].riichi;
      if (dreamOn() && mine && sel === null && !document.body.classList.contains('tall')) return ['<span></span>']; // 並べたツモ牌に重ねない
      return [`<span>${mine && sel !== null && on('pops') ? 'もう一度タップで切る' : mine && sel !== null && tip(sel) ? tip(sel) + '。もう一度タップで切る' : mine && on('pops') && playing() && !touch ? '' : mine ? (touch ? '切る牌を2回タップ' : '切る牌を選んでください') : g.phase === 'discard' && g.turn ? NAMES[g.turn] + 'の番' : ''}</span>`];
    }
    const best = dreamOn() && set.lead ? advice?.a : !shown() || !advice ? null : advice.a || (advice.riichi ? { t: 'riichi' } : null);
    const kan = shown() && g.phase === 'discard' && Bark.kan(g)?.key === 'kan';
    return buttons.map((a, i) => {
      const rec = a.t === 'tsumo' && shown() && !Bark.cheapTsumo(g) || a.t === 'ankan' && kan || best && best.t === a.t && String(best.use || '') === String(a.use || '');
      const pics = a.use && a.t !== 'minkan' ? a.use.slice().sort((x, y) => x - y).map(mini).join('') : a.k !== undefined ? mini(plain(a.k)) : '';
      if (a.t === 'bend') return `<button type="button" data-i="${i}" class="bend">運命を変える${mini(fresh1().id)}</button>`;
      return `<button type="button" data-i="${i}" class="${a.t === 'bend' ? 'bend' : a.t === 'ron' || a.t === 'tsumo' ? 'win' : a.t === 'pass' ? 'pass' : ''} ${rec ? 'rec' : ''}">${LABEL[a.t]}${a.t === 'pass' && passable() ? '<small>どこを押しても</small>' : ''}${pics}</button>`;
    });
  }

  // ---- コーチ欄 ----
  const dcls = v => v < 3 ? 'safe' : v < 6 ? 'warn' : 'risk';
  // 横向きのスマホでは、欄が低い。「一手」は結論と理由だけを1ページに収め、ほかの打牌との比較は「候補」に分ける
  const slim = () => innerHeight <= 480 && innerWidth > innerHeight;
  function drawAdvice(acts) {
    const a = $('advice'), c = $('cand'), on = slim(); a.innerHTML = adviceHtml(acts); a.classList.toggle('slim', on);
    const l = on ? [...a.querySelectorAll('.cand,.cand~.note')] : []; c.replaceChildren(...l);
  }
  // 入りきらない分を、理由の後ろの文から順に省く。省いた文は、卓の上のひとことと「候補」の上に残る
  function squeeze() {
    const p = $('p-now'), why = p.querySelector('.why'), gr = $('grade'); gr.hidden = false; if (!slim()) return;
    const H = p.parentElement.clientHeight, css = p.style.cssText, full = why?.innerHTML; if (!H) return;
    p.style.cssText = `position:absolute;visibility:hidden;display:block;width:${p.parentElement.clientWidth}px`;
    const over = () => p.scrollHeight > H; let cut = false;
    if (why) { const l = full.split(/(?<=。)/); while (over() && l.length > 1) { l.pop(); why.innerHTML = l.join(''); cut = true; } }
    if (over()) gr.hidden = true;
    if (why && gr.hidden && cut) { why.innerHTML = full; const l = full.split(/(?<=。)/); while (over() && l.length > 1) { l.pop(); why.innerHTML = l.join(''); } }
    p.style.cssText = css;
    if (cut && $('cand').children.length) { const e = document.createElement('p'); e.innerHTML = full; $('cand').append(e); }
  }
  function adviceHtml(acts) {
    if (g.exam) return `<h2>${About.exam}</h2><p>${oshi('推しを守れるようになったかを試す対局です。')}指導もやり直しもありません。</p><p>${g.guard ? '盾は、放銃1回で1枚、満貫以上で2枚、親っパネ以上なら1度で全部割れます。盾を残して3位以内なら合格です。' : '見えるのは、必要な点と、手の高めと安めだけです。'}</p><p>危険牌は、切ったあとで相手が驚きます。</p><p>${g.length === 4 ? '東風戦' : '半荘'}を打ち終えると、級、打ち手のタイプ、繰り返した失敗が出ます。</p>`;
    if (g.dream || g.joy || g.re || (looped() && !g.ace)) return '';
    if (hint() === 'off') return '<p class="note" style="margin-top:14px">指導は表示していません。対局後のふりかえりは見られます。</p>';
    const P = g.pl[0];
    if (g.phase === 'react' && acts.length > 1 && advice?.a) {
      if (hint() !== 'before') return '';
      if (!shown()) return '<h2>鳴く？ 見送る？</h2><button type="button" id="peek">答えを見る</button>';
      const o = on('pops') && !quiet() && !board.open ? null : order();
      return `${o ? `<p class="bk">${o.text}</p>` : ''}<h2>${advice.a.t === 'pass' ? advice.cheap ? '和了を見送る' : '鳴かずに見送る' : LABEL[advice.a.t] + 'する'}${advice.a.use ? advice.a.use.map(mini).join('') : ''}</h2><p class="why">${advice.why}</p>`;
    }
    if (P.riichi && toraOn() && !acts.some(a => a.t === 'tsumo')) return toraHtml(true) || '<h2>リーチ中</h2>';
    if (g.phase === 'discard' && g.turn === 0) {
      if (acts.some(a => a.t === 'tsumo')) return `<h2>和了しています</h2><p>ツモで和了できます。${Coach.endRank(g, 0, g.drawn, null)}${shown() && Bark.cheapTsumo(g) ? '見送って高い手を待つほうが、順位の見込みは上です。' : ''}</p>`;
      if (P.riichi) return '<h2>リーチ中</h2><p>和了牌が出るまで、自動でツモ切りします。</p>';
      if (hint() !== 'before' || !advice) return '<p class="note" style="margin-top:14px">あなたの番です。切った後に講評します。</p>';
      if (!shown()) return `<h2>何を切る？</h2><p>今は${Coach.shName(advice.now)}です。</p><button type="button" id="peek">答えを見る</button>`;
      const b = advice.best, rows = [b, ...(advice.mode === 'fold' ? advice.list.slice().sort((x, y) => x.danger - y.danger) : advice.list).filter(o => o !== b)].slice(0, 5);
      const max = Math.max(1, ...rows.map(o => o.total)), th = advice.threats.length || advice.guard;
      const o = on('pops') && !quiet() && !board.open ? null : order();
      return `${o ? `<p class="bk">${o.text}</p>` : ''}<h2>${mini(b.id)}${advice.around ? '切りで回す' : advice.mode === 'fold' ? '切りで守る' : advice.riichi ? '切りリーチ' : 'を切る'}</h2>${tellLine()}${omenLine()}<p class="why">${Bark.explain(g, advice)}</p>
        <ol class="cand">${rows.map(o => `<li>${mini(o.id)}<div><b>${o.total}枚</b> ${Coach.shName(o.sh)}${Game.isOpen(P) && o.routes ? !o.routes.length ? '(役なし)' : o.routes[0].sh > o.sh ? `(役まであと${o.routes[0].sh}手)` : '' : ''}${o.sh <= 1 && o.win !== undefined ? ` ・ 和了率の目安 ${Math.round(o.win * 100)}%` : ''}
          <div class="bar"><i style="width:${o.total / max * 100}%"></i></div>
          <small>${o.uke.filter(u => u.n).slice(0, 12).map(u => kname(u.k)).join(' ') || '手が進む牌なし'}${o.uke.length > 12 ? ' ほか' : ''}</small>
          ${th ? `<small class="${dcls(o.danger)}">放銃: ${Coach.dangerName(o.danger)}(${o.why}、約${o.danger}%)</small>` : ''}</div></li>`).join('')}</ol>
        <p class="note" style="margin-top:10px">枚数は、引くと手が進む牌の残り枚数です。${th || b.sh <= 1 ? '率は見えている牌から計算した目安です。' : ''}</p>`;
    }
    const c = Rules.count(P.hand), sh = Rules.shanten(c, P.melds.length);
    if (sh === 0) { const w = Game.waitsOf(P); if (w.length) return `<h2>テンパイ</h2><p>待ち: ${w.map(k => mini(plain(k))).join(' ')}${Game.isFuriten(g, 0, w) ? '<br><b class="risk">フリテン(ロン和了できません)</b>' : ''}</p>`; }
    return `<h2>${Coach.shName(sh)}</h2><p class="note">ほかの人の番です。</p>`;
  }

  // 序盤・中盤・終盤の方針。自分の番に計算し、ほかの人の番のあいだは前の内容を残す
  let flow = null;
  const flowOn = () => on('phase') && playing() && !g.pl[0].riichi;
  function flowHtml() {
    const at = [g.hand, g.honba, g.retry || 0, g.mat || 0].join();
    if (!flowOn() || flow?.at !== at) flow = null;
    if (!flowOn()) return '';
    if (g.phase === 'discard' && g.turn === 0 && advice?.list) flow = { at, ...Phase.advise(g, advice, shown()) };
    return flow ? `<h2>${flow.name} <small>${flow.turn}巡目</small></h2><p><b>${flow.title}</b><br>${flow.text}</p>${flow.data ? `<p class="note">${flow.data}</p>` : ''}` : '';
  }
  // 段階が変わったら、「狙い」の欄の見出しを数秒だけ光らせる。卓の上には何も重ねない
  function announce() {
    if (!flowOn() || !flow || !myTurn()) return;
    const was = g.flow, key = flow.at; if (was?.[0] === key && was[1] === flow.i) return;
    g.flow = [key, flow.i];
    if (flow.i && was?.[0] === key) for (const e of [$('flow').querySelector('h2'), document.querySelector('#side .tabs [data-tab="狙い"],#panel .tabs [data-tab="狙い"]')]) { e?.classList.add('turned'); setTimeout(() => e?.classList.remove('turned'), 5000); }
  }
  let held1 = null; // 作戦ボードが閉じるのを待っている知らせ
  function notify(title, text, kind = '') {
    const n = $('notice'); if (off(kind)) return;
    if (board.open) return void (held1 = [title, text, kind]); // 作戦ボードを読んでいる間は重ねず、閉じてから出す
    n.innerHTML = `<p><b>${title}</b>${text}</p>`; n.dataset.kind = kind; clearTimeout(n._t); n._t = setTimeout(() => { n.innerHTML = ''; }, 6500);
  }

  function aimHtml() {
    if (!playing() || !on('anal') || g.pl[0].riichi) return '';
    const t = Aim.target(g, 0), y = { list: aims() };
    const li = y.list.map(o => `<li><b>${o.label}</b> ${o.han >= 13 ? '役満' : o.han + '翻'}<small>${o.done ? '確定しています' : o.extra ? `最短より${o.extra}手遠回り(${Coach.shName(o.sh)})` : `遠回りなし(${Coach.shName(o.sh)})`}${!o.done && o.off.length && o.off.length <= 5 ? '。不要: ' + o.off.map(kname).join(' ') : ''}</small></li>`).join('');
    const d = Edge.deal(g);
    return `${pathHtml()}${d ? `<h3>${d.title}</h3><p>${d.text}</p>` : ''}<h3>狙う点数: ${t.title}</h3><p>${t.text}</p><h3>伸ばす役</h3>${li ? `<ul>${li}</ul>` : '<p>はっきりした候補はまだありません。まず手を進めます。</p>'}`;
  }

  // ---- Re: 勝つためのデータ。必要な点、手の高めと安め、引くときの危険牌と安全牌(計算は edge.js) ----
  let pulled = false; // いま、引く場面の欄を開いているか
  const stance = () => Edge.stance(advice?.list ? advice : null);
  const looks = new Map(); // 同じ手の計算を繰り返さない
  // 牌 cut を切ったあとの手が完成したときの点数。切る牌がない場面では、いまの手
  function look(cut = null) {
    const P = g.pl[0], ids = P.hand.filter(i => i !== cut); if (ids.length % 3 !== 1) return null;
    const key = [g.started, g.hand, g.honba, g.doraN, P.riichi, g.pl.map(p => p.river.length + '.' + p.melds.length), ids].join();
    if (!looks.has(key)) { if (looks.size > 40) looks.clear(); looks.set(key, Edge.outlook(g, ids)); }
    return looks.get(key);
  }
  // おすすめを明かしてよいか。明かせないときは、引いた牌をそのまま切った場合の点数を出す
  const tells = () => !!g.ace || shown();
  const lookNow = () => { const P = g.pl[0], mine = g.phase === 'discard' && g.turn === 0; return look(!mine ? null : P.riichi || !advice?.best ? g.drawn : [hov, sel].find(i => i !== null && P.hand.includes(i)) ?? (tells() ? advice.best.id : g.drawn)); };
  const aceOn = () => (g.ace || g.exam || guided()) && inHand();
  const yen = n => `${n.toLocaleString('ja-JP')}点`;
  // 和了したときの順位。ロンとツモで違えば、両方を書く
  function placeOf(e) {
    const now = Game.ranking(g).indexOf(0) + 1, ron = Edge.after(g, e.pt, 'other'), tsumo = e.tsumo ? Edge.after(g, e.tsumo, 'tsumo') : ron, say = n => n === now ? `${n}位のまま` : `${n}位へ`;
    return ron === tsumo ? say(ron) : `ロンで${say(ron)}、ツモで${say(tsumo)}`;
  }
  // 目指す点に、いまの手で足りるか。[印, 文]
  function enough(e, t) {
    if (!e?.high) return ['no', e ? '役がなく、和了れない' : ''];
    const row = t.row || (t.to?.kind === 'up' ? t.to : null);
    if (row) {
      const up = x => [Edge.after(g, x.pt, 'other'), x.tsumo ? Edge.after(g, x.tsumo, 'tsumo') : 9, Edge.after(g, x.pt, row.q)], ok = x => { const [o, z, d] = up(x), n = row.rank; return o <= n ? 'ロンでもツモでも' : z <= n && d <= n ? 'ツモか直撃で' : z <= n ? 'ツモなら' : d <= n ? '直撃なら' : ''; }, a = ok(e.low), b = ok(e.high);
      if (a) return ['yes', `安めでも、${a}${row.rank}位に届く`];
      if (b) return ['half', `高めの${b}${row.rank}位に届く`];
      if (t.row) return ['no', `高めでも${row.rank}位に届かない`]; // 最終局より前は、目安の点で見る
    }
    return e.low.pt >= t.pt ? ['yes', '安めでも目安に届く'] : e.high.pt >= t.pt ? ['half', '高めなら目安に届く'] : ['half', `目安に${yen(t.pt - e.high.pt)}足りない`];
  }
  const needName = t => t.last ? '必要' : '目安'; // 最終局より前は、順位を決める点ではなく目安
  const needText = t => t.row ? `${t.row.rank}位まで${yen(t.row.diff)}差` : t.pt <= 1000 ? '和了れば十分' : `${yen(t.pt)}以上`;
  // だれを相手に、いくら要るか。いまの手の安めで届くものは緑と「✓」、高めなら届くものは黄
  const num = n => n.toLocaleString('ja-JP');
  function needHtml(t, e) {
    const c = t.to, who = NAMES[c.q], x = e?.high && e, v = r => !r ? '役満でも不足' : r.fromChild !== undefined && r.text.includes('・') ? r.text : r.text.replace(/点$/, '').replace(/^(\d+)$/, (_, n) => num(+n));
    const mark = how => { if (c.kind !== 'up' || !x) return ''; const ok = o => (how === 'tsumo' ? o.tsumo && Edge.after(g, o.tsumo, 'tsumo') : Edge.after(g, o.pt, how)) <= c.rank, a = ok(x.low); return a ? 'yes' : ok(x.high) ? 'half' : ''; };
    const li = (name, r, how) => `<dt>${name}</dt><dd class="${how ? mark(how) : ''}">${typeof r === 'string' ? r : v(r)}</dd>`;
    if (c.kind === 'reach') return `<b>30,000点まで</b><dl class="need">${li('あと', num(c.gap))}${li('ロン', c.other)}${li('ツモ', c.tsumo)}</dl>`;
    if (c.kind === 'top') return `<b>${who}に抜かれる点</b><dl class="need">${li('リード', c.gap ? num(c.gap) : '同点')}${li('放銃', c.direct)}${li('ツモられ', c.tsumo)}</dl>`;
    return `<b>${who}を抜いて${c.rank}位</b><dl class="need">${li('差', c.gap ? num(c.gap) : '同点')}${li('直撃', c.direct, c.q)}${li('ツモ', c.tsumo, 'tsumo')}${li('ほか', c.other, 'other')}</dl>`;
  }
  // 点差の縮まり方。黄は和了る人が増える点、赤は相手が減る点。直撃は両方が動くので、半分ほどの点で済む
  function chaseHtml(t) {
    const c = t.to; if (!c) return '';
    const f = r => r ? r.text : '役満でも届かない';
    const extra = [g.honba ? `${g.honba}本場` : '', g.sticks ? `供託${num(g.sticks * 1000)}点` : ''].filter(Boolean).join('と'), note = extra ? `<p class="note">${extra}も入れて計算しています。</p>` : '';
    if (c.kind === 'reach') return `<h3>30,000点まで、あと${yen(c.gap)}</h3><p>ツモなら${f(c.tsumo)}、ロンなら${f(c.other)}から届きます。</p>${note}`;
    const up = c.kind === 'up', who = NAMES[c.q], me = up ? 'あなた' : who, foe = up ? who : 'あなた', max = Math.max(c.gap, ...[c.direct, c.tsumo, c.other].map(r => r ? r.gain + r.loss : 0)) || 1, w = n => (n / max * 100).toFixed(1);
    const way = (name, r) => `<li><b>${name}</b><strong>${f(r)}${r ? '<i>から</i>' : ''}</strong>${r ? `<div class="gapbar"><i class="gw" style="width:${w(r.gain)}%"></i><i class="lw" style="width:${w(r.loss)}%"></i><u style="left:${w(c.gap)}%"></u></div><small>${me}+${num(r.gain)}${r.loss ? `、${foe}−${num(r.loss)}` : ''}で、${num(r.gain + r.loss)}点動く</small>` : ''}</li>`;
    return `<h3>${up ? `${who}を抜いて${c.rank}位へ` : `いま1位。${who}に抜かれる点`}</h3><p>${c.gap ? `点差は<b class="em">${yen(c.gap)}</b>。${up ? '直撃なら相手も減るので、半分ほどの点で済みます。' : '放銃すると自分も減るので、半分ほどの点で並ばれます。'}` : '同点です。席順で上下が決まっています。'}</p>
      <ul class="ways">${way(up ? `${who}に直撃` : `${who}に放銃`, c.direct)}${way(up ? 'ツモ' : `${who}のツモ`, c.tsumo)}${way(up ? 'ほかの人からロン' : 'ほかの人が放銃', c.other)}</ul>${note}`;
  }
  // 推し守り検定で残っている盾。割れた分は白抜き
  const hearts = n => '♥'.repeat(n) + '♡'.repeat(Guard.FULL - n);
  const heartsHtml = s => `<span class="hts" role="img" aria-label="盾は残り${s.left}枚">${'♥'.repeat(s.left)}<i>${'♡'.repeat(Guard.FULL - s.left)}</i></span>`;
  // 放銃した局の結果に、盾がどうなったかを出す
  function guardHtml() {
    const s = g.exam && g.guard, w = g.result.wins?.[0]; if (!s || !w) return '';
    if (w.from !== 0) return w.p === 0 ? `<p class="grd">${heartsHtml(s)}<b>${oshi('推しは無事だ')}</b></p>` : '';
    const h = s.hits.at(-1); if (!h) return '';
    return `<p class="grd hit">${heartsHtml(s)}<b>${!h.c ? '盾は、もう残っていない' : s.left ? `${num(h.n)}点の放銃で、盾が${h.c}枚割れた` : oshi(h.c === Guard.FULL ? '推しに親っパネ級が直撃。盾が全部割れた' : '最後の盾が割れた。推しに届いてしまった')}</b></p>`;
  }
  // 検定の合否。c は、この対局も入れた通算
  function passHtml(c) {
    const s = g.exam && g.guard; if (!s) return '';
    const rank = Game.ranking(g).indexOf(0) + 1, ok = Guard.pass(s, rank), top = Math.max(0, ...s.hits.map(h => h.n)), nx = c && Guard.next(c.pass);
    const why = ok ? s.hits.length ? `放銃は${s.hits.length}回。${oshi('盾が受け止めて、推しまでは届かなかった。')}` : oshi('放銃ゼロ。推しには指一本触れさせなかった。') : s.left ? `盾は${s.left}枚残ったが、最下位に沈んだ。` : `盾が全部割れた。いちばん大きい放銃は${num(top)}点。`;
    return `<div class="rankbox verdict ${ok ? 'ok' : 'ng'}"><h3>${About.exam}</h3><p class="big">${ok ? '合格' : '不合格'} ${heartsHtml(s)}</p><p>${why}</p>${c ? `<p class="note">合格${c.pass}回${c.run > 1 ? `、${c.run}回連続` : ''}${Guard.title(c.pass) ? `。称号は「${Guard.title(c.pass)}」` : ''}。${nx ? `あと${nx[0] - c.pass}回の合格で「${nx[1]}」。` : ''}</p>` : ''}</div>`;
  }
  // 卓の上の札。必要な点と、手の高めと安め
  function aceGoal() {
    const h = aceCard(), s = g.exam && g.guard; return h && s ? h.replace(/^<div[^>]*>/, m => `${m}<p class="gh"><i>盾</i>${heartsHtml(s)}</p>`) : h;
  }
  function aceCard() {
    if (!aceOn()) return '';
    const e = lookNow(), t = Edge.goal(g), v = enough(e, t);
    if (t.to) return `<div class="goal ace to">${needHtml(t, e)}${e?.high ? `<p><i>今の手</i><strong>${e.high.pt === e.low.pt ? num(e.high.pt) : `${num(e.low.pt)}〜${num(e.high.pt)}`}</strong></p>` : ''}<span class="${v[0]}">${e ? v[1] : myTurn() ? '切る牌を選ぶと点数が出ます' : ''}</span></div>`;
    return `<div class="goal ace"><b>${needName(t)} ${needText(t)}</b>${!e?.high ? '' : e.high.pt === e.low.pt ? `<p><i>今の手</i><strong>${e.high.pt.toLocaleString('ja-JP')}</strong></p>` : `<p><i>高め</i><strong>${e.high.pt.toLocaleString('ja-JP')}</strong></p><p><i>安め</i><strong>${e.low.pt.toLocaleString('ja-JP')}</strong></p>`}<span class="${v[0]}">${e ? v[1] : myTurn() ? '切る牌を選ぶと点数が出ます' : ''}</span></div>`;
  }
  const yakuOf = e => e.names.map(([n, h]) => short(n).replace(/^立直$/, 'リーチ') + (/ドラ/.test(n) && h > 1 ? h : '')).join('・');
  // 「勝ち筋」の欄
  function winHtml() {
    if (!aceOn()) return '';
    const e = lookNow(), t = Edge.goal(g), v = enough(e, t);
    const box = (name, x, c) => `<div class="hl ${c}"><small>${name}</small><b>${x.pt.toLocaleString('ja-JP')}<i>点</i></b><span>${x.limit ? x.limit + ' ' : ''}${yakuOf(x)}</span><span class="pl">${placeOf(x)}</span></div>`;
    const reach = e?.high && (e.low.reach || e.high.reach);
    const note = !e?.high ? '' : `${reach ? `リーチをかけた場合の点数です。${e.sh === 0 && e.high.dama ? `かけなければ${e.low.dama && e.low.dama !== e.high.dama ? `${yen(e.low.dama)}〜` : ''}${yen(e.high.dama)}。` : ''}` : ''}${e.exact ? '' : 'まだ遠いので、狙いの役ごとに完成形を試した目安です。'}`;
    return `<p class="vd ${v[0]}"><small>${!e || g.exam ? '' : `${e.sh ? `テンパイまであと${e.sh}手` : 'テンパイ'}。`}${needName(t)} ${needText(t)}</small><b>${v[1]}</b></p>${!e?.high ? '' : e.high.pt === e.low.pt ? `<div class="hls one1">${box('高めも安めも同じ', e.high, 'hi')}</div>` : `<div class="hls">${box('高め', e.high, 'hi')}${box('安め', e.low, 'lo')}</div>`}${note ? `<p class="note">${note}</p>` : ''}${g.exam && myTurn() ? `<p class="note">${touch ? '牌を選ぶ' : '牌を指す'}と、その牌を切ったあとの点数になります。</p>` : ''}
      ${apart() ? '' : gapHtml()}`;
  }
  // 順位と点差。左右に欄があるときは右の欄に出し、ないときは「勝ち筋」の続きに出す
  const apart = () => document.body.classList.contains('both');
  function gapHtml() {
    if (!aceOn()) return '';
    const t = Edge.goal(g), f = x => x ? x.text : '役満でも届かない', c = t.to, drawn = r => c && c.kind !== 'reach' && r.q === c.q; // 上の図に出した相手の条件は、くり返さない
    const rows = t.rows.map(r => r.me ? `<li class="me"><b>${r.rank}位</b><span>あなた ${yen(g.scores[0])}</span></li>` : `<li><b>${r.rank}位</b><span>${NAMES[r.q]} ${r.diff > 0 ? '+' : r.diff < 0 ? '−' : '±'}${num(Math.abs(r.diff))}</span>${drawn(r) ? '' : `<small>${r.rank < t.rank ? `${r.rank}位になるには 直撃${f(r.direct)}、ツモ${f(r.tsumo)}、ほかの人から${f(r.other)}` : `抜かれるのは 放銃${f(r.direct)}、相手のツモ${f(r.tsumo)}から`}</small>`}</li>`).join('');
    return `${chaseHtml(t)}<h3>順位と点差</h3><p>${t.title}</p><ul class="rkt">${rows}</ul>`;
  }
  // 誰も攻めていないとき。有力な打牌を、進む枚数と、完成したときの点数で比べる
  function compareHtml() {
    const b = advice.best, l = [b, ...advice.list.filter(o => o !== b && o.sh <= b.sh).sort((x, y) => (y.pt ?? 0) - (x.pt ?? 0))].slice(0, 4); if (b.sh > 2) return '';
    const n = x => x.toLocaleString('ja-JP'), pt = e => !e?.high ? '役なし' : e.low.pt === e.high.pt ? n(e.high.pt) : `${n(e.low.pt)}〜${n(e.high.pt)}`;
    return `<table class="cmp"><tr><th>切る牌</th><th>${b.sh ? '進む牌' : '待ち'}</th><th>完成時の点</th></tr>${l.map(o => `<tr class="${o === b ? 'mine' : ''}"><td>${mini(o.id)}</td><td>${o.total}枚</td><td>${pt(look(o.id))}</td></tr>`).join('')}</table><p class="note">いちばん上が、おすすめの一打です。</p>`;
  }
  // 手牌を安全牌と危険牌に分けた表
  function binsHtml() {
    const b = Edge.bins(g.pl[0].hand, risk), row = (l, cls, name, none) => `<div class="bin ${cls}"><b>${name}</b><div>${l.length ? l.map(x => `<span>${mini(plain(x.k))}<small>${x.v < Edge.SAFE ? '1%未満' : `${Math.round(x.v)}%`}</small></span>`).join('') : `<em>${none}</em>`}</div></div>`;
    return { b, html: row(b.safe, 'bs', '安全牌', '手の中にない') + (b.mid.length ? row(b.mid, 'bm', '注意', '') : '') + row(b.bad, 'bd2', '危険牌', '手の中にない') };
  }
  // Re:おしパネの「危険」の欄。だれかが攻めていれば手牌を分け、続けて理由を出す
  function dirtyHtml() {
    if (!playing() || g.ace || !on('dan') || g.pl[0].riichi) return '';
    const { b, html } = guided() ? binsHtml() : {}, any = b && b.mid.length + b.bad.length;
    return `${any ? `<h3>あなたの手牌</h3>${html}` : ''}<h3>放銃しそうな牌(3人の合計)</h3>${riskHtml(!any)}`;
  }
  // 「押し引き」の欄(前の版の打ちかけの対局)。引く場面では、手牌を安全牌と危険牌に分ける
  let pushKept = null; // ほかの人の番のあいだは、前の番の内容を残す
  function pushHtml() {
    if (!g.ace || !playing() || g.pl[0].riichi) { pushKept = null; return ''; }
    const at = [g.started, g.hand, g.honba, g.retry || 0].join();
    if (!myTurn()) return pushKept?.at === at ? pushKept.html : '';
    const s = stance(), { b, html: bins } = binsHtml(), who = advice.threats.map(t => NAMES[t.q] + (t.riichi ? 'のリーチ' : 'の仕掛け')).join('と');
    const head = { fold: ['引く', `${who || '相手の仕掛け'}に対して、手が見合わない。安全牌から切る。`], around: ['回す', `${who}がある。安全牌を切りながら、手を残す。`], push: ['押す', `${who}があるが、前に出るほうが見込みは上。`] }[s] || ['攻める', b.mid.length || b.bad.length ? 'リーチはまだないが、危ない牌はある。' : 'まだ誰も攻めていない。手を進める。'];
    const quietNow = !s && !b.mid.length && !b.bad.length;
    const html = `<h2 class="stance ${s}">${head[0]}</h2><p>${head[1]}</p>${quietNow ? compareHtml() : bins + '<p class="note">数字は放銃率の目安です。見えている牌だけから計算しています。</p>'}`;
    pushKept = { at, html }; return html;
  }

  function drawBubs() {
    const l = g.exam ? null : playing() && on('bub') ? bubHtml : (g.re || looped()) && inHand() ? memHtml : null;
    patch($('bubs'), l ? [1, 2, 3].map(q => talkHtml(q) || l(q)) : [...[1, 2, 3].map(talkHtml).filter(Boolean), ...gaspHtml()]);
  }
  function render() {
    const acts = myActs();
    risk = playing() ? Read.risks(g, 0) : null;
    if (!myTurn()) hov = null;
    autoPlan(); drawPop(); $('goal').innerHTML = goalHtml(); drawPlan();

    drawBubs();
    renderLoop();
    for (let p = 0; p < 4; p++) patch(document.querySelector('.s' + p), seatHtml(p));
    patch($('center'), centerHtml());
    $('hand').className = picking ? 'pick' : '';
    patch($('hand'), handHtml(acts)); swell();
    patch($('acts'), barHtml(acts));
    drawAdvice(acts); $('role').innerHTML = dutyHtml();
    $('flow').innerHTML = flowHtml(); $('aim').innerHTML = aimHtml();
    $('joy').innerHTML = joyHtml(); $('win').innerHTML = winHtml(); $('gap').innerHTML = apart() ? gapHtml() : ''; $('push').innerHTML = pushHtml(); document.body.classList.toggle('ace', !!g.ace || stepOn());
    $('risk').innerHTML = dirtyHtml();
    { const w = $('p-win'), n = $('p-now'); if (guided() !== (n.nextElementSibling === w)) guided() ? n.after(w) : n.parentNode.prepend(w); } // 指導つきの対局では「一手」、ほかでは「勝ち筋」を先に見せる
    $('stop').checked = set.stop; $('phase').checked = set.phase; $('teach').checked = set.teach;
    for (const k of Lesson.KEYS) { $(k).checked = set[k]; $(k).nextElementSibling.lastElementChild.textContent = set.teach ? Lesson.note(set.lesson, set, k) : ''; }
    for (const l of document.querySelectorAll('.sw')) l.hidden = (hint() === 'off' || !!g.ace) && !((g.re || g.ace || looped()) && l.contains($('stop')));
    $('sim').hidden = hint() === 'off' || (hint() === 'before' && !shown()) || !g.start || g.pl[0].riichi || !advice || acts.length < 2;
    $('grade').innerHTML = lastGrade && hint() !== 'off' && slim() ? `<div class="g ${lastGrade.rank}"><b>前の打牌: ${{ best: '最善', good: 'よい一打', miss: '見直したい' }[lastGrade.rank]}</b></div>` : lastGrade && hint() !== 'off' ? `<div class="g ${lastGrade.rank}"><b>前の打牌: ${{ best: '最善', good: 'よい一打', miss: 'もっと良い手がありました' }[lastGrade.rank]}</b>${lastGrade.text}</div>` : '';
    $('plan').innerHTML = dreamPlan(acts); $('wall').innerHTML = dreamWall(); patch($('strip'), dreamStrip()); if (document.body.classList.contains('dream') !== !!g.dream) { document.body.classList.toggle('dream', !!g.dream); fit(); }
    $('call').innerHTML = callHtml(); hush();
    $('hintmode').hidden = !!g.ace || !!g.dream || !!g.joy || !!g.exam || !!g.re || looped();
    $('mode').textContent = drill ? `見直し・${Game.roundName(g)}から打ち直し` : g.joy ? `${set.oshi ? About.joy.title.split('推し').join(set.oshi) : About.joy.title}・${Joy.LEVELS.find(l => l.key === g.joy.level).name}` : g.dream ? `${About.dreamName(set.oshi)}${g.match ? '・東風戦' + (Game.extra(g) ? `(${Game.stage(g)})` : '') : ''}${g.calm ? '・相手は鳴かない' : ''}${g.retry ? `・同じ未来に${g.retry + 1}回目` : ''}` : g.fate ? `${fateOf().title}・${g.loop.loops + 1}回目の挑戦` : `${g.exam ? About.exam + (g.guard ? hearts(g.guard.left) : '') + '・' : guided() && !choosing ? '指導つき・' : looped() || choosing ? '引き返し中・' : ''}${g.length === 4 ? '東風戦' : '半荘'}${Game.extra(g) ? '(' + Game.stage(g) + ')' : ''}・赤ドラ${g.red ? 'あり' : 'なし'}${g.retry ? `・${tryName(g.retry)}` : ''}${g.mat ? `・${stepOn() ? '選び直し' : '待った'}${g.mat}回` : ''}`;
    const undo = $('wait'), u = waitSpot(); undo.hidden = !!g.exam || !!g.won || g.phase === 'over'; const steps = stepOn(), fore = $('fore'); fore.hidden = !steps; fore.disabled = !g.ahead;
    if (steps && g.ahead) { const n = g.ahead.spots.filter(s => s.at > g.acts.length).length + 1; fore.innerHTML = `1手<wbr>進む<small>あと${n}手</small>`; } else fore.innerHTML = '1手<wbr>進む';
    undo.disabled = g.joy ? !u : steps ? !g.spots?.length : g.dream ? !bendable() : !u || costOf(u) > purse(); undo.innerHTML = g.joy ? '待った<small>何度でも</small>' : g.dream ? `運命を<wbr>変える${g.dream.bent ? `<small>${g.dream.bent}回</small>` : ''}` : steps ? `1手<wbr>戻る${g.spots?.length ? `<small>${g.spots.at(-1).turn}巡目へ</small>` : ''}` : '待った' + (u ? `<small>−${costOf(u)}pt</small>` : '');
    $('skipCall').setAttribute('aria-pressed', set.skipCall); $('skipWin').setAttribute('aria-pressed', skipWin); $('autoWin').setAttribute('aria-pressed', set.auto);
    $('readers').innerHTML = readersHtml();
    { // 誰かがリーチしたら、待ちの読み方が開かなくても見えるように、右の欄を「相手」に替える。左右に分かれていない画面では「一手」に短く添える(tellLine)
      const q = playing() ? lastRiichi() : undefined, key = q === undefined ? '' : [g.started, g.hand, g.honba, g.retry || 0, q].join(), split = $('side').contains($('p-read'));
      if (key !== told) { told = key; if (q !== undefined && split) turnTo = '相手'; }
    }
    { // 引く場面に変わったら、危険牌と安全牌の欄を開く。引く場面が終わったら、勝ち筋の欄に戻す
      const at = g.ace && myTurn() ? stance() : null, pull = at === 'fold' || at === 'around';
      if (at !== null && pull !== pulled) { pulled = pull; turnTo = pull ? '押し引き' : '勝ち筋'; }
      if (!g.ace) pulled = false;
    }
    for (const b of $('hintmode').children) b.setAttribute('aria-pressed', b.dataset.h === set.hint);
    $('away').hidden = !canLeave();
    raise(); squeeze(); panel.sync(); side.sync(); if (turnTo) { side.show(turnTo); if (g.ace) panel.show(turnTo); turnTo = ''; }
  }
  // 画面は必ずウィンドウにぴったり収める。横長なら卓の右、縦長なら卓の下に、コーチ欄を置く
  let lift = 138, low = 138; // low: ボタンがなく、「切る牌を選んでください」などの一言だけが出ているとき
  let up = null; // 横長の画面で、ポンなどのボタンを置く高さ。未来予測のモードでは、並べたツモ牌を隠さないように上へ逃がす
  // 牌の上に放銃率の数字が出ているときは、ボタンが数字を隠さないように、そのぶん上へ逃がす
  const raise = () => { const em = !g?.dream && $('hand').querySelector('em'), n = !up || g?.dream ? 0 : em ? 34 : touch ? 0 : 10; // マウスで盛り上がる分も空けておく
    $('acts').style.marginBottom = up ? up(g?.dream ? 210 : 101 + n) + 'px' : ''; $('pop').style.bottom = (buttons.length ? lift + n : $('acts').textContent ? low + n : em && !touch ? 158 : 138) - ($('pop').querySelector('.bark') && !buttons.length ? 15 : 0) + 'px'; clear(); };
  function fit() {
    const W = innerWidth, H = innerHeight, b = document.body, f = $('fit');
    const full = Math.min(W, H * 860 / 905), both = (W - full) / 2 >= 228, wide = !both && Math.min((W - 260) / 860, H / 905) >= Math.min(W / 860, (H - 330) / 905);
    const was = b.className; b.classList.toggle('both', both); b.classList.toggle('wide', wide); b.classList.toggle('tall', !both && !wide); b.classList.toggle('thin', both && (W - full) / 2 < 330); // thin: 左右の欄が細い
    b.style.setProperty('--stage', (both ? full : wide ? W - Math.max(260, Math.min(440, W - full)) : W) + 'px');
    b.style.setProperty('--rail', Math.max(260, Math.min(440, W - full)) + 'px');
    b.style.setProperty('--fit', Math.min(W * 905 / 860, H - 330) + 'px');
    // 左右に分ける幅がないときは、右の欄の札を1つの欄にまとめる
    const to = $(both ? 'side' : 'panel').querySelector('.bd');
    if (!to.contains($('p-aim'))) { const ps = ['p-push', 'p-wall', 'p-aim', 'p-risk', 'p-read', 'p-time'].map($); if (both) to.append(...ps); else $('p-now').after(...ps); panel.sync(); side.sync(); }
    const s = Math.min(f.clientWidth / 860, f.clientHeight / 905), y = (f.clientHeight - 905 * s) / 2, over = both || wide;
    b.classList.toggle('sm', s < 0.8); b.classList.toggle('xs', s < 0.4);
    $('stage').style.transform = `translate(${(f.clientWidth - 860 * s) / 2}px,${y}px) scale(${s})`;
    // 横長のときは、ポンなどのボタンを手牌のすぐ上に重ねる。半透明の説明は、その上に逃がす
    up = over ? h => y + h * s : null;
    lift = over ? 108 + 52 / s : 138; low = over ? Math.max(138, 108 + 32 / s) : 138; raise();
    if (slim()) $('p-cand').append($('sim')); else $('advice').after($('sim'));
    if (over) $('advice').before($('grade')); else $('sim').after($('grade')); // 縦長では、次の一手を先に見せる
    if (g && !$('gap').innerHTML === apart()) { $('win').innerHTML = winHtml(); $('gap').innerHTML = apart() ? gapHtml() : ''; panel.sync(); side.sync(); }
    panel.layout(); side.layout(); win?.layout();
  }

  // ---- 進行 ----
  // 見直したい打牌なら、切る前に止める。止めたら true
  function halt(a) {
    if (looped()) return haltAgain(a);
    if (g.exam || g.re || g.dream || g.joy || !set.stop || !advice?.list || g.pl[0].riichi) return false;
    const r = Bark.grade(g, advice, a.id, a.t === 'riichi');
    if (r.rank !== 'miss') return false;
    const f = Nag.facts(g, advice, a.id, a.t === 'riichi');
    if (set.nag === 'big' && !Nag.big(f, r.type)) return false;
    count(a, r);
    const say = Nag.pick(Nag.lines(g, f, r.type, NAMES, g.persona === 'show' ? g.style : {}, g.sec?.at === g.acts?.length && g.sec.s <= Judge.AWAY ? g.sec.s : 0), g.nags || []);
    g.nags = [say.key, ...(g.nags || [])].slice(0, 2);
    const at = g.acts?.length, note = () => { if (!g.log.some(l => l.redo && l.at === at)) g.log.push({ redo: true, rank: 'miss', text: r.text, at, cut: a.id, best: advice.best.id, hand: g.pl[0].hand.slice(), turn: g.pl[0].river.length + 1 }); };
    const redo = () => { note(); close(); sel = null; picking = false; saveG(g); render(); };
    open(`<h2>ちょっとまて！</h2><p class="tags">${mini(a.id)}${Nag.tags(f).map(t => `<span class="${t.hot ? 'hot' : ''}">${t.text}</span>`).join('')}</p><p id="why">${oshi(say.text)}</p>
      <div class="row"><button class="go" id="redo" type="button">考え直す</button><button id="tell" type="button">答えを見る</button><button id="force" type="button">このまま切る</button></div>`, redo, 'wait');
    Sound.play('stop'); Sound.say('ちょっと待て！', 0);
    $('redo').onclick = redo;
    $('tell').onclick = () => { peek = true; $('why').innerHTML = `${r.text}<br>おすすめは ${mini(advice.best.id)} です。`; $('tell').remove(); };
    $('force').onclick = () => { close(); forced = true; apply(0, a); };
    $('redo').focus({ preventScroll: true });
    return true;
  }
  // 決断までの時間。別のタブを見ている間と、ダイアログを開いている間は止める
  let clock = null, forced = false; // forced: 「ちょっとまて！」を振り切って切った
  const now = () => performance.now();
  function clockOn() {
    const at = g.acts?.length;
    if (!clock || clock.at !== at) clock = { at, ms: 0, from: null };
    if (clock.from === null && !document.hidden) clock.from = now();
  }
  function clockOff() { if (clock && clock.from !== null) { clock.ms += now() - clock.from; clock.from = null; } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clockOff(); else if (myTurn() && !dlg.open) clockOn(); });
  // 判定のための記録。止められたときも、最初に切ろうとした牌で数える
  function count(a, r) {
    const at = g.acts?.length;
    if (!g.judge || again() || g.judge.at === at) return;
    g.judge.at = at;
    if (clock?.at === at) { clockOff(); g.sec = { at, s: Math.round(clock.ms / 100) / 10 }; (g.times ??= []).push([g.sec.s, Coach.hard(advice) ? 1 : 0, r.rank === 'miss' ? r.type : 0]); }
    const aid = shown();
    teach(r, aid);
    g.judge[aid ? 'aidN' : 'n']++;
    const ph = (g.judge.ph ??= Phase.none())[Phase.at(Phase.turnOf(g))]; ph[0]++;
    if (r.rank !== 'miss') return;
    ph[1]++;
    g.judge[aid ? 'aidMiss' : 'miss']++;
    g.all.push({ type: r.type, name: Game.roundName(g), turn: g.pl[0].river.length + 1, text: r.text, cut: a.id, best: advice.best.id, riichi: advice.riichi || undefined, loss: lossOf(a.id), key: handKey(), start: g.start, acts: g.acts?.slice() });
  }
  const handKey = () => g.hand + '.' + g.honba;
  // 最善の打牌と比べた、最終ポイントの見込みの差。計算が出ていないときは undefined
  const lossOf = id => { const o = advice.list.find(x => x.k === kind(id)), d = o && advice.best.pt - o.pt; return d >= 0 ? Math.round(d * 100) / 100 : undefined; };
  // 上達に合わせて、指導の要素を1つずつ外したり戻したりする
  function teach(r, aid) {
    if (g.ace || !set.teach || hint() !== 'before') return;
    const x = Lesson.record(set.lesson, set, { type: r.rank === 'miss' ? r.type : '', threat: advice.threats.length > 0, fold: advice.mode === 'fold', aid });
    if (x) { set[x[0]] = x[1]; notify(x[1] ? '指導を戻します' : `ひとつ卒業。等級は「${Lesson.RANKS[Lesson.count(set.lesson)]}」`, x[2], 'lesson'); }
    Store.saveSettings(set);
  }
  // ブラウザに残っている対局の記録から、外す指導を決める。起動したときと、指導なしの対局が終わったときに呼ぶ
  async function reviewPast(first) {
    if (!set.teach) return;
    const all = await Store.records(), st = set.lesson;
    if (first && st.seen) return; // 起動時に見るのは最初の1度だけ。あとは打つたびに数えている
    st.seen = true;
    if (!st.ok) { st.ok = {}; st.best = 0; for (const k of Lesson.KEYS) if (!set[k] && !st.pin[k]) st.ok[k] = true; st.best = Lesson.count(st); }
    for (const [k, v] of Lesson.review(st, set, all)) set[k] = v;
    Store.saveSettings(set);
  }
  // 等級と、指導の要素ごとの進み具合
  function rankHtml() {
    const st = set.lesson, n = Lesson.count(st), best = Math.max(st.best || 0, n), o = Lesson.own(st), R = Lesson.RANKS;
    return `<p class="big">${R[n]}</p><ol class="ranks">${R.map((r, i) => `<li class="${i <= n ? 'got' : i <= best ? 'was' : ''}">${r}</li>`).join('')}</ol>
      <p>${n < 5 ? `指導が${n}つ外れています。あと1つ外れると「${R[n + 1]}」です。` : '指導がすべて外れました。'}${best > n ? `最高到達は「${R[best]}」です。` : ''}</p>
      <p>${o ? `答えを見ずに打った${o.n}打のうち、見直したい打牌は${Math.round(o.rate * 100)}%。${About.exam}なら<b>${Judge.level(o.rate)}前後</b>が目安です。${n >= 3 ? `${About.exam}に挑む時期です。` : ''}` : `答えを見ずに40打打つと、${About.exam}ならどの級かの目安が出ます。`}</p>
      <ul class="yk col">${Lesson.KEYS.map(k => `<li><b>${Lesson.ITEMS[k].name}</b> ${st.ok?.[k] ? '<b class="plus">卒業</b>' : ''}<small>${Lesson.note(st, set, k)}</small></li>`).join('')}</ul>
      <p class="note">等級は、実績で外れた指導の数で決まる練習中の目安です。指導が戻ると1つ下がりますが、最高到達は残ります。手で消した指導は数えません。${set.teach ? '' : 'いまは自動で減らす設定が切れているので、等級は動きません。'}</p>`;
  }
  // 推し守り検定の、直近10対局でのいまの級。まだなら null
  function gradeNow(list) {
    const ex = list.filter(r => r?.judge && r.obs && r.exam).slice(-10), one = ex.length && Judge.result(ex.reduce((a, r) => { for (const k in a) a[k] += r.judge[k] || 0; return a; }, { n: 0, miss: 0, aidN: 0, aidMiss: 0 }));
    return one ? { level: one.level, tmp: ex.length < 3 } : null;
  }
  // タイトル画面の札: 今の等級と、次に覚える勝ち方
  async function goalFill() {
    const all = await Store.records(), e = $('mystep'); if (!e) return;
    const w = Lesson.ways(all), lv = gradeNow(all);
    e.innerHTML = `<span class="now"><small>いまの等級</small><b>${Lesson.RANKS[Lesson.count(set.lesson)]}</b>${lv ? `<i>${About.exam} ${lv.level}${lv.tmp ? '(暫定)' : ''}</i>` : ''}</span>
      <span class="next">${w.next ? `<small>次に覚える勝ち方</small><b>${w.next.name}</b><i>残り${w.left}つ</i>` : '<small>覚える勝ち方</small><b>すべて覚えました</b>'}</span>`;
  }
  async function showGoal() {
    stopTimer();
    const w = Lesson.ways(await Store.records()), x = w.next, un = k => k.base === 'n' ? '打牌' : '攻められたときの打牌';
    const st = k => k.ok ? `${un(k)}${k.n}回でミス${k.m}回` : k.n < k.need ? `答えを見ない${un(k)}が、あと${k.need - k.n}回で判定${k.seen ? `。最近のミス${k.seen}回` : ''}` : `${un(k)}${k.n}回でミス${k.m}回。${Math.floor(k.n * k.max)}回以下が目安`;
    open(`<h2>等級と、覚える勝ち方</h2>
      ${pg('覚える勝ち方', `<div class="col keep"><p>${x ? '次に覚える勝ち方' : '覚える勝ち方'}</p><p class="big">${x ? x.name : 'すべて覚えました'}</p><p>${x ? x.tip : `次は「${About.exam}」で成果を見せましょう。ミスが増えた勝ち方は、またここに戻ります。`}</p>
        <p class="note">${!x ? '' : x.seen ? `直近${w.games}対局で、これに当たるミスが${x.seen}回ありました。覚えた目安に対して、いちばん多いミスです。` : 'まだミスの記録が少ないので、基本の順に出しています。対局を終えるたびに選び直します。'}</p></div>
        <ul class="yk col ways">${w.all.map(k => `<li${k === x ? ' class="on"' : ''}><b>${k.name}</b> ${k.ok ? '<b class="plus">覚えた</b>' : ''}<small>${st(k)}</small></li>`).join('')}</ul>`, 'split')}
      ${pg('練習の等級', rankHtml(), 'split')}
      <div class="row"><button class="go" id="gplay" type="button">${x ? `${About.re.title}で練習する` : `${About.exam}に挑む`}</button>${x ? '<button id="gread" type="button">戦い方講座で読む</button>' : ''}<button id="gback" type="button">タイトル画面に戻る</button></div>`, showHome);
    $('gplay').onclick = () => showPrep(x ? 0 : 1); $('gback').onclick = showHome;
    if (x) $('gread').onclick = () => showLecture(showGoal, x.lec);
  }
  // タイトル画面の成績の札。数字は最近20対局まで。押すと「まとめ」が開く
  const LAST = 20, chips = (l, n) => `<span class="chips" role="img" aria-label="最近の順位、新しい順に${l.slice(-n).reverse().map(x => x.rank + '位').join('、')}">${l.slice(-n).reverse().map(x => `<b class="r${x.rank}">${x.rank}</b>`).join('')}</span>`;
  async function recFill() {
    const l = Growth.ok(await statsAll()).slice(-LAST), e = $('myrec'); if (!e) return;
    if (!l.length) { e.innerHTML = '<span><small>あなたの成績</small><i class="yet">1対局打ち終えると、ここに出ます</i></span>'; return; }
    const v = Growth.values(l), pc = x => Math.round(x * 100) + '%';
    e.innerHTML = `<span><small>平均順位</small><b>${v.rank.toFixed(2)}位</b></span><span class="late"><small>最近</small>${chips(l, 8)}</span>${v.h ? `<span class="more"><small>和了率</small><i>${pc(v.win)}</i></span><span class="more"><small>放銃率</small><i>${pc(v.deal)}</i></span>` : ''}<span class="open">成績を見る</span>`;
  }
  // 成績。1枚目は結論だけ。数字ごとに、ふつうと比べて良いかどうかを言葉でも出す
  async function showStats(tab = '') {
    stopTimer(); await syncAlbum(); const album = Album.fix(Store.album());
    const all = await statsAll(), ok = Growth.ok(all), l = ok.slice(-LAST), d = Growth.split(all), v = Growth.values(l, d.own), few = v.h < 30, w = Growth.words(d);
    const tile = key => {
      const a = Growth.AXES.find(x => x.key === key), x = v[key], p = x === null ? null : Growth.point(a, x), c = p === null ? '' : p >= 60 ? 'good' : p >= 40 ? 'soso' : 'low';
      return `<li class="${c}"><small>${{ rank: '平均順位', win: '和了率', deal: '放銃率', pts: '和了の平均点', acc: '正確さ', fold: '降りの正確さ' }[key]}</small><b>${x === null ? 'まだ' : a.show(x)}</b><i>${c ? { good: '良い', soso: 'ふつう', low: 'これから' }[c] : ''}</i><em>ふつうは${a.show(a.at[1])}${key === 'deal' ? '<s>、低いほど良い</s>' : ''}</em></li>`;
    };
    open(`<h2>あなたの成績</h2>${pg('まとめ', !l.length ? `<p class="big">まだ成績がありません</p><p>${all.length ? 'やり直した局のある対局は、数えていません。' : ''}1対局を最後まで打つと、順位、和了率、放銃率がここに並びます。</p>` : `<div class="keep"><p class="sum"><span>最近の${l.length}対局</span>${chips(l, 10)}<small>左が新しい</small></p><ul class="tiles">${['rank', 'win', 'deal', 'pts', 'acc', 'fold'].map(tile).join('')}</ul>${w ? `<p class="say">${d.k ? `はじめの${d.k}対局と最近の${d.k}対局を比べると、` : ''}${w}</p>` : ''}${few ? '<p class="note">局数がまだ少ないので、数字は大きく振れます。</p>' : ''}</div>`, 'one')}
      ${pg('グラフ', await statsHtml(), slim() ? 'one' : 'split')}${pg('リスト', await listHtml())}${pg('役', yakuPage(album), 'one')}${pg('トロフィー', troPage(album, albumCtx(await Store.records())), 'one')}${pg('相手', matesPage(), 'one')}
      <div class="row"><button class="go" id="sgoal" type="button">覚える勝ち方</button><button id="sback" type="button">タイトル画面に戻る</button></div>`, showHome);
    drawTrend(); $('sgoal').onclick = showGoal; $('sback').onclick = showHome; bindYaku(album); dlg.querySelectorAll('.mates button').forEach(b => { b.onclick = () => arrive([b.dataset.k], null, '閉じる'); }); if (typeof tab === 'string' && tab) win.show(tab);
  }
  // 全員の打ち筋を数える(個性の観察と、あなたのタイプ判定に使う)
  function observe(p, a) {
    if (!g.obs || again() || a.t !== 'discard' || g.pl[p].riichi) return;
    const q = g.pl.findIndex((P, i) => i !== p && P.riichi);
    if (q < 0) return;
    Judge.defend(g.obs[p], Read.choice(g, p, a.id), p === 0 && !!advice?.best && advice.best.k === kind(a.id));
  }
  // ---- 役の一覧とトロフィー(album.js) ----
  const albumCtx = r => ({ r: Growth.ok(r), pass: set.guard?.pass || 0, foes: Cast.KEYS });
  // 和了った局を足す。1手戻った局、打ち直した局、未来設計と運命の一局は、先を知って打てるので数えない
  function collect() {
    const r = g.result; g.fresh = undefined; if (g.phase !== 'end' || again() || drill || g.dream || g.joy || looped() || g.re || g.fate || r.type !== 'win') return;
    const a = Album.fix(Store.album()), at = new Date().toISOString(), w = r.wins.find(x => x.p === 0), g0 = { ...g, scores: r.before }, v = reviewWin(), key = `${g.start?.pl?.[0].hand.join('') || g.pl[0].hand.join('')}.${g.hand}.${g.honba}`;
    const o = w ? Album.win(a, { total: w.r.total, base: w.r.base, yaku: w.r.yaku.map(y => y[0]), dora: w.r.yakuman ? 0 : w.r.yaku.filter(y => /ドラ/.test(y[0])).reduce((s, y) => s + y[1], 0), turn: Math.max(1, g.pl[0].river.length + (w.from === null ? 1 : 0)), tsumo: w.from === null, ippatsu: w.r.yaku.some(y => y[0] === '一発'), climbed: r.over && Game.ranking(g0)[0] !== 0 && Game.ranking(g)[0] === 0 }, key, at, { foes: Cast.KEYS })
      : { fresh: [], ...Album.award(a, { lucky: v?.tone === 'good' && v.key !== 'light', foes: Cast.KEYS }, at) };
    if (o.a !== a) Store.saveAlbum(o.a); const come = invite();
    if (o.fresh.length || o.tro.length) { g.fresh = { yaku: o.fresh, tro: o.tro, n: Album.kinds(o.a) }; if (g.exam) g.tro = [...(g.tro || []), ...o.tro]; } // 検定では局ごとに知らせず、対局後にまとめて出す
    if (come.length) g.fresh = { yaku: [], tro: [], n: 0, ...g.fresh, come };
  }
  const troLine = l => l?.length > 1 ? `<div class="trow many"><small>トロフィーを${l.length}個獲得</small><ul>${l.map(Album.trophy).filter(Boolean).map(t => `<li>${Album.cup(t, true)}<b>${t.name}</b></li>`).join('')}</ul></div>` : (l || []).map(id => { const t = Album.trophy(id); return t ? `<p class="trow">${Album.cup(t, true)}<span><small>トロフィー獲得</small><b>${t.name}</b>${t.how}</span></p>` : ''; }).join('');
  const freshHtml = () => g.fresh && !g.exam ? `${joinHtml(g.fresh.come)}${troLine(g.fresh.tro)}${g.fresh.yaku.length ? `<p class="rev2"><b>はじめて和了った役</b>${g.fresh.yaku.join('、')} <small>(全${Album.YAKU.length}種類のうち${g.fresh.n}種類を達成)</small></p>` : ''}` : '';
  // これまでの記録から取れる分は、黙って渡す
  // 条件を満たした対戦相手を呼ぶ。hush: 起動したときに、これまでの記録の分を黙って足す
  let past = [];
  function invite(hush) {
    const o = Unlock.step(set.mates, { a: Album.fix(Store.album()), r: past }); if (o.mates.length === set.mates?.length) return [];
    set.mates = o.mates; set.came = { ...set.came, ...o.by }; if (!hush) { g.joined = [...new Set([...(g.joined || []), ...o.now])]; set.greet = [...new Set([...(set.greet || []), ...o.now])]; } Store.saveSettings(set); return o.now;
  }
  // 登場シーン(arrive.js)。set.greet: まだ登場シーンを見せていない人、set.came: {キー: 来たきっかけ 'how'(条件) か 'n'(対局数)}
  const cameBy = k => ({ how: `きっかけ: ${Unlock.how(k)}`, n: `きっかけ: ${Unlock.EVERY}対局ごとに1人` })[set.came?.[k]] || '';
  const arrive = (list, done, end) => Arrive.play({ list, done, end, why: cameBy, still: matchMedia('(prefers-reduced-motion:reduce)').matches });
  function greet(then) { // 見せるものがあれば流して true。終わったら then
    const l = (set.greet || []).filter(k => set.mates.includes(k) && Arrive.ACT[k]); if (!set.greet?.length) return false;
    set.greet = []; Store.saveSettings(set); if (!l.length || off('join') || navigator.webdriver) return false; // 自動の確認では出さない(test/arrive.js だけ出す)
    clockOff(); if (dlg.open) dlg.close(); arrive(l, then, '結果を見る'); return true;
  }
  const joinHtml = l => l?.length ? `<div class="join"><p><b>新しい対戦相手が来ました</b>次の対局から、卓に着くことがあります。</p><ul>${l.map(k => `<li>${Cast.svg(k)}<span>${Cast.LIST[k].name}</span></li>`).join('')}</ul></div>` : '';
  async function syncAlbum() { const a = Album.fix(Store.album()), o = Album.award(a, albumCtx(await Store.records()), new Date().toISOString()); if (o.tro.length) Store.saveAlbum(o.a); return o; }
  const day = s => { const d = new Date(s); return isNaN(d) ? '' : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
  const yakuPage = a => `<p class="sum"><span><b>${Album.kinds(a)}</b> / ${Album.YAKU.length}種類</span>${a.best ? `<span>最高 <b>${num(a.best.total)}点</b></span>` : ''}<small>役を押すと、作り方と記録が出ます</small></p>${Album.GROUPS.map(([name, l], i) => `<div class="keep yg"><h3><span>${name}</span><small data-g="${i}">${l.filter(y => a.yaku[y[0]]).length} / ${l.length}</small></h3><div class="ycs">${l.map(y => { const o = a.yaku[y[0]]; return `<button type="button" class="yc${o ? ' on' : ''}" data-y="${y[0]}" aria-pressed="false">${y[0]}<i>${o ? `${o.n}回` : 'まだ'}</i></button>`; }).join('')}</div></div>`).join('')}`;
  const troPage = (a, c) => `<p class="sum"><span><b>${Album.TROPHIES.filter(t => a.got[t.id]).length}</b> / ${Album.TROPHIES.length}個</span><small>1手戻った局と、やり直した局は数えません</small></p><ul class="tros">${Album.TROPHIES.map(t => { const at = a.got[t.id], p = !at && t.prog ? t.prog({ ...c, a }) : null; return `<li class="keep${at ? ' on' : ''}">${Album.cup(t, !!at)}<span><b>${t.name}</b><small>${t.how}</small><em>${at ? day(at) : p && p[1] > 1 ? `${Math.min(p[0], p[1])} / ${p[1]}` : 'まだ'}</em></span></li>`; }).join('')}</ul>`;
  const matesPage = () => `<p class="sum"><span><b>${Cast.KEYS.filter(k => set.mates.includes(k)).length}</b> / ${Cast.KEYS.length}人</span><small>金の枠の相手を押すと、登場シーンを見られます</small></p><ul class="mates">${Cast.KEYS.map(k => { const c = Cast.LIST[k], pic = Cast.svg(k); return `<li>${!set.mates.includes(k) ? `<div class="lock"><i aria-hidden="true">？</i><span><b>？？？</b>${Unlock.how(k)}</span></div>` : Arrive.ACT[k] ? `<button type="button" data-k="${k}">${pic}<span><b>${c.name}</b><em>登場シーン</em></span></button>` : `<div>${pic}<span><b>${c.name}</b>最初からいる相手</span></div>`}</li>`; }).join('')}</ul>`;
  function bindYaku(a) {
    dlg.querySelectorAll('.yc').forEach(b => { b.onclick = () => {
      const was = b.getAttribute('aria-pressed') === 'true', n = b.dataset.y, y = Album.INFO[n], o = a.yaku[n];
      dlg.querySelectorAll('.yc').forEach(x => x.setAttribute('aria-pressed', false)); dlg.querySelectorAll('.yg h3 small').forEach((e, i) => { const l = Album.GROUPS[i][1]; e.className = ''; e.textContent = `${l.filter(q => a.yaku[q[0]]).length} / ${l.length}`; });
      if (was) return; b.setAttribute('aria-pressed', true); const e = b.closest('.yg').querySelector('small'); e.className = 'how';
      e.textContent = `${n}(${y.han >= 13 ? '役満' : `${y.han}翻`}${y.open ? y.open < y.han ? `、鳴くと${y.open}翻` : '' : '、門前だけ'}) ${y.how}${o ? ` 最高${num(o.best)}点、初めては${day(o.at)}。` : ''}`;
    }; });
  }
  function closeHand() {
    if (g.exam && g.guard && g.result.wins?.[0].from === 0) g.guard = Guard.hit(g.guard, g.result.wins.reduce((a, w) => a + w.r.total, 0));
    if (g.story) g.story = Story.add(g.story, g); // 前の版から途中の対局には記録がないので、作らない
    for (const m of g.all || []) if (m.key === handKey() && m.d === undefined) m.d = g.result.delta[0];
    if (!g.obs) return;
    if (!again()) g.obs.forEach((o, p) => {
      o.h++; if (Game.isOpen(g.pl[p])) o.call++; if (g.pl[p].riichi) o.ri++;
      for (const w of g.result.wins || []) { if (w.p === p) { o.win++; o.pts += w.r.total; for (const y of w.r.yaku) if (!/ドラ/.test(y[0])) o.yaku[y[0]] = (o.yaku[y[0]] || 0) + 1; } }
      if (g.result.wins?.[0].from === p) o.deal++;
      if (p === 0) { const x = Judge.shape(g, 0); if (x) Judge.addShape(o, x); } // 門前の手に付きそうだった役
    });
    if (g.start) g.book.push((g.retry ? `(次の局は、やり直し${g.retry}回目。前に打った内容を知っている)\n` : g.mat ? `(次の局は、打ったあとに${g.mat}回戻って選び直したやり直し。一部の打牌は、その先を見たあとのもの)\n` : '') + Judge.handText(g.start, g.acts, g.result, NAMES, g.log));
  }
  // 禁断のモード: 同じ配牌と同じ山で、この局を最初から打ち直す。CPUも山も変えない
  function redoHand() { if (!g.exam) rollback(0); }
  // 局の途中の n 手目の直前まで戻す。more は引き継ぐもの(引き返した記憶)
  function rollback(at, more = {}) {
    stopTimer(); stopLive(); close(); Fx.clear(); dared = null; hold = 0;
    const { tally, judge, all, obs, book, who, persona, times } = g, n = (g.retry || 0) + 1;
    const tries = [...(g.tries || []), ...(g.result ? [{ n: g.retry || 0, d: g.result.delta[0] }] : [])];
    const { start, purse, story, backs, path } = g, acts = g.acts.slice(0, at), log = at ? g.log.filter(l => l.at < at) : [];
    g = Sim.rebuild(start, acts);
    Object.assign(g, { tally, judge, all, obs, book, who, persona, times, guess: {}, log, started: true });
    Object.assign(g, { start, acts, purse, story, backs, path, loop: newLoop(), spots: [], retry: n, tries, redone: true, ...more });
    if (!more.loop && at) retrack();
    advice = lastGrade = shout = since = null; news = []; picking = skipWin = peek = choosing = false; sel = hov = clock = null;
    saveG(g); tick();
  }
  // ---- 1手ずつの行き来(指導つきの対局) ----
  // 前に選んだ打牌、鳴き、見送りの場面へ、何度でも戻り、進める。戻ってから別の手を選ぶと、そこから新しい流れになる
  // g.ahead: 戻っている間だけ持つ、いちばん先まで打った流れ {acts, log, spots}
  const stepOn = () => !!g.started && guided() && !choosing && g.phase !== 'over';
  const nextSpot = () => g.ahead?.spots.find(s => s.at > g.acts.length);
  function step(d) {
    if (!stepOn() || !g.start) return;
    const line = g.ahead || { acts: g.acts, log: g.log, spots: g.spots }, s = d < 0 ? g.spots.at(-1) : nextSpot(); if (d < 0 ? !s : !g.ahead) return;
    const at = s ? s.at : line.acts.length, { retry, tries, mat, redone } = g, a = line.acts[at]?.[1];
    g.acts = line.acts; g.log = line.log; looking = false;
    rollback(at, { retry, tries, mat, redone, ahead: at < line.acts.length ? line : undefined });
    Sound.play('tile', 0);
    if (s) notify(`${s.turn}巡目`, `前は${SPOT[s.t] ? `「${SPOT[s.t]}」を選びました` : `${mini(s.id)}を切りました`}。${a && d < 0 ? 'ほかの手を選ぶと、ここから新しい流れになります。' : ''}`, 'step');
    else if (g.phase !== 'end') notify('いちばん先', 'ここからは、まだ打っていない場面です。', 'step');
  }
  // 戻った場面で1手進んだとき。前と同じ手なら同じ流れの途中、違う手なら新しい流れ。もう数え終わった局の終わりに着いたら true
  function follow(p, a) {
    const line = g.ahead; if (!line) return false;
    const i = g.acts.length - 1, was = line.acts[i];
    if (was && was[0] === p && Dream.same(was[1], a)) { if (g.acts.length < line.acts.length) return false; delete g.ahead; return g.phase === 'end'; }
    const old = line.log.find(l => l.at === i && !l.redo && l.rank === 'miss'), first = !g.redone;
    delete g.ahead; g.mat = (g.mat || 0) + 1; g.redone = true;
    g.log.push(...line.log.filter(l => l.redo && l.at === i), ...(old ? [{ ...old, redo: true, forced: undefined }] : [])); // 最初に切った牌は、ふりかえりに残す
    if (first) notify('新しい流れ', '等級に数えるのは、最初に選んだ手だけです。この対局は平均順位に入りません。');
    return false;
  }
  // 待った: 打ったあとに自分から声をかけ、直前に選んだ打牌、鳴き、見送りの前へ戻る。局が終わったあとは「引き返す」を使う
  const waitSpot = () => g.started && !g.exam && !g.won && g.phase !== 'end' && g.phase !== 'over' ? g.spots?.at(-1) : null;
  function takeBack() {
    if (g.dream) return showForks();
    if (stepOn()) return step(-1);
    const s = waitSpot(); if (!s) return;
    if (g.joy) { rollback(s.at, { mat: 1 }); Sound.play('stop'); return notify('待った！', `${s.turn}巡目の${SPOT[s.t] ? '選択' : '打牌'}の前に戻りました。何度でも戻れます。`, 'joy'); }
    const c = costOf(s); if (c > purse()) return;
    if (re()) { rewind(g.spots.length - 1, true); return Sound.say('ちょっと待って！', 0); }
    const go = () => {
      const old = g.log.find(l => l.at === s.at && !l.redo && l.rank === 'miss'), kept = g.log.filter(l => l.at === s.at && l.redo);
      spend(c); rollback(s.at, { retry: g.retry, tries: g.tries, mat: (g.mat || 0) + 1 });
      g.log.push(...(kept.length || !old ? kept : [{ ...old, redo: true, forced: undefined }])); saveG(g); // 最初に切った牌は、ふりかえりに残す
      Sound.play('stop'); Sound.say('ちょっと待って！', 0);
      notify('ちょっとまって！', `${s.turn}巡目の${SPOT[s.t] ? '選択' : '打牌'}の前に戻りました。残り${purse()}pt`);
    };
    if (g.redone) return go();
    stopTimer();
    const back = () => { close(); tick(); };
    open(`<h2>ちょっとまって！</h2><p>${s.turn}巡目、${SPOT[s.t] ? `「${SPOT[s.t]}」を選ぶ前` : `${mini(s.id)}を切る前`}に戻します。${c}pt使います(残り${purse()}pt。1対局で使えるのは${g.fate ? Purse.FATE : Purse.LIMIT}ptまで)。</p><p class="note">等級と診断には、最初に選んだほうを数え、この局の続きは数えません。待ったをかけた対局は平均順位に入りません。この対局では、次から確かめずに戻します。</p>
      <div class="row"><button class="go" id="goback" type="button">打ち直す</button><button id="nowait" type="button">やめる</button></div>`, back, 'wait');
    $('goback').onclick = go; $('nowait').onclick = back;
    $('goback').focus({ preventScroll: true });
  }
  const tryName = n => n ? `やり直し${n}回目` : '最初';
  const triesHtml = () => g.retry ? `<h3>やり直しの結果</h3><ul class="yk">${[...g.tries, { n: g.retry, d: g.result.delta[0], now: true }].map(t => `<li><b>${tryName(t.n)}</b>${t.now ? '(今回)' : ''} ${sign(t.d)}</li>`).join('')}</ul><p class="note">持ち点は今回の結果で進みます。級や成績には数えません。</p>` : '';
  let dared = null; // 危ない牌を切って、当たるかどうかを待っているところ
  // 推し守り検定で危険牌を通したとき、相手が驚く。切る前には何も知らせない。驚くのは、その牌で当たる見込みがいちばん高い人ではない人(手の内の手がかりにしない)
  const GASPS = ['えっ、それ切るの！？', 'ちょっ、危ないって！', 'うそ、通った……！？', 'ひえっ、心臓に悪い！'], HARD = ['そこしかなかったか……', '苦しいところ、通ったね……'], GASP = 4500; // HARD は、ほかに安全な牌がなかったとき
  let gasp = null;
  const gaspHtml = () => { const x = gasp; return x && inHand() && x.at === g.hand + '.' + g.honba ? [`<div class="bub gasp b${x.q}" role="status">${faceHtml(x.q)}<strong>${x.text.replace('、', '、<wbr>')}</strong><span>${kname(x.k)}は危険牌</span><span>放銃率 約${x.v.toFixed(0)}%</span>${x.tight ? '<span>ほかに安全牌なし</span>' : ''}</div>`] : []; };
  function shock({ v, k, q }) {
    if (off('gasp')) return;
    const who = [1, 2, 3].filter(p => p !== q && !g.pl[p].riichi), l = g.tight ? HARD : GASPS, n = g.acts?.length || 0;
    const x = gasp = { v, k, q: who.length ? who[n % who.length] : q === 1 ? 2 : 1, tight: g.tight, text: l[n % l.length], at: g.hand + '.' + g.honba };
    Sound.play('stop'); Sound.say(x.text, x.q); render();
    setTimeout(() => { if (gasp !== x) return; document.querySelector('.gasp')?.classList.add('bye'); setTimeout(() => { if (gasp === x) { gasp = null; render(); } }, FADE); }, GASP);
  }
  // 親番が来た、連荘になった、親が流れたときの、相手のひとこと。was は前の局の親。最初の局では null
  let talk = null, oyaSaid = { of: null, l: [] }; // oyaSaid: この対局で言った、親番のひとこと
  const talkHtml = q => { const t = talk?.list.find(x => x.q === q); return t && inHand() && talk.at === [g.started, g.hand, g.honba].join() ? `<${playing() && on('bub') ? `button type="button" data-q="${q}"` : 'div'} class="bub gasp talk b${q}">${faceHtml(q, q === Game.dealer(g) ? ' <em class="odc">親</em>' : '')}<strong>${t.text.replace(/([、。！？…])(?=.)/g, '$1<wbr>')}</strong></${playing() && on('bub') ? 'button' : 'div'}>` : ''; };
  function talkOya(was = null) {
    talk = null; const d = Game.dealer(g), list = []; g.run = was === d ? (g.run || 0) + 1 : 0; if (oyaSaid.of !== g.started) oyaSaid = { of: g.started, l: [] };
    if (off('oya') || g.phase === 'over' || g.dream || g.joy) return; // 未来設計では、並べたツモ牌を隠さない
    const add = (q, when) => { if (!q) return; const text = Oya.pick(castOf(q), when, g, q, oyaSaid.l); oyaSaid.l.push(text); list.push({ q, text }); };
    if (was === d) add(d, 'ren'); else { if (was !== null) add(was, 'gone'); add(d, 'oya'); }
    if (list.length) chatter(list);
  }
  // 相手のひとことを、席の吹き出しに数秒出す
  function chatter(list) {
    const x = talk = { list, at: [g.started, g.hand, g.honba].join() }, v = list.at(-1); Sound.say(v.text, v.q);
    setTimeout(() => { if (talk !== x) return; for (const e of document.querySelectorAll('.talk')) e.classList.add('bye'); setTimeout(() => { if (talk === x) { talk = null; drawBubs(); } }, FADE); }, GASP);
  }
  // ---- 席を外す。戻るまで対局と考慮時間を止め、その間は相手3人がおしゃべりする ----
  // 待つ画面には、順位、必要な点、これからの戦術もまとめて出す
  const canLeave = () => !atHome && inHand() && !riding();
  // 席を外している間に見る、作戦のまとめ。[順位と点数, これからの戦術]。戦術は、指導を出している対局だけ
  function briefHtml() {
    const order = Game.ranking(g), me = order.indexOf(0), known = guided() || g.exam, t = known ? Edge.goal(g) : null, f = x => x ? x.text.replace(/\d+/g, n => num(+n)) : '役満でも不足';
    const left = Array.from({ length: Math.max(0, g.length - g.hand - 1) }, (_, i) => g.hand + 1 + i), own = left.find(h => (g.first + h) % 4 === 0), dealer = Game.dealer(g) === 0;
    const ladder = `<ol class="lad">${order.map((p, i) => { const d = g.scores[p] - g.scores[0]; return `<li class="${p ? '' : 'me'}"><b>${i + 1}位</b><span>${NAMES[p]}${p === Game.dealer(g) ? '<em>親</em>' : ''}</span><strong>${num(g.scores[p])}</strong><small>${p ? `${d > 0 ? '+' : d < 0 ? '−' : '±'}${num(Math.abs(d))}` : ''}</small></li>`; }).join('')}</ol>`;
    let need = '', plan = '';
    if (t) {
      const x = planHtml(), top = t.rows[0], far = me > 0 && t.to && !(t.to.kind === 'up' && t.to.rank === 1) && t.to.kind !== 'reach' && !top.me;
      need = `<h3>勝つための点数</h3><p class="bg"><b>${x.head}</b><span>${x.gap}</span></p>${x.ways}${far ? `<p class="far"><b>1位の${NAMES[top.q]}まで${yen(top.diff)}</b>直撃${f(top.direct)}、ツモ${f(top.tsumo)}、ほかの人から${f(top.other)}</p>` : ''}`;
    }
    if (known) {
      const x = planHtml(), p = x.p, a = guided() && shown() && !g.pl[0].riichi ? aims()[0] : null, li = [], add = (h, b, s = '') => li.push(`<li><small>${h}</small><b>${b}</b>${s ? `<span>${s}</span>` : ''}</li>`);
      if (guided() && g.pl[0].riichi) add('いまの手', 'リーチ中。あとは当たり牌を待つだけ');
      else if (x.fold) add('いまの手', '降りる場面。安全な牌から切れ', '振り込まずに局を終えて、次の局に勝負を残す。');
      else if (a) add('いまの手', `${a.label}で${yen(t.pt)}以上を目指す`, p ? `あと${p.need.length}枚: ${[...new Set(p.need.map(kind))].map(kname).join('・')}。${x.how ? x.how + '。' : ''}` : x.how ? x.how + '。' : '');
      if (x.d) add('親番の使い方', x.d.title, x.d.text);
      if (guided() && flow && !x.fold && !g.pl[0].riichi) add(`${flow.name}の打ち方`, flow.title, flow.text);
      add('残りの局', left.length ? `このあと${left.length}局` : 'この局が最後', `${dealer ? 'いまがあなたの親番。' : ''}${own !== undefined ? `あなたの親番は${Game.roundName({ ...g, hand: own })}に来る。` : dealer ? '' : 'あなたの親番は、もう来ない。'}`);
      plan = `<ul class="tac">${li.join('')}</ul>`;
    }
    return [`${ladder}${need}`, plan];
  }
  function leave() {
    if (!canLeave() || dlg.open) return;
    stopTimer(); sweep(); const t0 = Date.now(), who = { 1: castOf(1), 2: castOf(2), 3: castOf(3) }, next = Chat.script(who); let timer2 = 0, clock2 = 0;
    const secs = () => Math.floor((Date.now() - t0) / 1000), stamp = () => { const s = secs(); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const back = () => { clearTimeout(timer2); clearInterval(clock2); Sound.hush(); close(); stir(); if (!g.dream) { const q = 1 + (g.acts?.length || 0) % 3; chatter([{ q, text: Chat.LINES[who[q]].back }]); drawBubs(); } if (myTurn()) clockOn(); else tick(); };
const [rank, plan] = briefHtml(), wide = innerWidth >= 900 && innerHeight >= 600, page = !plan ? pg('', rank, 'br') : wide ? pg('', `<div class="br2"><div>${rank}</div><div><h3>これからの戦術</h3>${plan}</div></div>`, 'br one') : pg('順位と点数', rank, 'br') + pg('戦術', plan, 'br');
    open(`<h2>${Game.roundName(g)} 作戦会議</h2>${page}<div class="row"><button class="go" id="awb" type="button">戻りました</button></div>`, back, 'away');
    { // キャラのおしゃべりは、ページをめくっても見えるように下の帯に置く
      const el = document.createElement('div'); el.className = 'aw'; el.innerHTML = `${[3, 2, 1].map(q => `<div class="aq" data-q="${q}"><span class="af">${Cast.svg(who[q], 'normal')}<small>${Cast.LIST[who[q]].short}</small></span><p></p></div>`).join('')}<p class="awt">休憩<b id="awt">0:00</b></p>`; dlg.querySelector('.ft').prepend(el); win.layout();
    }
    const talkOn = () => {
      const [q, text, end] = next(secs()), box = dlg.querySelector(`.aq[data-q="${q}"]`); if (!box) return;
      for (const e of dlg.querySelectorAll('.aq')) e.classList.toggle('now', e === box);
      const p = box.querySelector('p'), n = p.cloneNode(false); n.innerHTML = text.replace(/([、。！？…])(?=[^、。！？…])/g, '$1<wbr>'); p.replaceWith(n); Sound.say(text, q);
      timer2 = setTimeout(talkOn, (end ? 12000 : 5000) + (secs() > 300 ? 12000 : 0)); // 返事は少し間を置き、話題が変わるときは長めに黙る。5分を過ぎたら、口数を減らす
    };
    timer2 = setTimeout(talkOn, 500); clock2 = setInterval(() => { if ($('awt')) $('awt').textContent = stamp(); }, 500);
    $('awb').onclick = back; $('awb').focus({ preventScroll: true });
  }
  $('away').onclick = () => { $('away').blur(); leave(); };
  // ボタンを押さずに、あなたの番で長く止まっていると、相手がいら立つ。画面を触っている間は、考えている途中とみて数えない
  const MAD = [40, 80, 140]; let still = Date.now(), madN = 0;
  function stir() { still = Date.now(); madN = 0; }
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(e, stir, { capture: true, passive: true });
  setInterval(() => {
    if (!g || document.hidden || dlg.open || !canLeave() || g.dream || off('mad') || !(g.phase === 'react' ? myActs().length > 1 : g.turn === 0)) return stir();
    if (madN < MAD.length && Date.now() - still >= MAD[madN] * 1000) { const q = 1 + ((g.acts?.length || 0) + madN) % 3; chatter([{ q, text: Chat.LINES[castOf(q)].mad[madN++] }]); drawBubs(); }
  }, 1000);
  function apply(p, a) {
    const from = g.turn; if (!p && a.t !== 'pass') { board.open = tora = false; toraDue = a.t === 'riichi' && !off('tora') && !turbo(); } // 打ったら、作戦ボードは縮める
    if (p === 0 && (a.t === 'discard' || a.t === 'riichi')) { const r = (set.fx || g.exam) && !g.pl[0].riichi ? Read.risks(g, 0)(kind(a.id)) : null; dared = r?.v >= Nag.RED ? { v: r.v, k: kind(a.id), q: r.by[0].q } : null; g.heat = r && g.exam ? r.v : undefined; }
    else if (p === 0) g.heat = undefined;
    // 論評のために、この局で切った牌の放銃率を控える。1手戻って選び直したら、そこから書き直す
    if (p === 0 && (a.t === 'discard' || a.t === 'riichi') && guided()) { const at = handKey() + '.' + (g.retry || 0), n = g.acts?.length || 0, v = Read.risks(g, 0)(kind(a.id)).v; g.peril = { at, l: [...(g.peril?.at === at ? g.peril.l.filter(x => x[0] < n) : []), [n, Math.round(v * 10) / 10]] }; }
    if (p === 0) g.tight = (a.t === 'discard' || a.t === 'riichi') && Read.choice(g, 0, a.id).tight; // 振り込んだとき、ほかに選びようがなかったか
    track(g, p, a);
    observe(p, a);
    const joyWas = g.joy && p === 0 && Game.waitsOf({ ...g.pl[0], hand: g.pl[0].hand.filter(i => i !== g.drawn) }).length > 0;
    if (p === 0 && (a.t === 'discard' || a.t === 'riichi') && advice?.list && !g.dream && !g.joy && !g.pl[0].riichi) {
      const r = Bark.grade(g, advice, a.id, a.t === 'riichi');
      lastGrade = r;
      count(a, r);
      g.log.push({ rank: r.rank, text: r.text, forced: forced || undefined, sec: g.sec?.at === g.acts?.length ? g.sec.s : undefined, calm: advice.mode === 'fold' && hint() !== 'off' ? (advice.list.find(o => o.k === kind(a.id))?.danger ?? 99) <= advice.best.danger + 1 : undefined, at: g.acts?.length, cut: a.id, best: advice.best.id, hand: g.pl[0].hand.slice(), turn: g.pl[0].river.length + 1 });
      if (!again()) g.tally[r.rank]++;
    }
    const had = p === 0 && (a.t === 'discard' || a.t === 'riichi') && set.fx ? Fx.kinds(g, g.pl[0].hand.filter(i => i !== g.drawn)) : null;
    const hands = g.phase === 'react' ? g.pl.map(P => P.melds.length) : null;
    const hope = g.dream && hands ? Dream.pick(g, Dream.plans(g)) : null;
    Game.act(g, p, a);
    g.acts?.push([p, a]);
    stopLive();
    if (a.t === 'discard' || a.t === 'riichi') g.lastFrom = from;
    const said = a.t === 'pass' ? shout : null; shout = null; // 見送りは画面に出ないので、前の発声を消さない
    if (hands) { const q = g.pl.findIndex((P, i) => P.melds.length > hands[i]); if (q >= 0) shout = { p: q, text: { pon: 'ポン', chi: 'チー', minkan: 'カン' }[g.pl[q].melds.at(-1).type] }; }
    else if (a.t === 'riichi') shout = { p, text: 'リーチ' };
    else if (a.t === 'ankan' || a.t === 'kakan') shout = { p, text: 'カン' };
    if (g.phase === 'end' && g.result.type === 'win') shout = { p: g.result.wins[0].p, text: g.result.wins[0].from === null ? 'ツモ' : 'ロン' };
    if (p === 0 && ['discard', 'riichi'].includes(a.t) && !(rush() && a.t === 'discard')) { news = []; since = g.pl.map(P => P.river.length); }
    const mine = p === 0 && a.t === 'riichi'; if (rush() ? mine : !turbo() || !p || shout || g.phase === 'end') sounds(p, a); // 一気に進む間は、音が重なるので減らす
    const mute = off('call') && g.phase !== 'end'; if (shout?.p && (rush() || (turbo() && !stayCall()) || mute) && g.phase !== 'end') news.push(shout);
    if (rush() || mute || (turbo() && !stayCall() && shout?.p && g.phase !== 'end')) shout = null;
    if (g.phase !== 'end') shout ||= said;
    const hit = set.fx ? Fx.finish(g) : null, pulled = set.fx && Fx.pull(g), wide = had === null || g.phase === 'end' || g.pl[0].furiten ? '' : Fx.many(Fx.kinds(g, g.pl[0].hand), had), calm = calmed();
    if (hands && g.dream && !riding() && g.phase !== 'end' && g.pl.some((P, i) => i && P.melds.length > hands[i])) { const c = Dream.called(g, g.acts); swerve(hope, c); }
    if (hit) Fx.clear();
    const closed = follow(p, a);
    if (g.phase === 'end' && !closed) { closeHand(); closeLap(); collect(); }
    if (g.joy) joyNote(p, a, joyWas);
    if (a.t === 'discard' && !shout) feel(p);
    advice = null; picking = false; sel = hov = clock = null; peek = forced = false;
    saveG(g); // 1手ごとに保存するので、いつ閉じても続きから始められる
    reading = false; hold = hit ? finale(hit) : calm && set.fx ? 1900 : 0;
    if (g.phase === 'end' && g.result.wins?.some(w => (w.p && Cast.LIST[castOf(w.p)].aura) || (w.from && Cast.LIST[castOf(w.from)].spill))) hold = Math.max(hold, 2400); // 女神の光と、吐く姿を見せる間
    if (g.phase === 'end' && g.result.type === 'win' && set.fx && !off('pay')) hold = payShow(hold);
    if (calm && set.fx) { Fx.clear(); Fx.later(() => { Fx.word('よく耐えた！', `我慢の${calm.n}巡、放銃ゼロ`); Sound.play('brave'); Sound.say('よく耐えた！', 0); }, 200); }
    tick();
    if (riding()) return void (dared = null); // 自動で進めている間は、一打ごとの演出を出さない
    if (g.phase === 'end') dared = null;
    else if (dared !== null && g.phase !== 'react') { const x = dared; dared = null; if (g.exam) shock(x); else { Fx.word('勇者よ！', `放銃率 約${x.v.toFixed(0)}%の牌が通った`, 'brave'); Sound.play('brave'); Sound.say('勇者よ！', 0); } }
    if (pulled) { const el = document.querySelector(`#hand [data-id="${g.drawn}"]`); if (el) { Fx.over(el, pulled[0]); Sound.play('fit'); Sound.say(pulled[1], 0, 0.35); } }
    if (wide) { const L = document.querySelectorAll('#hand [data-id]'), el = L[L.length >> 1]; if (el) { Fx.over(el, wide, 'wide'); Sound.play('fit'); Sound.say(wide, 0, 0.6); } }
  }
  // 推し守り検定で振り込んだとき、切った牌がどれだけ危険だったかを、結果に一文だけ添える
  function dealtHtml() {
    const w = g.result.wins?.[0]; if (w?.from !== 0 || !(g.heat >= 0)) return '';
    const n = g.heat < 1 ? '1%未満' : `約${g.heat.toFixed(0)}%`;
    return `<p>${mini(w.id ?? g.pl[0].river.at(-1))} ${g.heat >= Nag.RED ? `放銃率${n}の危険牌でした。${g.tight ? 'もっと安全な牌は、手の中にありませんでした。' : ''}` : `放銃率は${n}。危険牌とまでは言えない牌でした。`}</p>`;
  }
  // ベタオリの指示を守りきって流局したか。守った巡数を返す。最後まで降りる場面で、3巡以上続いたときだけ
  function calmed() {
    if (g.phase !== 'end' || g.result.type !== 'draw' || g.exam || !g.log) return null;
    const L = g.log.filter(l => !l.redo && l.at !== undefined), F = L.filter(l => l.calm !== undefined);
    if (F.length < 3 || L.at(-1).calm === undefined || F.some(l => !l.calm)) return null;
    return g.acts?.slice(F[0].at).some(([p, a]) => p === 0 && ['pon', 'chi', 'minkan', 'riichi'].includes(a.t)) ? null : { n: F.length };
  }
  // 和了の演出。かかる時間(ミリ秒)を返す。卓を押せば飛ばせる
  let hold = 0;
  function finale({ win, slam, words }) {
    let at = 0;
    if (slam) { at = 250; Fx.later(() => { Fx.slam(tile(win.id, -60, -82, '', 120), slam); Fx.later(() => Sound.play('slam'), 170); }, at); at += 1250; }
    for (const [big, small] of words) { const t = at || 700; Fx.later(() => { Fx.word(big, small); Sound.say(big, 0, 1, true); }, t); at = t + Math.max(950, set.sound && set.voice && Sound.hasVoice() ? Sound.length(big, 1.15, set.mora).ms + 100 : 0); } // 前のひとことを言い終わるまで、次へ進まない
    return at ? at + 350 : 0;
  }
  // 和了の得点移動を画面いっぱいに見せる。at: ほかの演出が終わる時刻。全部が終わる時刻を返す
  // あなたの和了への論評。指導つきの対局だけ。点と順位は、和了る前の局面で見る
  function reviewWin() {
    const r = g.result, w = r.type === 'win' && r.wins.find(x => x.p === 0); if (!guided() || hint() === 'off' || r.type !== 'win') return null;
    if (!w) { // 振り込んだとき
      if (r.wins.length > 1 || r.wins[0].from !== 0) return null; const g0 = { ...g, scores: r.before }, was = Game.ranking(g0).indexOf(0) + 1, order = Game.ranking(g), now = order.indexOf(0) + 1, d = Game.dealer(g), by = r.wins[0].p, to = Edge.goal(g0).to;
      return Review.deal({ paid: -r.delta[0], was, now, by: NAMES[by], stopped: [1, 2, 3].filter(q => q !== by && g.pl[q].riichi).map(q => NAMES[q]).join('と'), flowed: d && by !== d && (now === 1 || to?.q === d) ? NAMES[d] : '', dealer: d === 0, over: r.over, left: Math.max(0, g.length - g.hand - 1), lead: g.scores[0] - g.scores[order[1]] });
    }
    const g0 = { ...g, scores: r.before }, t = Edge.goal(g0), d = Edge.deal(g0, t.to), was = Game.ranking(g0).indexOf(0) + 1, order = Game.ranking(g), now = order.indexOf(0) + 1, n = g.acts?.length || 0;
    return Review.win({ total: w.r.total, turn: Math.max(1, g.pl[0].river.length + (w.from === null ? 1 : 0)), miss: g.log.filter(l => l.rank === 'miss' && !l.redo).length, risks: g.peril?.at === handKey() + '.' + (g.retry || 0) ? g.peril.l.filter(x => x[0] < n).map(x => x[1]) : [],
      goal: t.pt, was, now, floor: d?.floor && !d.last ? d.floor.total : 0, aim: t.to?.rank || 1, dealer: Game.dealer(g) === 0, over: r.over, gap: g.scores[order[0]] - g.scores[0], lead: g.scores[0] - g.scores[order[1]] });
  }
  const reviewWinHtml = () => { const v = reviewWin(); return v ? `<p class="rev2 ${v.tone}"><b>${v.title}</b>${v.text}</p>` : ''; };
  let deaf = false, reading = false; // 役を読み上げている間は、時間が来ても結果へ進まない
  // 実際にかかった長さから、この端末の声の、1音あたりの長さを覚える
  function learn(c, rate, ms) { const n = Sound.length(c.say, 1).n, v = Math.max(80, Math.min(320, Math.max(0, ms - 60) * rate / Math.max(1, n))); set.mora = Math.round((set.mora || v) * 0.7 + v * 0.3); Store.saveSettings(set); }
  // 読み終わったら、残り時間を実際の長さで数え直す
  function rearm(left) { if (g.phase !== 'end' || !hold || dlg.open) return; if (stay) stayOn(left + tail(), stay.fin); else { clearTimeout(timer); timer = setTimeout(showResult, left); } }
  const tail = () => hold > 5000 ? 1000 : stayMs(); // 読み上げや論評で長くなった演出では、そのあとの待ちを短くする
  function payShow(at) {
    const r = g.result, w = r.wins, moves = payList(), fast = turbo() && !w.some(x => x.r.yakuman), still = matchMedia('(prefers-reduced-motion:reduce)').matches, from = w[0].from, pot = r.delta.reduce((a, x) => a + x, 0);
    const order = s => Game.ranking({ ...g, scores: s }), was = order(r.before), now = order(g.scores), a = was.indexOf(0) + 1, b = now.indexOf(0) + 1; // あなたの順位が動いたら、中央にも大きく出す
    const d = { moves, rise: a === b ? null : [b === 1 ? 'トップに立った！' : b < a ? `${b}位に浮上！` : `${b}位に後退……`, b < a ? 'up' : 'down'], lv: Math.max(...w.map(x => Fx.payLevel(x.r.total, x.r.yakuman))), fast, still, pot, total: moves.reduce((a, x) => a + x.n, 0), head: from === null ? `${NAMES[w[0].p]}のツモ` : `${NAMES[from]} <span>→</span> ${w.map(x => NAMES[x.p]).join('と')}`, seats: [0, 1, 2, 3].map(p => ({ name: NAMES[p], face: p ? Cast.svg(castOf(p), moodOf(p)) : g.joy ? joyFace() : '', before: r.before[p], after: g.scores[p], delta: r.delta[p], rank: [was.indexOf(p) + 1, now.indexOf(p) + 1] })) };
    d.label = moves.map(m => `${NAMES[m.from]}から${NAMES[m.to]}へ${num(m.n)}点`).join('、');
    // 矢印の前に、役、符と翻、「倍満！」を順に叫ぶ。最高速では、最後のひとことだけを矢印に重ねる(役満だけは、最高速でも役の名前から全部言う)。ダブロンは、人ごとに符と翻から
    const voice = set.sound && set.voice && Sound.hasVoice(), yell = off('yell') ? [] : w.flatMap(x => Calc.shout(x.r).filter(c => w.length < 2 || c.kind !== 'yk' || x.r.yakuman).map(c => ({ ...c, isNew: !g.exam && x.p === 0 && c.kind === 'yk' && !!g.fresh?.yaku.includes(Album.plain(c.t)), p: x.p, t: w.length > 1 && c.kind === 'fh' ? `${NAMES[x.p]} ${c.t}` : c.t }))), last = yell.at(-1);
    // 声があるときは、1つ言い終わるのを待って次へ進む。長さの見積もりは残り秒数の表示だけに使い、この端末で測った長さで直していく
    const rate = c => (c.big ? 0.95 : (c.kind === 'lim' ? 1.05 : 1.2) * (set.fast ? 1.15 : 1)), lasts = c => voice ? Sound.length(c.say, rate(c), set.mora).ms + 110 : c.big ? 1100 : (c.kind === 'yk' ? 420 : 750) * (set.fast ? 0.75 : 1) + (c.kind === 'lim' ? 250 : 0);
    if (!fast && yell.length) d.calls = yell; const lead = d.calls ? 250 + yell.reduce((a, c) => a + lasts(c), 0) : 0;
    d.review = g.joy ? { tone: 'good', title: esc(g.joy.say.text), text: joyName() } : reviewWin(); if (g.joy && d.rise?.[1] === 'down') d.rise = null; if (d.review && !fast) d.read = 1800; // 論評を読む間
    const T = Fx.payTime(d); at = at || (fast ? 150 : 1000);
    // 読み終わって、矢印が動き出してから
    const fly = p => {
      reading = false; p.go(); rearm(T.end); Sound.play('fly', w[0].p);
      if (d.review && !fast) Fx.later(() => Sound.say(g.joy ? g.joy.say.text : d.review.title, g.joy ? 2 : 0, 1, true), T.flow);
      if (!d.calls && last?.kind === 'lim') Fx.later(() => Sound.say(last.say, last.p), T.hit);
      Fx.later(() => { Sound.play('slam', w[0].p); Sound.play(fast ? 'pour2' : 'pour', w[0].p); }, T.hit);
      if (d.lv === 5 && !fast) for (const x of [260, 620, 980]) Fx.later(() => Sound.play(x === 620 ? 'pour' : 'slam', w[0].p), T.hit + x); // 役満は、叩きつける音と点棒の音を重ねる
    };
    const call = (p, i) => {
      if (!p.el.isConnected) return; const c = yell[i]; if (!c) return fly(p);
      let went = false; const next = ms => { if (went || !p.el.isConnected) return; went = true; if (ms > 200) learn(c, rate(c), ms); Fx.later(() => call(p, i + 1), voice ? c.big ? 260 : 110 : 0); };
      p.light(c); Sound.play(c.big || c.kind === 'lim' ? 'slam' : 'tile', c.p);
      if (voice && Sound.say(c.say, c.p, 1, true, rate(c), next)) Fx.later(() => { if (!went) deaf = true; next(0); }, lasts(c) * (deaf ? 1.25 : 2) + (deaf ? 0 : 1200)); // 終わりの知らせが来ない端末では、次からは見積もりの長さで進む
      else Fx.later(() => next(0), lasts(c));
    };
    reading = !!d.calls;
    Fx.later(() => { const p = Fx.pay(d, endHold); if (d.calls) Fx.later(() => call(p, 0), 250); else fly(p); }, at);
    return at + lead + T.end;
  }
  // 発声(ポン、リーチ、ロンなど)でいったん止める。右下に残り秒数を出し、押すとすぐ進む
  // 初期値は「和了だけ」。相手の鳴きのたびに待つのは面倒なので、選んだときだけ止める
  let stay = null, stayed = null, went = 0; // stay: 止まっている間の { go, tick }。stayed: もう止め終わった発声
  const stayFor = () => set.stay ?? 1, stayMs = () => set.fast ? 2000 : 3000;
  const stayCall = () => stayFor() === 2 && !rush() && !riding(), stayWin = () => stayFor() > 0 && g.phase === 'end' && g.result.type === 'win';
  function stayOff() { if (!stay) return; clearInterval(stay.tick); stay = null; $('stay').hidden = true; }
  function stopTimer() { clearTimeout(timer); stayOff(); }
  function stayOn(ms, go) {
    stopTimer();
    const el = $('stay'), end = Date.now() + ms, show = () => { el.querySelector('b').textContent = Math.max(1, Math.ceil((end - Date.now()) / 1000)); };
    stay = { go: () => { stopTimer(); go(); }, fin: go, tick: setInterval(show, 100) }; const mine = stay, due = () => { if (stay !== mine) return; if (reading) timer = setTimeout(due, 100); else stay.go(); };
    el.style.setProperty('--ms', ms + 'ms'); el.hidden = false; show();
    timer = setTimeout(due, ms);
  }
  // 鳴くかを聞いている間は、ボタン以外のどこを押しても見送る。ロンできるときは、押し間違いで取り返しがつかないので、ボタンだけで受ける
  // 出た瞬間の押し間違いを防ぐため、少しの間は受けない。なぞったとき(スクロールや文字の選択)も受けない
  const passable = () => g.phase === 'react' && !dlg.open && !stay && buttons.some(a => a.t === 'pass') && !buttons.some(a => a.t === 'ron' || a.t === 'bend');
  let askedAt = 0, passAt = null;
  addEventListener('pointerdown', e => { passAt = passable() && e.button === 0 && Date.now() - askedAt > 350 ? [e.clientX, e.clientY, askedAt] : null; }, true);
  addEventListener('pointerup', e => {
    const d = passAt; passAt = null;
    if (!d || d[2] !== askedAt || !passable() || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 12 || e.target.closest('button:not(:disabled),a,input,select,label,summary')) return;
    const b = $('acts').querySelector('button.pass'); if (b) { went = Date.now(); b.click(); }
  }, true);
  // どこを押しても進む。ふつうのボタンだけは、そのボタンの働きをさせる
  // disabled の牌には click が届かないので pointerup で受ける。止まる前から押していた指では進めない
  let held = null;
  addEventListener('pointerdown', () => { held = stay; }, true);
  addEventListener('pointerup', e => {
    if (!stay || held !== stay || dlg.open || (e.target.closest('button:not(:disabled),a') && !e.target.closest('#stay'))) return;
    went = Date.now(); stay.go();
  }, true);
  // 同じひと押しで、消えた数字の下にあるボタンや牌を押さない
  addEventListener('click', e => { if (Date.now() - went < 600 && e.detail > 0) { went = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  addEventListener('keydown', e => {
    if (!stay || dlg.open || e.repeat || !['Escape', 'Enter', ' '].includes(e.key) || (e.key !== 'Escape' && document.activeElement?.matches('button:not(:disabled):not(#stay)'))) return;
    e.preventDefault(); e.stopImmediatePropagation(); stay.go();
  }, true);
  // 局の終わりの演出を飛ばして、結果を出す
  function endHold() { if (g.phase === 'end' && hold && !dlg.open) { hold = 0; Sound.hush(); Fx.clear(); stopTimer(); showResult(); } }
  addEventListener('keydown', e => { if (['Escape', 'Enter', ' '].includes(e.key) && $('pay')) { e.preventDefault(); endHold(); } });
  // 卓を押すと、時間で消える表示をすぐ消す。表示の下にあるボタンは押したことにしない。手牌はそのまま選べる
  $('fit').addEventListener('click', e => {
    if (dlg.open || (g.phase === 'end' && hold) || e.target.closest('#hand button')) return;
    // キーボードで押したときは位置がない(detail が 0)ので、表示の上を押したとはみなさない
    const on = e.detail > 0 && [...document.querySelectorAll('#notice p,#pop .op,#call span:not(.news),.gasp:not(button)')].some(x => { const q = x.getBoundingClientRect(); return e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom; });
    if (e.target.closest('button') && !on) return;
    if (sweep() && on) e.stopPropagation();
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && !(g.phase === 'end' && hold)) sweep(); });
  // 進めている間の牌は押せない(click が届かない)ので、pointerdown で止める。同じひと押しで牌を切らないよう、続く click は捨てる
  let halted = 0;
  $('fit').addEventListener('pointerdown', () => { if (stopRide()) halted = Date.now(); }, true);
  $('fit').addEventListener('click', e => { if (Date.now() - halted < 600 && !e.target.closest('header')) { e.stopPropagation(); e.preventDefault(); } }, true);
  $('fit').addEventListener('click', endHold);

  $('goal').addEventListener('click', () => { if (toraOn()) { if (!stay && !myActs().some(a => a.t === 'ron' || a.t === 'tsumo')) { toraDue = true; tick(); } return; } if (!planOn()) return; if (board.open) return shutPlan(); openPlan(); drawPlan(); redraw(); });

  // あなたがリーチしたあとは、局が終わるまで待ち時間なしで進める。和了や暗槓を選べる場面では、いつもどおり止まる
  const riding = () => !!g.dream?.ride && g.phase !== 'end' && g.phase !== 'over'; // 運命の木で選んだ枝を、自動で進めている間
  const turbo = () => set.fast === 2 || riding(); // 設定の「最高速」
  const rush = () => !!g.pl[0].riichi && g.phase !== 'end' && g.phase !== 'over';
  function tick() {
    if (atHome) Store.setHome(atHome = false);
    stopTimer();
    const wait = rush() || turbo() ? 0 : shout && shout !== stayed ? 900 : set.fast ? 180 : 600;
    if (g.phase === 'end') {
      render(); const ms = turbo() ? hold : Math.max(hold, shout ? 1100 : 500);
      const done = () => { if (reading) timer = setTimeout(done, 100); else showResult(); };
      if (shout && stayWin()) stayOn(ms + tail(), () => { hold = 0; Fx.clear(); showResult(); }); else timer = setTimeout(done, ms);
      return;
    }
    if (g.phase === 'over') { render(); showFinal(); return; }
    const who = Game.waitingFor(g), cpu = who.find(p => p);
    if (toraDue && toraOn() && g.phase === 'discard' && openTora()) return; // 宣言した牌が通ってから
    // 相手の発声で止める。次にあなたが選ぶ場面なら、もともと止まっているので止めない
    const mine = who.includes(0) && (g.phase === 'react' ? myActs().length > 1 : cpu === undefined);
    if (mine) stayed = shout;
    else if (shout?.p && shout !== stayed && stayCall()) {
      const s = shout; stayOn(stayMs(), () => { stayed = s; tick(); }); render(); return;
    }
    if (cpu !== undefined) {
      render();
      timer = setTimeout(() => apply(cpu, Dream.move(g, cpu)), g.phase === 'react' ? 0 : wait);
      return;
    }
    if (riding()) {
      const a = followed();
      if (a && a.t !== 'tsumo' && a.t !== 'ron') { render(); const l = spurs(); if (l.length) return showSpur(a, l); timer = setTimeout(() => apply(0, a), 90); return; }
      const t = g.dream.ride.total; g.dream.ride = null; saveG(g); if (a) notify('未来に着いた！', `あとは和了るだけ。${t}点。`);
    }
    const acts = myActs(), agari = set.auto && acts.find(a => a.t === 'ron' || a.t === 'tsumo');
    if (agari) { render(); timer = setTimeout(() => apply(0, agari), rush() || turbo() ? 0 : 300); return; }
    if (g.phase === 'react') {
      if (acts.length === 1) { render(); timer = setTimeout(() => apply(0, { t: 'pass' }), 0); return; }
      Sound.play('ask'); askedAt = Date.now();
      advice = g.dream ? foresee(acts) : Bark.call(g); if (g.joy?.goal) advice = joyGuide(acts, advice);
      if (!g.dream) thinWin(acts);
      if (!acts.some(a => a.t === advice.a.t)) advice = { a: { t: 'pass' }, why: 'スキップ設定に合わせています。' };
    } else if (g.pl[0].riichi && acts.length === 1) { render(); timer = setTimeout(() => apply(0, acts[0]), wait); return; }
    else if (g.dream) advice = foresee(acts);
    else if (!g.pl[0].riichi) { advice = Bark.analyze(g); if (g.joy?.goal) advice = joyGuide(acts, advice); }
    render(); bark(); announce();
    if (myTurn()) clockOn();
  }

  function press(id) {
    if (picking) return halt({ t: 'riichi', id }) || apply(0, { t: 'riichi', id });
    if (touch && sel !== id) { sel = id; return render(); }
    halt({ t: 'discard', id }) || apply(0, { t: 'discard', id });
  }
  // 指している牌。盛り上がる動きの途中でも隣と取り違えないように、見た目でなく元の位置で決める
  const pointed = e => {
    const b = e.target.closest('button'); if (!b || swellAt === null || !$('hand').matches('.swell') || e.detail === 0 && e.type === 'click') return b;
    const x = (e.clientX - $('hand').getBoundingClientRect().left) / $('hand').getBoundingClientRect().width * 860;
    return [...$('hand').querySelectorAll('button.tile')].map(t => [Math.abs(parseFloat(t.style.left) + 29 - x), t]).sort((a, c) => a[0] - c[0])[0][1];
  };
  $('hand').addEventListener('click', e => { const b = pointed(e); if (b && !b.disabled) press(+b.dataset.id); });
  $('hand').addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = $('hand').getBoundingClientRect(); swellAt = (e.clientX - r.left) / r.width * 860; swell(); });
  for (const t of ['pointerover', 'pointermove']) $('hand').addEventListener(t, e => {
    const b = pointed(e), s = $('acts').firstElementChild;
    if (!touch && b && !b.disabled && myTurn() && hov !== +b.dataset.id) { hov = +b.dataset.id; aimAt(); }
    if (on('pops') || touch || !b || b.disabled || s?.tagName !== 'SPAN' || !tip(+b.dataset.id) || s.textContent === tip(+b.dataset.id)) return;
    s.textContent = tip(+b.dataset.id); s._h = null;
  });
  $('hand').addEventListener('pointerleave', () => { swellAt = null; swell(); });
  $('hand').addEventListener('focusin', e => { const b = e.target.closest('button'); if (!touch && b?.matches(':focus-visible')) { swellAt = parseFloat(b.style.left) + 29; swell(); } });
  $('hand').addEventListener('focusout', e => { if (!$('hand').contains(e.relatedTarget) && !$('hand').matches(':hover')) { swellAt = null; swell(); } });
  $('hand').addEventListener('pointerleave', () => { if (hov !== null) { hov = null; aimAt(); } });
  $('hand').addEventListener('focusin', e => { const b = e.target.closest('button'); if (!touch && b?.matches(':focus-visible') && myTurn()) { hov = +b.dataset.id; aimAt(); } });
  $('bubs').onclick = e => { const b = e.target.closest('button'); if (b) showRead(+b.dataset.q); };
  $('acts').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = buttons[b.dataset.i];
    if (a.t === 'result') return showResult();
    if (a.t === 'bend') return bend(fresh1());
    if (a.t === 'riichi') { picking = true; sel = null; render(); }
    else if (a.t === 'cancel') { picking = false; render(); }
    else haltAgain(a) || apply(0, a);
  });
  $('line').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) rewind(+b.dataset.i); };
  $('wait').onclick = takeBack; $('fore').onclick = () => step(1);
  // 矢印キーでも行き来できる。札のページめくりと、文字の入力中は除く
  addEventListener('keydown', e => { if (dlg.open || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('aside,input,textarea,select')) return; if (e.key === 'ArrowLeft' && stepOn()) step(-1); else if (e.key === 'ArrowRight' && stepOn()) step(1); });
  $('skipCall').onclick = () => { set.skipCall = !set.skipCall; Store.saveSettings(set); tick(); };
  $('skipWin').onclick = () => { skipWin = !skipWin; if (skipWin) set.auto = false; tick(); };
  $('autoWin').onclick = () => { set.auto = !set.auto; if (set.auto) skipWin = false; Store.saveSettings(set); tick(); };
  $('advice').onclick = e => { if (e.target.id === 'peek') { peek = true; render(); } };
  $('readers').onclick = e => { const b = e.target.closest('button'); if (b) showRead(+b.dataset.q); };
  $('hintmode').onclick = e => { const h = e.target.dataset.h; if (h) { set.hint = h; Store.saveSettings(set); render(); } };
  $('phase').onchange = e => { set.phase = e.target.checked; Store.saveSettings(set); render(); };
  $('stop').onchange = e => { set.stop = e.target.checked; Store.saveSettings(set); };
  // 手で変えた項目は固定し、自動では動かさない。自動を入れ直すと固定が外れる
  for (const k of Lesson.KEYS) $(k).onchange = e => { set[k] = e.target.checked; set.lesson.pin[k] = true; peek = false; Store.saveSettings(set); render(); };
  $('teach').onchange = e => { set.teach = e.target.checked; if (set.teach) set.lesson.pin = {}; Store.saveSettings(set); render(); };
  addEventListener('pointerdown', Sound.wake, true); addEventListener('keydown', Sound.wake, true);
  $('mute').onclick = () => { set.sound = !set.sound; Store.saveSettings(set); tuneSound(); Sound.play('tile'); };
  tuneSound();
  $('menu').onclick = () => showMenu();
  addEventListener('resize', fit); new ResizeObserver(fit).observe($('fit'));

  // ---- シミュレーション ----
  const optName = a => a.t === 'pass' ? '見送り' : a.t === 'tsumo' ? 'ツモ和了' : a.t === 'discard' || a.t === 'riichi' ? `${mini(a.id)}${a.t === 'riichi' ? 'リーチ' : '切り'}` : `${LABEL[a.t]}${(a.use || []).map(mini).join('')}`;
  const pts = x => { const n = Math.round(x / 10) * 10; return n > 0 ? `<b class="plus">+${n}</b>` : n < 0 ? `<b class="minus">${n}</b>` : '<b>0</b>'; };
  const ptf = x => { const n = Math.round(x * 10) / 10; return n > 0 ? `<b class="plus">+${n.toFixed(1)}</b>` : n < 0 ? `<b class="minus">${n.toFixed(1)}</b>` : '<b>0.0</b>'; };
  const PT_NOTE = '最終ptは、対局が終わったときのポイントの見込みです。1000点で1pt、これに順位点(1位+40、2位+10、3位−10、4位−20)を足します。';
  const pct = (a, n) => Math.round(a / n * 100) + '%';
  function simTable(opts, res, mine, wall) {
    const n = res.pts.length, order = opts.map((_, i) => i).sort((i, j) => res.st[j].pt - res.st[i].pt), top = order[0];
    const lines = order.map(i => { const s = res.st[i]; return `<tr class="${i === mine ? 'mine' : ''}"><td>${optName(opts[i])}${i === mine ? '<small>実際の選択</small>' : ''}</td><td>${ptf(s.pt / n)}</td><td>${pts(s.sum / n)}</td><td>${pct(s.win, n)}</td><td>${pct(s.deal, n)}</td>${wall ? `<td>${pts(wall[i].gain)}</td>` : ''}</tr>`; }).join('');
    const vs = mine === undefined ? order[1] : mine;
    let say = '';
    if (vs !== undefined && vs !== top) {
      const d = Sim.summary(res.pts, top, vs), sure = d.diff > 2 * d.se;
      say = `${mine === undefined ? '1位と2位' : '1位と実際の選択'}の差は最終ptで平均${d.diff.toFixed(1)}(誤差 ±${(2 * d.se).toFixed(1)})。${sure ? '誤差を超えた差です。' : '誤差の範囲なので、どちらでも大差ないか、回数が足りません。'}`;
    } else if (mine !== undefined) say = '実際の選択が1位でした。';
    return `<div class="scroll"><table class="simt"><tr><th>選択</th><th>最終pt</th><th>平均収支</th><th>和了</th><th>放銃</th>${wall ? '<th>実際の山</th>' : ''}</tr>${lines}</table></div><p class="note">${n}回の平均。${say}${PT_NOTE}</p>`;
  }
  let live = null;
  function stopLive() { live?.stop(); live = null; }
  $('sim').onclick = () => {
    stopLive();
    const opts = Sim.options(g, 0, null, 5);
    const back = () => { stopLive(); close(); tick(); };
    open(`<h2>シミュレーションで比べる</h2><section class="pg one"><div id="simout"><p class="note">見えない牌を配り直して対局しています…</p></div></section><div class="row"><button class="go" id="simback" type="button">対局に戻る</button></div>`, back);
    $('simback').onclick = back;
    live = Lab.run({ kind: 'moves', start: g.start, acts: g.acts.slice(), p: 0, opts }, 240, (res, done) => { if ($('simout')) $('simout').innerHTML = simTable(opts, res) + (done ? '' : '<p class="note">計算中…</p>'); });
  };

  // 終わった局の解析。計算した結果は、局が変わるまで使い回す
  let lab = null;
  function decisions() {
    const x = Sim.rebuild(g.start, []), out = [];
    g.acts.forEach(([p, a], i) => {
      if (p === 0 && !x.pl[0].riichi) {
        if (x.phase === 'discard' && (a.t === 'discard' || a.t === 'riichi')) out.push({ i, a, turn: x.pl[0].river.length + 1, opts: Sim.options(x, 0, a) });
        else if (x.phase === 'react' && a.t !== 'ron' && (a.t !== 'pass' || Bark.call(x).a.t !== 'pass')) out.push({ i, a, turn: x.pl[0].river.length, call: x.react.id, opts: Sim.options(x, 0, a) });
      }
      Game.act(x, p, a);
    });
    return out;
  }
  function endText(r, p) {
    if (r.text) return r.text;
    const w = r.wins.find(x => x.p === p);
    if (w) return `${w.from === null ? 'ツモ' : 'ロン'} ${w.limit || ''}${w.total}点`;
    return r.wins.map(x => `${NAMES[x.p]}の${x.from === null ? 'ツモ' : 'ロン'}`).join('、') + (r.deal ? 'に放銃' : '');
  }
  // 決まった牌を集めるだけの打ち手は、自分の打ち方と比べる相手にならないので解析から外す
  const COLLECTORS = ['dora', 'honor', 'toitoi', 'yakuman', 'goddess', 'trick'];
  function showLab() {
    const id = JSON.stringify([g.hand, g.honba, g.start.wall.slice(0, 20), g.acts]);
    if (lab?.id !== id) lab = { id, list: decisions(), styles: Object.keys(Coach.STYLES).filter(k => !COLLECTORS.includes(k)), sel: 0 };
    lab.wall ??= Sim.sameWall(g.start, 0, lab.styles);
    const actual = g.result.before[0] + g.result.delta[0] - g.start.scores[0];
    let job = null;
    const quit = () => { job?.stop(); showResult(); };
    open(`<h2>${Game.roundName(g)}の解析</h2>${pg('別の打ち手なら', `<div class="scroll"><table class="simt" id="styles"></table></div>`, 'one')}
      ${pg('一打ずつ', lab.list.length ? `<div id="moves" role="group" aria-label="調べる打牌"></div><div id="move"></div><p class="note" id="allout"></p><button id="all" type="button">全部の打牌をまとめて調べる</button>` : '<p>調べられる打牌がありません。</p>', 'one')}
      ${pg('数字の見方', `<h3>実際の山</h3><p>配牌も牌山もこの局のまま打ち直した、1回の結果です。運を含みます。</p><h3>最終ptと平均収支</h3><p>あなたの配牌だけを残し、山と他家の手を配り直した<span id="sn">0</span>回の平均です。打ち方の良し悪しは、平均のほうで見ます。</p><p>${PT_NOTE}</p><h3>前提</h3><p>続きは全員が標準のCPUとして打つ前提です。相手の打ち方が違えば、数値も変わります。</p>`)}
      <div class="row"><button class="go" id="back2" type="button">局の結果に戻る</button></div>`, quit);
    $('back2').onclick = quit;
    const drawStyles = () => {
      const res = lab.sres, n = res?.pts.length || 0;
      $('sn').textContent = n;
      $('styles').innerHTML = `<tr><th>打ち手</th><th>実際の山</th><th>最終pt</th><th>平均収支</th><th>和了</th><th>放銃</th></tr><tr class="mine"><td>あなた<small>実際の結果</small></td><td>${pts(actual)}</td><td></td><td></td><td></td><td></td></tr>`
        + lab.styles.map((s, i) => `<tr><td>${Coach.STYLES[s].name}<small>${Coach.STYLES[s].note}</small></td><td>${pts(lab.wall[i].gain)}<small>${endText(lab.wall[i], 0)}</small></td>${n ? `<td>${ptf(res.st[i].pt / n)}</td><td>${pts(res.st[i].sum / n)}</td><td>${pct(res.st[i].win, n)}</td><td>${pct(res.st[i].deal, n)}</td>` : '<td>…</td><td></td><td></td><td></td>'}</tr>`).join('');
    };
    const loss = m => { // 誤差を超えて損をしていた最終pt。なければ0
      if (!m.res) return null;
      const mine = m.opts.findIndex(o => Sim.same(o, m.a)), top = m.res.st.reduce((b, s, i) => s.pt > m.res.st[b].pt ? i : b, 0), d = Sim.summary(m.res.pts, top, mine);
      return top !== mine && d.diff > 2 * d.se ? Math.max(0.1, Math.round(d.diff * 10) / 10) : 0;
    };
    const drawMoves = () => {
      if (!lab.list.length) return;
      $('moves').innerHTML = lab.list.map((m, i) => { const l = loss(m), flag = g.log.some(x => x.at === m.i && x.rank === 'miss' && !x.redo);
        return `<button type="button" data-m="${i}" aria-pressed="${i === lab.sel}" class="${l ? 'bad' : l === 0 ? 'ok' : ''}"><small>${m.turn}巡目</small>${m.call !== undefined ? mini(m.call) + (m.a.t === 'pass' ? '見送り' : LABEL[m.a.t]) : mini(m.a.id)}<small>${l ? '-' + l + 'pt' : l === 0 ? '問題なし' : flag ? '要確認' : '未計算'}</small></button>`; }).join('');
      const m = lab.list[lab.sel], x = Sim.rebuild(g.start, g.acts, m.i);
      $('move').innerHTML = `<div class="wh sm">${x.pl[0].hand.map(mini).join('')}${m.call !== undefined ? '<span class="gap"></span>' + mini(m.call) : ''}</div>` + (m.res ? simTable(m.opts, m.res, m.opts.findIndex(o => Sim.same(o, m.a)), m.wall) : '<p class="note">計算中…</p>');
    };
    // 同時に走らせる計算は1つ。順番に終わらせる
    const study = (m, n, then) => {
      if (m.res && m.res.pts.length >= n) { drawMoves(); then?.(); return; }
      m.wall ??= Sim.sameWallFrom(g.start, g.acts, m.i, 0, m.opts);
      job = Lab.run({ kind: 'moves', start: g.start, acts: g.acts.slice(0, m.i), p: 0, opts: m.opts }, n, (res, done) => { m.res = res; if (done || lab.list[lab.sel] === m) drawMoves(); if (done) then?.(); });
    };
    const styles = then => {
      if (lab.sres?.pts.length >= 200) return then?.();
      job = Lab.run({ kind: 'styles', start: g.start, p: 0, styles: lab.styles }, 200, (res, done) => { lab.sres = res; drawStyles(); if (done) then?.(); });
    };
    drawStyles(); drawMoves();
    styles(() => lab.list.length && study(lab.list[lab.sel], 240));
    if (!lab.list.length) return;
    $('moves').onclick = e => { const b = e.target.closest('button'); if (!b) return; job?.stop(); lab.sel = +b.dataset.m; drawMoves(); study(lab.list[lab.sel], 240, () => styles()); };
    $('all').onclick = () => {
      job?.stop(); let i = 0;
      const step = () => {
        if (!$('allout')) return;
        if (i < lab.list.length) { $('allout').textContent = `${i + 1} / ${lab.list.length} 打目を計算しています`; study(lab.list[i++], 120, step); return; }
        const worst = lab.list.map((m, j) => [loss(m), j]).filter(x => x[0]).sort((a, b) => b[0] - a[0]);
        $('allout').textContent = worst.length ? `誤差を超えて損だった打牌は${worst.length}つ。いちばん大きいのは${lab.list[worst[0][1]].turn}巡目で、平均${worst[0][0]}ptの損でした。` : '誤差を超えて損だった打牌はありませんでした。';
        if (worst.length) lab.sel = worst[0][1];
        drawMoves(); styles();
      };
      step();
    };
  }

  // ---- 相手を読む ----
  const persona = q => g.persona === 'show' ? g.style?.[q] : null;
  const believed = q => persona(q) || g.who?.[q] || null;
  function readersHtml() {
    if (hint() === 'off' || g.phase === 'end' || g.phase === 'over') return '';
    const r = lastRiichi(); return `${omenHtml()}${r ? tellHtml(r) : ''}<h3>相手を読む</h3><div class="row">${[3, 2, 1].map(q => { const P = g.pl[q], n = P.melds.filter(m => m.type !== 'ankan').length; return `<button type="button" data-q="${q}" class="${P.riichi ? 'hot' : ''}">${NAMES[q]}${persona(q) ? `<small>${Coach.STYLES[persona(q)].name}</small>` : ''}<small>${P.riichi ? 'リーチ' : n ? n + '副露' : '門前'}</small></button>`; }).join('')}</div>`;
  }
  // いちばん新しくリーチした相手。捨て牌の枚数から数えた、リーチの早い順の最後
  const lastRiichi = () => [1, 2, 3].filter(q => g.pl[q].riichi).map(q => [q, g.pl[q].river.length - g.pl[q].river.findIndex(d => d.riichi)]).sort((a, b) => a[1] - b[1])[0]?.[0];
  // リーチの待ちを絞る要点。相手の欄に出し続ける
  function tellHtml(q) {
    const L = Read.clues(g, 0, q, believed(q), new Set(g.pl[0].hand.map(kind))), row = ([h, ks, t]) => `<li><b>${h}</b><span>${ks.map(k => mini(plain(k))).join('')}${t}</span></li>`;
    return `<h3>${NAMES[q]}のリーチを読む</h3><ul class="tell">${L.map(row).join('')}</ul>`;
  }
  // 左右に分かれていない画面で、おすすめの下に添える1行
  function tellLine() {
    const q = lastRiichi(); if (q === undefined || $('side').contains($('p-read'))) return '';
    const L = Read.clues(g, 0, q, believed(q)), hot = L.find(x => x[0] === '危ない'), way = L.find(x => x[0] === '癖');
    return `<p class="tl"><b>${NAMES[q]}のリーチ</b> ${hot ? `危ないのは${hot[1].map(k => mini(plain(k))).join('')}` : ''}${way && !way[2].startsWith('待ちの形') ? ` ${way[2]}` : ''}</p>`;
  }
  const lineName = a => `${a % 9 + 1}-${a % 9 + 4}${'萬筒索'[Rules.suit(a)]}`;
  const names = ks => ks.map(kname).join(' ');
  function riverHtml(x, q) {
    const P = x.pl[q];
    return `<div class="wh sm rv">${P.river.map(d => `<span class="rt ${d.riichi ? 'ri' : ''}">${mini(d.id)}<small>${d.riichi ? '宣言' : d.tsumogiri ? 'ツモ切' : '手出し'}</small></span>`).join('')}${P.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`;
  }
  // 34種の危険度の表。real があれば当たり牌に印を付ける
  function heatHtml(w, hand, real) {
    const cell = k => { const r = w.rates[k], v = r.left ? r.v : 0; return `<span class="ht ${v < 1 ? 'h0' : v < 5 ? 'h1' : v < 10 ? 'h2' : 'h3'} ${hand.has(k) ? 'own' : ''} ${real?.includes(k) ? 'hit' : ''}">${mini(plain(k))}<small>${v < 0.05 ? '0' : v.toFixed(v < 9.95 ? 1 : 0)}</small></span>`; };
    return `<div class="heat">${[0, 9, 18, 27].map(s => `<div>${Array.from({ length: s === 27 ? 7 : 9 }, (_, i) => cell(s + i)).join('')}</div>`).join('')}</div>`;
  }
  function stepsHtml(x, q, w) {
    const st = [], n = w.lines.length;
    st.push(['現物を消す', `${NAMES[q]}が自分で切った牌では、ロンできません(フリテン)。${names(w.own)}は安全です。${w.passed.length ? `リーチ後に誰かが切って通った${names(w.passed)}も安全です。` : ''}`]);
    st.push(['スジで両面を消す', w.suji.length ? `両面待ちは3つ離れた2種で待つので、片方が通っていれば、もう片方も両面では当たりません。${w.suji.slice(0, 6).map(s => `${kname(s.k)}(${names(s.by)}が通っている)`).join('、')}${w.suji.length > 6 ? 'など' : ''}。ただし、カンチャン、シャンポン、単騎では当たります。` : 'まだスジで消せる牌はありません。']);
    st.push(['カベで両面を消す', w.wall.length ? w.wall.slice(0, 4).map(a => `${kname(a.k)}が4枚見えているので、それを使う${a.dead.map(lineName).join('、')}の両面はありません。`).join('') : '4枚見えていて両面を消せる牌は、まだありません。']);
    st.push([`残った筋を数える(18本中 ${n}本)`, `${n ? w.lines.map(lineName).join(' ') : 'なし'}。両面の筋は全部で18本です。残りが減るほど1本あたりの危険は増えます。自動対局の実測では、片側だけ残る牌の放銃率は、残り16本以上で約5%、6本以下で約12%でした。`]);
    if (w.outer.length) st.push(['早い外側を割り引く', `序盤5巡に切った牌より外側は、使っていないことが多い場所です。${w.outer.slice(0, 5).map(o => `${kname(o.k)}(早い${kname(o.by)}の外側)`).join('、')}。実測では、放銃率がふつうの無スジの約4割でした。`]);
    if (w.riichi && w.declared !== undefined) st.push(['宣言牌のそばは？', `宣言牌は${kname(kind(w.declared))}です。「宣言牌のまわりが危ない」という考え方があります。このCPUたちの実測では、2・8だけ近くが危なく(約11%、離れていれば約7%)、ほかはほとんど差がありませんでした。人間相手では変わるかもしれません。`]);
    return `<ol class="steps">${st.map(s => `<li><b>${s[0]}</b><p>${s[1]}</p></li>`).join('')}</ol>`;
  }
  function obsHtml(q) {
    const o = g.obs?.[q]; if (!o) return '';
    const p = (a, b) => b ? Math.round(a / b * 100) + '%' : '-', who = persona(q);
    const ys = Object.entries(o.yaku).map(e => e[0] + (e[1] > 1 ? '×' + e[1] : '')).join('、');
    return `<h3>この対局での打ち筋</h3><p>${o.h}局で、鳴いた局 ${p(o.call, o.h)}、リーチ ${p(o.ri, o.h)}、和了 ${o.win}回${o.win ? `(平均${Math.round(o.pts / o.win / 100) * 100}点)` : ''}、放銃 ${o.deal}回。${o.pick ? `リーチを受けて、もっと安全な牌を選べた場面で守ったのは${o.pick}打中${o.ok}打。` : ''}${ys ? `和了った役は${ys}。` : ''}</p>`
      + (who ? `<p><b>${Coach.STYLES[who].name}</b>: ${Coach.STYLES[who].note}。</p>` : g.persona === 'guess' ? `<p>${whoSelect(q)}</p>${crewOf().map(k => `<p class="note kinds">${Coach.STYLES[k].name}: ${Coach.STYLES[k].note}</p>`).join('')}` : '');
  }
  // 当てる候補は、来た相手だけ。前の版から途中の対局で、まだ来ていない相手がいるときは全員を並べる
  const crewOf = () => { const l = Object.values(g.style || {}); return Coach.PERSONAS.filter(k => l.some(x => !set.mates.includes(x)) || set.mates.includes(k)); };
  const whoSelect = q => `<label class="who">${NAMES[q]}はどの型？ <select id="who-${q}" data-who="${q}"><option value="">まだ分からない</option>${crewOf().map(k => `<option value="${k}" ${g.who?.[q] === k ? 'selected' : ''}>${Coach.STYLES[k].name}</option>`).join('')}</select></label>`;
  function yakuHtml(q) {
    const who = believed(q), ys = Read.yaku(g, q, who).slice(0, 4);
    return `<h3>作っていそうな役</h3>${ys.length ? `<ul class="yk">${ys.map(y => `<li><b>${y.name}</b> ${y.pct >= 100 ? '確定' : '約' + y.pct + '%'}<small>${y.why}</small></li>`).join('')}</ul>${who ? `<p class="note">${Coach.STYLES[who].name}という${persona(q) ? '個性' : 'あなたの見立て'}も計算に入れています。</p>` : ''}` : '<p>まだ、役を絞れるほどの手がかりはありません。</p>'}`;
  }
  function showRead(q) {
    stopTimer();
    const P = g.pl[q], w = Read.waits(g, 0, q), hand = new Set(g.pl[0].hand.map(kind)), back = () => { close(); tick(); };
    const asked = P.riichi && g.guess && !g.guess[q];
    let picks = [];
    const draw = open_ => {
      const quiz = `<h3>待ちはどれ？(3つまで)</h3><div class="heat pickw">${[0, 9, 18, 27].map(s => `<div>${Array.from({ length: s === 27 ? 7 : 9 }, (_, i) => `<button type="button" data-k="${s + i}" aria-label="${kname(s + i)}" aria-pressed="false">${mini(plain(s + i))}</button>`).join('')}</div>`).join('')}</div>`;
      const some = P.riichi || P.melds.length;
      open(`<h2>${NAMES[q]}${P.riichi ? 'のリーチ' : 'の手'}を読む</h2>${open_ ? pg('放銃率', `${riverHtml(g, q)}${some ? `<p class="col note">${P.riichi ? '' : 'テンパイしているとした場合の'}放銃率の目安(%)。枠のある牌は、あなたの手にある牌です。</p>${heatHtml(w, hand)}` : '<p class="col">リーチも鳴きもまだないので、待ちは絞れません。</p>'}`, 'split') + (some ? pg('絞り方', stepsHtml(g, q, w)) : '') + pg('役', yakuHtml(q)) + pg('打ち筋', obsHtml(q)) : pg('', `${riverHtml(g, q)}<div class="col">${quiz}</div>`, 'split')}
        <div class="row">${open_ ? '' : '<button class="go" id="seeread" type="button">読み方を見る</button>'}<button ${open_ ? 'class="go"' : ''} id="back3" type="button">対局に戻る</button></div>`, back);
      $('back3').onclick = back;
      const sel = $('who-' + q); if (sel) sel.onchange = () => { g.who[q] = sel.value; saveG(g); draw(true); };
      if (open_) return;
      dlg.querySelector('.pickw').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k; if (picks.includes(k)) picks = picks.filter(x => x !== k); else if (picks.length < 3) picks.push(k); b.setAttribute('aria-pressed', picks.includes(k)); };
      $('seeread').onclick = () => { if (picks.length) { g.guess[q] = picks; saveG(g); } draw(true); };
    };
    draw(!asked);
  }
  // 局の終わりの答え合わせ
  function waitHtml() {
    const rs = [1, 2, 3].filter(q => g.pl[q].riichi); if (!rs.length) return '';
    return `<h3>リーチの答え合わせ</h3>${rs.map(q => { const real = Game.waitsOf({ ...g.pl[q], hand: g.pl[q].hand.length % 3 === 2 ? g.pl[q].hand.filter(i => i !== g.result.wins?.find(w => w.p === q)?.id) : g.pl[q].hand }), mine = g.guess?.[q]; return `<p>${NAMES[q]}の待ちは ${real.map(k => mini(plain(k))).join(' ')}${mine ? ` あなたの予想は ${mine.map(k => mini(plain(k))).join(' ')} ${mine.some(k => real.includes(k)) ? '<b class="plus">当たり</b>' : '<b class="minus">はずれ</b>'}` : ''}</p>`; }).join('')}`;
  }

  let score = { n: 0, ok: 0 };
  function showDrill(exit) {
    const { g: x, q } = Read.drill(random), keep = g, w = Read.waits(x, 0, q), P = x.pl[0], real = Game.waitsOf(x.pl[q]);
    const ks = [...new Set(P.hand.map(kind))], low = Math.min(...ks.map(k => w.rates[k].v));
    const others = [1, 2, 3].filter(p => p !== q);
    g = x; // 牌の表示(赤とドラ)を問題の局面に合わせる
    const head = `<h2>いちばん通しやすい牌は？</h2><section class="pg split"><p>${NAMES[q]}がリーチしています。降りるとして、手牌から1枚選んでください。${score.n ? `(${score.n}問中 ${score.ok}問正解)` : ''}</p><h3>${NAMES[q]}の捨て牌</h3>${riverHtml(x, q)}<div class="wh sm"><small class="lb">ドラ表示</small>${Game.indicators(x).map(mini).join('')}</div><h3 class="col">ほかの捨て牌</h3>${others.concat(0).map(p => `<div class="wh sm"><small class="lb">${NAMES[p]}</small>${x.pl[p].river.map(d => mini(d.id)).join('')}${x.pl[p].melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`).join('')}</section>`;
    const quizHand = `<div class="wh qh">${P.hand.map(id => `<button type="button" data-id="${id}" aria-label="${kname(kind(id))}">${mini(id)}</button>`).join('')}${P.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`;
    const foot = '<button id="dend" type="button">練習を終える</button>', leave = () => { exit(); };
    open(`${head}<div class="row">${quizHand}${foot}</div>`, leave); $('dend').onclick = leave;
    dlg.querySelector('.qh').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const k = kind(+b.dataset.id), v = w.rates[k], good = v.v <= low + 0.5, best = ks.filter(k => w.rates[k].v <= low + 0.05);
      score.n++; if (good) score.ok++;
      g = x;
      const res = `<div class="g ${good ? 'best' : 'miss'}"><b>${good ? '正解' : 'もっと安全な牌があります'}</b>${kname(k)}は${v.why}で、放銃率の目安は約${v.v.toFixed(1)}%。${good ? '' : `いちばん安全なのは${names(best)}(${w.rates[best[0]].why}、約${low.toFixed(1)}%)でした。`}${real.includes(k) ? '実際の待ちに当たっていました。' : ''}</div><p style="margin-top:10px">実際の待ち: ${real.map(k => mini(plain(k))).join(' ')}</p>`;
      const more = '<div class="row"><button class="go" id="dnext" type="button">次の問題</button><button id="dend" type="button">練習を終える</button></div>';
      open(`<h2>${good ? '正解' : 'もっと安全な牌がある'}</h2>${pg('答え', `${res}${riverHtml(x, q)}<div class="col">${heatHtml(w, new Set(ks), real)}</div><p class="note">白い太枠が実際の待ち、点線の枠があなたの手の牌です。</p>`, 'split')}${pg('待ちの絞り方', stepsHtml(x, q, w))}${more}`, leave);
      g = keep;
      $('dnext').onclick = () => showDrill(exit); $('dend').onclick = leave;
    };
    g = keep;
  }

  // ---- 終局後の判定 ----
  let verdict = null; // Xに投稿する文章で使う
  async function judgeHtml() {
    verdict = null;
    if (!g.judge) return {};
    const past = (await Store.records()).filter(r => r.judge && r.obs && !!r.exam === !!g.exam), rec = past.slice(-10), one = Judge.result(g.judge);
    if (!one) return {};
    const all = rec.reduce((a, r) => { for (const k in a) a[k] += r.judge[k]; return a; }, { n: 0, miss: 0, aidN: 0, aidMiss: 0 }), total = Judge.result(all), o = Judge.sum(rec.map(r => r.obs)), t = Judge.type(o), fs = Judge.faults(g.all);
    verdict = { guard: g.guard && { left: g.guard.left, pass: Guard.pass(g.guard, Game.ranking(g).indexOf(0) + 1) }, level: g.exam ? total.level : '', type: t.name, provisional: !!g.exam && rec.length < 3 };
    if (g.exam && rec.length > 3) { // この対局の前までの級と比べる
      const was = Judge.result(past.slice(-11, -1).reduce((a, r) => { a.n += r.judge.n; a.miss += r.judge.miss; return a; }, { n: 0, miss: 0, aidN: 0, aidMiss: 0 }));
      if (was && was.rate > total.rate && was.level !== total.level) verdict.up = total.level;
    }
    const seen = {}; for (const r of rec) for (const [k, n] of r.faults || []) seen[k] = (seen[k] || 0) + 1;
    return { rank: `<div class="rankbox"><h3>${g.exam ? '打ち方の級' : '打ち方のタイプ'}${rec.length < 3 ? '(暫定)' : ''}</h3><p class="big">${g.exam ? total.level + '・' : ''}${t.name}</p><p>${t.text}</p>
      <p class="note">${rec.length > 1 ? `直近${rec.length}対局` : 'この対局'}${total.own && all.aidN ? 'で、答えを見ずに打った' : 'の'}${total.n}打のうち、見直したい打牌が${total.m}打(${Math.round(total.rate * 100)}%)。${g.exam ? rec.length > 1 ? `この対局だけなら${one.level}です。` : '' : `指導つきの練習なので、級は付けません。級は「${About.exam}」で打つと出ます。`}${rec.length < 3 ? '3対局たまるまでは暫定です。' : ''}</p></div>`, phase: phaseHtml(rec), faults: `<h3>繰り返した失敗</h3>${fs.length ? `<ul class="yk">${fs.slice(0, 3).map(f => `<li><b>${f.name}</b> ${f.n}回${seen[f.key] > 1 ? `(直近${rec.length}対局のうち${seen[f.key]}対局で)` : ''}<small>${f.tip}</small><small>例: ${f.ex.name} ${f.ex.turn}巡目 ${mini(f.ex.cut)} ${f.ex.text}</small></li>`).join('')}</ul>` : '<p>見直したい打牌はありませんでした。</p>'}`, pace: paceHtml(rec), note: !g.exam ? '' : `<p class="note">級は順位ではなく、このソフトの計算と違う打牌の割合で決めます。わざと間違えるCPUを約1,080対局させると、割合が高いほど成績が下がりました。</p>`, ai: g.book?.length ? '<button id="ai" type="button">AIに判定してもらう</button>' : '' };
  }
  // 考える時間の診断。推し守り検定では、これまでの判定の対局もまとめて見る
  function paceHtml(rec) {
    const t = Judge.pace(rec.flatMap(r => r.times || [])), away = t.away ? `1打に${Judge.AWAY}秒を超えた${t.away}打は、席を外していたとみて除きました。` : '';
    if (!t.n && !t.away) return '';
    return `<h3>考える時間</h3>${t.few ? `<p>計測できた打牌が${t.n}打なので、まだ診断できません。</p><p class="note">${away}</p>` : `<p>1打にかける時間は、ふだん${t.mid.toFixed(1)}秒です。</p>${t.out.length ? `<ul class="yk">${t.out.map(o => `<li><b>${o.name}</b><small>${o.text}</small></li>`).join('')}</ul>` : '<p>速さとミスのあいだに、目立った癖はありません。</p>'}<p class="note" style="margin-top:8px">${away}速い、遅いだけでは級は変わりません。別のタブや、読み方などの画面を開いていた時間は数えていません。</p>`}`;
  }
  function personaHtml() {
    if (!g.style || !g.obs) return '';
    return `<h3>CPUの個性</h3><ul class="yk">${[1, 2, 3].map(q => { const s = Coach.STYLES[g.style[q]], w = g.who?.[q]; return `<li class="cast"><i>${Cast.svg(g.style[q], moodOf(q))}</i><div><b>${NAMES[q]}: ${Cast.LIST[g.style[q]].name}(${s.name})</b>${g.persona === 'guess' ? w ? (w === g.style[q] ? ' <b class="plus">当たり</b>' : ` <b class="minus">予想は${Coach.STYLES[w].name}</b>`) : ' 予想なし' : ''}<small>${s.note}</small><small>「${Cast.line(g.style[q], moodOf(q))}」 ${Cast.LIST[g.style[q]].intro}</small></div></li>`; }).join('')}</ul>`;
  }
  // 牌の画像は、印象的な和了を選んだときだけ投稿用の画像に載せる
  const src = id => `tiles/${FILE(kind(id))}${Game.isRed(g, id) ? '-Dora' : ''}.svg`;
  // 投稿文の残り文字数と、投稿画面へのリンクを、書き換えるたびに直す
  function bindPost(fill) {
    const t = $('xtext'), count = () => { const n = Share.weight(t.value, About.url); $('xlen').textContent = n > 280 ? `長すぎます。日本語で約${Math.ceil((n - 280) / 2)}文字減らしてください。` : `あと日本語で約${Math.floor((280 - n) / 2)}文字入ります。`; $('xgo').href = Share.link(t.value, About.url); };
    t.oninput = count; if (fill) { fill(); count(); } return count;
  }
  function showShare(exit = showFinal, fate = null, dream = null) {
    const base = { rank: Game.ranking(g).indexOf(0) + 1, score: g.scores[0], scores: g.scores, length: g.length, redone: !!g.redone, level: '', type: '', story: g.story, loops: g.re && g.backs, purse: g.redone ? purse() : undefined, ...(dream ? { dream } : fate ? { fate } : verdict) };
    let list = [], at = 0;
    open(`<h2>Xに投稿する</h2><section class="pg split"><p>文章は書き換えられます。ボタンを押すとXの投稿画面が開くので、確かめてから投稿してください。</p>
      ${set.oshi ? `<label class="who"><input type="checkbox" id="xname">推しの名前(${esc(set.oshi)})を入れる</label>` : ''}
      <textarea id="xtext" rows="5" aria-label="投稿する文章"></textarea><p><button id="xmore" type="button">別のひとこと</button></p><p class="note" id="xlen"></p>
      <div class="col"><img id="ximg" alt="結果の画像" hidden></div><p class="note">画像は自動では付きません。保存してから、投稿画面で添えてください。</p></section>
      <div class="row"><a class="go btn" id="xgo" target="_blank" rel="noopener">Xの投稿画面を開く</a><a class="btn" id="xsave" download="oshippane.png">画像を保存</a><button id="back5" type="button">結果に戻る</button></div>`, exit);
    const t = $('xtext'), count = bindPost();
    const draw = () => {
      const oshi = $('xname')?.checked ? set.oshi : '', c = list[at], w = c.win?.win, turnNo = ++drawn;
      const d = { ...base, oshi, quip: c.text, more: c.more, tiles: w ? [w.hand.map(src), [src(w.id)], ...w.melds.map(m => m.map(src))] : null };
      if (!dream) set.quips = [c.id, ...set.quips.filter(x => x !== c.id)].slice(0, 40); Store.saveSettings(set);
      t.value = Share.text(d); count();
      Share.image(d).then(u => { if ($('ximg') && turnNo === drawn) { $('ximg').src = $('xsave').href = u; $('ximg').hidden = false; } });
    };
    let drawn = 0; // 続けて押されたとき、古い画像であとから上書きしない
    // 推しの名前を入れても、同じひとことのまま名前だけ変える
    const pick = () => { const oshi = $('xname')?.checked ? set.oshi : '', id = list[at]?.id; const order = list.map(x => x.id); list = (dream ? Share.dreams(dream, oshi) : Story.choices({ ...base, oshi }, set.quips)).filter(c => Share.weight(Share.text({ ...base, oshi, quip: c.text }), About.url) <= 280); if (id) { list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); at = Math.max(0, list.findIndex(x => x.id === id)); } draw(); };
    if ($('xname')) $('xname').onchange = pick;
    $('xmore').onclick = () => { at = (at + 1) % list.length; draw(); };
    // Claudeのページ上では直接ダウンロードできないので、専用の保存機能を使う。ほかの場所では普通のリンクのまま
    let saver = null; if (window.claude?.use) window.claude.use('downloads').then(d => { saver = d; }).catch(() => {});
    $('xsave').onclick = e => {
      if (!saver) return;
      e.preventDefault(); const raw = atob($('xsave').href.split(',')[1]);
      saver.save({ filename: 'oshippane.png', data: Uint8Array.from(raw, c => c.charCodeAt(0)) }).catch(err => { if (err?.code !== 'declined' && $('xlen')) $('xlen').textContent = '画像を保存できませんでした。画像を長押しか右クリックで保存してください。'; });
    };
    $('back5').onclick = exit; pick();
  }
  function showExport() {
    open(`<h2>AIに判定してもらう</h2><p>下の文章をコピーして、ふだん使っているAIに貼り付けてください。指示、集計、棋譜が入っています。このページからAIへ送ることはありません。</p>
      <textarea id="aitext" readonly rows="8"></textarea><p class="note" id="aimsg"></p>
      <div class="row"><button class="go" id="copy" type="button">コピーする</button><button id="back4" type="button">結果に戻る</button></div>`, showFinal);
    const t = $('aitext'); t.value = `${Judge.prompt(g, NAMES)}\n\n(${About.title} v${About.version} で書き出し)`;
    $('aimsg').textContent = `${t.value.length.toLocaleString()}文字`;
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(t.value); $('aimsg').textContent = 'コピーしました。'; } catch { t.focus(); t.select(); $('aimsg').textContent = '自動でコピーできませんでした。選択した文章を、手でコピーしてください。'; } };
    $('back4').onclick = showFinal;
  }

  // ---- Re:モード ----
  // loop: 周回の記憶(memory.js が使う)。spots: 戻れる場所。どの対局でも裏で取っておき、引き返すまでは画面に出さない
  const newLoop = () => ({ loops: 0, seen: {}, marks: [], foes: [], burnt: [], tries: [] });
  function begin() { Sim.begin(g); g.loop = newLoop(); g.spots = []; }
  // 1手進める直前に呼ぶ。x は局面(loop と spots を持つ)
  function track(x, p, a, at = x.acts?.length) {
    if (!x.loop || x.exam) return;
    const react = x.phase === 'react', me = x.pl[0];
    if (!react) Memory.see(x.loop, x, p, a, x.drawn !== null && !x.rinshan ? x.pos - 1 : null);
    if (p || a.t === 'ron' || a.t === 'tsumo' || (me.riichi && a.t === 'discard')) return;
    const opts = Game.actions(x, 0).filter(o => !(set.skipCall && ['pon', 'chi', 'minkan'].includes(o.t)));
    if (opts.length > 1) x.spots.push({ at, t: a.t, id: a.id ?? (react ? x.react.id : a.k !== undefined ? plain(a.k) : x.drawn), turn: me.river.length + 1 });
  }
  // 前の版で保存した対局には記録がないので、棋譜から作り直す
  function retrack() {
    const loop = newLoop(), spots = [];
    if (g.start && g.acts) { const x = Object.assign(Sim.rebuild(g.start, []), { loop, spots }); g.acts.forEach(([p, a], i) => { track(x, p, a, i); Game.act(x, p, a); }); }
    Object.assign(g, { loop, spots });
  }
  const purse = () => g.purse ?? Purse.LIMIT; // 残りは対局ごとに持つ
  const spend = c => { g.purse = purse() - c; };
  const mineNow = () => g.phase === 'discard' && g.turn === 0, turnNow = () => g.pl[0].river.length + (mineNow() ? 1 : 0);
  const costOf = s => Purse.price(turnNow() - s.turn);
  const canBack = () => !g.exam && !g.won && (g.phase === 'end' || Game.waitingFor(g).includes(0));
  function rewind(i, any) { // any: ほかの人の番でも戻る(待った)
    const s = g.spots[i]; if (!s || !(any || canBack())) return;
    const c = costOf(s), l = g.loop; if (c > purse()) return;
    if (g.phase !== 'end') l.tries.push(`${turnNow()}巡目で見切り、${s.turn}巡目へ戻った`);
    l.again = { at: s.at, a: g.acts[s.at][1], cost: c, was: l.tries.at(-1) }; // 前の周でここから選んだ手
    l.loops++; l.fall = null; spend(c); const backs = (g.backs || 0) + 1;
    rollback(s.at, { loop: l, spots: g.spots.slice(0, i), backs });
    Sound.play('stop');
  }
  // 局の終わりに、次の周へ持っていく記憶を作る
  function closeLap() {
    if (!g.loop || g.exam || !g.start) return;
    const l = g.loop, r = g.result, w = r.wins?.[0], d = r.delta[0];
    l.tries.push(`${turnNow()}巡目、${w ? `${NAMES[w.p]}が${w.from === null ? 'ツモ' : NAMES[w.from] + 'から'}和了` : r.reason}。あなたは${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}点`);
    l.fall = null;
    let at = g.acts.length - 1; while (at >= 0 && !(g.acts[at][0] === 0 && ['discard', 'riichi'].includes(g.acts[at][1].t))) at--;
    if (w && w.from === 0 && at >= 0 && g.acts[at][1].id === w.id) {
      const x = Sim.rebuild(g.start, g.acts, at), k = kind(w.id);
      l.fall = { at, id: w.id, chosen: g.spots.at(-1)?.at === at, again: l.burnt.includes(k), warned: l.loops > 0 && (Memory.hits(x, l, k).length > 0 || Memory.past(l, k).length > 0) };
      if (!l.fall.again) l.burnt.push(k);
    }
    Memory.learn(l, g);
    if (g.fate) g.won = fateOf().won(g);
  }

  const short = n => n.replace(/\((.+)\)$/, ' $1').replace('断么九', 'タンヤオ');
  function memHtml(q) {
    const k = Memory.knows(g.loop, q);
    if (!k.aim) return `<div class="bub b${q} dim">${faceHtml(q)}<strong>${g.pl[q].riichi ? 'リーチ' : '狙いは不明'}</strong></div>`;
    const f = Memory.foeNow(g, q), aims = (f.aims.length ? f.aims.map(short).join('・') : Game.isOpen(g.pl[q]) ? '役はまだ薄い' : 'リーチ') + (f.dora ? ` ドラ${f.dora}` : '');
    const state = f.riichi ? 'リーチ' : f.sh ? `あと${f.sh}手` : 'テンパイ', max = Math.max(0, ...f.waits.map(w => w.pt));
    return `<div class="bub b${q} ${f.riichi || (k.wait && !f.sh) ? 'hot' : ''}">${faceHtml(q, 'の狙い')}<strong>${aims}</strong><span>${k.wait || f.riichi ? state : f.sh > 1 ? 'まだ遠い' : 'かなり近い'}</span>${k.wait && f.waits.length ? `<div class="w">${f.waits.map(w => mini(plain(w.k))).join('')}</div><span>${max ? `ロン ${max}点〜` : 'ロンはできない'}</span>` : ''}</div>`;
  }
  // 手牌に付ける記憶の印。[クラス, 札]
  function markOf(k) {
    const b = burnt().find(b => b.k === k); if (b) return [' dead', `<em>${MARK(b)}</em>`];
    if (!looped() || g.phase === 'end') return ['', ''];
    const live = Memory.hits(g, g.loop, k); if (live.length) return [' dead', `<em>${NAMES[live[0].q]}</em>`];
    const old = Memory.past(g.loop, k); return old.length ? [' old', `<em>${old[0].turn}巡〜</em>`] : ['', ''];
  }
  const allSeen = () => [1, 2, 3].every(q => Memory.knows(g.loop, q).wait);
  function dangerHtml() {
    const l = g.loop, all = allSeen(), ks = [...new Set(g.pl[0].hand.map(kind))], li = [];
    if (g.phase === 'end') return '<h2>この局は終わった</h2><p>画面の下に並んだ、切った牌を選ぶと、そこから同じ山で打ち直せます。</p>';
    if (!l.loops) return '<h2>まずは自力で</h2><p>指導は出ません。自分の読みで打ってください。失敗したら、前に切った牌のところまで時間を戻して打ち直せます。そのとき、相手の狙いや当たり牌が見えるようになります。</p>';
    for (const k of ks) { const h = Memory.hits(g, l, k); if (h.length) li.push(`<li class="bad">${mini(plain(k))}<span><b>切ると当たる。</b>${h.map(x => `${NAMES[x.q]}に${x.pt}点`).join('、')}</span></li>`); }
    for (const k of ks) if (!Memory.hits(g, l, k).length) { const m = Memory.past(l, k)[0]; if (m) li.push(`<li class="old">${mini(plain(k))}<span><b>${all ? '今なら通る。' : 'いずれ当たる牌。'}</b>さっきは${m.turn}巡目までに${NAMES[m.q]}の当たり牌になった</span></li>`); }
    return `<h2>危ない牌</h2>${li.length ? `<ul class="adv">${li.join('')}</ul>` : `<p>${all ? '手の中に、いま当たる牌はありません。' : '手の中に、さっき当たり牌だった牌はありません。まだ見えていない相手の待ちには注意してください。'}</p>`}`;
  }
  function drawsHtml() {
    if (!looped() || g.phase === 'end') return '';
    const d = Memory.nextDraws(g, g.loop); if (!d.length) return '';
    return `<h3>このあと引く牌</h3><div class="ds">${d.map((id, i) => `<span class="d">${id === null ? '<span class="unk">?</span>' : mini(id)}${i ? i + 1 + '回先' : '次'}</span>`).join('')}</div><p class="note" style="margin-top:6px">誰かが鳴くと、引く順番がずれます。</p>`;
  }
  const depthHtml = () => `<h3>やり直すたびに見えるもの</h3><ul class="lv">${Memory.STEPS.slice(1).map((x, i) => `<li class="${i < Memory.level(g.loop) ? 'got' : ''}"><b>${x[0]}</b><span>${x[1]}</span></li>`).join('')}</ul>`;
  const lapsHtml = () => g.loop.tries.length ? `<h3>これまでの結果</h3><ul class="lv">${g.loop.tries.map((t, i) => `<li class="got"><b>${i + 1}回目</b><span>${t}</span></li>`).reverse().join('')}</ul>` : '';
  const SPOT = { pass: '見送り', pon: 'ポン', chi: 'チー', minkan: 'カン', ankan: 'カン', kakan: 'カン', riichi: 'リーチ', kyuushu: '九種' };
  function renderLoop() {
    const on = re() && !!g.loop && g.started && g.phase !== 'over', n = g.spots?.length;
    if (document.body.classList.contains('re') !== on) { document.body.classList.toggle('re', on); fit(); }
    document.title = document.querySelector('h1').textContent = g?.started && ((guided() && !choosing) || (g.re && !g.fate)) ? About.re.title : About.title;
    $('stopt').textContent = on ? '引き返した直後に同じ手なら「ちょっとまて！」' : '悪い打牌に「ちょっとまて！」';
    $('mem').innerHTML = on ? dangerHtml() + drawsHtml() + depthHtml() + lapsHtml() : '';
    if (!on) return;
    $('points').innerHTML = `<span>残り</span><b>${purse()}</b>pt`;
    $('p-time').classList.toggle('pick', choosing);
    $('timehead').innerHTML = `<span>${!n ? '切った牌がここに並びます。ポイントを払うと、選んだ一打の前まで時間を戻せます。' : choosing ? 'やり直したい一打を選んでください。前に戻るほど、ポイントが多く要ります。' : '選んだ一打の前まで時間を戻せます。牌の下の数字は、使うポイントです。'}</span>`;
    const ok = canBack(), pt = purse();
    patch($('line'), [...g.spots.map((s, i) => { const c = costOf(s); return `<button type="button" data-i="${i}" ${ok && c <= pt ? '' : 'disabled'} aria-label="${s.turn}巡目へ引き返す。${c}ポイント">${SPOT[s.t] || s.turn + '巡'}${mini(s.id)}<small>−${c}</small></button>`; }), `<span class="here">${g.phase === 'end' ? '終局' : 'いま'}</span>`]);
  }

  // 局面 x で id を切る手と、別の打牌を最大3つ並べる
  function compare(x, id, when = 'さっき') {
    const l = g.loop, all = allSeen(), list = Coach.analyze(x, 0).list, me = list.find(o => o.k === kind(id)), hit = o => Memory.hits(x, l, o.k);
    // 待ちを知っている相手は記憶で確定、知らない相手が攻めているときは見えている牌からの目安
    const risk = o => { const h = hit(o), m = Memory.past(l, o.k)[0]; return h.length ? `放銃確定 ${h.map(y => `${NAMES[y.q]}に${y.pt}点`).join('、')}` : all ? '今は当たらない' : m ? `${when}${NAMES[m.q]}の当たり牌` : o.danger ? `放銃率 約${o.danger}%` : ''; };
    const diff = n => n ? `(${n > 0 ? '+' : '−'}${Math.abs(n)}枚)` : '';
    const row = (o, c) => `<li class="${c}">${mini(o.id)}<span><b>受け入れ ${o.total}枚</b>${c || o.sh !== me.sh ? '' : diff(o.total - me.total)} ${Coach.shName(o.sh)}${risk(o) ? `<br>${risk(o)}` : ''}</span></li>`;
    const other = list.filter(o => o !== me && !hit(o).length).sort((p, q) => Memory.past(l, p.k).length - Memory.past(l, q.k).length).slice(0, 3);
    return { me, other, risk, html: row({ ...me, id }, 'same') + other.map(o => row(o, '')).join('') };
  }
  const guideHtml = () => { const f = g.loop.fall; return !f ? '' : f.chosen ? `<ul class="adv">${compare(Sim.rebuild(g.start, g.acts, f.at), f.id, '').html}</ul>` : '<p>リーチ後のツモ切りなので、この牌は選べませんでした。リーチをかける前まで引き返す必要があります。</p>'; };
  // 戻った場所で前の周と同じ手を選んだら、1度だけ止める。止めたら true
  function haltAgain(a) {
    const o = g.loop?.again;
    if (!looped() || !set.stop || !o || o.at !== g.acts.length || o.a.t !== a.t || a.t === 'ron' || a.t === 'tsumo') return false;
    const cut = a.t === 'discard' || a.t === 'riichi';
    if (cut ? kind(o.a.id) !== kind(a.id) || Game.isRed(g, o.a.id) !== Game.isRed(g, a.id) : String(o.a.use || o.a.k || '') !== String(a.use || a.k || '')) return false;
    g.loop.again = null; saveG(g);
    const c = cut ? compare(g, a.id) : null, tag = t => `<span>${t}</span>`;
    const back = () => { close(); picking = false; sel = null; render(); };
    open(`<h2>ちょっとまて！</h2><p class="say">${cut ? About.re.again : About.re.againCall}</p><p>さっきは、ここで${cut ? `${mini(a.id)}${a.t === 'riichi' ? 'を切ってリーチした' : 'を切った'}` : `「${LABEL[a.t]}」を選んだ`}。結果: ${o.was}</p>
      <p class="tags">${c ? tag(`受け入れ ${c.me.total}枚`) + (c.risk(c.me) ? tag(c.risk(c.me)) : '') : ''}${tag(`引き返した代償 −${o.cost}pt`)}</p>${c?.other.length ? `<h3>比べてみる別の打牌</h3><ul class="adv">${c.html}</ul>` : ''}
      <div class="row"><button class="go" id="redo" type="button">考え直す</button><button id="force" type="button">${cut ? 'このまま切る' : 'このまま進む'}</button></div>`, back, 'wait');
    Sound.play('stop'); Sound.say('ちょっと待て！', 0);
    $('redo').onclick = back; $('force').onclick = () => { close(); apply(0, a); };
    $('redo').focus({ preventScroll: true });
    return true;
  }

  // 局の結果に付ける「引き返す」。自分が和了った局には出さない(運命の一局は、和了っても目標に届かなければ出す)
  const canRe = () => !stepOn() && !g.exam && !g.won && g.spots?.length > 0 && (!!g.fate || !g.result.wins?.some(w => w.p === 0));
  const least = () => costOf(g.spots.at(-1));
  // 次にやり直すと見えるもの。流局のように誰にも負けていないときは、相手3人が同じ扱いになる
  const nextSight = () => { const n = Math.min(4, g.loop.loops + 1), none = !g.loop.foes.length && !(g.result.wins || []).some(w => w.p); return (none && n < 3 ? ['3人全員の狙いが見える', '3人全員の狙いと、いま待っている牌が見える'][n - 1] : Memory.STEPS[n][1]).replace(/見える$/, '見えます'); };
  const backNote = () => !canRe() ? '' : `<p class="gain"><b>${least() > purse() ? 'この局のやり直しには、ポイントが足りません' : 'この局、やり直せるぞ！'}</b><br>${least() > purse() ? `直前の一打からやり直すのに${least()}pt要ります。この対局の残りは${purse()}ptです。` : `前に切った牌のところまで時間を戻し、同じ山で打ち直せます。<br>今度は、${nextSight()}。<br>使うポイント ${least()}pt〜(この対局の残り ${purse()}pt)${g.re || g.redone ? '' : '<br>やり直した対局は、級や平均順位に入りません。'}`}</p>`;
  const backBtns = () => stepOn() && g.spots?.length ? '<button id="step1" type="button">1手戻る</button>' : !canRe() ? '' : `<button id="just" type="button" class="rew" ${least() > purse() ? 'disabled' : ''}>直前の一打からやり直す −${least()}pt</button>`;
  const farBtn = () => !canRe() || g.spots.length < 2 ? '' : opt('far', 'もっと前からやり直す', '切った牌の並びから、やり直す一打を選びます', least() > purse() ? 'disabled' : '');
  const view = () => { looking = true; close(); render(); }; // 結果を閉じて卓を見る。操作の帯から結果に戻れる
  const LOOK = '<button id="look" type="button">卓を見る</button>';
  function bindBack() {
    $('look').onclick = view;
    if ($('step1')) $('step1').onclick = () => step(-1);
    if ($('just')) $('just').onclick = () => rewind(g.spots.length - 1);
    if ($('far')) $('far').onclick = () => { choosing = looking = true; close(); render(); panel.show('時間'); side.show('時間'); };
  }

  // 運命の一局: 突破口があると確かめてある局だけに挑む。専用のポイントを使い、成績には数えない
  FATES.push(...fateEntries());
  // 選び直しで一覧から外れた局を打ちかけていたときは、番号から同じ局を作り直す
  const gone = {}, remake = id => { const f = FateMake.make(id); return { ...f, won: x => FateMake.won(f, x) }; };
  const fateOf = () => FATES.find(f => f.id === g.fate) || (gone[g.fate] ??= remake(g.fate));
  // 一覧からランダムに選ぶ。まだ出していない局を先に、同じ局は続けない
  function pickFate() {
    let left = FATES.filter(f => !set.fates.includes(f.id));
    if (!left.length) { const last = set.fates.at(-1); set.fates = []; left = FATES.length > 1 ? FATES.filter(f => f.id !== last) : FATES; }
    const f = left[Math.floor(random() * left.length)];
    set.fates = [...set.fates, f.id]; Store.saveSettings(set);
    return f;
  }
  function startFate(f = pickFate()) {
    stopTimer(); stopLive();
    g = Sim.clone(f.start);
    Object.assign(g, { log: [], tally: { best: 0, good: 0, miss: 0 }, guess: {}, started: true, re: true, fate: f.id, persona: 'off' });
    begin(); g.purse = Purse.FATE;
    advice = lastGrade = shout = since = null; news = []; picking = skipWin = choosing = false; sel = hov = null;
    saveG(g); render();
    const go = () => { close(); tick(); };
    open(`<h2>${f.title}</h2><section class="pg split"><p class="say">${f.intro}</p><p class="gain"><b>目標: ${f.want}</b>${f.level ? `<br>難しさ ${'★'.repeat(f.level)}${'☆'.repeat(3 - f.level)}` : ''}</p><p class="col">ふつうに打つと、目標に届かない運命です。</p>
      <p>この局だけは、専用の${Purse.FATE}ポイントを使って、前に切った牌のところから打ち直せます。尽きたら運命が確定します。成績には数えません。</p>
      <p class="note">牌山は、公平に切った山の中から、突破口のあるものを選びました。対局中に山を操作することはありません。</p></section>
      <div class="row"><button id="home" type="button">タイトル画面に戻る</button><button class="go" id="gofate" type="button">この局に挑む</button></div>`, go); $('home').onclick = showHome;
    $('gofate').onclick = go;
  }
  function showFate() {
    const r = g.result, w = r.wins?.[0], rank = Game.ranking(g).indexOf(0) + 1, lost = !g.won && !(canRe() && least() <= purse()), f = g.loop.fall, shot = dealIn();
    if (shot && looped()) shot.warned = f?.warned;
    const head = g.won ? '運命が変わった' : lost ? '運命が確定した' : '目標に届かなかった', next = opt('fnext', '別の運命に挑む', '121局の中から、まだ出ていない局を出します');
    open(`<h2>${head}</h2>${pg('結果', `${w ? yakuHead(w.r) : ''}<p class="big">${w ? `${NAMES[w.p]}の${w.from === null ? 'ツモ' : 'ロン'} ${w.r.total}点${w.from !== null ? `(${NAMES[w.from]}が放銃)` : ''}` : r.reason}</p>
      ${w ? `<div class="wh sm">${w.hand.map(mini).join('')}<span class="gap"></span>${mini(w.id)}${w.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>` : ''}
      ${w ? saidHtml([w.p, w.from]) : ''}<div class="col"><p>あなたは ${g.scores[0]}点(${sign(r.delta[0])})で <b>${rank}着</b>。目標は「${fateOf().want}」です。</p>${moveHtml()}</div>
      ${g.won ? `<p>${g.loop.loops ? `${g.loop.loops}回引き返して、${Purse.FATE - g.purse}ポイントを失いました。残りは${g.purse}ptです。` : '一度も引き返さずに切り抜けました。お見事です。次の運命にも挑んでみてください。'}</p>` : w && w.from !== 0 && w.p !== 0 ? '<p>自分が放銃しなくても、ほかの人の和了で届かなくなります。もっと前から流れを変える必要がありそうです。</p>' : ''}
      ${!g.won && f?.again ? `<p class="taunt">${About.re.taunt}</p>` : ''}${backNote()}`, 'split')}${pg('読めたか', insightHtml(), 'split')}${!g.won && shot ? pg('放銃解剖', cardHtml(shot, looped() ? guideHtml() : '')) : ''}
      ${pg('ほかの道', `<div class="opts">${lost ? '' : farBtn()}${g.won ? '' : next}${opt('fagain', '何も見えない状態で最初から', '同じ局に、1回目から挑み直します')}${opt('fend', 'この局を終える', 'タイトル画面に戻ります')}</div>`)}
      <div class="row">${g.won ? '<button id="fnext" type="button" class="go">別の運命に挑む</button><button id="share" type="button">Xに投稿</button>' : lost ? '' : backBtns()}${LOOK}</div>`, view, g.won ? 'won' : '');
    bindBack();
    if ($('share')) $('share').onclick = () => showShare(showFate, { title: fateOf().title, want: fateOf().want, loops: g.loop.loops });
    $('fagain').onclick = () => startFate(fateOf()); $('fnext').onclick = () => startFate();
    $('fend').onclick = () => { close(); fresh(false); saveG(null); render(); showHome(); };
  }
  // ---- 未来予測のモード。山を全部見せて、鳴きでずれる未来の中から、いちばん高い和了を目指す。成績には数えない ----
  const dreamOn = () => !!g.dream && g.started && g.phase !== 'end' && g.phase !== 'over';
  // 誘導。ツモ順がずれた場合まで含めて和了が見えないときは、ふつうの打ち方の一打に戻す
  const foresee = acts => { const r = Read.risks(g, 0), o = Dream.advise(g, acts, k => r(k).v); if (o.a.t === 'discard' && !o.plan && o.v <= 0 && !g.pl[0].riichi) o.a = { t: 'discard', id: Coach.analyze(g, 0).best.id }; const no = burnt().map(b => b.k); if (o.list && no.includes(kind(o.a.id ?? -4))) { const x = o.list.find(x => !no.includes(kind(x.id))); if (x) Object.assign(o, { a: { t: acts.some(a => a.t === 'riichi' && a.id === x.id) && x.plan?.t === 1 && x.plan.riichi ? 'riichi' : 'discard', id: x.id }, plan: x.plan, v: x.v }); } const led = followed(); if (led && acts.some(a => Dream.same(a, led))) Object.assign(o, { a: led, led: true, plan: led.id !== undefined ? o.list?.find(x => kind(x.id) === kind(led.id))?.plan || null : o.plan }); return o; };
  const nth = n => n < 1 ? 'いますぐ' : n === 1 ? '次のツモ' : `${n}回先のツモ`;
  // その点でツモ和了したときの順位(1〜4)
  function rankWith(p) {
    const d = Game.dealer(g), s = g.scores.slice(), add = g.honba * 100;
    for (let q = 1; q < 4; q++) { const v = (q === d ? p.pay[1] : p.pay[0]) + add; s[q] -= v; s[0] += v; }
    return Game.ranking({ ...g, scores: s.map((x, q) => x + (q ? 0 : g.sticks * 1000)) }).indexOf(0) + 1;
  }
  const place = p => { if (!g.match || !p) return ''; const a = Game.ranking(g).indexOf(0) + 1, b = rankWith(p); return a === b ? `${a}位のまま` : `${a}位から${b}位へ`; };
  const dreamName = p => `${p.rin ? '嶺上牌' : nth(p.t)}で${p.limit || ''}${p.total}点`;
  // 和了形。もう手にある牌はそのまま、これから来る牌は光らせる
  const dreamHand = p => { const mine = new Set(g.pl[0].hand); return `<div class="wh sm dh">${p.ids.slice().sort((a, b) => a - b).map(i => mini(i).replace('"mini"', `"mini${i === p.win ? ' goal1' : mine.has(i) ? '' : ' yet'}"`)).join('')}${p.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`; };
  const yakuText = p => { const n = {}; for (const y of p.yaku) { const k = Array.isArray(y) ? y[0] : y, v = Array.isArray(y) ? y[1] : 0; n[k] = /ドラ/.test(k) ? v : 0; } return Object.entries(n).map(([k, v]) => k + (v > 1 ? v : '')).join('、'); };
  let futures = [], futKey = ''; // いまの手から見える未来。1手ごとに作り直す
  const seeAll = () => { const k = [g.started, g.retry || 0, g.acts?.length].join(); if (k !== futKey) { futKey = k; futures = Dream.plans(g); } return futures; };
  function dreamGoal() {
    if (!dreamOn()) return '';
    if (!set.lead) return '';
    const p = advice?.plan || Dream.pick(g, seeAll());
    return `<div class="goal"><b>本命の未来</b>${p ? `<strong>${p.limit || ''}${p.limit ? '<br>' : ''}${p.total}点</strong><span>${p.rin ? '嶺上牌' : nth(p.t)} ${mini(p.win)}</span>${g.match ? `<span>${place(p)}</span>` : ''}` : `<strong>まだ見えない</strong><span>${g.calm ? 'ロンか鳴きを待つ' : 'ずれるのを待つ'}</span>`}</div>`;
  }
  // 手牌の上に並べる、これから自分がツモる牌
  function dreamStrip() {
    if (!dreamOn()) return [];
    const p = set.lead ? advice?.plan || Dream.pick(g, seeAll()) : null, use = new Set(p?.ids || []), l = Dream.future(g).filter(x => x.who === 0);
    return l.map((x, i) => { const t = tile(x.id, 90 + i * 42, 0, (use.has(x.id) ? 'use ' : '') + (p?.win === x.id ? 'win1 ' : '') + (isDora(x.id) ? 'dora' : ''), 38); return `<div>${t}<small style="left:${90 + i * 42}px">${p?.win === x.id ? '和了' : i ? i + 1 : '次'}</small></div>`; });
  }
  function dreamTip(id) {
    const o = set.lead && advice?.list?.find(o => kind(o.id) === kind(id) && Game.isRed(g, o.id) === Game.isRed(g, id));
    return !o ? '' : o.plan ? `切ると: ${dreamName(o.plan)}` : '切ると: 和了の未来が見えなくなります';
  }
  function dreamPlan(acts) {
    if (!dreamOn()) return '';
    if (!set.lead) return `<h2>未来は見えている</h2><p>手牌の上に並んでいるのが、これからあなたがツモる牌です。どれを残し、どれを捨てれば一番高い和了になるか、自分で組み立ててください。</p><p>${g.calm ? 'あなたが鳴くと' : '誰かが鳴くと'}、ツモる順番がずれます。</p>`;
    const led = advice?.led ? '<p class="bk">見つけた枝をたどっています。</p>' : '', all = seeAll(), row = (name, p) => p ? `<h3>${name}</h3><p><b>${dreamName(p)}</b>${g.match ? `(${place(p)})` : ''}<br>${yakuText(p)}</p>${dreamHand(p)}` : '', a = advice?.a, p = advice?.plan;
    if (g.pl[0].riichi) return `<h2>リーチ中</h2>${all[0] ? row('待っている未来', all[0]) : '<p>この並びのままでは、当たり牌は自分のツモに来ません。誰かの捨て牌か、鳴きで順番がずれるのを待ちます。</p>'}`;
    const big = all[0], soon = all.slice().sort((x, y) => x.t - y.t || y.total - x.total)[0], ok = acts.length > 0 && a;
    const head = !ok ? '' : a.t === 'tsumo' || a.t === 'ron' ? `<h2>いま和了る</h2><p>${advice.now}点。ここから見える未来より、いまの和了のほうが確かです。</p>` : a.t === 'discard' || a.t === 'riichi' ? `<h2>${mini(a.id)}${a.t === 'riichi' ? '切りリーチ' : 'を切る'}</h2><p>${!p ? `この並びのままでは、和了の未来が見えません。${g.calm ? '放銃を避けながら、ロンや鳴きの機会を待ちます。' : '鳴きで順番がずれたあとに強い形を残します。'}` : `${dreamName(p)}を目指す。${advice.now ? `いま${advice.now}点で和了れますが、見送ったほうが明るい未来になります。` : ''}${p.riichi && a.t !== 'riichi' && p.t > 1 ? `リーチは、和了る直前(${nth(p.t - 1)}のあと)が一番高くつきます。` : p.kans.length ? `途中で${p.kans.map(kname).join('と')}をカンします。` : ''}`}</p>`
      : `<h2>${a.t === 'pass' ? '見送る' : LABEL[a.t] + 'する'}</h2><p>${p ? `${dreamName(p)}を目指す。` : advice.opts?.some(o => o.plan) ? '鳴けば和了は見えますが、見送って順番がずれるのを待つほうが、高い未来を期待できます。' : 'どちらを選んでも、和了の未来はまだ見えません。'}</p>`;
    const calls = ok && g.phase === 'react' && advice.opts?.length > 1 ? `<h3>鳴くと、未来が変わる</h3><ul class="yk">${advice.opts.map(o => `<li><b>${o.a.t === 'pass' ? '見送る' : LABEL[o.a.t]}</b>${(o.a.use || []).map(mini).join('')}<small>${o.plan ? dreamName(o.plan) : '和了が見えない'}</small></li>`).join('')}</ul>` : '';
    return led + head + calls + row('本命の未来', p || (ok ? null : Dream.pick(g, all))) + (big && big.total > (p?.total || 0) ? row('いちばん大きい未来', big) : '') + (soon && soon.t < (p?.t ?? 99) ? row('いちばん早い未来', soon) : '') + `<p class="note">${g.calm ? 'あなたが鳴かず、' : '誰も鳴かず、'}先に和了られなかった場合の未来です。相手は山のことを知りません。</p>`;
  }
  function dreamWall() {
    if (!dreamOn()) return '';
    const l = Dream.future(g), rows = [], h = ['自分', '下家', '対面', '上家'];
    for (const x of l) { if (!rows.length || x.who <= rows.at(-1).at(-1).who) rows.push([]); rows.at(-1).push(x); }
    const d = Dream.doras(g, 5), u = Dream.uras(g, 5), r = Dream.rinshan(g);
    return `<h3>これから全員がツモる牌</h3><div class="fw hd1">${h.map(x => `<span>${x}</span>`).join('')}</div>${rows.map(w => `<div class="fw">${[0, 1, 2, 3].map(q => { const x = w.find(x => x.who === q); return x ? mini(x.id) : '<i></i>'; }).join('')}</div>`).join('')}
      <h3>王牌</h3><p class="wl"><b>嶺上牌</b>${r.map(mini).join('') || 'なし'}</p><p class="wl"><b>ドラ表示</b>${d.map((i, n) => mini(i).replace('"mini"', `"mini${n < g.doraN ? '' : ' off'}"`)).join('')}</p><p class="wl"><b>裏ドラ表示</b>${u.map((i, n) => mini(i).replace('"mini"', `"mini${n < g.doraN ? '' : ' off'}"`)).join('')}</p><p class="note">薄い牌は、カンのたびに左から開きます。${g.calm ? 'あなたが鳴くと' : '誰かが鳴くと'}、ツモる人がずれます。</p>`;
  }
  // 運命を変える: 自分の捨て牌を鳴かれたら、その牌を切る前に戻って別の牌を切れる。ポイントは使わず、回数の制限もない
  // 相手の考え方も山も変えないので、同じ牌を切れば同じように鳴かれる。戻った場所では、鳴かれた牌に印を付ける
  const CALLED = { pon: 'ポン', chi: 'チー', minkan: 'カン' };
  let paths = [], pathKey = ''; // いまの局で戻れる場面。1手ごとに調べ直す
  const crossroads = () => { const k = [g.started, g.hand, g.honba, g.dream.tries, g.dream.bent || 0, g.acts.length].join(); if (k !== pathKey) { pathKey = k; paths = Dream.forks(g.start, g.acts); } return paths; };
  const bendable = () => dreamOn() && Dream.mine(g.acts).length > 0; // 最初にはいつでも戻れる
  const root = () => { const acts = Dream.replay(g.start, []); return { t: 'root', acts, at: acts.length }; }; // 配牌の場面。自分の最初の手の前
  const fresh1 = () => { const c = dreamOn() && crossroads().filter(f => f.t === 'called').at(-1); return c && !g.acts.slice(c.at + 1).some(([p, a]) => p === 0 && a.t !== 'pass') ? c : null; }; // 鳴かれてから、まだ自分が打っていない
  const burnt = () => dreamOn() ? (g.dream.burnt || []).filter(b => b.at === g.acts.length && b.t !== 'pass') : [];
  const MARK = b => b.t === 'deal' ? 'ロン' : CALLED[b.how];
  // f の場面まで戻る。b を渡すと、その枝の一手も続けて打ち、和了れる枝なら誘導がその道をたどる
  function bend(f, b) {
    if (!f) return;
    stopTimer(); stopLive(); close(); Fx.clear(); dared = null; hold = 0; looking = false;
    const { tally, judge, all, obs, book, who, persona, times, story, start, dream, retry } = g, acts = f.acts || g.acts.slice(0, f.at);
    g = Sim.rebuild(start, acts);
    Object.assign(g, { tally, judge, all, obs, book, who, persona, times, story, start, dream, retry, acts, guess: {}, log: [], started: true, loop: newLoop(), spots: [] }); retrack();
    dream.bent = (dream.bent || 0) + 1; dream.burnt = [...(dream.burnt || []).filter(x => x.at <= f.at), ...(f.t === 'free' || f.t === 'root' ? [] : [{ at: f.at, k: f.k, by: f.by, t: f.t, how: f.how }])]; dream.path = b?.out?.w ? b.me || Dream.mine(b.line) : null; dream.ride = dream.path ? { total: b.out.total, seen: [] } : null;
    advice = lastGrade = shout = since = null; news = []; picking = skipWin = peek = false; sel = hov = clock = null; $('notice').innerHTML = '';
    saveG(g); Sound.play('stop'); Sound.say('運命を変えろ！', 0);
    if (b) { render(); timer = setTimeout(() => apply(0, b.a), set.fast ? 200 : 700); notify('運命を変えた！', b.out?.w ? `次の大事な場面まで進めます。めざすは${b.out.total}点。画面を押すと止まります。` : '別の枝へ進みます。'); return; }
    if (f.t === 'pass' && set.skipCall) { set.skipCall = false; Store.saveSettings(set); } // 鳴ける場面に戻ったのに、また聞かれずに通り過ぎないように
    tick(); notify(f.t === 'root' ? '最初に戻った！' : '運命を変えろ！', f.t === 'root' ? '同じ配牌、同じ山のまま、最初の一打から選び直せる。' : f.t === 'free' ? 'ここから、別の道を選べる。' : f.t === 'pass' ? `ここで${kname(f.k)}を鳴けば、ツモの順番がずれる。` : `${kname(f.k)}を切ると、${NAMES[f.by]}に${f.t === 'deal' ? '振り込む' : CALLED[f.how] + 'される'}。別の牌を切れ。`);
  }
  // 選んだ枝は、打ち方がもう分かっているので自動で進める。止まるのは、選び直すともっと高い和了に届く分かれ道、少し(2巡以上)進んで最初の、違う和了に変わる分かれ道、和了る直前。画面を押しても止まる
  let rideKey = null, rideForks = [], rideActs = [];
  function spurs() {
    const D = g.dream, R = D.ride, n = Dream.mine(g.acts).length, turn = g.pl[0].river.length; R.from ??= turn; if (R.seen.includes(n)) return [];
    if (rideKey !== D.path) { rideKey = D.path; rideActs = Dream.replay(g.start, D.path); rideForks = Dream.forks(g.start, rideActs).map(f => ({ ...f, n: Dream.mine(rideActs.slice(0, f.at)).length })); }
    const f = rideForks.find(f => f.n === n && f.t !== 'deal'); if (!f) return []; R.seen.push(n);
    const l = Dream.spur(g.start, rideActs, f).filter(b => b.out.total !== R.total && !(D.runs || []).some(r => r.out.w && r.out.total === b.out.total)).slice(0, 3);
    if (!l.length || (l[0].out.total < R.total && (R.told || turn < R.from + 2))) return [];
    R.told = true; return l;
  }
  function showSpur(a, l) {
    const D = g.dream, go = () => { close(); tick(); }, own = () => { D.ride = null; saveG(g); go(); }, li = (b, i) => `<button type="button" data-b="${i}" class="won">${actHtml(b.a)}<small>${outText(b.out)}</small></button>`;
    stopTimer();
    open(`<h2>次の分かれ道</h2>${pg('', `<p>${g.pl[0].river.length + 1}巡目まで進みました。ここで選び直すと、${l[0].out.total > D.ride.total ? 'もっと高い' : '違う'}和了に変わります。</p><div class="tree" id="spur"><div class="fork hope"><p><b>選び直す</b></p><div>${l.map(li).join('')}</div></div><div class="fork"><p><b>このまま進む</b></p><div>${`<button type="button" data-b="-1">${actHtml(a)}<small>${D.ride.total}点</small></button>`}</div></div></div>`)}<div class="row"><button id="ownway" type="button">ここから自分で打つ</button></div>`, own);
    $('ownway').onclick = own;
    $('spur').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; const x = l[b.dataset.b]; if (x) { D.path = x.me; Object.assign(D.ride, { total: x.out.total }); } saveG(g); go(); };
  }
  const stopRide = () => { if (!riding()) return false; g.dream.ride = null; stopTimer(); saveG(g); tick(); notify('ここから自分で打つ', '自動で進めるのを止めました。'); return true; };
  // 見つけた枝をたどっている間は、その手をすすめる
  function followed() { const l = g.dream.path; if (!l) return null; const me = Dream.mine(g.acts); return me.length < l.length && me.every((a, i) => Dream.same(a, l[i])) ? l[me.length] : null; }

  // ---- 運命の木: 分かれ道ごとに、通った道と別の枝を並べる ----
  const actHtml = a => a.t === 'discard' || a.t === 'riichi' ? `${mini(a.id)}${a.t === 'riichi' ? 'リーチ' : ''}` : a.t === 'pass' ? '見送る' : `${CALLED[a.t]}${(a.use || []).map(mini).join('')}`;
  const outText = o => o.w ? `${o.limit || ''}${o.total}点` : o.deal ? `放銃 ${o.deal}点` : o.draw ? '流局' : '先に和了られる';
  const forkName = f => f.t === 'pass' ? `${NAMES[f.by]}の${mini(f.id)}を見送った` : `${mini(f.id)}を切って${f.t === 'deal' ? `${NAMES[f.by]}に振り込んだ` : `${NAMES[f.by]}に${CALLED[f.how]}された`}`;
  const forkHtml = (l, busy) => l.map((f, i) => { const br = (f.br || []).map((b, j) => [b, j]).sort((a, b) => (b[0].out.w ? b[0].out.total : -1) - (a[0].out.w ? a[0].out.total : -1));
    return `<div class="fork ${br[0]?.[0].out.w ? 'hope' : ''}"><p><b>${f.turn ? f.turn + '巡目' : '最初のツモの前'}</b>${forkName(f)}</p><div>${br.map(([b, j]) => `<button type="button" data-f="${i}" data-b="${j}" class="${b.out.w ? 'won' : ''}">${actHtml(b.a)}<small>${outText(b.out)}</small></button>`).join('')}<button type="button" data-f="${i}" class="back">${br.length ? 'この場面で自分で選ぶ' : 'この場面へ戻る'}</button></div></div>`; }).join('') + (busy ? '<p class="note">枝の先を調べています。</p>' : '');
  const bindForks = (box, l) => { box.onclick = e => { const b = e.target.closest('[data-f]'); if (b) bend(l[+b.dataset.f], b.dataset.b ? l[+b.dataset.f].br[+b.dataset.b] : undefined); }; };
  // 局の途中で開いたとき。先の結果は伏せ、戻れる場面だけを新しい順に並べる
  function showForks() {
    const l = crossroads().slice().reverse(), back = () => { close(); tick(); };
    stopTimer();
    open(`<h2>運命を変える</h2>${pg('', `<p>${l.length ? '戻る場面を選びます。' : '途中に戻れる分かれ道は、まだありません。最初になら戻れます。'}同じ山のまま、そこから別の未来へ進めます。</p><div class="tree" id="tree">${forkHtml(l)}</div>`)}<div class="row"><button class="go" id="nobend" type="button">このまま進む</button><button id="goroot" type="button">最初に戻る</button></div>`, back);
    bindForks($('tree'), l); $('nobend').onclick = back; $('goroot').onclick = () => bend(root());
  }
  // 相手の鳴きで未来がずれたとき、前と後を並べて知らせる
  function swerve(was, c) {
    const p = Dream.pick(g, Dream.plans(g)), say = x => x ? `${x.limit || ''}${x.total}点` : '和了なし'; if (!was && !p) return;
    notify('未来がずれた！', `${c ? `あなたの${kname(c.k)}を${NAMES[c.by]}が${CALLED[c.t]}。` : ''}${say(was)} → ${say(p)}`);
    if (set.fx) { Sound.play('stop'); Sound.say('未来がずれた！', 0); }
  }
  function startDream(start) {
    stopTimer(); stopLive(); const tries = start ? (g.dream?.tries || 0) + 1 : 0, top = start ? g.dream?.top : null, seek = start ? g.dream?.seek : 0, runs = start ? g.dream?.runs : undefined;
    const keep = [set.exam, set.length]; set.exam = false; set.length = 4; fresh(true); [set.exam, set.length] = keep;
    if (!start) { g.calm = set.still; g.match = set.span === 'game'; begin(); }
    if (start) { Object.assign(g, Sim.clone(start), { started: true }); begin(); }
    g.persona = 'show'; g.retry = tries; g.dream = { tries, top, seek, runs }; sel = hov = null; saveG(g); render(); close(); tick();
  }
  function prepDream() {
    const live = g.phase !== 'over' && g.started, score = (name, d) => d.n ? `<p>${name}: ${d.n}局で${d.win}回和了。最高は<b>${d.best}点</b>です。</p>` : '';
    open(`<h2>${oshi(About.dream.title)}</h2><section class="pg split"><p class="say">${oshi(About.dream.copy)}</p><p>これからツモる牌が、全部見えています。どの牌を残せば一番高い手になるかを逆算して、最高の和了を目指します。</p><p>ただし、相手が鳴くとツモる順番がずれて、未来が変わります。そんなときは「運命を変える」。鳴かれた牌や振り込んだ牌を切る前と、自分が鳴けた場面、それに最初の一打の前へ戻れます。相手3人は山のことを知らず、先に和了ることもあります。</p>
      <div class="col"><fieldset><legend>長さ</legend>${radio('span', 'game', '東風戦(順位を争う)', set.span === 'game')}${radio('span', 'one', '1局勝負(最高点を狙う)', set.span === 'one')}</fieldset><fieldset><legend>相手の鳴き</legend>${radio('still', 1, '鳴かない(予知どおり)', set.still)}${radio('still', 0, 'いつもどおり(未来がずれる)', !set.still)}</fieldset><fieldset><legend>誘導</legend>${radio('lead', 1, 'あり(切る牌まで教える)', set.lead)}${radio('lead', 0, 'なし(未来だけ見える)', !set.lead)}</fieldset>${FIELD.red()}${FIELD.spd()}</div>
      ${set.tour.n ? `<p>東風戦: ${set.tour.n}戦で1位${set.tour.top}回。最高は<b>${set.tour.best}点</b>です。</p>` : ''}${score('1局勝負・鳴かない', set.calm)}${score('1局勝負・いつもどおり', set.dream)}<p class="note">${live ? '始めると、途中の対局は終わりになります。' : ''}牌山は公平に切ったままで、級や成績には数えません。</p></section>
      <div class="row"><button class="go" id="gods" type="button">未来を見る</button><button id="home" type="button">タイトル画面に戻る</button></div>`, showHome);
    const save = () => { set.span = dlg.querySelector('[name=span]:checked').value; set.still = dlg.querySelector('[name=still]:checked').value === '1'; set.lead = dlg.querySelector('[name=lead]:checked').value === '1'; saveForm(); };
    $('gods').onclick = () => { save(); startDream(); }; $('home').onclick = showHome; $('gods').focus({ preventScroll: true });
  }
  // 1局勝負の記録。運命を変えて打ち直せる間は決めず、和了ったときか、次へ進むときに1度だけ数える。同じ未来に挑み直した局は数えない
  function settle() {
    const D = g.dream, w = g.result?.wins?.find(x => x.p === 0); if (g.match || D.done) return; D.done = true;
    if (!D.tries) { const d = g.calm ? set.calm : set.dream; d.n++; if (w) { d.win++; d.best = Math.max(d.best, w.r.total); } Store.saveSettings(set); }
  }
  let grove = null, groveKey = ''; // 終わった局の運命の木
  function showDream() {
    const r = g.result, w = r.wins?.find(x => x.p === 0), o = r.wins?.[0], D = g.dream;
    if (w) settle();
    if (w && w.r.total > (D.top?.total || 0)) D.top = { ...Dream.digest(w, g.pl[0].river.length + 1), you: true };
    const form = x => `<div class="wh sm">${x.ids.map(mini).join('')}<span class="gap"></span>${mini(x.win)}${x.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`;
    const topHtml = () => { const t = D.top, left = Dream.TRIES - (D.seek || 0), mine = w?.r.total || 0; return `<h3>見つかった中で一番の未来</h3>${!t ? `<p>${left ? '' : `${Dream.TRIES}通り打ち直しても、和了できる未来は見つかりませんでした。`}</p>` : `<p class="big">${t.limit || ''} ${t.total}点</p><p>${t.turn}巡目に${t.tsumo ? 'ツモ' : 'ロン'}。${yakuText(t)}</p>${form(t)}<p class="gain">${mine >= t.total ? `<b>これが、一番の未来だ！</b><br>${oshi('推しとの未来は、皮算用どおり。')}` : mine ? `<b>皮算用の${Math.floor(mine / t.total * 100)}%を実現</b><br>${t.total - mine}点ぶん、まだ明るい未来があった。` : `<b>まだ、つかめる未来があった</b><br>${g.match ? '次の未来で取り返そう。' : '同じ未来に、もう一度挑める。'}`}</p>`}
      <p class="note">${left ? `同じ山を打ち直して探しています(${D.seek || 0}/${Dream.TRIES}通り)。` : `同じ配牌、同じ山、同じ相手で${Dream.TRIES}通り打ち直し、本当に和了できた中の最高です。これより高い手が残っている可能性はあります。`}</p>`; };
    const runs = D.runs = Dream.sound(D.runs || []), here = Dream.walk(runs, g.acts, Dream.outcome(g, g.pl[0].river.length + (w?.from === null ? 1 : 0))), roots = crossroads(), key = [pathKey, !!w].join();
    const turn = here >= 0 ? Dream.turning(runs, here) : null, first = turn && !runs[here].seen; if (first) runs[here].seen = 1; // 未来を変えて和了った道は、初めて開いたときに分かれ道から見せる
    saveG(g);
    if (key !== groveKey) { groveKey = key; pickRow = null; grove = roots.length ? Dream.tree(g.start, g.acts) : null; if (grove) paths = grove.root; }
    if (grove) roots.splice(0, roots.length, ...grove.root);
    open(`<h2>${w ? '未来をつかんだ' : o ? '未来を先に越された' : '未来は流れた'}</h2>${pg('結果', `${o ? yakuHead((w || o).r) : ''}<p class="big">${o ? `${NAMES[o.p]}の${o.from === null ? 'ツモ' : 'ロン'} ${o.r.limit || ''} ${o.r.total}点` : r.reason}</p>${o ? form({ ids: (w || o).hand, win: (w || o).id, melds: (w || o).melds }) : ''}${w ? '<p class="gain" id="bloom"></p>' : grove ? '<p class="gain" id="hope"></p>' : '<p class="gain"><b>途中に戻れる分かれ道はない</b><br>「運命を変える」で最初に戻れば、別の道を歩ける。</p>'}${D.bent ? `<p><b>運命を変えた回数: ${D.bent}回</b></p>` : ''}${o ? saidHtml([o.p, o.from]) : ''}<div class="col" id="top1">${topHtml()}</div>`, 'split')}${turn ? pg('ターニングポイント', '<div class="grove turn" id="turn"><p>ここで結果が分かれた</p></div>', 'one') : ''}${pg('運命の木', '<div class="grove" id="grove"></div>', 'one')}${grove ? pg('枝の一覧', '<p>枝を選ぶと、その場面に戻って進みます。</p><div class="tree" id="tree"></div>') : ''}${g.match ? pg('点数', moveHtml(), 'split') : ''}
      <div class="row">${!w ? '<button class="go" id="tobend" type="button">運命を変える</button>' : ''}${g.match ? `<button class="${w ? 'go' : ''}" id="dnext" type="button">${r.over ? '最終結果へ' : '次の未来へ'}</button>` : `<button class="${w ? 'go' : ''}" id="dnext" type="button">別の未来へ</button><button id="dagain" type="button">同じ未来にもう一度</button>`}${w ? '<button id="share" type="button">Xに投稿</button>' : ''}${LOOK}<button id="dhome" type="button">タイトル画面に戻る</button></div>`, view, w ? 'won' : '');
    $('look').onclick = view; $('dnext').onclick = g.match ? nextDream : () => { settle(); startDream(); }; if ($('dagain')) $('dagain').onclick = () => { settle(); startDream(g.start); };
    $('dhome').onclick = () => { if (g.match) return showHome(); settle(); close(); fresh(false); saveG(null); render(); showHome(); };
    if (w) $('share').onclick = () => showShare(showDream, null, { total: w.r.total, limit: w.r.limit, yaku: yakuText(w.r), pct: D.top ? Math.floor(w.r.total / D.top.total * 100) : 0, sure: (D.seek || 0) >= Dream.TRIES, again: D.tries, bent: D.bent, win: { win: { hand: w.hand, id: w.id, melds: w.melds.map(m => m.tiles) } } });
    // 画面の合間に1通りずつ調べる。先に運命の木、そのあと最初からの打ち直し。画面を離れたら止め、続きは次に開いたときに
    const me = g, acts = g.acts, tree = grove, box = $('top1'), live = () => dlg.open && $('top1') === box && g === me && g.acts === acts; // 戻る、次へ進む、卓を見る、のあとは探すのをやめる。同じ局の結果をまた開けば、続きから探す
    const drawTree = busy => { const el = $('tree'), html = forkHtml(roots, busy); if (el && el._html !== html) { if (el.matches(':active')) return void setTimeout(() => live() && drawTree(busy), 200); el._html = html; el.innerHTML = html; bindForks(el, roots); } if ($('hope')) { const b = tree.best(); $('hope').innerHTML = b ? `<b>和了れる枝がある！</b><br>「運命を変える」から、${outText(b.out)}の未来へ進める。` : busy ? '<b>和了れる枝を探しています</b>' : '<b>和了れる枝は見つからなかった</b><br>調べた範囲での結果です。自分で選べば、まだ見ぬ枝があるかもしれない。'; } };
    let grown = !grove;
    const step = () => {
      if (!live()) return;
      if (!grown) {
        grown = !tree.step(); const b = tree.best(); if (b && b.out.total > (D.top?.total || 0)) { D.top = b.out; $('top1').innerHTML = topHtml(); }
        if (grown || tree.n % 12 === 0) { if (here >= 0) Dream.graft(runs, here, roots, acts); saveG(g); drawTree(!grown); } if (grown) drawGrove(runs, here); return setTimeout(step, 12);
      }
      if ((D.seek || 0) >= Dream.TRIES) return;
      const t = Dream.attempt(g.start, D.seek || 0); D.seek = (D.seek || 0) + 1; if (t && t.total > (D.top?.total || 0)) D.top = t;
      if (D.seek % 4 === 0 || D.seek === Dream.TRIES) { $('top1').innerHTML = topHtml(); saveG(g); }
      setTimeout(step, 15);
    };
    if (grove) { drawTree(true); }
    if ($('tobend')) $('tobend').onclick = () => { const on = $('grove').closest('.pg').classList.contains('on'); if (!on) return win.show('運命の木'); ($('gobr') || $('gofk') || $('goroot'))?.click(); }; // 木を開いたあとにもう一度押したら、選んである枝へ進む
    drawGrove(runs, here);
    if (turn) { drawTurn(runs, here, turn, first && set.fx); if (first) { win.show('ターニングポイント'); if (set.fx) setTimeout(() => { if (live()) { Sound.play('brave'); Sound.say('ターニングポイント！', 0, 1, true); } }, 1500); } }
    setTimeout(step, 400);
  }
  // 未来を変えて和了ったとき、歩いてきた道を木の上でたどり、結果を分けた分かれ道を光らせる。move: 道が伸びる動きを付ける
  function drawTurn(runs, here, t, move) {
    const el = $('turn'), size = q => dlg.querySelector(q).offsetHeight, low = innerHeight <= 480, tall = innerWidth <= innerHeight;
    const room = Math.min(640, innerHeight - 24 - size('.hd') - size('.ft') - 34) - 50 - (tall ? 290 : 0), { rows } = Dream.chart(runs, Math.max(t.path.length + 1, Math.min(12, Math.floor(room / 24))), here), h = Math.min(low ? 30 : 44, Math.max(14, room / rows.length));
    const X = n => Math.min(n, 18) / 18 * 100, Y = i => (i + 0.5) / rows.length * 100, at = i => rows.findIndex(r => r.run === i), short = o => o.w ? `${o.limit || ''}${o.total}` : o.deal ? '放銃' : o.draw ? '流局' : '先を越された';
    const way = t.path.map((i, k) => k ? `H${X(runs[i].turn)}V${Y(at(i))}` : `M0 ${Y(at(i))}`).join('') + `H${X(rows[at(here)].x1)}`;
    const old = runs[t.home], now = runs[t.run], was = old.me[t.n], f = Dream.event(g.start, old, t.n), li = (tag, text, o) => `<p class="${o.w ? 'won' : ''}"><i>${tag}</i><span class="fk">${text}</span><b>${outText(o)}</b></p>`;
    el.innerHTML = `<div class="plot"><div class="axis" aria-hidden="true">${[1, 6, 12, 18].map(n => `<i style="left:${X(n)}%">${n}</i>`).join('')}<b>巡目</b></div><div class="limbs" style="height:${Math.round(h * rows.length)}px"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${rows.map((r, i) => `<path class="${r.x ? 'dash' : ''}" d="${r.up < 0 ? `M0 ${Y(i)}` : `M${X(r.x0)} ${Y(r.up)}V${Y(i)}`}H${X(r.x1)}"/>`).join('')}</svg><svg class="way" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="won" d="${way}"/></svg>${rows.map((r, i) => `<span class="${r.run === here ? 'on' : ''}" style="top:${Y(i)}%">${short(r.out)}</span>`).join('')}<em style="left:calc((100% - 84px)*${X(now.turn) / 100});top:${Y(at(t.home))}%"></em></div></div>
      <div class="fateful"><h3>${whenText(was, now.turn)}、ここで結果が分かれた</h3>${li('前の道', f ? forkName(f) : didText(was), old.out)}${li('選び直した道', didText(now.me[t.n]), now.out)}<p class="note">${old.out.w || old.out.deal ? `同じ配牌、同じ山で、差は${t.gain}点。` : '同じ配牌、同じ山。選び直して和了に変わった。'}</p></div>`;
    el.classList.toggle('move', !!move);
  }
  // 歩いた道と見つけた枝を、1枚の分岐図にする。横は巡目。選んだ枝の中身と、進むボタンを横か下に出す
  let pickRow = null;
  // 分かれ道で何をしたか
  const didText = a => !a ? '' : a.t === 'discard' ? `${mini(a.id)}を切った` : a.t === 'riichi' ? `${mini(a.id)}を切ってリーチした` : a.t === 'pass' ? '見送った' : CALLED[a.t] ? `${(a.use || []).map(mini).join('')}で${CALLED[a.t]}した` : a.t === 'ron' || a.t === 'tsumo' ? '和了した' : a.t === 'ankan' || a.t === 'kakan' ? 'カンした' : '別の手を選んだ';
  const whenText = (a, x0) => { const t = x0 + (a.t === 'discard' || a.t === 'riichi' ? 1 : 0); return t ? `${t}巡目` : '最初のツモの前'; };
  function drawGrove(runs, here) {
    const el = $('grove'); if (!el || !runs.length) return;
    const size = q => dlg.querySelector(q).offsetHeight, full = Math.min(640, innerHeight - 24 - size('.hd') - size('.ft') - 34), room = full - 46 - (innerWidth > innerHeight ? 0 : innerHeight < 700 ? 175 : 265), cap = Math.max(4, Math.min(14, Math.floor(room / 19)));
    const { rows, rest } = Dream.chart(runs, cap, here), { got, all } = Dream.filled(runs), h = Math.min(34, Math.max(14, room / rows.length)), END = 18, X = t => Math.min(t, END) / END * 100, Y = i => (i + 0.5) / rows.length * 100;
    const key = r => r.x ? `${r.of}.${r.x.n}.${JSON.stringify(r.x.a)}` : `r${r.run}`, best = rows.filter(r => r.x?.out.w).sort((a, b) => b.out.total - a.out.total)[0];
    const cur = rows.find(r => key(r) === pickRow) || best || rows.find(r => r.run === here) || rows[0];
    const bloom = `<b>運命の木 ${all ? `${got}/${all}` : ''}</b><span>${!all ? '和了れる枝は、まだ見つかっていません。' : got === all ? '見つけた和了を、全部歩いた。' : `見つけた${all}通りの和了のうち、歩いたのは${got}通り。`}</span>`;
    // 分かれ道の印。同じ場面から分かれた枝は、1つの印にまとめる
    const from = r => r.x ? { home: r.of, n: r.x.n, a: r.x.a } : { home: runs[r.run].from, n: runs[r.run].n, a: runs[r.run].me[runs[r.run].n] };
    const knots = []; for (const r of rows) if (r.up >= 0) { const { home, n } = from(r); if (!knots.some(k => k.home === home && k.n === n)) knots.push({ home, n, x0: r.x0, y: r.up }); }
    const seen = {}, event = (home, n) => { const k = home + '.' + n; return k in seen ? seen[k] : seen[k] = Dream.event(g.start, runs[home], n); };
    const wasText = (home, n) => { const f = event(home, n); return f ? forkName(f) : didText(runs[home].me[n]); };
    // その場面から分かれた枝の全部。図に入りきらない枝も数える
    const twigs = (home, n) => [...runs.filter(r => r.from === home && r.n === n).map(r => ({ a: r.me[n], out: r.out, done: true })), ...runs[home].found.filter(x => x.n === n && !Dream.walked(runs, home, x)).map(x => ({ a: x.a, out: x.out }))].sort((a, b) => (b.out.w ? b.out.total : -1) - (a.out.w ? a.out.total : -1));
    const knotHtml = (k, only) => {
      const l = only ? [only] : twigs(k.home, k.n), was = runs[k.home].me[k.n], li = (tag, t, o) => `<p class="${o.w ? 'won' : ''}"><i>${tag}</i><span>${t}</span><small>${outText(o)}</small></p>`;
      return `<b>${whenText(was, k.x0)}の分かれ道</b>${li('元の道', wasText(k.home, k.n), runs[k.home].out)}${l.slice(0, 4).map(b => li(b.done ? '歩いた枝' : '別の枝', didText(b.a), b.out)).join('')}${l.length > 4 ? `<p class="note">ほかに${l.length - 4}本</p>` : ''}${was.t === 'pass' && l.some(b => CALLED[b.a.t]) ? '<p class="note">鳴くと、ツモる順番がずれて、来る牌が変わります。</p>' : ''}`;
    };
    const line = (r, i) => `<path class="${r.x ? 'dash' : r.run === here ? 'now' : ''}${r.out.w ? ' won' : ''}" pathLength="${r.x ? '' : 1}" d="${r.up < 0 ? '' : `M${X(r.x0)} ${Y(r.up)}V${Y(i)}`}${r.up < 0 ? `M0 ${Y(i)}` : ''}H${X(r.x1)}"/>`.replace(' pathLength=""', '');
    const say = r => r.x ? 'まだ歩いていない枝' : r.run === here ? 'いま歩いた道' : '前に歩いた道', short = o => o.w ? `${o.limit || ''}${o.total}` : o.deal ? '放銃' : o.draw ? '流局' : '先を越された';
    const kept = $('tip') && !$('tip').hidden && $('tip')._at; // 枝を調べ終えて描き直すときも、開いていた説明は残す
    el.innerHTML = `<div class="plot"><div class="axis" aria-hidden="true">${[1, 6, 12, 18].map(t => `<i style="left:${X(t)}%">${t}</i>`).join('')}<b>巡目</b></div><div class="rows" style="height:${Math.round(h * rows.length)}px"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${rows.map(line).join('')}</svg>${rows.map((r, i) => `<button type="button" data-i="${i}" aria-pressed="${r === cur}" aria-label="${say(r)}。${outText(r.out)}" class="${r.x ? 'yet' : ''}${r.out.w ? ' won' : ''}"><i style="left:calc((100% - 84px)*${X(r.x1) / 100})"></i><span>${short(r.out)}</span></button>`).join('')}${knots.map((k, i) => `<button type="button" class="knot" data-k="${i}" aria-label="${whenText(runs[k.home].me[k.n], k.x0)}の分かれ道の説明" style="left:calc((100% - 84px)*${X(k.x0) / 100});top:${Y(k.y)}%"></button>`).join('')}</div><p class="note">${knots.length ? '白い印は分かれ道。<span class="mouse">乗せる</span><span class="touch">押す</span>と説明が出ます。' : ''}${rest > 0 ? `似た枝と和了れない枝${rest}本は省略。` : ''}</p></div><div class="leaf" id="leaf"></div>`;
    if ($('bloom')) $('bloom').innerHTML = bloom;
    const show = r => {
      for (const b of el.querySelectorAll('.rows [data-i]')) b.setAttribute('aria-pressed', rows[b.dataset.i] === r);
      const home = r.x ? r.of : runs[r.run].from, n = r.x ? r.x.n : runs[r.run].n, a = r.x ? r.x.a : runs[r.run].me[n], was = home >= 0 ? runs[home].me[n] : null;
      $('leaf').innerHTML = `<p class="gain">${bloom}</p><p><b>${say(r)}</b></p>${home < 0 ? '<p>最初に歩いた道。ここから枝が分かれます。</p>' : `<p class="fk"><span>${whenText(was, r.x0)} ${wasText(home, n)}</span><span>→ ${didText(a)}</span></p>`}<p class="${r.out.w ? 'hit' : ''}">${outText(r.out)}</p>${r.out.w ? `<p class="note yk">${r.out.yaku.join('、')}</p>` : ''}<div class="lbs">${r.x ? '<button type="button" id="gobr" class="go">この枝へ進む</button>' : ''}${home >= 0 ? '<button type="button" id="gofk">分かれ道に戻る</button>' : ''}<button type="button" id="goroot">最初に戻る</button></div>`;
      // 縦長の画面では、下の説明とボタンが必ず同じページに入るように、図の高さを合わせる
      if (innerWidth <= innerHeight) { const box = el.querySelector('.rows'), over = () => el.offsetHeight + 4 - full; box.style.height = Math.round(h * rows.length) + 'px'; const o = over(); if (o > 0) box.style.height = Math.max(rows.length * 13, box.offsetHeight - o) + 'px'; }
      $('goroot').onclick = () => bend(root());
      const f = home < 0 ? null : (r.x ? { ...r.x.f } : { t: 'free' }), ready = () => { f.acts = Dream.replay(g.start, runs[home].me.slice(0, n)); f.at = f.acts.length; return f; };
      if ($('gobr')) $('gobr').onclick = () => bend(ready(), { a, out: r.out, me: r.x.me });
      if ($('gofk')) $('gofk').onclick = () => bend(ready());
    };
    // 説明の吹き出し。マウスなら乗せている間、指なら印を押すと出て、ほかを押すと消える
    let tip = $('tip'); if (!tip) { tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'status'); dlg.append(tip); }
    const area = el.querySelector('.rows'); tip.hidden = true;
    const hide = () => { tip.hidden = true; for (const b of area.querySelectorAll('.knot.on')) b.classList.remove('on'); };
    const tell = (k, only) => {
      hide(); const b = area.querySelector(`[data-k="${knots.indexOf(k)}"]`); b.classList.add('on'); tip.innerHTML = knotHtml(k, only); tip.hidden = false; tip._at = k;
      const d = dlg.getBoundingClientRect(), c = b.getBoundingClientRect(), x = c.left + c.width / 2 - d.left, y = c.top + c.height / 2 - d.top, w = tip.offsetWidth, h = tip.offsetHeight, side = x + 18 + w < d.width - 8 ? x + 18 : x - 18 - w > 8 ? x - 18 - w : null;
      tip.style.left = Math.round(side ?? Math.max(8, Math.min(d.width - w - 8, x - w / 2))) + 'px';
      tip.style.top = Math.round(Math.max(8, Math.min(d.height - h - 8, side === null ? (y + 16 + h < d.height - 8 ? y + 16 : y - 16 - h) : y - 18))) + 'px';
    };
    // 印が込み合うところでは、指した場所にいちばん近い印を選ぶ
    const near = e => { const c = area.getBoundingClientRect(), w = c.width - 84, far = k => Math.hypot(e.clientX - c.left - w * X(k.x0) / 100, e.clientY - c.top - c.height * Y(k.y) / 100); return e.clientX || e.clientY ? knots.reduce((a, b) => far(b) < far(a) ? b : a) : knots[e.target.dataset.k]; };
    area.onpointermove = e => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target.closest('button'); if (!t) return hide(); if (t.dataset.k) return tell(near(e));
      const r = rows[t.dataset.i]; if (r.up < 0) return hide();
      const { home, n, a } = from(r); tell(knots.find(k => k.home === home && k.n === n), { a, out: r.out, done: !r.x });
    };
    area.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); };
    area.addEventListener('focusin', e => { if (e.target.dataset.k && e.target.matches(':focus-visible')) tell(knots[e.target.dataset.k]); });
    area.addEventListener('focusout', hide);
    area.onclick = e => { const b = e.target.closest('button'); if (!b) return hide(); if (b.dataset.k) return tell(near(e)); if (e.pointerType !== 'mouse') hide(); const r = rows[b.dataset.i]; pickRow = key(r); show(r); };
    dlg.onpointerdown = e => { if (!area.contains(e.target)) hide(); };
    show(cur);
    const again = kept && knots.find(k => k.home === kept.home && k.n === kept.n); if (again) tell(again);
  }
  // だれがだれに何点払うか。[{ from, to, n, oya: 親の払いか }]。供託は入れない
  function payList() {
    const r = g.result, d = Game.dealer(g), h = g.honba, wins = r.wins || [], moves = [], add = (from, to, n, oya, v = 8000) => moves.push({ from, to, n, oya, v });
    wins.forEach((w, i) => { const hb = i ? 0 : h; if (w.from === null) { for (let q = 0; q < 4; q++) if (q !== w.p) add(q, w.p, (q === d ? w.r.fromDealer : w.r.fromChild) + hb * 100, q === d, w.r.total); } else add(w.from, w.p, w.r.total + hb * 300, false, w.r.total); });
    if (r.nagashi?.length === 1) for (let q = 0; q < 4; q++) if (q !== r.nagashi[0]) add(q, r.nagashi[0], r.nagashi[0] === d || q === d ? 4000 : 2000, q === d);
    return moves;
  }
  // 局の得点移動の図。払う人から受け取る人へ矢印を引き、4人の増減、持ち点、順位を出す
  function moveHtml() {
    const h = g.honba, r = g.result, d = Game.dealer(g), wins = r.wins || [], rank = s => Game.ranking({ ...g, scores: s }), was = rank(r.before), now = rank(g.scores);
    const BOX = [[134, 194], [268, 97], [134, 0], [0, 97]], W = 132, H = 66;
    // 席どうしを結ぶ線と、金額を書く場所。角は曲線で結ぶ
    const side = (p, q) => p % 2 === q % 2;
    function road(p, q) {
      if (side(p, q)) { const [a, b] = p % 2 ? [[p === 3 ? 134 : 266, 130], [p === 3 ? 250 : 150, 130]] : [[200, p ? 68 : 192], [200, p ? 176 : 84]]; return { path: `M${a}L${b}`, at: [200, 130] }; }
      const v = p % 2 ? q : p, z = p % 2 ? p : q, x = z === 3 ? 66 : 334, y = v ? 95 : 165, ex = z === 3 ? 132 : 268, ey = v ? 33 : 227, c = `${x} ${ey}`;
      // 矢じりの分だけ、行き先の手前で止める
      const path = p === z ? `M${x} ${y}Q${c} ${ex - (z === 3 ? 17 : -17)} ${ey}` : `M${ex} ${ey}Q${c} ${x} ${y + (v ? -17 : 17)}`;
      return { path, at: [z === 3 ? 50 : 350, v ? 46 : 214] };
    }
    const moves = payList();
    const pot = wins.length ? r.delta.reduce((a, x) => a + x, 0) : 0, fine = r.type === 'draw' && !r.nagashi.length && r.tenpai.length % 4 > 0;
    const arrows = moves.map(m => { const o = road(m.from, m.to), t = num(m.n); return `<path class="mv" d="${o.path}" marker-end="url(#mvh)"/><g class="mt"><rect x="${o.at[0] - 34}" y="${o.at[1] - 14}" width="68" height="${m.oya ? 40 : 27}" rx="7"/><text x="${o.at[0]}" y="${o.at[1] + 6}">${t}</text>${m.oya ? `<text class="o" x="${o.at[0]}" y="${o.at[1] + 21}">親の払い</text>` : ''}</g>`; }).join('');
    // 流局の罰符は、いったん中央に集めて分ける
    const pool = !fine ? '' : [0, 1, 2, 3].map(p => { const out = !r.tenpai.includes(p), [a, b] = out ? [['200 192', '200 172'], ['266 130', '259 130'], ['200 68', '200 88'], ['134 130', '141 130']][p] : [['200 156', '200 176'], ['243 130', '250 130'], ['200 104', '200 84'], ['157 130', '150 130']][p]; return `<path class="mv ${out ? '' : 'in'}" d="M${a}L${b}" marker-end="url(#mvh)"/>`; }).join('') + '<g class="mt"><rect x="159" y="106" width="82" height="48" rx="8"/><text class="o" x="200" y="125">ノーテン罰符</text><text x="200" y="145">3,000</text></g>';
    const boxes = [0, 1, 2, 3].map(p => {
      const [x, y] = BOX[p], n = r.delta[p], a = was.indexOf(p) + 1, b = now.indexOf(p) + 1, left = r.before[p], c = n > 0 ? 'up' : n < 0 ? 'dn' : '';
      return `<g class="mb ${c} ${p ? '' : 'me'}" transform="translate(${x} ${y})"><rect width="${W}" height="${H}" rx="9"/><text class="n" x="9" y="19">${NAMES[p]}${p === d ? '<tspan class="oya"> 親</tspan>' : ''}</text><text class="r ${b < a ? 'ru' : b > a ? 'rd' : ''}" x="${W - 9}" y="19">${a === b ? `${b}位` : `${a}位→${b}位`}</text><text class="d" x="${W / 2}" y="42">${n > 0 ? '+' : n < 0 ? '−' : '±'}${num(Math.abs(n))}</text><text class="s" x="${W / 2}" y="59">${n ? `${num(left)}→` : ''}${num(g.scores[p])}</text></g>`;
    }).join('');
    const say = moves.map(m => `${NAMES[m.from]}から${NAMES[m.to]}へ${m.n}点`).concat([0, 1, 2, 3].map(p => `${NAMES[p]}は${r.delta[p] > 0 ? '+' : ''}${r.delta[p]}で${g.scores[p]}点`)).join('、');
    const rest = r.over ? g.scores.reduce((a, x) => a + x, 0) - r.before.reduce((a, x, i) => a + x + r.delta[i], 0) : 0, me = now.indexOf(0), up = now[me - 1], dn = now[me + 1], diff = q => Math.abs(g.scores[q] - g.scores[0]);
    const notes = [h && wins.length ? `矢印の点は、${h}本場の${wins[0].from === null ? `${num(h * 100)}点ずつ` : `${num(h * 300)}点`}こみ${wins.length > 1 ? `(${NAMES[wins[0].p]}の分だけ)` : ''}。` : '', pot ? `${NAMES[wins[0].p]}は、供託の${num(pot)}点も受け取り。` : '', rest > 0 ? `残った供託${num(rest)}点は1位へ。` : ''].join('');
    return `<div class="move"><div class="keep"><h3>${Game.roundName(g)}${h ? ` ${h}本場` : ''}の得点移動</h3><svg viewBox="-2 -2 404 264" role="img" aria-label="${say}"><defs><marker id="mvh" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>${boxes}${pool}${arrows}</svg></div>
      ${notes ? `<p class="note">${notes}</p>` : ''}<p class="nxt">${up === undefined ? `あなたは1位。${NAMES[dn]}に<b>${yen(diff(dn))}</b>リード` : `あなたは${me + 1}位。${me}位の${NAMES[up]}まで<b>${yen(diff(up))}</b>`}</p></div>`;
  }
  // 東風戦: 次の局へ。局ごとに、つかんだ未来と見つかった中で一番の未来を残しておく
  function nextDream() {
    const D = g.dream, w = g.result.wins?.find(x => x.p === 0);
    const log = [...(D.log || []), { name: Game.roundName(g) + (g.honba ? `${g.honba}本場` : ''), mine: w?.r.total || 0, d: g.result.delta[0], top: D.top?.total || 0 }], all = (D.all || 0) + (D.bent || 0);
    close(); Game.next(g, random); g.dream = { tries: 0, log, all };
    if (g.phase !== 'over') { g.log = []; g.guess = {}; begin(); }
    lastGrade = shout = advice = since = null; news = []; skipWin = false; sel = hov = null; saveG(g); tick();
  }
  function showDreamEnd() {
    const rk = Game.ranking(g), pt = Game.finalPoints(g), D = g.dream, me = rk.indexOf(0) + 1, sum = k => D.log.reduce((a, x) => a + x[k], 0), t = set.tour;
    if (!D.done) { D.done = true; t.n++; if (me === 1) t.top++; t.best = Math.max(t.best, g.scores[0]); Store.saveSettings(set); saveG(g); }
    open(`<h2>${me === 1 ? oshi('推しとの未来は、明るい！') : `${me}位でした`}</h2>${pg('結果', `<table><tr><th>順位</th><th>持ち点</th><th>ポイント</th></tr>${rk.map((p, i) => `<tr class="${p ? '' : 'mine'}"><td>${i + 1}位 ${NAMES[p]}</td><td>${g.scores[p]}</td><td>${sign(pt[p])}</td></tr>`).join('')}</table>
      <div class="col"><p class="gain"><b>つかんだ未来 ${sum('mine')}点</b><br>見つかった一番の未来を全部足すと、${sum('top')}点でした。${D.all ? `<br>運命を変えた回数は${D.all}回です。` : ''}</p><p class="note">級や通常の成績には数えません。</p></div>`, 'split')}
      ${pg('局ごとの未来', `<table><tr><th>局</th><th>和了</th><th>収支</th><th>一番の未来</th></tr>${D.log.map(x => `<tr><td>${x.name}</td><td>${x.mine || '-'}</td><td>${sign(x.d)}</td><td>${x.top || '-'}</td></tr>`).join('')}</table>`)}
      <div class="row"><button class="go" id="dnew" type="button">もう一度、東風戦へ</button><button id="share" type="button">結果をXに投稿</button><button id="again" type="button">タイトル画面に戻る</button></div>`);
    $('dnew').onclick = () => startDream(); $('again').onclick = showHome;
    $('share').onclick = () => showShare(showDreamEnd, null, { final: { rank: me, score: g.scores[0] }, total: sum('mine'), limit: '', yaku: '', bent: D.all });
  }
  // ---- 推しとごほうび麻雀 ----
  // 配牌だけを良くした局を、親のまま何局でも続ける。相手の打ち手とツモはふだんと同じ。成績、等級、役の一覧、トロフィーには数えない
  // g.joy: {level, wish, key: 配られた手, n, win, sum, streak, say: 推しのひとこと}。終わりがないので、点は局ごとに25000点から始め、和了した点を sum に足していく
  const joyName = () => set.oshi ? esc(set.oshi) : Cast.LIST[set.joy.face].short, joyTitle = () => oshi(About.joy.title);
  const joyMood = () => { const k = g.joy.say?.k; return ['win', 'run', 'big', 'yakuman'].includes(k) ? 'win' : k === 'ready' || k === 'reach' ? 'riichi' : k === 'deal_in' || k === 'lost' || k === 'draw' ? 'worry' : 'normal'; };
  const joyFace = () => Cast.svg(set.joy.face, joyMood());
  function joySay(k, voice = true, text = '') {
    text ||= Joy.line(k, random, g.joy.say?.text).replace('{n}', g.joy.streak); g.joy.say = { k, text };
    if (voice) Sound.say(text, 2, 1, true);
  }
  function joyHtml() {
    if (!g.joy || !g.started) return '';
    const j = g.joy, r = set.joy.rec, H = Joy.HANDS[j.key], see = j.aim && Joy.YK[j.aim].name;
    return `<div class="tonari"><span class="pic">${joyFace()}</span><p><b>${joyName()}</b>${esc(j.say?.text || '')}</p></div>
      <dl class="joyn"><div><dt>稼いだ点</dt><dd>${num(j.sum)}</dd></div><div><dt>連勝</dt><dd>${j.streak}</dd></div><div><dt>和了</dt><dd>${j.win}<small>/${j.n}局</small></dd></div></dl>
      <p class="note">${j.goal ? see ? `${joyName()}には「${see}」が見えています。` : `${joyName()}には、まだ何の役満も見えていません。` : `今の配牌は「${H.name}」のたね。`}最高は${r.best ? `${num(r.best)}点${r.bestName ? `(${short(r.bestName)})` : ''}` : 'まだこれから'}。</p>`;
  }
  const joyGoal = () => `<div class="goal joy"><b>${g.joy.goal ? joyName() + 'の狙い' : '今の配牌'}</b><strong>${g.joy.goal ? g.joy.aim ? Joy.YK[g.joy.aim].name : 'ふつうの手' : Joy.HANDS[g.joy.key].name}</strong><span>稼いだ点 <u>${num(g.joy.sum)}</u></span>${g.joy.streak > 1 ? `<span><u>${g.joy.streak}連勝中</u></span>` : ''}</div>`;
  // 新しい局を配る。いつもあなたが親で、続けて和了った数が本場になる
  function joyDeal(j) {
    Object.assign(g, { scores: [25000, 25000, 25000, 25000], first: 0, hand: 0, honba: j.streak, sticks: 0, phase: 'end', result: { over: false, next: { hand: 0, honba: j.streak } } });
    Game.next(g, random);
    for (const k of ['retry', 'mat', 'tries', 'ahead', 'redone', 'path', 'nags']) delete g[k];
    delete g.grow; const x = j.level === 'grow' ? Joy.grow(g, { last: j.key, random }) : { key: Joy.stack(g, { level: j.level, wish: j.wish, last: j.key, random }) };
    g.joy = { ...j, aim: undefined, goal: undefined, ...x }; // goal: 大化けで育つ役満の14枚。局が終わるまで、推しにも画面にも出さない
    Object.assign(g, { log: [], book: [], all: [], story: [], times: [], guess: {} }); reset();
    const H = g.joy.goal ? { name: '平凡な配牌', say: Joy.line('grow', random) } : Joy.HANDS[g.joy.key]; joySay('deal', false, H.say); begin(); saveG(g); Store.setHome(true); tick(); // 閉じて開き直したら、タイトル画面から
    notify(H.name, H.say, 'joy'); Sound.say(H.say, 2, 1, true);
  }
  // 大化けの局で、推しがすすめる一手。推しの勘しだいで、役満に気づかないこともある
  function joyGuide(acts, base) {
    const o = Joy.guide(g, set.joy.face, acts, g.joy.aim), a = o.a, key = o.aim?.key; if (key !== g.joy.aim) { g.joy.aim = key; g.joy.say = { k: key ? 'call' : 'draw', text: key ? `${Joy.YK[key].name}が見えたよ！ ${Joy.YK[key].cue}` : Joy.line('blind', random) }; Sound.say(key ? `${Calc.KANA[Joy.YK[key].name]}が見えたよ！` : g.joy.say.text, 2, 1, true); }
    const wait = acts.some(x => x.t === 'tsumo' || x.t === 'ron') && a.t !== 'tsumo' && a.t !== 'ron'; if (wait) { const t = `待って！ ${Joy.YK[key].name}まで、あと1枚だよ！`; if (g.joy.say.text !== t) { g.joy.say = { k: 'ready', text: t }; Sound.say('待って！ あと1枚で役満だよ！', 2, 1, true); } }
    const x = { joy: { far: o.aim?.far, wait }, why: key ? `${Joy.YK[key].name}まで、あと${Math.max(1, o.aim.far + 1)}枚。` : '早くあがることを考えています。' };
    if (!base.list) return { a, ...x };
    const id = a.t === 'discard' || a.t === 'riichi' ? a.id : base.best.id, best = { ...base.list.find(q => q.k === kind(id)), id };
    return { ...base, best, riichi: a.t === 'riichi', ...(['ankan', 'kakan', 'tsumo'].includes(a.t) ? { a } : { a: undefined }), ...x };
  }
  // 大化けの局のあと、本当はどこへ育つ手だったか
  const joySlip = () => g.joy.goal && Joy.slip(Sim.rebuild(g.start, []), g.acts, g.joy.goal, Game.act);
  function joyTruth(w, slip) {
    const name = Joy.YK[g.joy.key].name, all = g.joy.goal.flatMap((n, k) => Array(n).fill(plain(k)));
    return `<div class="truth"><p><b>${w?.r.yakuman ? `${name}へ育つツモでした` : `このツモは、${name}へ育つはずでした`}</b></p><div class="wh sm">${all.map(mini).join('')}</div>${w?.r.yakuman ? '' : slip ? `<p>${slip.turn}巡目に${mini(slip.id)}を切って、材料が足りなくなりました。</p>` : '<p>材料は残せていました。今回は、間に合わなかっただけです。</p>'}</div>`;
  }
  function startJoy() {
    const keep = [set.exam, set.length]; set.exam = false; set.length = 4; fresh(false); [set.exam, set.length] = keep;
    const ps = Coach.PERSONAS.filter(k => k !== set.joy.face); g.style = {}; for (let q = 1; q < 4; q++) g.style[q] = ps.splice(Math.floor(random() * ps.length), 1)[0];
    g.persona = 'show'; g.started = true; close(); joyDeal({ level: set.joy.level, wish: set.joy.wish, n: 0, win: 0, sum: 0, streak: 0 });
  }
  // タイトル画面に戻ったら、ごほうび麻雀はそこで終わり。前から途中だった対局があれば、それを「続きから」に戻す
  function leaveJoy() {
    if (g.phase === 'end' && !g.joy.done) joyCount(); Store.saveJoy(null); Fx.clear(); hold = 0; looking = false; $('notice').innerHTML = ''; talk = null; fresh(false); const s = Store.game();
    if (s && s.v === 1 && s.started && !s.joy) try { g = s; if (!g.loop) retrack(); } catch (e) { console.error(e); fresh(false); }
    render();
  }
  const joyCount = () => { Joy.tally(g.joy, set.joy.rec, g.result); g.joy.done = true; Store.saveSettings(set); };
  // 1手ごとの、推しのひとこと。was: 打つ前にテンパイしていたか
  function joyNote(p, a, was) {
    if (g.phase === 'end') {
      const w = g.result.wins?.some(x => x.p === 0); if (w) joyCount(); // 和了れなかった局は打ち直せるので、次へ進むときに数える
      { const m = Joy.mood(g.result, g.joy.streak); joySay(m !== 'yakuman' && joySlip() ? 'missed' : m, false); } if (!g.result.wins || !set.fx || off('pay')) Sound.say(g.joy.say.text, 2, 1, true);
    } else if (p === 0 && a.t === 'riichi') joySay('reach');
    else if (p === 0 && ['pon', 'chi', 'minkan', 'ankan', 'kakan'].includes(a.t)) joySay('call');
    else if (p === 0 && a.t === 'discard' && !was && !g.pl[0].riichi && Game.waitsOf(g.pl[0]).length) joySay('ready');
  }
  function prepJoy() {
    const live = g.phase !== 'over' && g.started, J = set.joy; let face = J.face;
    open(`<h2>${joyTitle()}</h2><section class="pg split prepjoy"><p class="say">${oshi(About.joy.copy)}</p><p>あなたの配牌を良くして配ります。いつも親で、終わりはありません。振り込んでも、稼いだ点は減りません。</p>
      <fieldset class="faces"><legend>となりに座る${oshi('推し')}の姿</legend><div class="pick" role="group">${Cast.KEYS.map(k => `<button type="button" data-k="${k}" aria-pressed="${k === face}" aria-label="${Cast.LIST[k].name}">${Cast.svg(k)}</button>`).join('')}</div><p class="note" id="joyeye"></p></fieldset>
      <fieldset><legend>配牌の気前<small>(テンパイまでの手数)</small></legend>${Joy.LEVELS.map(l => radio('joyl', l.key, `<span>${l.name}<small>${l.note}</small></span>`, J.level === l.key)).join('')}</fieldset>
      <fieldset><legend>どんな手で勝ちたい？</legend>${Joy.WISHES.map(w => radio('joyw', w.key, w.name, J.wish === w.key)).join('')}</fieldset>
      <fieldset><legend>おすすめの牌の印</legend>${radio('joyt', 1, 'あり', J.tip)}${radio('joyt', 0, 'なし', !J.tip)}</fieldset>${FIELD.spd()}
      <p class="note">いじるのは、あなたの配牌と最初のドラだけです。「大化け」では代わりに、あなたのツモに役満の材料が混ざります。相手の配牌は公平なままで、相手も本気で打ちます。成績、等級、役の一覧、トロフィーには数えません。タイトル画面に戻ると、そこで終わりです。${live ? '途中の対局は、あとで続きから打てます。' : ''}</p></section>
      <div class="row"><button class="go" id="gojoy" type="button">気持ちよく打つ</button><button id="home" type="button">タイトル画面に戻る</button></div>`, showHome);
    const eye = () => { $('joyeye').innerHTML = `<b>${Cast.LIST[face].short}</b>は${Joy.sense(face)}。「大化け」ですすめどおりに打つと、役満は100局に約${Joy.RATE[face]}回。`; }; eye();
    dlg.querySelector('.faces .pick').onclick = e => { const b = e.target.closest('button'); if (!b) return; face = b.dataset.k; eye(); dlg.querySelectorAll('.faces button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    const v = n => dlg.querySelector(`[name=${n}]:checked`).value;
    $('gojoy').onclick = () => { Object.assign(set.joy, { face, level: v('joyl'), wish: v('joyw'), tip: v('joyt') === '1' }); saveForm(); startJoy(); }; $('home').onclick = showHome; $('gojoy').focus({ preventScroll: true });
  }
  function showJoy() {
    const r = g.result, w = r.wins?.find(x => x.p === 0), o = w || r.wins?.[0], j = g.joy, rec = set.joy.rec, best = w && w.r.total === rec.best && rec.win > 1;
    const pay = !o ? '' : o.from !== null ? `${num(o.r.total)}点` : o.p === 0 ? `${num(o.r.fromChild)}点オール` : `${num(o.r.total)}点`, shot = !w && o?.from === 0, slip = joySlip();
    const h = `<div class="tonari big1"><span class="pic">${joyFace()}</span><p><b>${joyName()}</b>${esc(j.say?.text || '')}</p></div>
      ${o ? `${w ? yakuHead(o.r) : ''}<p class="big">${o.r.yakuman ? '' : `${o.r.fu}符${o.r.han}翻 `}${o.r.limit ? o.r.limit + ' ' : ''}${pay}</p><div class="wh">${o.hand.map(mini).join('')}<span class="gap"></span>${mini(o.id)}${o.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>` : r.type === 'draw' ? `<p>${r.tenpai.length ? 'テンパイ: ' + r.tenpai.map(p => NAMES[p]).join('、') : '全員ノーテンです。'}</p>` : ''}
      ${w ? `<div class="wh sm" style="align-items:center">ドラ表示 ${Game.indicators(g).map(mini).join('')}${r.ura ? '<span class="gap"></span>裏 ' + r.ura.map(mini).join('') : ''}</div>` : '<p class="gain"><b>稼いだ点は減りません</b><br>同じ配牌で打ち直すことも、忘れて次の配牌をもらうこともできます。</p>'}
      ${j.goal ? joyTruth(w, slip) : ''}<dl class="joyn"><div><dt>稼いだ点</dt><dd>${num(j.sum)}</dd></div><div><dt>連勝</dt><dd>${j.streak}</dd></div><div><dt>和了</dt><dd>${j.win}<small>/${j.n}局</small></dd></div></dl>${best ? '<p class="gain"><b>自己最高の和了！</b></p>' : ''}`;
    open(`<h2>${w ? `${o.from === null ? 'ツモ' : 'ロン'}！ ${o.r.limit || '和了'}` : o ? `${NAMES[o.p]}の${o.from === null ? 'ツモ' : 'ロン'}` : r.reason}</h2>${pg('結果', h, 'split')}${o ? pg('点数計算', calcHtml(), 'one') + pricePg() : ''}
      <div class="row"><button class="go" id="jnext" type="button">次の配牌をもらう</button>${slip && !w?.r.yakuman && !w ? `<button id="jslip" type="button">${slip.turn}巡目からやり直す</button>` : w ? '' : shot && g.spots?.length ? '<button id="jundo" type="button">振り込む前からやり直す</button>' : '<button id="jsame" type="button">同じ配牌でもう一度</button>'}${LOOK}<button id="home" type="button">タイトル画面に戻る</button></div>`, view, w ? 'won' : '');
    $('look').onclick = view; $('home').onclick = showHome; $('jnext').onclick = () => { if (!g.joy.done) joyCount(); const { done, say, ...j } = g.joy; close(); joyDeal(j); };
    if ($('jslip')) $('jslip').onclick = () => rollback(slip.at); if ($('jundo')) $('jundo').onclick = () => rollback(g.spots.at(-1).at); if ($('jsame')) $('jsame').onclick = () => rollback(0);
    $('jnext').focus({ preventScroll: true });
  }
  // ---- ダイアログ ----
  const dlg = $('dlg');
  let onCancel = null;
  dlg.addEventListener('cancel', e => { e.preventDefault(); onCancel?.(); });
  let win = null; // 開いている小窓
  // 小窓を開く。最初の h2 が題、section.pg が札、最後の .row が下の操作になる。中身は決してスクロールさせず、ページをめくる
  // 戻るボタンは、どの画面でも左端(タイトル画面に戻るが、いちばん左)。先へ進むボタンは右端に置く。「ちょっとまて！」だけは、考え直すを大きく左に置く
  const RET = ['home', 'dhome', 'again', 'back', 'dback', 'gback', 'lback', 'aback', 'tback', 'back2', 'back3', 'back4', 'back5', 'simback', 'sback', 'dend', 'nowait', 'oshino', 'goroot', 'step1', 'just'];
  function sides(foot) {
    if (!foot || foot.querySelector('#redo')) return [foot];
    const l = RET.map(id => foot.querySelector('#' + id)).concat([...foot.querySelectorAll('#start')].filter(e => e.textContent.includes('戻'))).filter(Boolean), go = [...foot.children].find(e => e.matches('.go') && !l.includes(e)); if (go) foot.append(go);
    if (!l.length) return [foot];
    const left = document.createElement('div'); left.className = 'row left'; left.append(...l); for (const b of l) { b.classList.remove('go'); b.classList.toggle('ret', b.textContent.includes('戻')); }
    return foot.children.length ? [left, foot] : [left];
  }
  const backTo = f => f === showHome ? 'タイトル画面に戻る' : f === showGoal ? '等級に戻る' : '結果に戻る';
  function open(html, cancel, cls = '') {
    clockOff();
    const t = document.createElement('template'); t.innerHTML = html;
    const kids = [...t.content.children], h = kids[0]?.tagName === 'H2' ? kids.shift() : null, foot = kids.at(-1)?.matches('.row') ? kids.pop() : null;
    dlg.className = cls; dlg.innerHTML = `<div class="hd"><div class="tabs" role="group" aria-label="ページ"></div>${cancel ? '<button type="button" class="x" aria-label="閉じる">×</button>' : ''}</div><div class="bd"></div><div class="ft"><div class="pgr"></div></div>`;
    if (h) dlg.querySelector('.hd').prepend(h);
    const bd = dlg.querySelector('.bd'), pages = kids.filter(k => k.matches('.pg'));
    if (pages.length) bd.append(...pages); else { const d = document.createElement('div'); d.className = 'pg'; d.append(...kids); bd.append(d); }
    if (foot) { const l = sides(foot), ft = dlg.querySelector('.ft'); if (l[0].matches('.left')) ft.prepend(l.shift()); ft.append(...l); }
    if (cancel) dlg.querySelector('.x').onclick = cancel;
    onCancel = cancel; if (!dlg.open) dlg.showModal();
    win = Book(dlg, cls === 'home' ? null : () => innerHeight - 24); win.sync();
  }
  // 札のついた1ページ。名前と同じ見出しは重ねない
  const pg = (name, html, cls = '') => html?.trim() ? `<section class="pg ${cls}" data-tab="${name}">${name ? html.trim().replace(/^<h3>[^<]*<\/h3>/, '') : html}</section>` : '';
  const opt = (id, name, note, more = '') => `<button type="button" class="opt" id="${id}" ${more}><b>${name}</b><small>${note}</small></button>`;
  const close = () => dlg.close();
  const sign = x => { const n = Math.round(x * 100) / 100; return n > 0 ? `<span class="plus">+${n}</span>` : n < 0 ? `<span class="minus">${n}</span>` : '0'; };

  function reviewHtml() {
    const miss = g.log.filter(l => l.rank === 'miss');
    if (!g.log.length) return '';
    return `<h3>この局のふりかえり</h3>` + (miss.length ? `<ul class="miss-list">${miss.slice(0, 5).map(l => `<li>${l.turn}巡目 ${mini(l.cut)} を${l.redo ? '切ろうとして考え直した' : '切った'}場面。おすすめは ${mini(l.best)}<br>${l.text}<div class="wh sm">${l.hand.map(mini).join('')}</div></li>`).join('')}</ul>${miss.length > 5 ? `<p class="note">ほか${miss.length - 5}件</p>` : ''}`
      : '<p>大きなミスはありませんでした。</p>');
  }
  // 放銃したときの煽りと復習カード
  // 他家が和了ったあと、捨て牌から読めたかと、自分の手で避けられたかを、そのとき見えていた牌だけで確かめる
  function insightHtml() {
    const w = g.result.wins?.find(w => w.p), acts = g.acts; if (!w || !g.start || !acts?.length || g.exam) return '';
    let i = acts.length - 1; const mine = w.from === 0, cut = w.from === null ? null : w.id;
    if (cut !== null) while (i >= 0 && !(acts[i][0] === w.from && ['discard', 'riichi', 'kakan'].includes(acts[i][1].t) && (acts[i][1].id === cut || acts[i][1].t === 'kakan'))) i--;
    if (i < 0) return '';
    const x = Sim.rebuild(g.start, acts, i), k = kind(w.id), h = Read.hindsight(x, 0, w.p, k, believed(w.p)), hand = x.pl[0].hand, all = Rules.waits(Rules.count(w.hand), w.melds.length), held = hand.filter(id => all.includes(kind(id)));
    const pc = v => v < 1 ? '1%未満' : `約${Math.round(v)}%`, head = ['これは読めない', '候補の1つには見えた', '危ない牌だと読めた'][h.level];
    const row = mark => `<div class="wh sm">${hand.map(id => mark.includes(id) ? `<span class="mk">${mini(id)}</span>` : mini(id)).join('')}${x.pl[0].melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`;
    let me = '';
    if (mine) {
      const d = dealIn(), way = d && d.safest && d.cut && d.safest.k !== k ? d.safest : null, down = way ? d.v - way.v : 0, slow = way ? Math.max(0, way.sh - d.cut.sh) : 0;
      const say = !d || x.pl[0].riichi ? ['避けられない', 'リーチのあとは、引いた牌をそのまま切るしかない。'] : d.best?.k === k ? ['避けなくてよかった', `放銃率は${pc(d.v)}。それでも、この牌を切るのが計算上の最善だった。結果が悪かっただけだ。`]
        : way && down >= 1 ? ['避けられた', `${mini(way.id)}切りなら、放銃率は${pc(d.v)}から${pc(way.v)}に下がった。${slow ? `手は${slow}手遅れるが、` : '手の遅れもなく、'}${slow && d.mode !== 'fold' ? 'おすすめは前へ進む別の牌だった。' : 'そちらを選べた。'}`] : ['避けにくい', `ほかの牌も、放銃率はほとんど変わらなかった(この牌は${pc(d.v)})。`];
      me = `<h3>あなたの手: ${say[0]}</h3>${row([w.id])}<p>${say[1]}</p>`;
    } else me = `<h3>あなたの手: ${held.length ? '当たり牌を止めていた' : '打牌では防げない'}</h3>${row(held)}<p>${held.length ? `${[...new Set(held.map(kind))].map(kname).join('と')}を切っていれば、あなたが振り込んでいた。止めたのは正解だ。` : `${w.from === null ? 'ツモ' : `${NAMES[w.from]}からのロン`}なので、あなたの一打だけでは避けられなかった。`}</p>`;
    return `<p><b class="${h.level === 2 ? 'warn' : ''}">${head}</b><br>${NAMES[w.p]}の当たり牌は ${mini(plain(k))}${h.dama || h.v <= 0 ? '' : `。直前に見えていた牌から計算すると、当たる見込みは${pc(h.v)}`}。${h.text}</p><h3>${NAMES[w.p]}の捨て牌</h3>${riverHtml(x, w.p)}<div class="col">${me}</div>`;
  }
  function dealIn() {
    const w = g.result.wins?.[0]; if (!w || w.from !== 0 || !g.start || g.exam) return null;
    let i = g.acts.length - 1; while (i >= 0 && !(g.acts[i][0] === 0 && (g.acts[i][1].t === 'discard' || g.acts[i][1].t === 'riichi'))) i--;
    if (i < 0 || g.acts[i][1].id !== w.id) return null; // 槍槓など
    const x = Sim.rebuild(g.start, g.acts, i), warned = g.log.some(l => l.at === i && l.forced), rank = s => Game.ranking({ ...g, scores: s }).indexOf(0);
    return { w, warned, ...Nag.autopsy(x, w.id, w.p, warned, rank(g.scores) > rank(g.result.before)) };
  }
  function cardHtml(d, guide = '') {
    const pc = v => v < 1 ? '1%未満' : `約${Math.round(v)}%`, back = Nag.recover(g), diff = d.best && d.cut && d.best.k !== d.cut.k, row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
    const alt = diff ? row('代わりの一打', `${mini(d.best.id)} 放銃率 ${pc(d.bestV)}、${Coach.shName(d.best.sh)}、受け入れ${d.best.total}枚`) : '';
    const safe = d.safest && d.safest.k !== d.best.k && d.safest.k !== kind(d.w.id) && d.safest.v < d.bestV ? row('いちばん安全', `${mini(d.safest.id)} 放銃率 ${pc(d.safest.v)}`) : '';
    return `<h3>放銃解剖</h3><section class="card"><dl>${row('相手', NAMES[d.w.p] + (g.persona === 'show' && g.style ? `(${Coach.STYLES[g.style[d.w.p]].name})` : ''))}
      ${row('推定していた役', d.guess.length ? d.guess.map(y => `${y.name}${y.pct >= 100 ? '' : ` 約${y.pct}%`}`).join('、') : d.prog.riichi ? 'リーチ(ほかの役は絞れず)' : '絞れず')}
      ${row('実際の手', `${d.w.r.yaku.map(y => y[0]).join('・')} ${d.w.r.limit ? d.w.r.limit + ' ' : ''}${d.w.r.total}点`)}
      ${row('警告', d.warned ? '<b class="risk">無視して切った</b>' : '出ていなかった')}
      ${row('放銃率', `${mini(d.w.id)} <b class="${d.v >= Nag.RED ? 'risk' : ''}">${pc(d.v)}</b>${d.why ? `(${d.why})` : ''}`)}
      ${diff && (d.cut.sh !== d.best.sh || d.cut.total !== d.best.total) ? row('受け入れ', d.cut.sh === d.best.sh ? `${d.best.total}枚 → ${d.cut.total}枚` : `${Coach.shName(d.best.sh)} → ${Coach.shName(d.cut.sh)}`) : ''}</dl>
      <h3>次の一手ガイド</h3>${guide}<dl>${guide ? '' : alt + safe}${guide ? '' : !alt && !safe ? row('打牌', d.best ? 'この打牌が、計算上の最善でした。' : 'リーチ後なので、ほかの牌は選べませんでした。') : ''}
      ${back ? row('局の立て直し', `いま${back.me}位、${back.me === 1 ? '2位に' : '1つ上と'}${back.gap}点差。次は「${back.title}」`) : ''}</dl></section>`;
  }
  // あと何翻で、次の呼び名になったか
  const nextLine = (w, dealer) => { const n = !w.r.yakuman && w.r.han < 13 && Tora.next(w.r.han, w.r.fu, dealer); return n ? `<p class="nx">いま${w.r.han}翻${w.r.limit ? `(${w.r.limit})` : ''}。あと${n.add}翻で${n.limit}になり、${num(n.more)}点増えます。</p>` : ''; };
  // 何翻で何点か。w を渡すと、その手の場所に印を付ける
  function priceHtml(w, me = false) {
    const h = w && !w.r.yakuman ? w.r.han : w ? 13 : 0, over = !!w?.r.limit, FU = [30, 40, 50, 60];
    const top = Tora.LIMITS.map((x, i, l) => { const on = over && (i === l.length - 1 ? h >= 13 : i === 0 ? h <= 5 : h >= x.han && h < l[i + 1].han); return `<tr${on ? ' class="on"' : ''}><th>${x.name}</th><td>${x.text}</td><td>${num(x.child)}</td><td>${num(x.dealer)}</td></tr>`; }).join('');
    const low = d => `<table class="price"><tr><th>${d ? '親' : '子'}のロン</th>${FU.map(f => `<th>${f}符</th>`).join('')}</tr>${[1, 2, 3, 4].map(n => `<tr><th>${n}翻</th>${FU.map(f => { const x = Tora.price(n, f, d, false); return `<td class="${w && !over && me === d && h === n && w.r.fu === f ? 'on' : ''}">${x.limit || num(x.total)}</td>`; }).join('')}</tr>`).join('')}</table>`;
    return `<div class="keep"><h3>満貫から上は、翻の数だけで決まる</h3><table class="price"><tr><th></th><th>翻</th><th>子のロン</th><th>親のロン</th></tr>${top}</table><p class="note">4翻で40符以上、3翻で70符以上のときも満貫です。親の点は子の1.5倍です。</p></div><div class="keep"><h3>4翻までは、符も数える</h3>${low(false)}${low(true)}<p class="note">ほとんどの手は30符か40符。七対子はいつも25符で、2翻1,600点、3翻3,200点、4翻6,400点(子のロン)です。</p></div>`;
  }
  const pricePg = () => { const w = g.result?.wins; return w ? pg('何翻で何点', priceHtml(w.find(x => x.p === 0) || w[0], (w.find(x => x.p === 0) || w[0]).p === Game.dealer(g)), 'split') : ''; };
  // 点数計算。符、翻、基本点、支払いの順に、どう足してその点になったかを見せる。答えが実際に動いた点と合わないときは出さない
  function calcHtml() {
    const r = g.result; if (r.type !== 'win') return '';
    const pot = Math.round(r.delta.reduce((a, x) => a + x, 0) / 1000), d = Game.dealer(g);
    return r.wins.map((w, i) => {
      const c = Calc.read(w, { seat: Game.seatWind(g, w.p), round: Game.roundWind(g), dealer: w.p === d, honba: i ? 0 : g.honba, sticks: i ? 0 : pot }); if (!c.ok || (r.wins.length === 1 && c.total !== r.delta[w.p])) return '';
      const chip = (n, v, ks = []) => `<li>${ks.length ? `<span class="ts">${ks.map(k => mini(plain(k))).join('')}</span>` : ''}${n}<b>${v}</b></li>`, step = (h, body, ans) => `<section><h4>${h}</h4><div>${body}</div><strong>${ans}</strong></section>`;
      return `<div class="calc">${r.wins.length > 1 ? `<h3>${NAMES[w.p]}</h3>` : ''}
        ${c.fu ? step('符', c.fu.fixed ? `<p>${c.fu.fixed}</p>` : `<ul>${c.fu.l.map(x => chip(x[0], x[2], x[1])).join('')}</ul>${c.fu.note ? `<p>合計${c.fu.sum}符。${c.fu.note}</p>` : ''}`, `${c.fu.fu}<small>符</small>`) : ''}
        ${step('翻', `<ul>${c.yaku.map(y => chip(y[0], w.r.yakuman ? '役満' : y[1])).join('')}</ul>`, w.r.yakuman ? '役満' : `${c.han}<small>翻</small>`)}
        ${step('基本点', `<p>${c.base.text}</p>`, `${num(c.base.value)}<small>点</small>`)}
        ${step('支払い', c.pay.map(x => `<p>${x[0]}: ${x[1]}${c.pay.length > 1 || c.tsumo ? ` = <b>${num(x[2])}</b>` : ''}</p>`).join(''), `${num(c.hand)}<small>点</small>`)}
        ${c.extra.length ? step('追加', c.extra.map(x => `<p>${x[0]}: ${x[1]}</p>`).join(''), `+${num(c.total - c.hand)}<small>点</small>`) : ''}
        ${nextLine(w, w.p === d)}<p class="sum">${NAMES[w.p]}の受け取り <b>${num(c.total)}点</b>${r.wins.length === 1 ? '<small>実際に動いた点数と一致</small>' : ''}</p></div>`;
    }).join('');
  }
  function showResult() {
    if (reading) { reading = false; Sound.hush(); } // 読み上げの途中で飛ばした
    hold = 0; Fx.clear(); choosing = looking = false; render();
    if (g.dream) return showDream();
    if (g.joy) return showJoy();
    if (g.fate) return showFate();
    if (!g.exam && !drill && greet(showResult)) return;
    const r = g.result, ind = Game.indicators(g), shot = dealIn(), mem = g.re || looped();
    if (shot && looped()) { shot.warned = g.loop.fall?.warned; if (g.loop.fall?.again) shot.taunt = About.re.taunt; }
    let h = guardHtml(), title = '';
    if (r.type === 'win') for (const w of r.wins) {
      const x = w.r, tsumo = w.from === null;
      const pay = !tsumo ? `${x.total}点` : w.p === Game.dealer(g) ? `${x.fromChild}点オール` : `${x.fromChild}・${x.fromDealer}点`;
      title ||= `${NAMES[w.p]}の${tsumo ? 'ツモ' : 'ロン'}${tsumo ? '' : `(${NAMES[w.from]}から)`}`;
      h += `${yakuHead(x)}<p class="big">${w === r.wins[0] ? '' : `${NAMES[w.p]}も`}${x.yakuman ? '' : `${x.fu}符${x.han}翻 `}${x.limit ? x.limit + ' ' : ''}${pay}</p>${shot && shot.w === w ? `<p class="taunt">${oshi(shot.taunt)}</p>` : ''}${saidHtml(w === r.wins[0] ? [w.p, w.from] : [w.p])}
        <div class="wh">${w.hand.map(mini).join('')}<span class="gap"></span>${mini(w.id)}${w.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`;
    } else {
      title = r.reason;
      if (r.type === 'draw') h += r.nagashi.length ? `<p>${r.nagashi.map(p => NAMES[p]).join('と')}の流し満貫です。</p>` : `<p>${r.tenpai.length ? 'テンパイ: ' + r.tenpai.map(p => NAMES[p]).join('、') : '全員ノーテンです。'}</p>`;
      else h += '<p>途中流局です。同じ親でもう一度打ちます。</p>';
    }
    const calm = calmed(); if (calm) h += `<p class="gain"><b>よく我慢した！</b><br>降りると決めてから${calm.n}巡、安全な牌を選び続けて放銃ゼロ。${r.delta[0] < 0 ? `払ったのはノーテンの${-r.delta[0]}点だけだ。` : '点も減っていない。'}<br>${oshi('推しも、いまの我慢をちゃんと見ていたぞ。')}</p>`;
    h += freshHtml() + reviewWinHtml();
    if (r.type === 'win') h += `<div class="wh sm" style="align-items:center">ドラ表示 ${ind.map(mini).join('')}${r.ura ? '<span class="gap"></span>裏 ' + r.ura.map(mini).join('') : ''}</div>`;
    if (g.ext && g.hand >= g.length - 1 && !r.over && Math.max(...g.scores) < Game.GOAL) h += `<p class="gain"><b>${r.next.hand === g.length && g.hand < g.length ? `${Game.extName(g)}します` : '対局は続きます'}</b><br>まだ誰も30000点に届いていません。${r.next.hand >= g.length ? '次からは、誰かが届いた局で終わります。' : ''}</p>`;
    h += `<div class="col">${slim() ? '' : moveHtml()}</div>${g.exam ? dealtHtml() + '<p class="note">解説は、対局が終わってから出します。</p>' : waitHtml() + backNote()}`;
    const more = g.exam || !g.start ? '' : `<div class="opts">${opt('lab', shot ? '同配牌・別の打ち手で比較' : 'この局を解析する', '別の打ち方ならどうなったか、一打ごとの損得も計算します')}${farBtn()}${g.re ? '' : opt('redoh', '禁断: この局をやり直す', '同じ配牌、同じ山で最初から打ち直します').replace('"opt"', '"opt taboo"')}</div>`;
    if (drill) {
      const was = drill.back.all[drill.i].d;
      open(`<h2>${title}</h2>${pg('結果', `${was === undefined ? '' : `<p class="gain"><b>打ち直し ${sign(r.delta[0])}点</b><br>対局のときは ${sign(was)}点でした。引く牌は同じなので、差は選び方の違いです。1局の結果には運も入ります。</p>`}${h}`, 'split')}${pg('点数計算', calcHtml(), 'one') + pricePg()}${slim() ? pg('得点移動', moveHtml()) : ''}${pg('読めたか', insightHtml(), 'split')}${pg('ふりかえり', reviewHtml())}
        <div class="row"><button class="go" id="dback" type="button">見直しに戻る</button>${backBtns()}${LOOK}</div>`, view); bindBack(); $('dback').onclick = endDrill; $('dback').focus({ preventScroll: true });
      return;
    }
    open(`<h2>${title}</h2>${pg('結果', h, 'split')}${pg('点数計算', calcHtml(), 'one') + pricePg()}${slim() ? pg('得点移動', moveHtml()) : ''}${g.exam ? '' : pg('読めたか', insightHtml(), 'split') + (shot ? pg('放銃解剖', cardHtml(shot, looped() ? guideHtml() : '')) : '') + (mem ? '' : pg('ふりかえり', reviewHtml())) + pg('やり直しの結果', triesHtml()) + pg('調べる', more)}
      <div class="row"><button class="go" id="nx" type="button">${r.over ? '最終結果へ' : mem ? 'この結果で次の局へ' : '次の局へ'}</button>${backBtns()}${LOOK}</div>`, view); bindBack();
    if ($('lab')) { $('lab').onclick = showLab; if ($('redoh')) $('redoh').onclick = redoHand; }
    $('nx').onclick = () => { const was = Game.dealer(g); close(); Game.next(g, random); if (g.phase !== 'over') { g.log = []; g.guess = {}; delete g.retry; delete g.mat; delete g.tries; delete g.ahead; begin(); } lastGrade = shout = since = null; news = []; skipWin = false; talkOya(was); saveG(g); tick(); };
    $('nx').focus({ preventScroll: true });
  }
  async function showFinal(tab = '') {
    if (g.dream) return showDreamEnd();
    const rk = Game.ranking(g), pt = Game.finalPoints(g), t = g.tally, n = t.best + t.good + t.miss;
    if (!g.recorded) {
      g.recorded = true;
      await Store.addRecord({ at: new Date().toISOString(), length: g.length, red: g.red, rank: rk.indexOf(0) + 1, score: g.scores[0], pt: pt[0], tally: t, foes: g.style ? [1, 2, 3].map(q => [g.style[q], rk.indexOf(q) + 1]) : undefined, ver: About.version, redone: !!g.redone, exam: !!g.exam, guard: g.guard && { left: g.guard.left, pass: Guard.pass(g.guard, rk.indexOf(0) + 1) }, pts: g.exam || undefined, re: !!(g.re || g.ace), judge: g.judge && { n: g.judge.n, miss: g.judge.miss, aidN: g.judge.aidN, aidMiss: g.judge.aidMiss, ph: g.judge.ph }, obs: g.obs?.[0], times: g.times, faults: g.all && Judge.faults(g.all).map(f => [f.key, f.n]) });
      if (g.exam) await reviewPast();
      if (g.guard) { set.guard = Guard.count(set.guard, Guard.pass(g.guard, rk.indexOf(0) + 1)); Store.saveSettings(set); }
      g.tro = [...(g.tro || []), ...(await syncAlbum()).tro]; // この対局で取ったトロフィー
      past = await Store.records(); invite(); saveG(g);
    }
    if (greet(() => showFinal(tab))) return;
    const j = await judgeHtml();
    if (tab) render();
    open(`<h2>${!g.guard ? `${rk.indexOf(0) + 1}位でした` : Guard.pass(g.guard, rk.indexOf(0) + 1) ? '守りきった！' : '守れなかった……'}</h2>${pg('結果', `<table><tr><th>順位</th><th>持ち点</th><th>ポイント</th></tr>${rk.map((p, i) => `<tr class="${p ? '' : 'mine'}"><td>${i + 1}位 ${NAMES[p]}</td><td>${g.scores[p]}</td><td>${sign(pt[p])}</td></tr>`).join('')}</table>
      <p class="note" style="margin-top:8px">25000点持ち30000点返し、順位点は20-10です。${g.redone ? 'やり直した局があるので、この対局は平均順位に数えません。' : ''}</p>
      <div class="col">${joinHtml(g.joined)}${troLine(g.tro)}${passHtml(set.guard)}${j.rank || ''}</div>`, 'split')}
      ${pg('見直し', scenes().length ? '<div id="scene"></div>' : '', 'split')}${pg('失敗の癖', j.faults)}${pg('局面別', j.phase)}${pg('速さ', j.pace)}${g.re || g.ace ? '' : pg('等級', rankHtml(), 'split')}${pg('相手', personaHtml())}${pg('成績', await statsHtml() + (j.note || ''))}
      <div class="row"><button class="go" id="again" type="button">タイトル画面に戻る</button><button id="share" type="button">結果をXに投稿</button>${j.ai || ''}</div>`);
    if ($('scene')) { drawScene(); if (tab) win.show(tab); }
    $('share').onclick = () => showShare();
    $('again').onclick = showHome;
    if ($('ai')) $('ai').onclick = showExport;
    if ($('tolec')) $('tolec').onclick = () => showLecture(() => showFinal(), +$('tolec').dataset.i);
    dlg.querySelectorAll('[data-who]').forEach(e => { e.onchange = () => { g.who[e.dataset.who] = e.value; saveG(g); }; });
  }
  // ---- 対局後の見直し。間違えた場面を1つずつ、そのときの手牌で見せ、そこから打ち直せる ----
  let sceneAt = 0;
  // 見込みの差が大きい順。前の版で打った分には場面の記録がないので出さない
  const scenes = () => (g.all || []).map((m, i) => ({ ...m, i })).filter(m => m.start && m.acts).sort((a, b) => (b.loss ?? 0) - (a.loss ?? 0));
  function drawScene() {
    const L = scenes(), m = L[sceneAt = Math.min(sceneAt, L.length - 1)], x = Sim.rebuild(m.start, m.acts), P = x.pl[0], ri = [1, 2, 3].filter(q => x.pl[q].riichi), rest = P.hand.filter(i => i !== x.drawn), mark = i => i === m.cut ? `<span class="mk cutm">${mini(i)}</span>` : i === m.best ? `<span class="mk">${mini(i)}</span>` : mini(i);
    const keep = g; g = x; // 赤とドラの表示を、その場面に合わせる
    const hand = `${rest.map(mark).join('')}${P.hand.includes(x.drawn) ? `<span class="gap"></span>${mark(x.drawn)}` : ''}${P.melds.map(e => '<span class="gap"></span>' + e.tiles.map(mini).join('')).join('')}`, pick = `<div class="vs"><span><small>選んだ牌</small>${mini(m.cut)}</span><i>→</i><span class="ok"><small>おすすめ</small>${mini(m.best)}</span></div>`, ind = Game.indicators(x).map(mini).join('');
    g = keep;
    const go = `<div class="scb"><button type="button" id="redo1" class="go">ここから打ち直す</button>${L.length > 1 ? '<button type="button" id="nexts">次の場面</button>' : ''}</div>`;
    $('scene').innerHTML = `<div class="keep"><h3 class="sch"><b>${m.name} ${m.turn}巡目</b><small>${L.length > 1 ? `${sceneAt + 1} / ${L.length}場面${L.some(o => o.loss !== undefined) ? '(差が大きい順)' : ''}` : ''}</small></h3><div class="wh sm">${hand}</div><div class="wh sm dl">ドラ表示 ${ind}${ri.length ? `<b class="risk">${ri.map(q => NAMES[q]).join('と')}がリーチ中</b>` : ''}</div>${slim() ? go : ''}</div>
      <div class="keep">${pick}<p>${m.text}${m.loss >= 0.1 ? `<br><small class="note">最終ポイントの見込みで、約${m.loss.toFixed(1)}ptの差。${m.d !== undefined ? `この局の結果は${sign(m.d)}点でした。` : ''}</small>` : ''}</p>${slim() ? '' : go}</div>`;
    $('redo1').onclick = () => startDrill(m.i); if ($('nexts')) $('nexts').onclick = () => { sceneAt = (sceneAt + 1) % L.length; drawScene(); $('nexts').focus({ preventScroll: true }); };
  }
  // 間違えた場面から、指導つきで打ち直す。局が終わったら見直しに戻る。級、成績、持ち点には影響しない
  function startDrill(i) {
    const back = g, m = back.all[i], start = { ...m.start, exam: false, ace: false };
    stopTimer(); stopLive(); close(); Fx.clear(); dared = null; hold = 0; looking = false; drill = { back, i };
    g = Sim.rebuild(start, m.acts);
    Object.assign(g, { start, acts: m.acts.slice(), log: [], tally: { best: 0, good: 0, miss: 0 }, all: [], times: [], guess: {}, who: {}, persona: back.persona, started: true, mat: 1, redone: true });
    retrack(); reset(); tick();
    notify('ここから打ち直し', '指導つきで、この局の終わりまで打てます。級や成績には数えません。', 'step');
  }
  function reset() { advice = lastGrade = shout = since = null; news = []; picking = skipWin = peek = choosing = false; sel = hov = clock = null; $('notice').innerHTML = ''; }
  function leaveDrill() { stopTimer(); stopLive(); close(); Fx.clear(); dared = null; hold = 0; looking = false; g = drill.back; drill = null; reset(); }
  const endDrill = () => { leaveDrill(); render(); showFinal('見直し'); };
  // 成績。1枚目はグラフ、「リスト」は対局ごと(新しい順)。やり直した局がある対局は、リストには出すが、グラフには数えない
  const statsAll = async () => (await Store.records()).filter(x => x && x.rank >= 1 && x.rank <= 4);
  async function statsHtml() {
    const all = await statsAll(), d = Growth.split(all); if (!all.length) return '';
    if (!d.n) return '<p>やり直しのない対局は、まだありません。グラフは、やり直しなしで1対局打つと出ます。</p>';
    const p = Growth.pies(all), few = d.now.h < 30;
    return `<figure class="gr"><figcaption><b>${d.k ? '成長' : 'いまの力'}</b>${d.k ? `<span class="key1"><i class="was"></i>はじめの${d.k}対局</span><span class="key1"><i class="now"></i>最近の${d.k}対局</span>` : ''}</figcaption>${Growth.radar(d)}<p class="say">${Growth.words(d)}</p><p class="note">外側ほど良い。破線は、正確さは3級、ほかは相手CPUの平均くらい。${few ? '局数が少ないので、数字は大きく振れます。' : ''}</p></figure>
      <figure class="gr"><figcaption><b>いまの状態</b><small>${p.n < d.n ? `最近の${p.n}対局` : `全${p.n}対局`}</small></figcaption><div class="pies">${p.rank}${p.hand}</div></figure>
      <figure class="gr" id="trend"></figure>`;
  }
  const listHtml = async () => { const all = await statsAll(), r = Growth.ok(all); return all.length ? `${r.length ? `<p>${r.length}対局、平均順位 ${Growth.values(r).rank.toFixed(2)}位。新しい順。</p>` : ''}<ol class="recs">${all.slice().reverse().map(recHtml).join('')}</ol>` : ''; };
  // 伸びの折れ線。見る軸を選べる。線の上を指すと、その時点の数字が出る
  async function drawTrend(key = 'acc') {
    const el = $('trend'); if (!el) return; const all = await statsAll(), own = Growth.split(all).own, a = Growth.AXES.find(x => x.key === key), t = Growth.line(all, key, own);
    el.innerHTML = `<figcaption><b>伸びの線</b><small id="trat"></small></figcaption><div class="axes" role="group" aria-label="見る数字">${Growth.AXES.map(x => `<button type="button" data-k="${x.key}" aria-pressed="${x.key === key}">${x.name}</button>`).join('')}</div>${t.html}<p class="note">上ほど良い。${a.what.replace(/\(.*/, '')}を、${Growth.SPAN}対局ずつまとめた値。</p>`;
    el.querySelector('.axes').onclick = e => { const k = e.target.dataset.k; if (k) drawTrend(k); };
    const svg = el.querySelector('svg'); if (!svg) return;
    const at = i => { const c = svg.querySelector('.cur'), r = t.l[i], d = r && new Date(r.at); c.setAttribute('d', r ? `M${t.P[i][0]} 12V108` : 'M0 0'); $('trat').textContent = r ? `${r.no}対局目${isNaN(d) ? '' : ` ${d.getMonth() + 1}/${d.getDate()}`} ${t.show(r.v)}` : ''; };
    svg.onpointermove = svg.onpointerdown = e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 360; let i = 0; t.P.forEach((p, k) => { if (Math.abs(p[0] - x) < Math.abs(t.P[i][0] - x)) i = k; }); at(i); };
    svg.onpointerleave = () => at(-1);
  }
  function recHtml(x) {
    const d = new Date(x.at), two = v => String(v).padStart(2, '0'), day = isNaN(d) ? '' : `${d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}/`}${d.getMonth() + 1}/${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())}`;
    const t = x.tally || {}, n = (t.best || 0) + (t.good || 0) + (t.miss || 0), o = x.obs, foes = (Array.isArray(x.foes) ? x.foes : []).filter(f => Cast.LIST[f?.[0]]).sort((a, b) => a[1] - b[1]).map(([k, v]) => `${Cast.LIST[k].short}${v}位`).join('・');
    const more = [o?.h ? `和了${o.win || 0} 放銃${o.deal || 0}` : '', n ? `よい一打 ${Math.round((n - (t.miss || 0)) / n * 100)}%` : '', x.redone ? 'やり直しあり' : ''].filter(Boolean).join('、');
    return `<li class="rk${x.rank}"><b>${x.rank}位</b><span><strong>${Number.isFinite(x.score) ? yen(x.score) : ''}${Number.isFinite(x.pt) ? ` <i>${sign(x.pt)}pt</i>` : ''}</strong><small>${[day, x.exam ? About.exam + (x.guard ? x.guard.pass ? ' 合格' : ' 不合格' : '') : About.re.title, x.length === 8 ? '半荘' : '東風戦'].filter(Boolean).join('　')}</small>${more ? `<small>${more}</small>` : ''}${foes ? `<small>相手 ${foes}</small>` : ''}</span></li>`;
  }
  // ---- 序盤・中盤・終盤の講座 ----
  function phaseHtml(rec) {
    const one = g.judge.ph; if (!one) return '';
    const all = rec.filter(r => r.judge.ph), tot = Phase.sum(all.map(r => r.judge.ph)), weak = Phase.weak(tot), cell = ([n, m]) => n ? `${m}/${n}打 <b>${Math.round(m / n * 100)}%</b>` : '-';
    return `<h3>序盤・中盤・終盤</h3><table><tr><th>見直したい打牌</th><th>この対局</th>${all.length > 1 ? `<th>直近${all.length}対局</th>` : ''}</tr>${Phase.NAMES.map((n, i) => `<tr><td>${n} <small class="note">${Phase.SPAN[i]}</small></td><td>${cell(one[i])}</td>${all.length > 1 ? `<td>${cell(tot[i])}</td>` : ''}</tr>`).join('')}</table>
      <p style="margin-top:10px">${weak === null ? 'どの段階が苦手かは、まだはっきりしません。打数がたまると、差があるときだけ知らせます。' : `<b>${Phase.NAMES[weak]}</b>のミスが、ほかの段階より多くなっています。`}</p>${opt('tolec', `${Phase.NAMES[weak ?? 0]}の戦い方を見る`, '考え方と、練習問題があります', `data-i="${weak ?? 0}"`)}`;
  }
  function showLecture(exit, i = 0) {
    stopTimer();
    const p2 = v => v < 0 ? '-' : v + '%';
    const page = (l, n) => pg(Phase.NAMES[n], `<p class="big motto">${l.motto}</p><ol class="steps">${l.steps.map(s => `<li><b>${s[0]}</b><p>${s[1]}</p></li>`).join('')}</ol>
      <div class="col keep"><h3>${l.at}巡目の形と、その後の結果</h3><table><tr><th></th><th>和了/放銃</th><th>リーチを受けて</th></tr>${['テンパイ', '1シャンテン', '2シャンテン', '3シャンテン以上'].map((s, k) => { const [a, b] = [2, 3].map(c => Phase.row(l.at)[c][k]); return `<tr><td>${s}</td><td>${p2(a[0])} / ${p2(a[1])}</td><td>${p2(b[0])} / ${p2(b[1])}</td></tr>`; }).join('')}</table></div>
      <p class="card slip"><b>よくある失敗</b><br>${l.slip}</p><p class="note">割合は、標準の打ち方のCPU同士で${Phase.HANDS.toLocaleString('ja-JP')}局打って数えた値です。CPUは不利なら降りるので、押し続けた場合の数字ではありません。</p>`, 'split');
    open(`<h2>戦い方講座</h2>${Phase.LESSONS.map(page).join('')}<div class="row"><button class="go" id="lquiz" type="button">問題を解く</button><button id="lback" type="button">${backTo(exit)}</button></div>`, exit);
    if (i) win.show(Phase.NAMES[i]);
    $('lquiz').onclick = () => showPhaseQuiz(exit, Math.max(0, Phase.NAMES.indexOf(dlg.querySelector('.tabs [aria-pressed=true]')?.dataset.tab)));
    $('lback').onclick = exit;
  }
  const solved = [0, 1, 2].map(() => ({ n: 0, ok: 0 }));
  function showPhaseQuiz(exit, i) {
    let z; for (let n = 0; n < 12; n++) { z = Phase.quiz(i, random, NAMES); if (!z || Mentor.analyze(z.g, 0).best.k === z.a.best.k) break; } // 対局中のおすすめと答えが分かれる局面は出さない
    const leave = () => showLecture(exit, i); if (!z) return leave();
    const { g: x, a } = z, keep = g, P = x.pl[0], S = solved[i], t = Phase.turnOf(x), f = Phase.advise(x, a, true), ds = Game.indicators(x).map(mini).join('');
    g = x; // 牌の表示(赤とドラ)を問題の局面に合わせる
    const own = `<div class="wh qh">${P.hand.map(id => `<button type="button" data-id="${id}" aria-label="${kname(kind(id))}">${mini(id)}</button>`).join('')}${P.melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`;
    const rivers = [3, 2, 1, 0].map(p => `<div class="wh sm"><small class="lb">${NAMES[p]}${x.pl[p].riichi ? '<br><b class="risk">リーチ</b>' : ''}</small>${x.pl[p].river.map(d => mini(d.id)).join('')}${x.pl[p].melds.map(m => '<span class="gap"></span>' + m.tiles.map(mini).join('')).join('')}</div>`).join('');
    open(`<h2>${Phase.NAMES[i]}の問題: 何を切る？</h2><section class="pg split"><p>${Game.roundName(x)}、${t}巡目。あなたは${'東南西北'[Game.seatWind(x, 0)]}家で、${Coach.shName(a.now)}です。${S.n ? `(${S.n}問中 ${S.ok}問正解)` : ''}</p><div class="wh sm"><small class="lb">ドラ表示</small>${ds}</div><p class="note">手の速さ、相手の様子、残りの巡目を見て、1枚選んでください。</p><div class="col">${rivers}</div></section><div class="row">${own}<button id="lback" type="button">講座に戻る</button></div>`, leave);
    $('lback').onclick = leave;
    dlg.querySelector('.qh').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      g = x; const id = +b.dataset.id, r = Coach.grade(x, a, id, false), ok = r.rank !== 'miss'; S.n++; if (ok) S.ok++;
      open(`<h2>${ok ? '正解' : 'もっと良い手がある'}</h2><section class="pg split"><div class="g ${ok ? 'best' : 'miss'}"><b>${mini(id)} ${r.rank === 'best' ? '最善です' : ok ? 'よい一打です' : '見直したい一打です'}</b>${r.rank === 'best' ? '' : r.text}</div><h3>おすすめは ${mini(a.best.id)}${a.riichi ? 'リーチ' : ''}</h3><p>${Coach.explain(x, a)}</p>
        <div class="col"><h3>${f.name}の考え方: ${f.title}</h3><p>${f.text}</p>${f.data ? `<p class="note">${f.data}</p>` : ''}</div><div class="wh sm">${P.hand.map(mini).join('')}</div></section>
        <div class="row"><button class="go" id="dnext" type="button">次の問題</button><button id="lback" type="button">講座に戻る</button></div>`, leave);
      g = keep; $('dnext').onclick = () => showPhaseQuiz(exit, i); $('lback').onclick = leave;
    };
    g = keep;
  }
  function showTitle(go, label = '卓につく', w = About) {
    open(`<h2>${w.title}</h2><section class="pg one title"><p class="st">${lead()}</p><div class="two"><div><p class="cp">${w.copy.replace('。', '。<br>')}</p><p class="cp2">${w.copy2}</p></div><div class="pro">${w.prologue.map(t => `<p>${oshi(t)}</p>`).join('')}</div></div></section>
      <div class="row"><button class="go" id="start" type="button">${label}</button></div>`, go);
    $('start').onclick = go;
    $('start').focus({ preventScroll: true });
  }
  // ゲームの宣伝をXに投稿する。投稿画面を開くだけで、こちらからは何も送らない
  function showPromo(exit) {
    const list = Share.promos(); let at = 0;
    open(`<h2>Xで宣伝する</h2><section class="pg split promo"><div class="col"><textarea id="xtext" rows="9" aria-label="宣伝の文章"></textarea></div><div class="col"><p><button id="xmore" type="button">別の文章にする</button></p><p class="note" id="xlen"></p><p>文章は書き換えられます。ボタンを押すとXの投稿画面が開くので、確かめてから投稿してください。ゲームのURLは自動で付きます。</p></div></section>
      <div class="row"><a class="go btn" id="xgo" target="_blank" rel="noopener">Xの投稿画面を開く</a><button id="back5" type="button">説明に戻る</button></div>`, exit);
    bindPost(() => { $('xtext').value = list[at]; }); $('xmore').onclick = () => { at = (at + 1) % list.length; $('xtext').value = list[at]; $('xtext').oninput(); }; $('back5').onclick = exit;
  }
  function showAbout(exit, tab) {
    stopTimer();
    const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    open(`<h2>このゲームについて</h2>${pg('説明', `<p><b>${About.title}</b>(${About.genre}) バージョン ${About.version}${About.stage ? `(正式公開前の${About.stage})` : ''}<br>${About.copyright}</p><p>${About.notice}</p>
      <h3>使っている素材</h3><ul class="yk">${About.credits.map(c => `<li><b>${c.what}</b> ${link(c.url, c.name)}<small>作者: ${c.by}</small><small>ライセンス: ${link(c.licenseUrl, c.license)}</small>${c.note ? `<small>${c.note}</small>` : ''}</li>`).join('')}</ul>
      <h3>指導の数字</h3><p>放銃率やテンパイ率などの目安は、CPU同士の自動対局で数えた値です。人間相手では変わることがあります。</p>
      <h3>データの扱い</h3><p>対局と成績は、お使いのブラウザの中だけに保存します。書体はGoogle Fontsから読み込みます。</p><p>ページが見られた回数を知るために、アクセス解析のGoatCounterを使っています。ブラウザや画面の幅、国、どこから来たかなどが集計されます。Cookieは使わず、対局と成績は送りません。</p>
      <h3>音</h3><p>効果音はこのゲームの中で合成しています。声は、お使いの端末に入っている日本語の読み上げを使います。</p>`)}${pg('更新履歴', `<ul class="yk news">${About.news.map((x, i) => `<li><b>v${x.v}</b>${i ? '' : '<em>最新版</em>'}${x.d ? `<time>${x.d.replaceAll('-', '/')}</time>` : ''}${x.list.map(l => `<small>${l}</small>`).join('')}</li>`).join('')}</ul>`)}
      <div class="row"><button id="aback" type="button">${backTo(exit)}</button><button id="prologue" type="button">プロローグを読む</button><button class="go" id="promo" type="button">Xで宣伝する</button></div>`, exit);
    $('promo').onclick = () => showPromo(() => showAbout(exit)); if (tab) win.show(tab);
    $('prologue').onclick = () => showTitle(() => showAbout(exit), '説明に戻る');
    $('aback').onclick = exit;
  }
  // オープニングの紙芝居漫画。タイトル画面を初めて開いたときに1度だけ自動で始まる。自動テストのブラウザでは自動で出さない
  function showOpening() {
    if (!set.opened) { set.opened = true; Store.saveSettings(set); }
    Opening.play({ oshi: set.oshi, still: matchMedia('(prefers-reduced-motion:reduce)').matches, lead: lead(), done: () => $('opening')?.focus({ preventScroll: true }) });
  }
  const firstOpening = () => { if (!set.opened && !navigator.webdriver) showOpening(); };
  // タイトル画面。ここからモードを選んで始める
  const MODES = [
    ['m-0', About.re.title, '指導つきの基本モード。1手ずつ戻って選び直せます'],
    ['m-1', About.exam, 'もう推しを泣かせないか、指導なしで試します'],
    ['joy1', About.joy.title, About.joy.copy],
    ['dream', About.dream.title, About.dream.copy],
    ['fate', '運命の一局', '突破口のある121局から1局に挑みます'],
  ];
  // 記録があれば、指導つきの対局には等級を、推し守り検定には挑む時期を添える
  const sub = m => {
    const st = set.lesson, n = Lesson.count(st), o = Lesson.own(st);
    if (m[0] === 'm-1' && set.guard?.pass) return `合格${set.guard.pass}回。称号は「${Guard.title(set.guard.pass)}」`;
    if (m[0] === 'm-1' && n >= 3 && o) return `挑む時期です。いまの打牌なら${Judge.level(o.rate)}前後が目安です`;
    if (m[0] === 'm-1') return oshi(m[2]);
    return m[2]; // モード名に推しの名前が入るので、説明文では繰り返さない
  };
  // タイトル画面の下で、対戦相手を1人ずつ紹介する。数秒で次の人に替わり、触っている間は止まる。「動きを減らす」設定の端末では、押したときだけ替わる
  let star = 0, act = 0, crewTimer = 0;
  const POSE = ['riichi', 'win'], STAGE = 3500; // 1人につき2つの表情とセリフを見せる
  // 強さの目安(CPU同士の平均順位)と、あなたとの対局でその相手が取った順位。打ち直した対局は数えない
  let met = {};
  async function meet() {
    met = {}; for (const r of await Store.records()) if (r && !r.redone) for (const [k, n] of Array.isArray(r.foes) ? r.foes : []) (met[k] ??= []).push(n);
  }
  const powHtml = k => {
    const n = Cast.stars(k), l = (met[k] || []).slice(-5).reverse(), wide = t => `<span class="wide">${t}</span>`; // 小さい画面では直近3戦まで
    return `<span class="pow"><span>強さ <b class="st5" aria-hidden="true">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></b><b class="st1">★${n}</b> 平均${Cast.POWER[k].toFixed(2)}位</span><span>${wide('あなたとの')}${l.length ? `最近${wide(l.length > 1 ? l.length + '戦' : '')} ${l.slice(0, 3).join('・')}${l.length > 3 ? wide('・' + l.slice(3).join('・')) : ''}位` : '対戦はまだ'}</span></span>`;
  };
  function starHtml() {
    const k = Cast.KEYS[star], c = Cast.LIST[k], m = POSE[act]; if (!set.mates.includes(k)) return `<i class="ghost" aria-hidden="true">？</i><span class="pic lock">？</span><span class="who2"><em>まだ会っていない相手</em><b>？？？</b><strong>${Unlock.how(k)}と、仲間入り</strong><small>条件を満たせなくても、${Unlock.EVERY}対局打ち終えるごとに1人は増えます。いま${set.mates.length}/${Cast.KEYS.length}人。</small></span>`;
    return `<i class="ghost" aria-hidden="true">${c.short}</i><span class="pic">${Cast.svg(k, m)}</span><span class="who2"><em>${Coach.STYLES[k].name}</em>${powHtml(k)}<b>${c.name}</b><strong>${c.pitch}</strong><q>${Cast.line(k, m)}</q><small>${c.intro}</small></span>`;
  }
  const crewHtml = () => `<div class="crew" id="crew"><button type="button" id="star" aria-label="次の対戦相手を紹介する"></button><div class="pick" role="group" aria-label="対戦相手">${Cast.KEYS.map((k, i) => `<button type="button" data-i="${i}" ${set.mates.includes(k) ? '' : 'class="lock" '}aria-label="${set.mates.includes(k) ? Cast.LIST[k].name : 'まだ会っていない相手'}">${set.mates.includes(k) ? Cast.svg(k) : '？'}</button>`).join('')}</div></div>`;
  function startCrew() {
    const box = $('crew'), btn = $('star'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let over = false;
    const draw = fresh => {
      const c = Cast.LIST[Cast.KEYS[star]]; box.style.setProperty('--c', c.bg); btn.className = fresh ? 'in' : 'swap'; btn.innerHTML = starHtml(); btn.dataset.act = act;
      box.querySelectorAll('.pick button').forEach((b, i) => b.setAttribute('aria-pressed', i === star));
    };
    const go = i => { star = (i + Cast.KEYS.length) % Cast.KEYS.length; act = 0; draw(true); wait(); };
    const wait = () => {
      clearTimeout(crewTimer); if (still) return;
      crewTimer = setTimeout(() => { if (!box.isConnected) return; if (over || document.hidden || box.matches(':focus-within:has(:focus-visible)')) return wait(); if (act + 1 < POSE.length) { act++; draw(false); wait(); } else go(star + 1); }, STAGE);
    };
    box.onpointerenter = () => { over = true; }; box.onpointerleave = box.onpointercancel = () => { over = false; wait(); };
    btn.onclick = () => go(star + 1);
    box.querySelector('.pick').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); };
    draw(true); wait(); meet().then(() => { if (box.isConnected) draw(false); });
  }
  function showHome() {
    stopTimer(); stopLive(); if (drill) { leaveDrill(); render(); } if (g.joy) leaveJoy(); Store.setHome(atHome = true);
    const live = g.phase !== 'over' && g.started;
    open(`<section class="pg one"><div class="dash"><button type="button" id="myrec" aria-label="あなたの成績"></button><button type="button" id="mystep" aria-label="今の等級と、次に覚える勝ち方"></button></div><div class="key"><p class="genre">${About.genre}${About.stage ? ` <small>${About.stage} v${About.version}</small>` : ''}</p><h1>${About.title}</h1><p class="st${set.oshi.length > 8 ? ' long' : ''}">${lead()}</p><p class="cp">${About.copy.replace('。', '。<br>')}</p><button type="button" id="myoshi">推しの名前<span>を${set.oshi ? '変える' : '登録する'}</span></button></div>
      <div class="modes">${live ? `<button type="button" id="cont" class="cont"><b>続きから</b><small>${esc($('mode').textContent)} ${Game.roundName(g)}</small></button>` : ''}${MODES.map(m => `<button type="button" id="${m[0]}"${m[0] === 'm-0' && !live ? ' class="main"' : ''}><b${/推しと/.test(m[1]) && set.oshi.length > 4 ? ` class="long${set.oshi.length > 8 ? ' xl' : ''}"` : ''}>${/推しと/.test(m[1]) ? oshi(m[1]) : m[1]}</b><small>${sub(m)}</small></button>`).join('')}</div>
      ${crewHtml()}</section>
      <div class="row"><button id="lecture" type="button">戦い方講座</button><button id="drill" type="button">待ち読みの練習</button><button id="album" type="button">役とトロフィー</button><button id="set" type="button">設定と成績</button><button id="opening" type="button">オープニング</button><button id="about2" type="button">このゲームについて</button></div>`, null, 'home');
    if (live) { $('cont').onclick = () => { close(); tick(); }; $('cont').focus({ preventScroll: true }); } else { dlg.tabIndex = -1; dlg.focus({ preventScroll: true }); }
    for (const m of [0, 1]) $('m-' + m).onclick = () => showPrep(m);
    startCrew(); goalFill(); recFill(); $('mystep').onclick = showGoal; $('myrec').onclick = () => showStats(); $('album').onclick = () => showStats('役');
    $('fate').onclick = () => startFate(); $('dream').onclick = prepDream; $('joy1').onclick = prepJoy; $('myoshi').onclick = showOshi;
    $('lecture').onclick = () => showLecture(showHome);
    $('drill').onclick = () => showDrill(showHome); $('set').onclick = () => showMenu(showHome);
    $('opening').onclick = showOpening; $('about2').onclick = () => showAbout(showHome);
  }
  // 推しの名前。セリフと、本人が選んだときの投稿文に使う
  function showOshi() {
    open(`<h2>推しの名前</h2><input type="text" id="oshi1" maxlength="16" autocomplete="off" placeholder="16文字まで" value="${esc(set.oshi)}" aria-label="推しの名前"><p id="oshisay"></p><p class="note">対局中のセリフの「推し」が、この名前に変わります。このブラウザの中だけに保存し、Xに投稿する文章には、投稿のときに選んだ場合だけ入ります。空にすると「推し」に戻ります。</p>
      <div class="row"><button class="go" id="oshiok" type="button">決める</button><button id="oshino" type="button">やめる</button></div>`, showHome, 'ask');
    const i = $('oshi1'), say = () => { $('oshisay').textContent = `「もう${i.value.trim() || '推し'}に親っパネを振り込ませない。」`; };
    const ok = () => { set.oshi = i.value.trim(); Store.saveSettings(set); showHome(); };
    i.oninput = say; say(); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); };
    $('oshiok').onclick = ok; $('oshino').onclick = showHome; i.focus({ preventScroll: true });
  }
  const radio = (n, v, l, on) => `<label><input type="radio" id="${n}-${v}" name="${n}" value="${v}" ${on ? 'checked' : ''}>${l}</label>`;
  const FIELD = {
    len: () => `<fieldset><legend>長さ</legend>${radio('len', 4, '東風戦', set.length === 4)}${radio('len', 8, '半荘', set.length === 8)}</fieldset>`,
    red: () => `<fieldset><legend>赤ドラ</legend>${radio('red', 1, 'あり', set.red)}${radio('red', 0, 'なし', !set.red)}</fieldset>`,
    spd: () => `<fieldset><legend>対局の速さ<small>(最高速は待ち時間なし)</small></legend>${radio('spd', 0, 'ふつう', !set.fast)}${radio('spd', 1, '速い', set.fast && set.fast !== 2)}${radio('spd', 2, '最高速', set.fast === 2)}</fieldset>`,
    per: () => `<fieldset><legend>CPUの個性</legend>${radio('per', 'guess', '伏せて当てる', set.persona === 'guess')}${radio('per', 'show', '見せる', set.persona === 'show')}${radio('per', 'off', 'なし', set.persona === 'off')}</fieldset>`,
  };
  // 画面に出ている項目だけを保存する
  function saveForm() {
    const v = n => dlg.querySelector(`[name=${n}]:checked`)?.value, on = (n, f) => { const x = v(n); if (x !== undefined) f(x); };
    on('len', x => { set.length = +x; }); on('red', x => { set.red = !!+x; }); on('sty', x => { if (+x !== stayFor()) set.stay = +x; }); on('spd', x => { set.fast = +x; }); on('per', x => { set.persona = x; }); on('nag', x => { set.nag = x; });
    if ($('fxon')) { set.fx = $('fxon').checked; set.bark = $('barkon').checked; set.hide = [...dlg.querySelectorAll('[data-toast]')].filter(x => !x.checked).map(x => x.dataset.toast); }
    if ($('oshi')) { set.oshi = $('oshi').value.trim(); set.se = $('se').checked; set.voice = $('voice').checked; set.vol = +$('vol').value; tuneSound(); }
    Store.saveSettings(set);
  }
  function showPrep(m) {
    const live = g.phase !== 'over' && g.started;
    const text = ['指導を受けながら打ちます。「1手戻る」「1手進む」で、前の打牌へ何度でも行き来でき、別の牌を選べばそこから新しい流れになります。必要な点、手の高めと安め、危険牌と安全牌も見えます。計算どおりに打てるようになった指導から外し、ミスが続いたらその指導だけ戻します。', `${oshi('推しに親っパネを振り込ませた、あの日の自分はもういないか。推しを守れるようになったかを試す対局です。')}<b>盾は3枚。</b>放銃すると1枚、満貫以上なら2枚、親っパネ(18,000点)以上なら1度で全部割れます。盾を残して3位以内なら合格です。指導もやり直しもなく、危険牌は切ったあとで相手が驚きます。終わると、級と打ち手のタイプも出ます。`][m];
    open(`<h2>${MODES.find(x => x[0] === 'm-' + m)[1]}</h2><section class="pg split"><p>${text}</p>${live ? '<p class="note">始めると、途中の対局は終わりになります。</p>' : ''}${FIELD.len()}${FIELD.red()}<div class="col">${FIELD.per()}${FIELD.spd()}</div></section>
      <div class="row"><button class="go" id="new" type="button">卓につく</button><button id="home" type="button">タイトル画面に戻る</button></div>`, showHome);
    $('home').onclick = showHome;
    $('new').onclick = () => { set.exam = m === 1; saveForm(); close(); fresh(true); tick(); };
    $('new').focus({ preventScroll: true });
  }
  // ---- データ: 最初からやり直す、控えをファイルに残す、控えから戻す ----
  const KEEP = ['oshi', 'sound', 'se', 'voice', 'vol', 'mora', 'fast', 'stay', 'fx', 'hide']; // やり直しても残す設定
  const when = s => { const d = new Date(s); return isNaN(d) ? '日時不明' : `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const whatIn = b => { const n = Array.isArray(b.data.records) ? b.data.records.length : 0; return `${when(b.at)}の控え。${n}対局、役${Album.kinds(Album.fix(b.data.album))}種類、対戦相手${Array.isArray(b.data.settings?.mates) ? b.data.settings.mates.length : Unlock.BASE.length}人`; };
  function dataHtml() {
    const b = Store.backup();
    return `<div class="keep opts"><h3>最初からやり直す</h3>${opt('wipe', 'データを消して最初から', '消す前のデータは、控えとしてこのブラウザに残します')}${b ? opt('unwipe', '控えと入れ替える', whatIn(b)) : ''}</div>
      <div class="keep opts"><h3>控えのファイル</h3>${opt('packout', 'ファイルに保存する', '成績、トロフィー、対戦相手、設定。別の端末にも移せます')}${opt('packin', 'ファイルから戻す', 'いまのデータは、控えとして残します')}<input type="file" id="packf" accept=".json,application/json" hidden><p class="note" id="packmsg" role="status">打ちかけの対局は、ファイルに入りません。</p></div>`;
  }
  function bindData(back) {
    const FAIL = 'このブラウザに空きがなく、入れ替えられませんでした。データは元のままです。', b = Store.backup();
    const go = (title, text, yes, data) => {
      open(`<h2>${title}</h2>${text}<p class="note" id="swapmsg" role="status"></p><div class="row"><button class="go" id="swapno" type="button">やめる</button><button id="swapok" type="button" class="taboo">${yes}</button></div>`, back, 'ask');
      $('swapno').onclick = back; $('swapok').onclick = () => { stopTimer(); stopLive(); if (Store.swap(data())) location.reload(); else $('swapmsg').textContent = FAIL; }; $('swapno').focus({ preventScroll: true });
    };
    const lose = b ? '<p>前の控えは、いまのデータで上書きされます。</p>' : '';
    $('wipe').onclick = () => go('最初からやり直しますか？', `<p>成績、役とトロフィー、等級、合格の記録、打ちかけの対局が消え、対戦相手は3人に戻ります。推しの名前、音、速さ、知らせの設定は残ります。</p><p>消したデータは控えに残り、「設定と成績」の「データ」から戻せます。</p>${lose}`, '消して最初から', () => ({ settings: Object.fromEntries(KEEP.filter(k => set[k] !== undefined).map(k => [k, set[k]])) }));
    if ($('unwipe')) $('unwipe').onclick = () => go('控えと入れ替えますか？', `<p>${whatIn(b)}に戻します。いまのデータは、代わりに控えになります。</p>`, '入れ替える', () => b.data);
    $('packout').onclick = () => {
      const d = new Date(), a = document.createElement('a'), url = URL.createObjectURL(new Blob([Store.pack()], { type: 'application/json' }));
      a.href = url; a.download = `oshipane-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); $('packmsg').textContent = `${a.download} を保存します。`;
    };
    $('packin').onclick = () => $('packf').click();
    $('packf').onchange = async e => {
      e.stopPropagation(); const f = e.target.files[0]; if (!f) return; const x = f.size < 2e7 ? Store.parse(await f.text()) : null; e.target.value = '';
      if (!x) { $('packmsg').textContent = 'このファイルは、おしパネの控えとして読めませんでした。'; return; }
      go('ファイルから戻しますか？', `<p>${whatIn(x)}に入れ替えます。いまのデータは控えに残ります。打ちかけの対局は、ここで終わります。</p>${lose}`, '入れ替える', () => x.data);
    };
  }
  async function showMenu(exit) {
    stopTimer();
    const live = !exit, back = exit || (() => { close(); tick(); });
    open(`<h2>${live ? 'メニュー' : '設定と成績'}</h2>
      ${pg('対局', `${FIELD.spd()}<fieldset><legend>演出で止める<small>(数秒。押すとすぐ進みます)</small></legend>${radio('sty', 2, '鳴き・リーチと和了', stayFor() === 2)}${radio('sty', 1, '和了だけ', stayFor() === 1)}${radio('sty', 0, '止めない', !stayFor())}</fieldset><fieldset><legend>「ちょっとまて！」を出す場面</legend>${radio('nag', 'big', '大きなミスだけ', set.nag === 'big')}${radio('nag', 'all', '見直したい打牌すべて', set.nag === 'all')}</fieldset><p><button id="relearn" type="button">指導を最初の全部入りに戻す</button></p><p class="note" id="relearned">いまの指導の段階は、卓の横の「表示」で見られます。</p><fieldset><legend>声</legend><label><input type="checkbox" id="barkon" ${set.bark ? 'checked' : ''}>指導のひとことを声でも言う</label></fieldset>`)}
      ${pg('知らせ', `<fieldset class="toasts"><legend>時間で消える表示<small>(卓を${touch ? 'タップ' : 'クリック'}すると、すぐ消えます)</small></legend>${TOASTS.map(([k, n, t]) => `<label><input type="checkbox" data-toast="${k}" ${off(k) ? '' : 'checked'}><span>${n}${t ? `<small>${t}</small>` : ''}</span></label>`).join('')}<label><input type="checkbox" data-toast="role" ${off('role') ? '' : 'checked'}><span>手牌の下の役目の札<small>頭、面子、待ち、早め、余りなど。詳しい理由は「役目」の欄に出ます</small></span></label><label><input type="checkbox" id="fxon" ${set.fx ? 'checked' : ''}><span>演出<small>「勇者よ！」「ズッポリ！」「剛腕！」や、牌の叩きつけ</small></span></label></fieldset>`)}
      ${pg('音と名前', `<fieldset><legend>音</legend><label><input type="checkbox" id="se" ${set.se ? 'checked' : ''}>効果音</label><label><input type="checkbox" id="voice" ${set.voice ? 'checked' : ''}>声(ポンなど)</label>
        <label class="vol">音量<input type="range" id="vol" min="0" max="1" step="0.05" value="${set.vol}"></label><button id="trysound" type="button">試しに鳴らす</button></fieldset><p class="note" id="soundmsg"></p>
        <fieldset><legend>推しの名前</legend><input type="text" id="oshi" maxlength="16" autocomplete="off" placeholder="例: 登録しなければ「推し」のまま" value="${esc(set.oshi)}" aria-label="推しの名前"></fieldset><p class="note">セリフの「推し」が、この名前に変わります。このブラウザの中だけに保存します。</p>`)}
      ${pg('ルール', `<p>25000点持ち30000点返し。順位点は20-10です。喰いタンあり、後付けあり、同時ロンあり。役満の責任払い(パオ)はありません。</p><p>最終局が終わって全員が30000点未満なら、東風戦は南入、半荘は西入します。延長は最長4局(連荘は別)で、誰かが30000点に届いた局で終わります。0点を下回る人が出たときも終わりです。</p><p>${About.re.title}では「1手戻る」「1手進む」(矢印キーの左右でも)で、その局の中を何度でも行き来できます。ほかの対局の「待った」は、直前に選んだ打牌や鳴きの前に戻ります。「待った」と「引き返す」に使えるポイントは、1対局で合わせて${Purse.LIMIT}ptまで(運命の一局は${Purse.FATE}pt)。余りは持ち越しません。${About.exam}では使えません。</p><p>CPUの判断材料は、自分の手と場に見えている牌だけです。個性は判断のしかたの違いで、牌には手を加えません。山は毎局、偏りなく混ぜています。</p>`)}
      ${pg('点数表', priceHtml(), 'split')}
      ${pg('練習の等級', rankHtml(), 'split')}
      ${pg('成績', await statsHtml(), slim() ? 'one' : 'split')}
      ${pg('リスト', await listHtml())}
      ${pg('データ', dataHtml(), 'split')}
      <div class="row"><button class="go" id="back" type="button">${live ? '対局に戻る' : backTo(exit)}</button>${drill && live ? '<button id="dback" type="button">見直しに戻る</button>' : live && !g.exam && !g.re && !g.dream && !g.joy && g.start && g.acts?.length ? '<button id="redoh" type="button" class="taboo">禁断: この局をやり直す</button>' : ''}${live ? '<button id="home" type="button">タイトル画面に戻る</button>' : ''}</div>`, back);
    drawTrend();
    dlg.onchange = saveForm;
    $('relearn').onclick = () => { set.teach = true; set.lesson = { ...Lesson.fresh(), best: set.lesson.best || 0, seen: true, at: new Date().toISOString() }; for (const k of Lesson.KEYS) set[k] = true; set.hint = 'before'; Store.saveSettings(set); $('relearned').textContent = '全部の指導を出す状態に戻しました。'; };
    $('trysound').onclick = () => {
      if (!set.sound) { set.sound = true; Store.saveSettings(set); tuneSound(); }
      Sound.wake(); setTimeout(() => { Sound.play('call'); const said = Sound.say('ポン！', 1); if ($('soundmsg')) $('soundmsg').textContent = !set.voice || said ? '' : 'このブラウザには日本語の声が入っていないので、声は出ません。画面の文字と効果音だけになります。'; }, 60);
    };
    $('back').onclick = back; bindData(() => showMenu(exit));
    if ($('redoh')) $('redoh').onclick = redoHand; if ($('dback')) $('dback').onclick = endDrill;
    if ($('home')) $('home').onclick = showHome;
  }
  function fresh(started) {
    g = Game.create({ length: set.length, red: set.red, names: NAMES, random });
    g.log = []; g.tally = { best: 0, good: 0, miss: 0 }; g.started = started;
    g.judge = { n: 0, miss: 0, aidN: 0, aidMiss: 0 }; g.all = []; g.obs = [0, 1, 2, 3].map(Judge.newObs); g.book = []; g.times = []; g.guess = {}; g.who = {}; g.persona = set.persona; g.exam = set.exam; g.guard = g.exam ? Guard.start() : undefined; g.ace = false;
    if (set.persona !== 'off') { // 解放した相手から、重ならないように3人選ぶ
      const ps = Coach.PERSONAS.filter(k => set.mates.includes(k)); g.style = {};
      for (let q = 1; q < 4; q++) g.style[q] = ps.splice(Math.floor(random() * ps.length), 1)[0];
    }
    g.story = []; begin(); advice = lastGrade = shout = since = null; news = []; picking = skipWin = peek = choosing = false; sel = hov = null; // 前の対局のおすすめが残ると、別のモードの画面が作れない
    if (started) { saveG(g); talkOya(); }
  }

  (async () => {
    await reviewPast(true).catch(e => console.error(e));
    past = await Store.records(); invite(true);
    let s = await Store.loadGame(); const j = Store.joy(); if (j?.joy) { s = j; atHome = false; } else if (s?.joy) s = null; // 打っている間に画面を読み込み直しただけなら、ごほうび麻雀もそのまま続ける
    try { // 続きから始める。読めない保存データなら、別の名前で残してタイトル画面から始める
      if (s && s.v === 1 && s.started) { g = s; if (!g.loop) retrack(); fit(); if (atHome) { render(); showHome(); firstOpening(); } else tick(); return; }
    } catch (e) { console.error(e); stopTimer(); if (dlg.open) close(); await Store.setAside(); }
    fresh(false); fit(); render(); showHome(); firstOpening();
  })();
}
