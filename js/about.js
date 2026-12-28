// バージョンと、使っている素材の一覧。正式公開までは 0.x。素材を足したら credits に書く
const About = {
  // 題名を変えるときは node tools/title.js 新しい題名
  title: 'おしパネ',
  genre: '指導打ち麻雀', // 題名だけでは麻雀とわからないので、そばに小さく添える
  // / は改行してよい所、[ ] は題名のもとになった文字(色を変えて見せる)
  lead: '――無意味に/全ツッパしない/ザコ雀士は/もう/[推し]キャラに/親っ[パネ]を/振り込ませない',
  get subtitle() { return this.lead.replace(/[/[\]]/g, ''); },
  copy: '勝つ理由は、牌理にある。押し引きの線は、自分で引く。',
  copy2: '雀○でも、ホ○の卓でも、雪辱はここで果たす。',
  prologue: ['なぜあの牌を切ったのか――その答えを持たないまま、何度卓を荒らしてきただろう。', '配信の向こうでも、段位戦の底でも、あの日の放銃とラスは消えない。', 'だが、悔しさを抱えたまま終わる卓はもう終わりだ。', '「ちょっとまて！」を噛み締め、ランキングマッチで上位を掴み、もう推しに親っパネを振り込ませない。'],
  re: { // 指導を受けながら、1手ずつ行き来できるモード。again から下は、「運命の一局」で引き返したときのセリフ
    get title() { return 'Re:' + About.title; }, // モード名にだけ「Re:」を付ける
    again: 'ポイントを溶かして戻ってきたのに、さっきと同じ牌に手を伸ばすな。',
    againCall: 'ポイントを溶かして戻ってきたのに、さっきと同じ選択をするな。', // 鳴きと見送り用
    taunt: 'ポイントを削って引き返したのに、さっきと同じ放銃牌を切るのはもう芸術だ。代償が泣いている。',
  },
  dream: { // 未来予測のモード。名前を変えるときは、ここだけ直す
    title: '推しとの未来設計',
    copy: '未来を予測して推しとの明るい未来を皮算用する',
  },
  dreamName: name => name ? About.dream.title.split('推し').join(name) : About.dream.title, // 登録した推しの名前を入れたモード名
  // 更新履歴。新しい順。いちばん上がいまの版で、バージョンの表示とXの宣伝文もここから取る。版を上げるときは、ここだけ直す
  // v: 版(正式公開の前は 0.x)、d: 公開した日(決まるまで空)、post: 宣伝文に入れる短い説明、list: 変わったこと
  news: [
    { v: '0.14.0', d: '2026-12-28', post: 'だれに何をすれば勝てるかがわかる「作戦ボード」と、成長が見えるグラフを追加', list: ['だれに何をすれば勝てるかを卓の上に大きく出す「作戦ボード」を追加。目指す完成形と、親番を使う逆転の作戦も表示', '成績に、レーダーグラフ、円グラフ、伸びの線と、対局ごとのリストを追加', '親の席に「親」のしるしを付け、親番や連荘で相手がしゃべる', 'ツモ切りが続いた相手が急に手の中から切ると「あがりの予感」を表示', 'だれから何点で逆転できるかを、直撃・ツモ・ほかの人からのロンに分けて表示', '和了や流局のあとの点の動きを、矢印の図で表示', 'オープニングの紙芝居漫画を追加', '対局のあと、失敗した場面から打ち直せる「見直し」を追加', '「推しとの未来設計」で、結果を分けた「ターニングポイント」を表示。選んだ枝は、次の大事な場面まで自動で進む', '待ち時間のない「最高速」を追加。リーチのあとも一気に進む', '読み上げを女の子らしい声に変更', '知らせを押して消せるように。出す、出さないも選べる', '戻るボタンの位置を統一。このページに更新履歴と宣伝の投稿を追加'] },
    { v: '0.7.0', d: '2026-12-24', post: '指導なしの本編と、指導つきの「Re:おしパネ」に分けました', list: ['指導なしで級を決める本編「おしパネ」と、指導つきで1手ずつ戻れる「Re:おしパネ」に分けた'] },
    { v: '0.6.2', d: '2026-12-24', post: '', list: ['必要な点と、手の高め・安めを表示', '相手の強さの目安と、最近の戦績を表示'] },
    { v: '0.5.0', d: '2026-12-24', post: '', list: ['最強の相手「ダ女神様」が登場'] },
    { v: '0.4.0', d: '2026-12-23', post: '', list: ['指導役を、学習した「最強雀士」に変更'] },
    { v: '0.3.8', d: '2026-12-23', post: '', list: ['「推しとの未来設計」と「運命の木」を追加', 'タイトル画面に、いまの等級と次に覚える勝ち方を表示'] },
    { v: '0.2.2', d: '2026-12-23', post: '', list: ['役に向かう指導に変更', '対戦相手が10人に'] },
    { v: '0.1.0', d: '2026-12-22', post: '', list: ['プレオープン'] },
  ],
  get version() { return this.news[0].v; },
  stage: 'プレオープン', // 正式公開したら空にする
  notice: '個人が制作した非公式の作品です。他社の麻雀ゲームやサービス、配信者の方々とは関係ありません。',
  url: 'https://otototgzrebel.github.io/oshipane/', // 公開先のURL。Xの投稿文に付く
  copyright: '© 2026 @ototo_tgz',
  credits: [
    { what: '麻雀牌の画像', name: 'riichi-mahjong-tiles', by: 'FluffyStuff', url: 'https://github.com/FluffyStuff/riichi-mahjong-tiles', license: 'CC0 1.0(パブリックドメイン)', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.ja', note: '容量を減らすため、見た目を変えずに圧縮しています。' },
    { what: '見出しの書体', name: 'Yomogi', by: 'The Yomogi Project Authors', url: 'https://github.com/satsuyako/YomogiFont', license: 'SIL Open Font License 1.1', licenseUrl: 'https://openfontlicense.org/' },
    { what: 'オープニングの描き文字の書体', name: 'Reggae One', by: 'The Reggae Project Authors', url: 'https://github.com/fontworks-fonts/Reggae', license: 'SIL Open Font License 1.1', licenseUrl: 'https://openfontlicense.org/' },
    { what: '本文の書体', name: 'Zen Kaku Gothic New', by: 'The Zen Kaku Gothic Project Authors', url: 'https://github.com/googlefonts/zen-kakugothic', license: 'SIL Open Font License 1.1', licenseUrl: 'https://openfontlicense.org/' },
  ],
};
