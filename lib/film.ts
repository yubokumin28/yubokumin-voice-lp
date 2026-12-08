// 冒頭の映画の文言と設定(2026-12-08)。「ここの言葉を変えて」はこのファイルだけ直せば済む。
// コマは 01_web\261208_growvoice_film\2026-12-08\film の stitch.py → make_frames.py で作る(15コマ/秒)。
// 章の from / to はコマの番号(0 始まり)。場面の境目の溶かし(1.2秒)の間は文字を出さない。
export const GROW_FILM = {
  frames: 810, // make_frames.py が出した枚数。場面を足したらここも直す
  pcDir: "film/pc",
  spDir: "film/sp",
  heightVh: 520, // 映画の区画の高さ。大きいほどゆっくり進む
  label: "Grow Voice の映画",
  skip: "説明へ進む",
  skipHref: "#hero",
  ctaPrimary: { label: "無料で使う", href: "/download" },
  ctaSecondary: { label: "仕組みを見る", href: "#how" },
  chapters: [
    { from: 0, to: 118, eyebrow: "Voice Input Tool ・ 音声入力ツール", title: "Grow Voice", body: "打ち続ける夜に、疲れていませんか。", cta: true, brand: true },
    { from: 142, to: 250, eyebrow: "押して、話す", title: "押して、話すだけ。", body: "ボタンを押して話せば、整った文章がそのまま入る。" },
    { from: 274, to: 382, eyebrow: "声が文章に", title: "声が、そのまま文章に。", body: "考えた速さのまま、言葉を残せる。" },
    { from: 406, to: 514, eyebrow: "育つ辞書", title: "使うほど、あなたの言葉に。", body: "使うほど、あなたの言葉づかいに育っていく。" },
    { from: 538, to: 646, eyebrow: "浮いた時間で", title: "空いた時間で、好きな場所へ。", body: "完全ローカル。月額もトークン消費もゼロ。" },
    { from: 670, to: 809, eyebrow: "Grow Voice", title: "さあ、話してみよう。", body: "Windows / Mac 対応 ・ アカウント登録不要 ・ ずっと無料", cta: true },
  ],
} as const;
