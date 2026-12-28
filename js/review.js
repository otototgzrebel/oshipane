// 指導つきの対局で、あなたの和了にひとこと論評を付ける。言うのは、その局で実際に起きたことと、計算で出る数字だけ
const Review = (() => {
  const yen = n => n.toLocaleString('ja-JP') + '点', LATE = 12, RISKY = 0.12;
  // x: { total: 和了の点, turn: 巡目, miss: 見直したい打牌の数, risks: 通した牌の放銃率(%)の一覧, goal: 目安の点, was/now: 前と後の順位, floor: この局で要った点 | null, aim: 目標の順位, dealer, over, gap: いまの1位との差, lead: 2位との差 }
  // { key, tone: 'good' | 'warn' | 'bad', title, text }
  function win(x) {
    const p = 1 - x.risks.reduce((a, v) => a * (1 - v / 100), 1), hot = x.risks.filter(v => v >= 4).length, pc = Math.round(p * 100), big = x.total >= 7700, out = (key, tone, title, text) => ({ key, tone, title, text });
    if (x.over) return x.now === 1 ? out('goal', 'good', '作戦通りだ！', `この和了で1位のまま終局。${yen(x.total)}で決めた。`) : out('short', 'warn', '届かなかった', `${yen(x.total)}を取ったが、${x.now}位で終局。もっと前の局で差を詰めておきたかった。`);
    if (x.floor && x.total < x.floor && x.now > x.aim) return out('cheap', 'bad', '安すぎる。この後が苦しいぞ', `この局は${yen(x.floor)}以上ほしかった。残りの局に満貫を1回ツモっても、${x.aim}位に届かない。`);
    if (p >= RISKY && hot) return out('risky', 'warn', big ? '高いが、リスキーだった' : '通ったが、リスキーだった', `危険牌を${hot}枚通した。途中で振り込んでいた見込みは、合わせて約${pc}%。${big ? '' : `${yen(x.total)}のために払う危険ではない。`}`);
    if (x.turn >= LATE && x.miss) return out('slow', 'warn', big ? '高いが、時間をかけすぎた' : '時間をかけすぎた', `${x.turn}巡目での和了。見直したい打牌が${x.miss}回あった。長引くほど、先に和了られる危険が増える。`);
    if (x.now === 1 && x.was > 1) return out('top', 'good', '作戦通りだ！', `${x.was}位からトップに立った。次は、2位との差${yen(x.lead)}を守れ。`);
    if (x.total >= x.goal) return out('plan', 'good', x.turn <= 6 ? '速くて高い。文句なしだ！' : '作戦通りだ！', `目安の${yen(x.goal)}を、${x.turn}巡目で超えた。`);
    if (x.now === 1) return out('keep', 'good', '安くても、これでいい', `トップのまま局を1つ進めた。2位との差は${yen(x.lead)}。`);
    if (x.dealer) return out('oya', 'good', '安いが、親番が続く', `目安の${yen(x.goal)}には届かないが、もう1局、1.5倍で打てる。次で伸ばせ。`);
    return out('light', 'warn', '少し安い', `目安の${yen(x.goal)}に届かず、1位との差はまだ${yen(x.gap)}。次は手を高くしろ。`);
  }
  // 振り込んだとき。安くて順位が変わらず、見える得があれば「むしろ好都合」と言う。痛い放銃では何も言わない(null)。結果の画面の復習にまかせる
  // x: { paid: 払った点, was, now, by: 和了った人, stopped: リーチしていたのに和了れなかった人, flowed: 親番が流れた追う相手・抜きたい相手, dealer: あなたの親番だった, over, left: 残りの局, lead }
  function deal(x) {
    if (x.paid > 3900 || x.now > x.was) return null;
    const good = (key, text) => ({ key, tone: 'good', title: 'むしろ好都合だ！', text });
    if (x.over) return x.now === 1 ? good('end', `${yen(x.paid)}払っても1位のまま終局。安く終わらせて、逃げ切った。`) : null;
    if (x.dealer) return null; // 自分の親番を失うのは損
    if (x.stopped) return good('stop', `リーチしていた${x.stopped}の和了を、${yen(x.paid)}で消せた。順位は${x.now}位のままだ。`);
    if (x.flowed) return good('flow', `${yen(x.paid)}で、${x.flowed}の親番を終わらせた。連荘で${x.now === 1 ? '追いつかれる' : '離される'}道が消えた。`);
    if (x.now === 1) return good('step', `${yen(x.paid)}払っても1位のまま。2位との差は${yen(x.lead)}で、残りは${x.left}局に減った。`);
    return x.paid <= 2000 ? { key: 'light', tone: 'good', title: '痛くない放銃だ', text: `払ったのは${yen(x.paid)}だけで、${x.now}位のまま。引きずらず、次の局で取り返せ。` } : null;
  }
  return { win, deal };
})();
if (typeof module !== 'undefined') module.exports = Review;
