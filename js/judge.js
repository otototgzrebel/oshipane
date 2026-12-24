// 終局後の判定: 腕前の級、打ち手のタイプ、繰り返した失敗。AIに渡す棋譜の文章も作る
const Judge = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const { kind, kname } = R;

  // 見直したい打牌の割合で決める。わざと間違える割合を変えたCPUを1,079対局させると、
  // 割合0%で平均+4.9pt、5%で-3.0、10%で-11.1、18%で-21.3、27%で-21.9、37%で-28.9だった(tools/skill.js)
  // 指導役を最強雀士に変えたとき、同じ打ち方の人が同じ級になるように境目を合わせ直した(tools/missrate.js)
  const LEVELS = [[0.045, '三段'], [0.07, '二段'], [0.085, '初段'], [0.11, '1級'], [0.14, '2級'], [0.17, '3級'], [0.195, '4級'], [0.22, '5級'], [0.26, '6級'], [0.3, '7級'], [2, '8級']];
  const level = rate => LEVELS.find(l => rate < l[0])[1];

  // 個性ごとの副露率、リーチ率(自動対局 約5,000局の実測。yaku は対々和も狙っていたころの値で、鳴きの多い打ち手の見本として使う)と、
  // リーチを受けて安全さを選べた場面で、いちばん安全な牌かほぼ同じ牌を切った率(tools/threat.js。11人で計 約116,000打)
  const MEAN = { std: [0.296, 0.261, 0.883], beta: [0.248, 0.212, 0.965], big: [0.032, 0.37, 0.822], fast: [0.445, 0.207, 0.83], yaku: [0.549, 0.164, 0.843], novice: [0.449, 0.248, 0.559] };
  const WILD = 0.8; // 見合う押しを除いた率がこれより低ければ無鉄砲とみる(tools/types.js の実測は、標準0.95、素人0.68)
  const TYPES = {
    std: ['バランス型', '攻めと守りの使い分けが、標準のCPUに近い打ち方です。'],
    beta: ['石橋型', '守りを大事にし、危ないと見れば早めに降ります。放銃は減りますが、和了の機会も逃しがちです。'],
    big: ['門前勝負型', 'ほとんど鳴かず、リーチで高い手を狙います。'],
    fast: ['早あがり型', '鳴いて速さで勝負します。打点が足りているかがカギです。'],
    yaku: ['鳴き仕掛け型', '半分以上の局で鳴いています。役と打点の見通しが立った鳴きかを見直すと伸びます。'],
    novice: ['無鉄砲型', 'リーチを受けたとき、もっと安全な牌があるのに危ない牌を切っています。押すなら、見合う手かどうかを先に考えましょう。'],
  };
  // ---- 門前の手の作り方 ----
  // 局の終わりに、門前でテンパイかあと1手まで来ていた手を見て、付きそうな手役の傾向を数える。和了だけで数えるより、少ない局数で分かる
  const LUCK = /立直|一発|門前清自摸和|ドラ|海底|河底|嶺上|槍槓/, HARD = /三色|一気通貫|一盃口|二盃口|全帯么/;
  const GROUPS = { hei: ys => ys.some(y => y[0] === '平和'), kata: ys => ys.some(y => HARD.test(y[0])), tan: ys => ys.some(y => y[0] === '断么九'), waza: ys => ys.reduce((s, y) => s + y[1], 0) >= 3 };
  function shape(g, p) {
    const P = g.pl[p], won = g.result?.wins?.find(w => w.p === p), out = { hei: 0, kata: 0, tan: 0, waza: 0 }; let all = 0;
    if (G.isOpen(P)) return null;
    const add = (r, n) => { const ys = r.yaku.filter(y => !LUCK.test(y[0])); all += n; for (const k in GROUPS) if (r.yakuman ? k === 'waza' : GROUPS[k](ys)) out[k] += n; };
    if (won) add(won.r, 1);
    else {
      const hand = P.hand.slice(), nm = P.melds.length; if (hand.length % 3 === 2) return null;
      const c = R.count(hand), sh = R.shanten(c, nm); if (sh > 1) return null;
      const seen = c.slice(); for (const Q of g.pl) { for (const d of Q.river) if (!d.called) seen[kind(d.id)]++; for (const m of Q.melds) for (const i of m.tiles) seen[kind(i)]++; }
      const ready = (H, c, w) => { for (const k of R.waits(c, nm)) { const n = Math.max(0, 4 - seen[k]); if (!n) continue; const id = k * 4 + 1, r = G.score(g, p, [...H, id], id, false, { chankan: false, rinshan: false, first: false, last: false, hideUra: true, riichi: 1, ippatsu: false }); if (r) add(r, n * w); } };
      if (sh === 0) ready(hand, c, 1);
      else for (let j = 0; j < 34; j++) {
        const n = Math.max(0, 4 - seen[j]); if (!n || c[j] >= 4) continue; c[j]++;
        if (R.shanten(c, nm) === 0) { let best = null; for (const id of new Map([...hand, j * 4 + 1].map(i => [kind(i), i])).values()) { const k = kind(id); c[k]--; if (R.shanten(c, nm) === 0) { const w = R.waits(c, nm).reduce((s, x) => s + Math.max(0, 4 - seen[x]), 0); if (w && (!best || w > best.w)) best = { w, id, c: c.slice() }; } c[k]++; } if (best) { const H = [...hand, j * 4 + 1]; H.splice(H.indexOf(best.id), 1); ready(H, best.c, n / best.w); } }
        c[j]--;
      }
    }
    if (!all) return null; for (const k in out) out[k] /= all; return out;
  }
  function addShape(o, s) { const t = o.shape ??= { n: 0, hei: 0, kata: 0, tan: 0, waza: 0 }; t.n++; for (const k in s) t[k] += s[k]; }
  const newObs = () => ({ h: 0, call: 0, ri: 0, win: 0, pts: 0, deal: 0, threat: 0, pick: 0, ok: 0, sound: 0, yaku: {} });
  // threat: リーチを受けて切った回数。pick: そのうち、安全さを選ぶ余地があった回数。ok: pick のうち、いちばん安全な牌かほぼ同じ牌を切った回数
  // ほかに安全な牌がなくて危ない牌を切った打牌は、pick に入れない(無鉄砲とはみなさない)
  // sound: pick のうち、危なくても押すのが計算上の最善だった回数。見合う押しなので、これも無鉄砲とはみなさない
  function defend(o, x, best) { o.threat++; if (x.tight) return; o.pick = (o.pick || 0) + 1; o.ok = (o.ok || 0) + (x.ok ? 1 : 0); if (!x.ok && best) o.sound = (o.sound || 0) + 1; }
  const sum = list => list.reduce((a, o) => { for (const k in o) if (k !== 'yaku' && k !== 'shape') a[k] = (a[k] || 0) + o[k]; if (o.shape) { const t = a.shape ??= { n: 0, hei: 0, kata: 0, tan: 0, waza: 0 }; for (const k in t) t[k] += o.shape[k]; } return a; }, newObs());
  // 門前勝負型の中の分け方。[ふつうの割合, 33手ぶん見たときのばらつき](tools/types.js。1局面ごとに、付きそうな手役を待ちの枚数で重みづけした割合)
  const HABIT = { hei: [0.18, 0.064], kata: [0.075, 0.044], tan: [0.17, 0.063], waza: [0.055, 0.04] }, NEED = 10, PICK = 20;
  const CLOSED = {
    hei: ['門前・正統派', '平和とリーチを軸に、両面を残してまっすぐ進む打ち方です。', '平和'],
    kata: ['門前・手役派', '三色や一気通貫、一盃口を組み込んで、門前の打点を上げる打ち方です。形を決めすぎて、受け入れを狭めていないかがカギです。', '三色・一気通貫・一盃口'],
    tan: ['門前・タンヤオ派', '1・9・字牌を早めに払い、タンヤオを絡めて打点と速さを両立させる打ち方です。', 'タンヤオ'],
    waza: ['門前・大技派', '役をいくつも重ねたり染めたりして、一撃の大きさを狙う打ち方です。遠回りした手で押しすぎないかがカギです。', '手役だけで3翻以上'],
  };
  // 偏りがはっきりした手役を選ぶ。はっきりしなければ、リーチ中心の正統派とみる
  function closed(s) {
    if (!s || s.n < NEED) return { key: 'big', name: '門前勝負型', text: `ほとんど鳴かず、リーチで高い手を狙います。${s?.n ? `狙う役の傾向は、門前で進んだ手があと${NEED - s.n}局ぶん集まると出ます。` : ''}` };
    const z = {}; for (const k in HABIT) z[k] = (s[k] / s.n - HABIT[k][0]) / (HABIT[k][1] * Math.sqrt(33 / s.n));
    const k = z.waza >= 1 && z.waza >= z.kata * 0.8 && z.waza >= z.tan ? 'waza' : z.tan >= 1 && z.tan >= z.kata ? 'tan' : z.kata >= 1 ? 'kata' : 'hei', [name, text, what] = CLOSED[k], pc = x => Math.round(x * 100);
    return { key: 'big', sub: k, name, text: `${text}${k === 'hei' && z.hei < 0.5 ? 'ほかの役への目立った偏りはありません。' : `門前で進んだ${s.n}局の手に${what}が付く割合は、約${pc(s[k] / s.n)}%です(ふつうは約${pc(HABIT[k][0])}%)。`}` };
  }
  function type(o) {
    const f = [o.call / o.h, o.ri / o.h, o.pick >= PICK ? o.ok / o.pick : null], sd = [0.12, 0.09, 0.08];
    // 無鉄砲と言うのは、もっと安全な牌があったのに切らなかった打牌が、実際に多いときだけ
    const n = (o.pick || 0) - (o.sound || 0), wild = f[2] !== null && n >= NEED && o.ok / n < WILD;
    const best = Object.keys(MEAN).filter(k => k !== 'novice' || wild).map(k => [k, MEAN[k].reduce((a, m, i) => a + (f[i] === null ? 0 : ((f[i] - m) / sd[i]) ** 2), 0)]).sort((a, b) => a[1] - b[1])[0][0];
    if (best === 'big') return closed(o.shape);
    return { key: best, name: TYPES[best][0], text: TYPES[best][1] };
  }
  const FAULTS = {
    back: ['手を遠ざける打牌', '切る前に、面子・搭子・雀頭に分けて、どこにも属さない牌を探しましょう。'],
    narrow: ['受け入れを狭める打牌', '両面を残し、カンチャンやペンチャンから先に整理しましょう。くっつきやすい3〜7も大切です。'],
    shape: ['最後の待ちが悪くなる打牌', '今の枚数だけでなく、テンパイしたときに両面が残るかまで考えましょう。'],
    yaku: ['役を外す打牌', '枚数だけで選ばず、何の役で和了るかを先に決めましょう。鳴いた手は、役がなければ和了れません。'],
    dora: ['ドラを早く手放す打牌', 'ドラは1枚で点数がほぼ倍になります。使い切れる形を先に探しましょう。'],
    fold: ['降りる場面での危険な打牌', '手が遠いときにリーチを受けたら、現物、スジ、字牌の順に探しましょう。'],
    risk: ['押しながら危険な牌を選ぶ打牌', '同じように手が進むなら、より通りやすい牌から切りましょう。'],
    red: ['赤い5を切る打牌', '同じ5が2枚あるときは、赤くないほうから切りましょう。'],
  };
  // g.all の見直したい打牌を種類ごとに数える
  function faults(list) {
    const n = {};
    for (const l of list) (n[l.type] ??= []).push(l);
    return Object.keys(n).map(k => ({ key: k, name: FAULTS[k][0], tip: FAULTS[k][1], n: n[k].length, ex: n[k][0] })).sort((a, b) => b.n - a.n);
  }
  // ---- 考える時間 ----
  const AWAY = 60; // 1打にこの秒数より長くかかったら、席を外していたとみなして数えない
  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length ? s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 : 0; };
  // list: [秒, 考えどころなら1, 見直したい打牌ならその種類(なければ0)] の並び。速さは級に入れず、ミスとの関係だけを見る
  function pace(list) {
    const on = list.filter(x => x[0] <= AWAY), away = list.length - on.length, n = on.length;
    if (n < 20) return { n, away, few: true };
    const s = on.slice().sort((a, b) => a[0] - b[0]), k = Math.floor(n / 3), quick = s.slice(0, k), slow = s.slice(-k), miss = a => a.filter(x => x[2]).length;
    const h = on.filter(x => x[1]).map(x => x[0]), e = on.filter(x => !x[1]).map(x => x[0]), qm = miss(quick), sm = miss(slow), out = [];
    const top = a => { const c = {}; for (const x of a) if (x[2]) c[x[2]] = (c[x[2]] || 0) + 1; return FAULTS[Object.keys(c).sort((x, y) => c[y] - c[x])[0]]; };
    // 偶然の差を拾わないように、差が標準誤差の2倍を超えたときだけ言う
    const p = (qm + sm) / (2 * k), gap = (qm - sm) / k, se = Math.sqrt(p * (1 - p) * 2 / k) || 1;
    if (gap > 2 * se) out.push({ key: 'rush', name: '即断でミス', text: `速く切った${k}打では${qm}回、時間をかけた${k}打では${sm}回が見直したい打牌でした。多いのは「${top(quick)[0]}」です。切る前に、もう一つの候補と比べるひと呼吸を入れましょう。` });
    else if (gap < -2 * se) out.push({ key: 'stuck', name: '長考してもミス', text: `時間をかけた${k}打では${sm}回、速く切った${k}打では${qm}回が見直したい打牌でした。難しい場面ほど時間はかかるものですが、多いのは「${top(slow)[0]}」です。${top(slow)[1]}` });
    const mh = median(h), me = median(e);
    if (h.length >= 8 && e.length >= 8) {
      if (mh < me * 1.1) out.push({ key: 'flat', name: '考えどころを素通り', text: `攻められた場面やテンパイ間近の迷いどころでも、ふだんと同じ速さ(${mh.toFixed(1)}秒)で切っています。そこだけは立ち止まってみましょう。` });
      else if (mh >= me * 1.4) out.push({ key: 'focus', name: '考えどころで考えている', text: `ふだんは${me.toFixed(1)}秒、迷いどころでは${mh.toFixed(1)}秒。時間の使いどころが合っています。` });
    }
    return { n, away, mid: median(on.map(x => x[0])), hard: mh, easy: me, out };
  }

  // j: {n, miss, aidN, aidMiss}。答えを見ずに打った分だけで決める。足りなければ参考値
  function result(j) {
    const own = j.n >= 20, n = own ? j.n : j.n + j.aidN, m = own ? j.miss : j.miss + j.aidMiss;
    return n ? { rate: m / n, n, m, own, level: level(m / n) } : null;
  }

  // ---- 棋譜の文章 ----
  const S = 'mps';
  const tname = (g, id) => { const k = kind(id); return k >= 27 ? kname(k) : (G.isRed(g, id) ? '赤' : '') + (k % 9 + 1) + S[R.suit(k)]; };
  const hand = (g, list) => { const ids = list.slice().sort((a, b) => a - b); let o = ''; for (let s = 0; s < 3; s++) { const t = ids.filter(i => kind(i) < 27 && R.suit(kind(i)) === s); if (t.length) o += t.map(i => (G.isRed(g, i) ? 'r' : '') + (kind(i) % 9 + 1)).join('') + S[s] + ' '; } return (o + ids.filter(i => kind(i) >= 27).map(i => kname(kind(i))).join('')).trim(); };
  const CALL = { pon: 'ポン', chi: 'チー', minkan: '大明槓', ankan: '暗槓', kakan: '加槓' };
  // 終わった1局を文章にする
  function handText(start, acts, end, names, log) {
    const x = JSON.parse(JSON.stringify(start)), out = [], d = G.dealer(x);
    out.push(`■ ${G.roundName(x)} ${x.honba}本場 供託${x.sticks} 親:${names[d]} 持ち点:${x.scores.map((s, i) => names[i] + s).join(' ')}`);
    out.push(`ドラ表示:${G.indicators(x).map(i => tname(x, i)).join(' ')} 自分の配牌:${hand(x, x.pl[0].hand.filter(i => i !== x.drawn || d !== 0))}`);
    let ev = [];
    acts.forEach(([p, a], i) => {
      const P = x.pl[p];
      if (p === 0 && x.phase === 'discard' && (a.t === 'discard' || a.t === 'riichi')) {
        const l = log.find(l => l.at === i && !l.redo), seen = C.seenBy(x, 0), th = C.threats(x, 0), redo = log.some(l => l.at === i && l.redo);
        const c = R.count(P.hand); c[kind(a.id)]--;
        let line = `${P.river.length + 1}巡 手牌[${hand(x, P.hand)}]${P.melds.length ? ' 副露' + P.melds.map(m => hand(x, m.tiles)).join('/') : ''}${x.drawn !== null ? ' ツモ' + tname(x, x.drawn) : ''} 打${tname(x, a.id)}${a.t === 'riichi' ? ' リーチ' : ''}(${C.shName(R.shanten(c, P.melds.length))}`;
        if (th.length) line += `、放銃率目安${Math.max(...th.map(t => C.rate(x, t.q, kind(a.id), seen).v)).toFixed(1)}%`;
        line += ')';
        if (l?.sec) line += l.sec > AWAY ? ' 思考時間:離席とみて除外' : ` 思考${l.sec.toFixed(1)}秒`;
        if (l) line += l.rank === 'best' ? ' 評価:最善' : ` 評価:${l.rank === 'good' ? '良' : '要検討'} 計算上の最善:打${tname(x, l.best)} ${l.text}`;
        if (redo) line += '(止められて考え直した)';
        if (ev.length) out.push('  ' + ev.join('、')); ev = [];
        out.push(line);
      } else if (a.t === 'discard' || a.t === 'riichi') ev.push(`${names[p]}打${tname(x, a.id)}${a.id === x.drawn ? '(ツモ切り)' : ''}${a.t === 'riichi' ? 'リーチ' : ''}`);
      else if (CALL[a.t]) ev.push(`${names[p]}${CALL[a.t]}${a.use ? '[' + hand(x, a.use) + '+' + tname(x, x.react.id) + ']' : a.k !== undefined ? '[' + tname(x, a.k * 4 + 1) + ']' : ''}`);
      G.act(x, p, a);
    });
    if (ev.length) out.push('  ' + ev.join('、'));
    const r = end;
    out.push('結果: ' + (r.type === 'win' ? r.wins.map(w => `${names[w.p]}が${w.from === null ? 'ツモ' : names[w.from] + 'からロン'} ${w.r.yaku.map(y => y[0]).join('・')} ${w.r.limit || w.r.han + '翻' + w.r.fu + '符'} ${w.r.total}点 手牌[${hand(x, w.hand)}] 和了牌${tname(x, w.id)}`).join(' / ') : r.reason) + ` 増減:${r.delta.map((v, i) => names[i] + (v > 0 ? '+' : '') + v).join(' ')}`);
    return out.join('\n');
  }
  function paceLine(list) {
    const t = pace(list);
    return t.few ? `思考時間: 計測できた打牌が${t.n}打だけなので集計なし` : `思考時間(打牌ごとの中央値): 全体${t.mid.toFixed(1)}秒、攻められた場面やテンパイ間近の迷いどころ${t.hard.toFixed(1)}秒、それ以外${t.easy.toFixed(1)}秒${t.away ? `。離席とみて除いた打牌${t.away}打` : ''}`;
  }
  function prompt(g, names) {
    const o = g.obs[0], j = result(g.judge), pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '-', f = faults(g.all);
    return `あなたは麻雀の指導者です。下の棋譜は、4人打ちリーチ麻雀(${g.length === 4 ? '東風戦' : '半荘'}、25000点持ち30000点返し、赤ドラ${g.red ? 'あり' : 'なし'}、喰いタンあり${g.ext ? `、最終局で全員が30000点未満なら${G.extName(g)}し、誰かが30000点に届いた局で終局` : ''})で、「あなた」と書かれた人が打った1対局です。この人の打ち方を判定してください。

守ってほしいこと
- シャンテン数、放銃率の目安、「計算上の最善」は、対局ソフトが計算した値です。計算し直さず、そのまま使ってください。
- 「計算上の最善」は受け入れ枚数、打点、放銃率から出した目安で、絶対の正解ではありません。別の考え方が成り立つなら、そう書いてください。
- 「思考○秒」は、自分の番が来てから切るまでの時間です。速さそのものは評価せず、即断でのミス、長考してのミス、迷うべき場面で迷えているかを見るために使ってください。
- 棋譜に書かれていないことは推測だと明記してください。
${g.redone ? '- 「やり直し」「選び直し」と書かれた局は、配牌や山の一部を知ったうえで打ち直したものです。腕前の評価には使わないでください。\n' : ''}- 和了や放銃の結果ではなく、その時点で見えていた情報での判断を評価してください。

答えてほしいこと
1. 打ち手のタイプ(一言の名前と、根拠になる場面を2つ以上。局と巡目を示す)
2. 繰り返している失敗を多い順に最大3つ(それぞれ局と巡目、なぜ損か、次からどう考えるか)
3. よかった判断を1つか2つ
4. 腕前の級(8級〜1級、初段〜三段)と理由。1対局だけなら暫定とする
5. 次の対局で意識することを1つだけ

牌の表記: 数字+m=萬子、p=筒子、s=索子、r5=赤5、字牌は漢字。

【集計】
順位 ${G.ranking(g).indexOf(0) + 1}位、最終持ち点 ${g.scores[0]}、${o.h}局、和了率${pc(o.win, o.h)}、放銃率${pc(o.deal, o.h)}、副露率${pc(o.call, o.h)}、リーチ率${pc(o.ri, o.h)}、リーチを受けて安全な牌を選べた場面で、いちばん安全な牌かほぼ同じ牌を切った割合${pc(o.ok || 0, o.pick || 0)}
${j ? g.exam ? `ソフトの判定: ${j.level}(指導なしの対局。見直したい打牌 ${j.m}/${j.n}打)` : `見直したい打牌 ${j.m}/${j.n}打(指導の表示がある練習の対局なので、腕前の級は参考程度に)` : ''}
見直したい打牌の内訳: ${f.map(x => x.name + x.n + '回').join('、') || 'なし'}
${paceLine(g.times || [])}

【棋譜】
${g.book.join('\n\n')}`;
  }
  return { defend, pace, AWAY, shape, addShape, closed, newObs, sum, type, faults, result, level, handText, prompt, TYPES, MEAN };
})();
if (typeof module !== 'undefined') module.exports = Judge;
