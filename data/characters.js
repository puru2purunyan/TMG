// ===============================================================
//  キャラクター定義（ゲーム本体・資料ページ・SVG生成スクリプト共通）
//  画像は assets/chars/<id>.svg
//  ブラウザ: window.TAMAGO_CHARS / Node: module.exports
// ===============================================================
(function (root) {
  const CHARACTERS = [
    // ---------- たまご ----------
    { id: 'egg', stage: 'egg', name: 'ふしぎなたまご', species: 'たまご', from: null,
      cond: 'スタート時。数回タップでうまれる', desc: 'ほんのりあたたかい、パステル模様のたまご。ときどきゆれる。' },

    // ---------- 赤ちゃん期 (1) ----------
    { id: 'baby', stage: 'baby', name: 'ぽよたま', species: 'ひよこ？', from: 'egg',
      cond: 'たまごをタップしてうまれる', desc: 'からを頭にのせたまま生まれた、まんまるの赤ちゃん。なんでも口にいれたがる。' },

    // ---------- 幼少期 (3) ----------
    { id: 'c_cat', stage: 'child', name: 'ミルにゃ', species: 'こねこ', from: 'baby', care: 'food',
      cond: '赤ちゃん期に「食事」が一番多い', desc: 'ミルクのにおいがする子ねこ。ごはんの時間になるとそわそわ。' },
    { id: 'c_pen', stage: 'child', name: 'ぺちゃ', species: 'こペンギン', from: 'baby', care: 'bath',
      cond: '赤ちゃん期に「お風呂」が一番多い', desc: 'ふわふわの産毛がぬけない子ペンギン。水たまりが大好き。' },
    { id: 'c_rab', stage: 'child', name: 'ぴょこ', species: 'こうさぎ', from: 'baby', care: 'toy',
      cond: '赤ちゃん期に「おもちゃ」が一番多い', desc: 'じっとしていられない子うさぎ。耳がいつもぴこぴこ。' },

    // ---------- 青年期 (8) ----------
    { id: 't_cat', stage: 'teen', name: 'みけまる', species: 'ねこ', from: 'c_cat',
      cond: '幼少期の食事が「ごはん」中心', desc: 'みけ模様のおしゃれねこ。ひなたぼっこの場所選びにうるさい。' },
    { id: 't_tanuki', stage: 'teen', name: 'ぽんた', species: 'たぬき', from: 'c_cat',
      cond: '幼少期の食事が「おやつ」多め', desc: 'まんまるおなかのたぬき。おやつの袋の音は聞きのがさない。' },
    { id: 't_bear', stage: 'teen', name: 'くまじろう', species: 'くま', from: 'c_cat',
      cond: '幼少期に食事とおもちゃがどちらも多い', desc: '力もちでやさしいこぐま。はちみつの夢をよく見る。' },
    { id: 't_pen', stage: 'teen', name: 'ぺんすけ', species: 'ペンギン', from: 'c_pen',
      cond: '幼少期のお風呂が「シャワー」中心', desc: 'きりっとしたペンギン。毎朝の身だしなみチェックはかかさない。' },
    { id: 't_seal', stage: 'teen', name: 'しろたま', species: 'あざらし', from: 'c_pen',
      cond: '幼少期のお風呂が「湯ぶね」多め', desc: 'もちもちのあざらし。お湯につかると顔がとろける。' },
    { id: 't_otter', stage: 'teen', name: 'かわたん', species: 'かわうそ', from: 'c_pen',
      cond: '幼少期にお風呂とおもちゃがどちらも多い', desc: 'あそび好きのかわうそ。おきにいりの小石をいつも持ち歩く。' },
    { id: 't_rab', stage: 'teen', name: 'ぴょんきち', species: 'うさぎ', from: 'c_rab',
      cond: '幼少期のおもちゃが「ボール」中心', desc: '元気いっぱいのうさぎ。ジャンプ力は家族いち。' },
    { id: 't_fox', stage: 'teen', name: 'こんすけ', species: 'きつね', from: 'c_rab',
      cond: '幼少期のおもちゃが「えほん」多め', desc: 'ものしりなこぎつね。しっぽの手入れに1時間かける。' },

    // ---------- 大人期 (24) ----------
    // tier: S=キラキラ(お世話上手) / A=おしごと(ふつう) / B=のんびり(ミス多め)
    { id: 'a_cat_s', stage: 'adult', tier: 'S', name: 'プリンセスみけ', species: 'ねこ', from: 't_cat',
      desc: 'ティアラとドレスがにあうお姫さまねこ。魔法のステッキでおやつを出せる（らしい）。' },
    { id: 'a_cat_a', stage: 'adult', tier: 'A', name: 'パティシエみけ', species: 'ねこ', from: 't_cat',
      desc: 'ケーキ屋さんのねこ。味見のしすぎでときどき怒られる。' },
    { id: 'a_cat_b', stage: 'adult', tier: 'B', name: 'ごろにゃん', species: 'ねこ', from: 't_cat',
      desc: '一日20時間ねているねこ。まくらは手放さない。' },

    { id: 'a_tanuki_s', stage: 'adult', tier: 'S', name: 'ぽんぽこ団長', species: 'たぬき', from: 't_tanuki',
      desc: '森の音楽隊の団長。おなかとたいこで2つのリズムをきざむ。' },
    { id: 'a_tanuki_a', stage: 'adult', tier: 'A', name: 'だんご屋ぽんた', species: 'たぬき', from: 't_tanuki',
      desc: 'ねじりはちまきのだんご屋さん。三色だんごが看板商品。' },
    { id: 'a_tanuki_b', stage: 'adult', tier: 'B', name: 'ぐうたらぽん', species: 'たぬき', from: 't_tanuki',
      desc: '頭に葉っぱをのせたまま一日ぼーっとしている。化けるのはめんどう。' },

    { id: 'a_bear_s', stage: 'adult', tier: 'S', name: 'くまキング', species: 'くま', from: 't_bear',
      desc: '赤いマントの王さまぐま。国民（どんぐり）にやさしい。' },
    { id: 'a_bear_a', stage: 'adult', tier: 'A', name: 'はちみつ屋くま', species: 'くま', from: 't_bear',
      desc: 'オーバーオールのはちみつ屋さん。つぼのはちみつは半分自分用。' },
    { id: 'a_bear_b', stage: 'adult', tier: 'B', name: 'ねむねむくま', species: 'くま', from: 't_bear',
      desc: '冬眠のくせがぬけないくま。いつも毛布にくるまっている。' },

    { id: 'a_pen_s', stage: 'adult', tier: 'S', name: 'ペンギン紳士', species: 'ペンギン', from: 't_pen',
      desc: 'シルクハットとステッキのジェントルマン。あいさつは90度のおじぎ。' },
    { id: 'a_pen_a', stage: 'adult', tier: 'A', name: 'ペンギン船長', species: 'ペンギン', from: 't_pen',
      desc: '小さな船の船長さん。望遠鏡でいつもおさかなを探している。' },
    { id: 'a_pen_b', stage: 'adult', tier: 'B', name: 'ぷかぺん', species: 'ペンギン', from: 't_pen',
      desc: '泳げるのにうきわが手放せない。ぷかぷか浮かんでお昼ね。' },

    { id: 'a_seal_s', stage: 'adult', tier: 'S', name: 'アイドルしろたま', species: 'あざらし', from: 't_seal',
      desc: '海のアイドル。リボンとマイクで今日もキラキラ歌う。' },
    { id: 'a_seal_a', stage: 'adult', tier: 'A', name: 'ライフセーバーたま', species: 'あざらし', from: 't_seal',
      desc: '浜辺を守るあざらし。ホイッスルの音がちょっとかわいすぎる。' },
    { id: 'a_seal_b', stage: 'adult', tier: 'B', name: 'とろけたま', species: 'あざらし', from: 't_seal',
      desc: 'お風呂あがりのままとろけている。あわを出しながらうとうと。' },

    { id: 'a_otter_s', stage: 'adult', tier: 'S', name: 'かわうそ博士', species: 'かわうそ', from: 't_otter',
      desc: 'メガネと本の博士。研究テーマは「いちばん気持ちいい小石」。' },
    { id: 'a_otter_a', stage: 'adult', tier: 'A', name: '漁師かわたん', species: 'かわうそ', from: 't_otter',
      desc: 'むぎわら帽子の漁師さん。とれたおさかなはだいたい食べる。' },
    { id: 'a_otter_b', stage: 'adult', tier: 'B', name: 'ぷかぷかかわたん', species: 'かわうそ', from: 't_otter',
      desc: '貝がらを抱えたまま寝てしまう。どこに流れていくかは風まかせ。' },

    { id: 'a_rab_s', stage: 'adult', tier: 'S', name: 'バレリーナうさ', species: 'うさぎ', from: 't_rab',
      desc: 'ティアラとチュチュのバレリーナ。ジャンプ力をいかした大技が得意。' },
    { id: 'a_rab_a', stage: 'adult', tier: 'A', name: 'ゆうびんうさぎ', species: 'うさぎ', from: 't_rab',
      desc: '森いちばん足のはやい郵便屋さん。お手紙は時間ぴったりに届く。' },
    { id: 'a_rab_b', stage: 'adult', tier: 'B', name: 'もしゃうさ', species: 'うさぎ', from: 't_rab',
      desc: '寝ぐせが直らないうさぎ。にんじんをかじりながら二度寝。' },

    { id: 'a_fox_s', stage: 'adult', tier: 'S', name: 'まほうつかいこん', species: 'きつね', from: 't_fox',
      desc: 'とんがり帽子の魔法使い。星のステッキで夜空に絵をかく。' },
    { id: 'a_fox_a', stage: 'adult', tier: 'A', name: 'たんていこんすけ', species: 'きつね', from: 't_fox',
      desc: '虫めがね片手の名探偵。消えたおやつの事件はだいたい自分が犯人。' },
    { id: 'a_fox_b', stage: 'adult', tier: 'B', name: 'いたずらこん', species: 'きつね', from: 't_fox',
      desc: '頭に葉っぱ、ほっぺにばんそうこう。いたずらしてはウインクでごまかす。' },

    // ---------- 旅立ち ----------
    { id: 'farewell', stage: 'farewell', name: 'おほしさま', species: '—', from: null,
      cond: '寿命をむかえると星になって空へ。次のたまごがやってくる', desc: 'これまでの子たちは、夜空のどこかで光っている。' },
  ];

  const TIERS = {
    S: { label: 'キラキラ', cond: '青年期のお世話上手（パラメータ高め・ミス少なめ）' },
    A: { label: 'おしごと', cond: '青年期のお世話がふつう' },
    B: { label: 'のんびり', cond: '青年期のお世話ミス多め・パラメータ低め' },
  };

  const STAGES = {
    egg: 'たまご', baby: '赤ちゃん期', child: '幼少期', teen: '青年期', adult: '大人期', farewell: '旅立ち',
  };

  const out = { CHARACTERS, TIERS, STAGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
  else root.TAMAGO_CHARS = out;
})(typeof window !== 'undefined' ? window : this);
