// 手牌の役目: 目指す完成形(edge.js の plan)に照らして、1枚ごとに「頭」「面子」「待ち」「余り」のどれかと、その理由を出す。
// 指導だけに使う。おすすめの一打は変えない
const Role = (() => {
  const R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const C = typeof Coach !== 'undefined' ? Coach : require('./coach.js');
  const T = typeof Route !== 'undefined' ? Route : require('./route.js');
  const { kind, count, suit, isYao, kname } = R;
  const SUIT = '萬筒索';

  // 完成形を、頭と面子に分ける。分け方がいくつもあれば、手の中の牌だけでできる面子が多く、狙いの順子を含むものを選ぶ
  function split(tiles, have, runs, want) {
    const c = count(tiles), h = count(have); let best = null;
    const walk = (k, sets, head) => {
      while (k < 34 && !c[k]) k++;
      if (k === 34) {
        if (!head) return;
        const left = h.slice(); let v = 0; // 手にある牌を、そろう組から順に当てる
        const need = s => s.ks.filter(x => { if (left[x] > 0) { left[x]--; return false; } return true; }).length;
        const all = [...sets, head].map(s => ({ ...s, miss: s.ks.filter((x, i) => h[x] <= s.ks.slice(0, i).filter(y => y === x).length).length })).sort((a, b) => a.miss - b.miss || (a.t === 'head') - (b.t === 'head'));
        for (const s of all) { const m = need(s); v += [6, 2.5, 0.5, 0][m] + (runs.includes(s.t === 'run' ? s.ks[0] : -1) ? 3 : 0) + (s.t === 'tri' && s.ks[0] === want ? 3 : 0); }
        if (!best || v > best.v) best = { v, sets: all };
        return;
      }
      if (c[k] >= 3) { c[k] -= 3; walk(k, [...sets, { t: 'tri', ks: [k, k, k] }], head); c[k] += 3; }
      if (k < 27 && k % 9 < 7 && c[k + 1] && c[k + 2]) { c[k]--; c[k + 1]--; c[k + 2]--; walk(k, [...sets, { t: 'run', ks: [k, k + 1, k + 2] }], head); c[k]++; c[k + 1]++; c[k + 2]++; }
      if (!head && c[k] >= 2) { c[k] -= 2; walk(k, sets, { t: 'head', ks: [k, k] }); c[k] += 2; }
    };
    walk(0, [], null); return best && best.sets;
  }

  // 組の残りが1枚のとき、それを埋める牌。順子は、持っている2枚に付く牌を両側とも見る
  function fills(s, own) {
    if (s.t !== 'run') return [s.ks[0]];
    const [a, b] = own.map(kind).sort((x, y) => x - y); if (b === undefined) return s.ks.filter(k => k !== a);
    return b - a === 2 ? [a + 1] : [a - 1, b + 1].filter(k => k >= 0 && k < 27 && suit(k) === suit(a));
  }

  // g の自分の手牌について、役目を返す。{ of: Map(id → {tag, key, text}), groups: [{key, tag, ids, title, text}] }。出せなければ null
  // cut: 切る牌、plan: 目指す形、aim: 狙いの役、risk: 放銃率を返す関数(攻められていないときは by が空)、uke: テンパイのときの待ちの牌
  function read(g, { cut, plan, aim, risk, uke }) {
    const P = g.pl[0], nm = P.melds.length, ids = P.hand.filter(i => i !== cut), shape = plan ? count(plan.tiles) : [];
    // 目指す形が七対子や国士無双なら、狙いの役がほかでも、その形として読む
    const special = shape.filter(n => n === 2).length === 7 && !split(plan.tiles, ids, [], -1) ? 'chiitoi' : plan && !nm && shape.every((n, k) => !n || isYao(k)) && shape.filter(Boolean).length === 13 ? 'kokushi' : '';
    if (special && aim?.key !== special) aim = { key: special }; else if (!special && ['chiitoi', 'kokushi'].includes(aim?.key)) aim = null;
    const def = aim && T.defs(g, 0, P.melds).find(d => d.key === aim.key), use = def?.use || null, key = aim?.key || '';
    const seen = C.seenBy(g, 0), left = k => Math.max(0, 4 - seen[k]), doras = G.indicators(g).map(i => R.doraOf(kind(i))), rich = i => G.isRed(g, i) || doras.includes(kind(i));
    const yh = k => k >= 27 && ((k === 27 + G.seatWind(g, 0)) || (k === 27 + G.roundWind(g)) || k >= 31), dye = /^(hon|chin)(\d)/.exec(key), names = ks => ks.map(kname).join('・');
    const san = /^san(\d)/.exec(key), itsu = /^itsu(\d)/.exec(key), runs = san ? [+san[1], +san[1] + 9, +san[1] + 18] : itsu ? [+itsu[1] * 9, +itsu[1] * 9 + 3, +itsu[1] * 9 + 6] : [];
    const groups = [], put = (key, tag, l, title, text) => l.length && groups.push({ key, tag, ids: l, title, text }), rest = ids.slice(), take = k => { const i = rest.findIndex(x => kind(x) === k); return i < 0 ? null : rest.splice(i, 1)[0]; };
    const wait = ks => { const l = ks.filter(k => left(k)), n = l.reduce((s, k) => s + left(k), 0); return l.length ? [`${names(l)}を待つ`, n] : ['もう引ける牌がない', 0]; };
    // その組が、狙いの役のどこを受け持つか
    const duty = s => { const k = s.ks[0];
      if (s.t === 'run' && runs.includes(k)) return san ? '三色の一角。' : '一気通貫の一部。';
      if (s.t === 'tri' && yh(k)) return `役牌の${kname(k)}で1翻。`;
      if (s.t === 'tri' && key === 'toitoi') return 'トイトイの刻子。';
      if (s.t === 'tri' && key === 'suanko') return '四暗刻の1組。';
      if (dye) return k >= 27 ? key.startsWith('hon') ? '字牌は染め手でも使える。' : '' : '染める色。';
      return key === 'tanyao' ? 'タンヤオに使える牌。' : ''; };
    const pairs = key === 'chiitoi' || key === 'kokushi', form = pairs || !plan ? null : split(plan.tiles, ids, runs, key.startsWith('yaku') ? +key.slice(4) : -1);
    if (!pairs && !form) return { of: new Map(), groups: [] };
    if (key === 'kokushi') { const once = new Set(); for (const i of ids) if (isYao(kind(i))) { const k = kind(i), dup = once.has(k); once.add(k); const j = take(k); put(dup ? 'head' : 'set', dup ? '頭' : '役', [j], dup ? '頭' : '国士無双の1枚', dup ? '国士無双の頭になる。' : 'どれも1枚ずつ要る。切らない。'); } }
    else if (key === 'chiitoi') { const c = count(ids); for (let k = 0; k < 34; k++) if (c[k] >= 2) put('set', '対子', [take(k), take(k)], '対子', '七対子の1組。もう完成しているので崩さない。');
      for (const i of rest.slice()) if (plan?.need.some(n => kind(n) === kind(i))) put('wait', '待ち', [take(kind(i))], '重なるのを待つ', `もう1枚の${kname(kind(i))}で対子になる(残り${left(kind(i))}枚)。`); }
    else for (const s of form || []) {
      const own = s.ks.map(take).filter(i => i !== null), miss = s.ks.length - own.length, d = duty(s), k = s.ks[0]; if (!own.length) continue;
      if (s.t === 'head') {
        if (!miss) put('head', '頭', own, '頭(雀頭)', `和了の形に1組だけ要る対子。これが頭なので崩さない。${d && dye ? d : ''}`);
        else { const n = left(k); put('wait', '待ち', own, '頭になるのを待つ', `もう1枚の${kname(k)}で頭ができる(残り${n}枚)。${d && dye ? d : ''}`); }
      } else if (!miss) put('set', '面子', own, s.t === 'run' ? '順子が完成' : '刻子が完成', `${d}もうできているので崩さない。`);
      else if (miss === 1) { const w = fills(s, own), l = w.filter(x => !use || use(x)), only = runs.includes(k) && s.t === 'run' ? s.ks.filter(x => !own.some(i => kind(i) === x)) : uke && s.ks.length ? w.filter(x => uke.includes(x)) : l, [a, n] = wait(only.length ? only : w);
        put('wait', '待ち', own, s.t === 'tri' ? '対子。3枚目を待つ' : `${a}`, `${d}${s.t === 'tri' ? `頭ではなく刻子にする対子。${a}(残り${n}枚)。${uke ? '' : yh(k) || (key && !['riichi', 'suanko', 'pinfu', 'iipeiko'].includes(key)) ? 'ポンでも進む。' : 'ポンもできるが、するとリーチできなくなる。'}` : `あと1枚で順子になる(残り${n}枚)。`}`); }
      else put('seed', '種', own, 'これから育てる', `${d}まだ1枚だけ。そばの牌が来たら面子の種になる。${rich(own[0]) ? '' : 'もっと良い牌が来たら入れ替える。'}`);
    }
    // 形に入らない牌。対子なら「頭には足りている」、染めの外、孤立など、いらない理由を言う
    const c = count(P.hand), why = i => { const k = kind(i), near = k < 27 && [-2, -1, 1, 2].some(d => k + d >= 0 && k + d < 27 && suit(k) === suit(k + d) && c[k + d]);
      if (dye && use && !use(k)) return `${SUIT[+dye[2]]}子に染めるので、もういらない色。`;
      if (key === 'tanyao' && isYao(k)) return 'タンヤオに1・9・字牌は使えない。';
      if (use && !use(k)) return '狙いの役に使えない。';
      if (c[k] === 2) return groups.some(x => x.key === 'head') ? '対子だが、頭はほかにある。ここでは邪魔。' : '対子だが、目指す形には入らない。';
      if (c[k] >= 3) return '3枚あるが、目指す形では使いきれない。';
      return near ? 'そばに牌はあるが、面子の数は足りている。余りの1枚。' : '孤立していて、形にも役にも絡まない。'; };
    const doraNote = i => rich(i) ? 'ドラだが、形に入らない。' : '';
    // いつ手放すか。攻められていれば安全度で、そうでなければ、あとで危なくなる牌を先に
    const tense = risk && ids.some(i => risk(kind(i)).v >= 3); // まだ、どの牌も当たりそうにないうちは、守りの話をしない
    const when = i => { const k = kind(i), r = tense && risk(k); if (r) return r.v < 1 ? ['keep', '守り', '安全な牌なので、降りるときのために残しておく。'] : r.v >= 5 ? ['late', '余り', `いま切ると約${r.v.toFixed(0)}%で当たる。切る時を選ぶ。`] : ['late', '余り', '次に手が進んだら切る。'];
      const hot = k >= 27 ? (k >= 31 || k === 27 + G.roundWind(g)) && left(k) >= 2 : k % 9 >= 2 && k % 9 <= 6; // 三元牌と場風は、だれにとっても役になる
      return hot ? ['soon', '早め', k >= 27 ? 'だれかが重ねるとポンされる。早めに処分する。' : '真ん中の牌は、あとになるほど当たりやすい。早めに処分する。'] : ['late', '余り', '急がなくてよい。次に手が進んだら切る。']; };
    if (cut !== null && cut !== undefined) put('cut', '切る', [cut], 'いま切る', doraNote(cut) + why(cut));
    for (const i of rest) { const [key, tag, text] = when(i); const same = groups.find(x => x.key === key && kind(x.ids[0]) === kind(i)); if (same) same.ids.push(i); else put(key, tag, [i], { keep: '安全牌として残す', soon: '早めに処分', late: '余り' }[key], doraNote(i) + why(i) + text); }
    for (const x of groups) if (['head', 'set', 'wait', 'seed'].includes(x.key) && x.ids.some(rich)) x.text += 'ドラなので打点にもなる。';
    const of = new Map(); for (const x of groups) for (const i of x.ids) of.set(i, x);
    return { of, groups };
  }
  return { read, split };
})();
if (typeof module !== 'undefined') module.exports = Role;
