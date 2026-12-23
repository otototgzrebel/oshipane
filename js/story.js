// 対局の出来事。局が終わるたびに記録し、Xの投稿文に使う「ひとこと」を、いちばん印象的な出来事から選ぶ
// 文章に入れる役名、点数、枚数、回数は、すべてここで記録した棋譜の値。起きていないことは候補に出さない
const Story = (() => {
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const RANK = { 満貫: 1, 跳満: 2, 倍満: 3, 三倍満: 4, 数え役満: 5 };
  const big = r => !r.limit ? 0 : RANK[r.limit] || 6; // 6 は役満(2倍以上も)
  const sum = a => a.reduce((s, n) => s + n, 0), pt = n => Math.abs(n).toLocaleString('ja-JP');
  const place = (g, scores) => G.ranking({ first: g.first, scores }).indexOf(0) + 1;
  const RARE = ['嶺上開花', '海底摸月', '河底撈魚', 'ダブル立直', '二盃口', '清一色', '純全帯么九', '三暗刻', '三色同刻', '三槓子', '小三元', '混老頭'];

  // 終わった局 g から、あなたに関わる出来事だけを抜き出す
  function note(g) {
    const r = g.result, d = G.dealer(g), mine = r.wins?.find(w => w.p === 0), hit = (r.wins || []).filter(w => w.from === 0);
    const n = name => sum(mine.r.yaku.filter(y => y[0] === name).map(y => y[1]));
    return {
      key: `${g.hand}.${g.honba}`, name: G.roundName(g), extra: G.extra(g), last: !!r.over, before: r.before[0], after: g.scores[0], from: place(g, r.before), to: place(g, g.scores),
      win: mine ? { total: mine.r.total, limit: mine.r.limit || '', big: big(mine.r), yaku: mine.r.yaku.map(y => y[0]), yakuman: !!mine.r.yakuman, dora: n('ドラ') + n('赤ドラ') + n('裏ドラ'), ura: n('裏ドラ'), tsumo: mine.from === null, dealer: d === 0, hand: mine.hand, melds: mine.melds.map(m => m.tiles), id: mine.id } : null,
      deal: hit.length ? { paid: -r.delta[0], tight: !!g.tight, n: hit.length, worst: hit.map(w => ({ total: w.r.total, limit: w.r.limit || '', big: big(w.r), dealer: w.p === d, yaku: w.r.yakuman ? w.r.yaku.map(y => y[0]) : [] })).sort((a, b) => b.big - a.big || b.total - a.total)[0] } : null,
    };
  }
  // 同じ局を打ち直したら、新しい結果に置き換える
  const add = (story, g) => { const x = note(g); return [...story.filter(s => s.key !== x.key), x]; };

  // d: {story, rank, score, scores, length, redone, level, up, purse, loops, re, fate:{title, want, loops}, oshi}
  // 出来事を、珍しい順に返す。lines は投稿の本文、fact は2つ目として添えるときの短い事実
  function events(d) {
    const st = d.story || [], who = d.oshi || '推し', out = [];
    const ev = (key, w, lines, fact = '', win = null) => out.push({ key, w, lines, fact, win });
    if (d.fate) {
      const n = d.fate.loops;
      if (n) ev('fate', 90, [`${n}回引き返して、${who}の運命を変えた。`, `${n}回しくじった。${n + 1}回目で、${who}を救った。`, `あの一打を選び直すまで、${n}回かかった。`, `${n + 1}周目の卓で、やっと正解にたどり着いた。`, `代償は払った。${n}回ぶん。${who}は無事だ。`]);
      else ev('fate0', 95, [`一度も引き返さずに、${who}の運命を変えた。`, `引き返すまでもなかった。${who}、見てたか。`, `一発で突破。運命のほうが折れた。`, `やり直しなし。読みだけで切り抜けた。`]);
      return out;
    }
    const wins = st.filter(s => s.win), deals = st.filter(s => s.deal), full = st.length > 0, first = d.rank === 1, last4 = d.rank === 4;
    const lead = d.scores ? Math.abs(d.score - [...d.scores].sort((a, b) => b - a)[first ? 1 : d.rank - 2]) : null;

    // ---- 良い出来事 ----
    const best = wins.slice().sort((a, b) => b.win.big - a.win.big || b.win.total - a.win.total)[0];
    if (best) {
      const w = best.win, how = w.tsumo ? 'ツモ' : 'ロン', at = best.name, y = w.yaku.join('と'), v = `${pt(w.total)}点`;
      if (w.yakuman) {
        if (last4) ev('ykm4', 110, [`${y}を和了って、なぜか4着。`, `${y}、${v}。それでも最下位。麻雀って何だ。`, `役満の${y}を和了った日に、${who}を最下位に沈めた。`], '', best);
        ev('ykm', 105, [`${at}、${y}。${v}。手が震えた。`, `${y}を和了った。${who}、見てるか。`, `役満、${y}。${v}。今日はもう寝られない。`, `${at}に${y}を${how}。一生ぶんの運を使った。`, `${who}に捧げる${y}、${v}。`], `${at}に${y}(${v})。`, best);
      } else if (w.big === 5) ev('kazoe', 98, [`${at}、数え役満。${v}。役を数える指が足りない。`, `数え役満、${v}。積み上げたら役満になった。`, `数え役満を${how}。${who}、数えてくれ。`], `${at}に数え役満${v}。`, best);
      else if (w.big === 4) ev('sanbai', 92, [`${at}に${w.limit}、${v}。役満まであと少しだった。`, `${w.limit}、${v}。点棒が重い。`, `${w.limit}を${how}。${who}の点箱が満杯です。`], `${at}に${w.limit}${v}。`, best);
      else if (w.big === 3) ev('bai', 78, [`${at}に倍満、${v}。${who}に見せたかった。`, `倍満${v}を${how}。押す理由は、手の中にあった。`, `${v}の倍満。これが${who}への貢ぎ物。`, `倍満を和了った。今日の自分を額に入れたい。`], `${at}に倍満${v}。`, best);
      else if (w.big === 2) ev('hane', 60, [`${at}に跳満、${v}。パネるのは、こっちだ。`, ...(deals.length ? [] : [`跳満${v}を${how}。振り込まずに、和了る側。`]), `今日の${w.dealer ? '親っパネ' : '跳満'}は、${who}の味方。${v}。`, `${v}の跳満。牌理は裏切らなかった。`], `${at}に跳満${v}。`, best);
      else if (w.big === 1) ev('man', 35, [`${at}の満貫${v}が効いた。`, `満貫${v}を${how}。地味に見えて、これが強い。`, `いちばんの和了は満貫、${v}。次は跳ねる。`], '', best);
      if (last4 && w.big >= 2 && !w.yakuman) ev('big4', 88, [`${w.limit}を和了って、なぜか4着。`, `${at}の${w.limit}${v}が、最後には跡形もない。`, `${w.limit}を和了った。最下位だった。そういう日。`, `上げて落とす。${w.limit}からの4着。`], '', best);
    }
    const dora = wins.filter(s => !s.win.yakuman).sort((a, b) => b.win.dora - a.win.dora)[0];
    if (dora?.win.dora >= 4) { const n = dora.win.dora, v = `${pt(dora.win.total)}点`; ev('dora', n >= 6 ? 90 : n === 5 ? 76 : 58, [`ドラ${n}。もはや役はおまけ。${v}。`, `ドラが${n}枚乗った。${who}の加護を感じる。`, `${dora.name}、ドラ${n}で${v}。引きだけは本物。`, `ドラ${n}枚。日ごろの行いです。`], `ドラ${n}の和了が${v}。`, dora); }
    const ura = wins.filter(s => !s.win.yakuman).sort((a, b) => b.win.ura - a.win.ura)[0];
    if (ura?.win.ura >= 2) ev('ura', ura.win.ura >= 3 ? 82 : 56, [`裏ドラ${ura.win.ura}枚。めくる手が震えた。`, `リーチは正義。裏ドラが${ura.win.ura}枚乗った。`, `裏ドラ${ura.win.ura}。${who}がめくってくれたと思っている。`], `裏ドラが${ura.win.ura}枚。`, ura);
    const rare = wins.filter(s => !s.win.yakuman).map(s => [s, RARE.find(n => s.win.yaku.includes(n))]).find(x => x[1]);
    if (rare) ev('rare', 54, [`${rare[0].name}、${rare[1]}。めったに出ないやつ。`, `${rare[1]}を和了った。${who}に自慢したい。`, `今日の収穫は${rare[1]}。`], `${rare[1]}も和了った。`, rare[0]);
    const ippatsu = wins.find(s => s.win.yaku.includes('一発'));
    if (ippatsu) ev('ippatsu', 42, [`${ippatsu.name}、リーチ一発${ippatsu.win.tsumo ? 'ツモ' : ''}。${who}の顔が浮かんだ。`, `一発で和了。リーチの声が裏返った。`, `一発。考えるより先に和了っていた。`], '', ippatsu);
    // 最後の局の和了で、下から1位になった
    const end = st.at(-1);
    if (first && end?.last && end.win && end.from > 1) ev('turn', 86, [`${end.name}、${end.from}位から逆転トップ。${end.win.total >= 1000 ? pt(end.win.total) + '点。' : ''}`, `最後の局まで泣くな。${who}も、牌も。`, `最後の和了で、${end.from}位から1位へ。`, `${end.from}位で迎えた最終局。立ち上がったときは1位だった。`, `逆転トップ。${who}を信じてよかった。`], '最後の局で逆転。', end);
    const low = st.reduce((m, s) => Math.min(m, s.after), 25000), high = st.reduce((m, s) => Math.max(m, s.after), 25000);
    if (first && low <= 15000) ev('climb', 74, [`${pt(low)}点まで沈んで、1位で帰ってきた。`, `一時は${pt(low)}点。諦めなくてよかった。`, `${pt(low)}点からのトップ。${who}は底から支えるもの。`], `一時は${pt(low)}点。`);
    let run = 0, most = 0; for (const s of st) { run = s.win?.dealer ? run + 1 : 0; most = Math.max(most, run); }
    if (most >= 3) ev('oya', 64, [`親で${most}連続和了。席を立ちたくなかった。`, `${most}回続けて親で和了。サイコロがすり減る。`, `親番が終わらない。${most}連続和了。`], `親で${most}連続和了。`);
    if (wins.length >= 5) ev('many', 48, [`${wins.length}回和了った。もう${who}しか勝たん。`, `和了${wins.length}回。手を止める理由がなかった。`], `和了は${wins.length}回。`);
    if (full && !deals.length && !d.redone) ev('safe', first ? 62 : 50, [`放銃ゼロ。${who}は無傷です。`, `一度も振り込まなかった。${who}に傷ひとつ付けていない。`, `放銃なしで${d.rank}着。守るのも愛。`, `危ない牌は、最後まで手の中に置いた。放銃ゼロ。`], '放銃はゼロ。');
    if (first && lead >= 20000) ev('far', 52, [`2位に${pt(lead)}点差。影も踏ませない。`, `${pt(lead)}点差のトップ。${who}がまぶしい。`, `独走。2位は${pt(lead)}点うしろ。`]);
    const tie = lead === 0, close = lead > 0 && lead <= 1500; // 同点は起家に近いほうが上
    if (first && tie) ev('tie', 58, ['同点のトップ。席順に救われた。', `2位と同点。それでも1着は1着。${who}、やったぞ。`]);
    if (last4 && tie) ev('tie4', 53, ['3位と同点の4着。席順に泣いた。', `同点なのに最下位。${who}に説明がつかない。`]);
    if (d.rank === 2 && lead === 0) ev('tie2', 53, ['トップと同点の2着。席順だけが足りなかった。', `同点の2着。${who}は実質1位、と言い張りたい。`]);
    if (first && close) ev('near', 58, [`2位と${pt(lead)}点差。心臓に悪いトップ。`, `${pt(lead)}点差で逃げきった。寿命が縮んだ。`, `勝因は${pt(lead)}点。それで十分。`]);
    if (d.up) ev('up', 89, [`${d.up}に上がった。もうザコとは呼ばせない。`, `昇級、${d.up}。${who}に報告します。`, `${d.up}。牌理は努力を見ていた。`]);
    if (d.loops && first) ev('re', 57, [`${d.loops}回引き返して、トップを獲りにいった。`, `${d.loops}回ぶんの代償で買った1位。`, `あの一打を${d.loops}回選び直した。悔いはない。`]);

    // ---- 悪い出来事 ----
    const worst = deals.slice().sort((a, b) => b.deal.worst.big - a.deal.worst.big || b.deal.worst.total - a.deal.worst.total)[0];
    if (worst) {
      const w = worst.deal.worst, v = `${pt(w.total)}点`, y = w.yaku.join('と');
      if (y) ev('dykm', 100, [`${worst.name}、${y}に振り込んだ。${v}。`, `${y}に放銃。${who}に合わせる顔がない。`, `人生で${y}に刺さる日が来るとは。${v}。`, `${v}の${y}。最前列で見ました。払ったのは自分です。`], `${y}に放銃。`);
      else if (w.big >= 3) ev('dbai', 84, [`${w.limit}${v}に放銃。${who}、逃げてくれ。`, `${worst.name}、${w.limit}に振り込んだ。${v}。音が消えた。`, `あの牌だけは切るなと、${who}も言っていた気がする。${v}。`], `${w.limit}${v}に放銃。`);
      else if (w.dealer && w.big === 2) ev('oyappane', 80, [`${who}に親っパネを振り込ませました。猛省中。`, `言ったそばから親っパネ。${v}。`, `親っパネ${v}に放銃。題名に謝りたい。`, `親っパネだけは避けるゲームで、親っパネに振り込んだ。`], `親っパネ${v}に放銃。`);
      else if (w.big === 2) ev('dhane', 55, [`跳満${v}に放銃。親じゃないだけ、まだましか。`, `${worst.name}の放銃${v}が、いまも刺さっている。`, `跳満に振り込んだ。${who}の視線が痛い。`], `跳満${v}に放銃。`);
    }
    const paid = sum(deals.map(s => s.deal.paid)), dn = deals.length;
    if (dn >= 4 || (dn >= 3 && paid >= 15000)) ev('deals', dn >= 5 ? 83 : 77, [`${dn}回振り込んで、計${pt(paid)}点。もはや配布。`, `放銃${dn}回、${pt(paid)}点。点棒の配達員でした。`, ...(deals.some(s => s.deal.tight) ? [`${dn}回放銃、計${pt(paid)}点。安全な牌が、手の中にない日だった。`] : [`${dn}回放銃。危ない牌がわからないのではない。止まれないのだ。`, `全ツッパ、${dn}回の放銃。${who}に土下座してくる。`, `計${pt(paid)}点を放銃。押し引きの「引き」を探しています。`])], `放銃${dn}回で計${pt(paid)}点。`);
    if (d.score < 0) ev('minus', 87, [`点箱も、${who}の笑顔も空っぽ。`, `${pt(d.score)}点の借金を背負って帰ります。`, `持ち点がマイナス。${who}のグッズを売る前に、牌理を学ぶ。`, `飛んだ。鳥のように。`], 'しかもハコ下。');
    if (full && !wins.length) ev('yakitori', d.rank > 2 ? 75 : 66, [`焼き鳥。${who}の前でこんがり焼けました。`, `${st.length}局打って、和了ゼロ。いい焼き色です。`, `一度も和了れず${d.rank}着。塩でお願いします。`, `和了ゼロ。${who}に串を持たせてしまった。`, `焼き鳥になった。次は鳴いてでも飛び立つ。`], `和了ゼロの焼き鳥。`);
    if (last4 && high >= 40000) ev('fall', 82, [`一時は${pt(high)}点。最後は4着。`, `${pt(high)}点からの転落。${who}、見なかったことにして。`, `${pt(high)}点あったんです。本当なんです。`], `一時は${pt(high)}点。`);
    if (last4 && close) ev('near4', 53, [`3位と${pt(lead)}点差の4着。その${pt(lead)}点が遠い。`, `あと${pt(lead)}点あれば、${who}は最下位じゃなかった。`]);
    if (d.rank === 2 && close) ev('near2', 53, [`トップまで${pt(lead)}点。眠れない夜になる。`, `${pt(lead)}点差の2着。リーチ棒が憎い。`]);
    if (d.purse !== undefined && d.purse < 55) ev('purse', 59, ['「ちょっとまって！」が多すぎる人生。', '待ったを使い切った。人生にはもう残っていない。', '引き返すポイント、完売しました。'], '待ったは使い切り。');
    if (st.some(s => s.extra)) ev('extra', 40, [`${d.length === 4 ? '南入' : '西入'}までもつれた。全員しぶとい。`, `延長戦の末に${d.rank}着。長い夜だった。`]);

    // ---- 順位だけで言えること ----
    ev('rank', 10, {
      1: ['勝つ理由は、牌理にある。', `${who}、本日センター。`, '全ツッパしなくても、トップは取れる。', `1着。${who}に、いちばんいい席を。`, '押すべき牌を押した。それだけ。', `${who}を勝たせた日は、飯がうまい。`, 'トップ。もうザコ雀士とは呼ばせない。', '引く勇気が、今日の1着を連れてきた。', `今夜は${who}の祝勝会。`],
      2: [`2着。${who}の背中は見えている。`, `負けてない。${who}は沈んでいない。`, '2着。トップの影は踏んだ。', '連対。胸を張って帰る。', `あと一歩。${who}と一緒に歩いていく。`, '勝ちきれないけど、崩れない。'],
      3: [`3着。${who}は、まだ沈んでいない。`, '3着。最下位を避けたのも実力のうち。', '耐えた。耐えただけだった。', `表彰台です。${who}、ここは表彰台です。`, '3着。牌理の復習から始めます。'],
      4: [`また${who}を最下位に沈めた。次こそ雪辱を果たす。`, `${who}に合わせる顔がない。`, '次の配牌で謝ります。', `最下位。${who}は悪くない。全部、自分の切った牌だ。`, '4着。ここから上しかない。', `${who}、すまない。もう一局だけ。`, '最下位の景色は覚えた。もう来ない。'],
    }[d.rank]);
    return out.sort((a, b) => b.w - a.w);
  }

  // 投稿の候補を、出す順に並べる。1周目は出来事ごとに1つ、2周目からは同じ出来事の別の言い方
  // recent: 最近出したひとことの番号。まだ出していないものを先にし、全部出したら古い順
  function choices(d, recent = [], random = Math.random) {
    // ひとことを全部出してしまった出来事は、本当に珍しいもの(70以上)でなければ後ろへ回す
    const fresh = e => e.w >= 70 || e.lines.some((_, i) => !recent.includes(e.key + i)), all = events(d);
    const es = [...all.filter(fresh), ...all.filter(e => !fresh(e))].map(e => ({ ...e, list: e.lines.map((text, i) => ({ id: e.key + i, text, key: e.key, w: e.w, win: e.win, age: recent.indexOf(e.key + i), r: random() })).sort((a, b) => (a.age < 0 ? 1e9 : a.age) < (b.age < 0 ? 1e9 : b.age) ? 1 : a.age === b.age ? a.r - b.r : -1) }));
    const out = [];
    for (let n = 0; es.some(e => e.list[n]); n++) for (const e of es) if (e.list[n]) out.push({ ...e.list[n], more: es.filter(x => x !== e && x.fact && x.w >= 50 && !clash(e.key, x.key)).map(x => x.fact) });
    return out;
  }
  // 同じ和了や同じ放銃を2度言わないための組
  const SAME = [['ykm', 'ykm4', 'kazoe', 'sanbai', 'bai', 'hane', 'man', 'big4', 'dora', 'ura', 'rare', 'ippatsu', 'turn'], ['dykm', 'dbai', 'oyappane', 'dhane', 'deals'], ['climb', 'turn'], ['minus', 'rank']];
  const clash = (a, b) => SAME.some(s => s.includes(a) && s.includes(b));
  return { note, add, events, choices };
})();
if (typeof module !== 'undefined') module.exports = Story;
