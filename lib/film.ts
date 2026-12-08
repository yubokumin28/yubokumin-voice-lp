// 冒頭の映画の文言と設定(2026-12-08)。「ここの言葉を変えて」はこのファイルだけ直せば済む。
// コマは 01_web\261208_growvoice_film\2026-12-08\film の stitch.py → make_frames.py で作る(15コマ/秒)。
// 章の from / to はコマの番号(0 始まり)。場面の境目の溶かし(1.2秒)の間は文字を出さない。
export const GROW_FILM = {
  frames: 810, // make_frames.py が出した枚数。場面を足したらここも直す
  pcDir: "film/pc",
  spDir: "film/sp",
  heightVh: 1300, // 映画の区画の高さ。大きいほどゆっくり進む(A案=section の時だけ使う)
  // 見比べ用(2026-12-08): URL の ?plan=a / ?plan=b で切り替える。無ければ defaultPlan
  // A案 "section" = 冒頭の背の高い区画の中だけで映画が進み、章ごとに文字が替わる。下の区画は背景写真あり
  // B案 "page" = ページ全体の背景で映画が進む。冒頭の1画面は Hero の文字だけ、下の区画は写真を外し白い薄幕だけ
  defaultPlan: "a" as "a" | "b",
  planSwitch: true, // 左下に「A案 / B案」の切り替えを出す(見比べが終わったら false)
  label: "Grow Voice の映画",
  skip: "説明へ進む",
  skipHref: "#benefits", // 下の Hero 区画を外したので、映画の次の区画(特長)へ飛ぶ
  ctaPrimary: { label: "無料で使う", href: "/download" },
  ctaSecondary: { label: "仕組みを見る", href: "#how" },
  chapters: [
    { from: 0, to: 118, eyebrow: "Voice Input Tool ・ 音声入力ツール", title: "Grow Voice", body: "打ち続ける夜に、疲れていませんか。", cta: true, brand: true },
    { from: 142, to: 250, eyebrow: "押して、話す", title: "押して、話すだけ。", body: "ボタンを押して話せば、整った文章がそのまま入る。" },
    { from: 274, to: 382, eyebrow: "声が文章に", title: "声が、そのまま文章に。", body: "考えた速さのまま、言葉を残せる。" },
    { from: 406, to: 514, eyebrow: "育つ辞書", title: "使うほど、あなたの言葉に。", body: "使うほど、あなたの言葉づかいに育っていく。" },
    { from: 538, to: 646, eyebrow: "浮いた時間で", title: "空いた時間で、好きな場所へ。", body: "完全ローカル。月額もトークン消費もゼロ。" },
    // 最後の章は元の Hero 区画と同じ中身を出す(2026-12-08 旦那様。下の Hero 区画は同じ日に外した)
    { from: 670, to: 809, eyebrow: "Voice Input Tool ・ 音声入力ツール", title: "Grow Voice", body: "", hero: true },
  ],
  // 最後の章(hero: true)の中身。Hero 区画の文言と同じにそろえる
  hero: {
    kana: "グロウ ボイス",
    subAccent: "成長する",
    sub: "音声入力ツール",
    lines: [
      { accent: "Grow Voice", text: " は、話すだけの音声入力ツール。" },
      { text: "押して話せば、整った文章がそのまま入る。" },
      { text: "使うほど、あなたの言葉づかいに育っていく。" },
      { strong: "完全ローカル。月額もトークン消費もゼロ。" },
    ],
    note: "Windows / Mac 対応 ・ アカウント登録不要 ・ ずっと無料",
    peek: { label: "押した先で、声が文章に変わる瞬間を体験", href: "/download" },
    stats: [
      { n: "¥0", l: "月額・トークン0" },
      { n: "100%", l: "ローカル動作" },
      { n: "∞", l: "使うほど成長" },
    ],
  },
} as const;
