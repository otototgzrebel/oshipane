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
  re: { // データを全部使って勝ちにいくモード。again から下は、引き返したときのセリフ
    get title() { return 'Re:' + About.title; }, // モード名にだけ「Re:」を付ける
    copy: '勝つために、使えるデータは全部使う。', copy2: '必要な点も、手の値段も、引く場面も、数字で見える。',
    prologue: ['――もう一度、あの卓に座る。', 'あと何点で順位が上がるのか。この手は、高めでいくら、安めでいくらなのか。', '誰かが攻めてきたら、どの牌が危なくて、どの牌なら通るのか。', '数字は全部そろっている。あとは、勝つだけだ。'],
    again: 'ポイントを溶かして戻ってきたのに、さっきと同じ牌に手を伸ばすな。',
    againCall: 'ポイントを溶かして戻ってきたのに、さっきと同じ選択をするな。', // 鳴きと見送り用
    taunt: 'ポイントを削って引き返したのに、さっきと同じ放銃牌を切るのはもう芸術だ。代償が泣いている。',
  },
  dream: { // 未来予測のモード。名前を変えるときは、ここだけ直す
    title: '推しとの未来設計',
    copy: '未来を予測して推しとの明るい未来を皮算用する',
  },
  dreamName: name => name ? About.dream.title.split('推し').join(name) : About.dream.title, // 登録した推しの名前を入れたモード名
  version: '0.6.1', // 正式公開の前は 0.x
  stage: 'プレオープン', // 正式公開したら空にする
  notice: '個人が制作した非公式の作品です。他社の麻雀ゲームやサービス、配信者の方々とは関係ありません。',
  url: 'https://otototgzrebel.github.io/oshipane/', // 公開先のURL。Xの投稿文に付く
  copyright: '© 2026 @ototo_tgz',
  credits: [
    { what: '麻雀牌の画像', name: 'riichi-mahjong-tiles', by: 'FluffyStuff', url: 'https://github.com/FluffyStuff/riichi-mahjong-tiles', license: 'CC0 1.0(パブリックドメイン)', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.ja', note: '容量を減らすため、見た目を変えずに圧縮しています。' },
    { what: '見出しの書体', name: 'Yomogi', by: 'The Yomogi Project Authors', url: 'https://github.com/satsuyako/YomogiFont', license: 'SIL Open Font License 1.1', licenseUrl: 'https://openfontlicense.org/' },
    { what: '本文の書体', name: 'Zen Kaku Gothic New', by: 'The Zen Kaku Gothic Project Authors', url: 'https://github.com/googlefonts/zen-kakugothic', license: 'SIL Open Font License 1.1', licenseUrl: 'https://openfontlicense.org/' },
  ],
};
