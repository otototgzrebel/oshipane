// 指導モード: 最初は全部教え、身についた要素から表示を外し、失敗が続いたらその要素だけ戻す。
// 着順や放銃の結果は見ない。打牌の内容(計算とのずれ)だけで決め、1回の偶然では動かさない。
const Lesson = (() => {
  // need打のうちミスが max以下なら外す。外したあと、直近 look打のうち back回ミスしたら戻す
  const ITEMS = {
    mark: { name: 'おすすめの牌', need: 20, max: 1, look: 10, back: 4, when: () => true, hit: () => true,
      off: 'おすすめどおりに打てるようになったので、印を外します。自分で選び、迷ったら「答えを見る」を。', on: 'ミスが続いたので、おすすめの牌をもう一度見せます。' },
    dan: { name: '危ない牌の印', need: 10, max: 1, look: 6, back: 2, when: d => d.threat && !d.aid, hit: t => t === 'fold' || t === 'risk',
      off: '危険牌は自分で読めるようになったので、印を外します。', on: '危ない牌を続けて切ったので、危険牌の印を戻します。' },
    bub: { name: '相手の読み', need: 10, max: 1, look: 6, back: 2, when: (d, on) => d.threat && !d.aid && !on.dan, hit: t => t === 'fold' || t === 'risk',
      off: '攻められても安全に打てているので、相手の吹き出しを外します。', on: '攻められた場面のミスが続いたので、相手の吹き出しを戻します。' },
    anal: { name: '狙う役と点数', need: 20, max: 1, look: 12, back: 2, when: d => !d.fold && !d.aid, hit: t => t === 'dora' || t === 'red' || t === 'shape' || t === 'yaku',
      off: '打点と形を残せるようになったので、狙いの札を外します。', on: '打点や形を落とす打牌が続いたので、狙いの札を戻します。' },
    pops: { name: '牌ごとの解説', need: 20, max: 2, look: 10, back: 3, when: d => !d.fold && !d.aid, hit: t => t === 'back' || t === 'narrow',
      off: '受け入れの広い牌を選べているので、牌ごとの解説を外します。', on: '手を遠ざける打牌が続いたので、牌ごとの解説を戻します。' },
  };
  const KEYS = Object.keys(ITEMS), fresh = () => ({ h: {}, pin: {}, n: {}, ok: {}, u: [], best: 0, at: '', past: null, why: {} });
  // 一度戻した項目は、次に外すまでの打数を増やす(出たり消えたりを繰り返さないように)
  const need = (st, k) => Math.round(ITEMS[k].need * (1 + Math.min(3, (st.n ??= {})[k] || 0)));
  // 1打の記録。d: {type: ミスの種類か空, threat: 攻められている, fold: 降りる場面, aid: 答えを見て打った}
  // on: いまの表示 {mark: true, …}。動かすものがあれば [項目, 新しい状態, 知らせる文] を1つだけ返す
  function record(st, on, d) {
    let out = null;
    if (!d.aid) { (st.u ??= []).push(d.type ? 1 : 0); if (st.u.length > 100) st.u.shift(); }
    for (const k of KEYS) {
      const I = ITEMS[k]; if (st.pin[k] || !I.when(d, on)) continue;
      const h = (st.h[k] ??= []); h.push(d.type && I.hit(d.type) ? 1 : 0); if (h.length > 80) h.shift();
      const miss = n => h.slice(-n).reduce((a, x) => a + x, 0);
      if (out) continue;
      if (on[k] ? h.length >= need(st, k) && miss(need(st, k)) <= I.max : miss(I.look) >= I.back) { out = [k, !on[k], ITEMS[k][on[k] ? 'off' : 'on']]; st.h[k] = []; if (out[1]) st.n[k] = (st.n[k] || 0) + 1; grade(st, k, !out[1], '指導打ちで身についた'); }
    }
    return out;
  }
  // ---- 等級 ----
  // 実績で外れた指導の数がそのまま等級になる。手で消した分は数えない。戻ると1つ下がるが、最高到達は残す
  const RANKS = ['見習い', '駆け出し', '半人前', '一人前', '腕利き', '免許皆伝'];
  const count = st => KEYS.filter(k => st.ok?.[k]).length;
  function grade(st, k, ok, why) { (st.ok ??= {})[k] = ok; (st.why ??= {})[k] = why; st.best = Math.max(st.best || 0, count(st)); }
  // 過去の対局の記録から、外す指導と戻す指導を決める。list: Store.records() の並び。前に見た分(st.at まで)は使わない
  // 答えを見て打った分は「おすすめの牌」の判断にだけ、本番より厳しい基準で使う。戻り値は変えた項目の一覧 [[項目, 新しい状態], …]
  function review(st, on, list) {
    const rs = list.filter(r => r.judge && !r.re && r.at && r.at > (st.at || '')).slice(-10), out = []; if (!rs.length) return out;
    st.at = rs.at(-1).at;
    const sum = (a, f) => a.reduce((s, r) => s + (f(r) || 0), 0), J = k => sum(rs, r => r.judge[k]), n = J('n'), miss = J('miss'), aidN = J('aidN'), aidMiss = J('aidMiss');
    if (n >= 20) st.past = { n, miss };
    const own = rs.filter(r => r.judge.n >= 20 && r.judge.aidN <= r.judge.n * 0.1), m = sum(own, r => r.judge.n), threat = sum(own, r => r.obs?.threat);
    const bad = k => sum(own, r => sum(r.faults || [], f => ITEMS[k].hit(f[0]) && f[1])), src = own.length && own.every(r => r.exam) ? '級の判定' : '対局';
    // [母数, ミス, 必要な母数, これ以下なら外す, これ以上なら戻す]
    const T = {
      mark: n >= 40 ? [n, miss, 40, 0.25, 0.4] : [aidN, aidMiss, 60, 0.05, 2],
      dan: [threat, bad('dan'), 15, 0.1, 0.33], bub: [threat, bad('bub'), 30, 0.1, 0.33],
      anal: [m, bad('anal'), 40, 0.05, 0.17], pops: [m, bad('pops'), 40, 0.1, 0.3],
    };
    for (const k of KEYS) {
      const [d, b, min, lo, hi] = T[k]; if (st.pin[k] || d < min) continue;
      const v = b / d, why = `過去の${k === 'mark' ? '対局' : src}で${d}打中ミス${b}打`;
      if (v <= lo && !st.ok?.[k]) { grade(st, k, true, why); st.h[k] = []; if (on[k]) out.push([k, false]); }
      else if (v >= hi && !on[k]) { grade(st, k, false, why); st.h[k] = []; out.push([k, true]); }
    }
    return out;
  }
  // 自力で打った直近の打牌の、見直したい割合。足りないうちは過去の記録も合わせる
  function own(st) {
    let n = st.u?.length || 0, miss = (st.u || []).reduce((a, x) => a + x, 0);
    if (n < 40 && st.past) { n += st.past.n; miss += st.past.miss; }
    return n >= 40 ? { n, miss, rate: miss / n } : null;
  }
  // ---- 覚える勝ち方 ----
  // hit: この勝ち方ができていないと出るミス。base: 割合の母数(n=すべての打牌、threat=攻められたときの打牌)
  // need打以上を答えなしで打ち、ミスの割合が max以下なら「覚えた」。lec: 戦い方講座のどの段階で読めるか
  const WAYS = [
    { key: 'reach', name: '先にテンパイする', hit: ['back', 'narrow'], base: 'n', need: 40, max: 0.06, lec: 0, tip: '手が進む牌の種類と枚数がいちばん多く残る牌を選びます。どこにも属さない牌から切り、面子や両面は壊しません。' },
    { key: 'yaku', name: '役を決めて和了る', hit: ['yaku'], base: 'n', need: 80, max: 0.0125, lec: 0, tip: 'リーチ、タンヤオ、役牌のどれで和了るかを先に決めます。鳴いた手は、役がなければ和了れません。' },
    { key: 'fold', name: '降りて負けを防ぐ', hit: ['fold'], base: 'threat', need: 15, max: 0.08, lec: 2, tip: '手が遠いときにリーチを受けたら、現物、字牌、スジの順に、安全な牌だけを切ります。失点を減らすことも勝ち方のひとつです。' },
    { key: 'wait', name: 'いい待ちで和了る', hit: ['shape'], base: 'n', need: 80, max: 0.0125, lec: 1, tip: 'テンパイしたときに両面が残るかまで考えて、カンチャンやペンチャンから先に整理します。' },
    { key: 'dora', name: 'ドラで高く和了る', hit: ['dora', 'red'], base: 'n', need: 80, max: 0.0125, lec: 1, tip: 'ドラは1枚で点数がほぼ倍になります。ドラと赤い5を使い切れる形を先に探します。' },
    { key: 'push', name: '安全な牌で押しきる', hit: ['risk'], base: 'threat', need: 25, max: 0.04, lec: 1, tip: '攻め返すときも、同じように手が進むなら、より通りやすい牌から切ります。' },
  ];
  // 直近10対局の記録から、勝ち方ごとに覚えたかどうかと、次に覚えるものを決める。答えを見て打った分は「覚えた」の判断に使わない
  function ways(list) {
    const rs = list.filter(r => r?.judge && !r.re).slice(-10), mine = rs.filter(r => r.judge.n >= 20 && r.judge.aidN <= r.judge.n * 0.1);
    const sum = (a, f) => a.reduce((s, r) => s + (f(r) || 0), 0), miss = (a, w) => sum(a, r => sum(Array.isArray(r.faults) ? r.faults : [], f => w.hit.includes(f[0]) && f[1]));
    const base = (a, w) => sum(a, r => w.base === 'n' ? r.judge.n + r.judge.aidN : r.obs?.threat);
    const all = WAYS.map(w => {
      const n = base(mine, w), m = miss(mine, w), seen = miss(rs, w), tot = base(rs, w);
      return { ...w, n, m, seen, ok: n >= w.need && m / n <= w.max, bad: tot ? seen / tot / w.max : 0 };
    });
    const left = all.filter(w => !w.ok), next = left.reduce((a, w) => !a || w.bad > a.bad ? w : a, null);
    return { all, left: left.length, next, games: rs.length };
  }
  // 設定の欄に出す、項目ごとの進み具合
  function note(st, on, k) {
    const I = ITEMS[k], h = st.h[k] || [], N = need(st, k), m = h.slice(-N), miss = m.reduce((a, x) => a + x, 0);
    if (st.pin[k]) return '手動で固定中';
    if (!on[k]) return st.why?.[k] ? `外れています(${st.why[k]})` : '身についたので外しています';
    if (k !== 'mark' && on.mark) return '次の段階で測ります';
    if (k === 'bub' && on.dan) return '次の段階で測ります';
    return h.length ? `${m.length}打のうち${m.length - miss}打できた(目安 ${N}打で${N - I.max}打)` : 'これから測ります';
  }
  return { ITEMS, KEYS, RANKS, fresh, record, note, review, own, count, WAYS, ways };
})();
if (typeof module !== 'undefined') module.exports = Lesson;
