"use client";
// ダウンロードページ冒頭の全画面スクロール映画(2026-12-08 _04 旦那様「サングラスのくんがオープンカーで来て、最後は Mac/Windows のボタンを押そうとする。LTX と3Dスクロールを両方」)。
// 動画: ChatGPT の最初の絵(遠くのオープンカー)と最後の絵(目の前でボタンへ手を伸ばす)から、自宅GPUの LTX で作った約10秒・無音。
// コマ: 01_web\261208_growvoice_film\2026-12-08\film\make_frames.py で public/film-dl/pc と sp に 15コマ/秒。
// 3Dの演出(すべて読む位置で決まる。戻せば逆再生):
//   ① コマ送り(映画は読む位置の FILM_END までで終わり、その先は最後のコマで止まる)
//   ② 画面全体の寄りと傾き(奥へ倒した板 → 正面へ起こす)
//   ③ 最後に、本物のダウンロードボタンが奥から手前へ回りながら浮き上がり、くんの手の先(絵の中のボタンの位置)に重なる
//   ④ 冒頭の見出しは1文字ずつ ぼかし→くっきり で浮かぶ(scroll-film-site の章題の技)
import { useEffect, useRef, useState, type ReactNode } from "react";

type Frame = ImageBitmap | HTMLImageElement;
const N = 148; // make_frames.py が出した枚数(作り直したら直す)。sun_drive の0〜4.8秒+sun_reach(手を伸ばす所の作り直し)
const FILM_END = 0.85; // 読む位置のここまでで映画が最後のコマに着く
// ボタンは「映画のコマ」に合わせて飛び出す(くんの手が伸びきる所)。POP_Q = 飛び出し始めるコマの割合
const POP_Q = 0.78, POP_LEN = 0.07, POP_GAP = 0.04; // 手が伸びきるのは動画の約7.8秒(9.9秒中) // 2つ目(Mac)は少し遅れて
// ボタンは画面の中央(コマの幅・高さに対する割合)。飛び出す元 = くんの手の先(最後のコマで PC 約 (0.3, 0.5))
const BTN_AT = { pc: { x: 0.5, y: 0.72 }, sp: { x: 0.5, y: 0.7 } };
const HAND_AT = { pc: { x: 0.3, y: 0.5 }, sp: { x: 0.12, y: 0.5 } };
const pad = (n: number) => String(n).padStart(4, "0");
const clamp = (v: number) => Math.min(1, Math.max(0, v));
// 行きすぎて戻る(ポンッと飛び出す)
const easeOutBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export default function DlDriveFilm({ eyebrow, title, children }: { eyebrow: ReactNode; title: string; children: ReactNode }) {
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const btnRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0); // 0〜1 の読んだ割合(文字の出し入れ用。粗く更新)

  useEffect(() => {
    const wrap = wrapRef.current, stage = stageRef.current, canvas = canvasRef.current, btn = btnRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !stage || !canvas || !ctx || !btn) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTall = () => window.innerWidth / window.innerHeight < 0.9;
    let tall = isTall();
    let gen = 0;
    const cache = new Map<number, Frame>();
    const loading = new Set<number>();
    let current = 0, drawn = -1, raf = 0, alive = true, lastP = -1;
    let mx = 0, my = 0; // マウスの位置(-1〜1)。ボタンの傾きに使う
    let handDx = 0, handDy = 0; // ボタンの中心から手の先までの差(px)

    const url = (i: number) => `/film-dl/${tall ? "sp" : "pc"}/f_${pad(i + 1)}.jpg`;
    const load = (i: number) => {
      if (i < 0 || i >= N || cache.has(i) || loading.has(i) || loading.size > 8) return;
      loading.add(i);
      const g = gen;
      const img = new Image();
      img.src = url(i);
      img.decode().then(async () => {
        let f: Frame = img;
        try { f = await createImageBitmap(img); } catch { /* 古い端末は img のまま */ }
        if (!alive || g !== gen) return;
        cache.set(i, f);
      }).catch(() => {}).finally(() => loading.delete(i));
    };
    const nearest = (i: number) => {
      for (let d = 0; d < N; d++) {
        if (cache.has(i - d)) return i - d;
        if (cache.has(i + d)) return i + d;
      }
      return -1;
    };
    // コマを cover で敷いた時の、絵の中のボタンの位置(画面の px)
    const place = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      const fw = tall ? 720 : 1280, fh = tall ? 1280 : 720;
      const s = Math.max(w / fw, h / fh);
      const at = tall ? BTN_AT.sp : BTN_AT.pc;
      const x = (w - fw * s) / 2 + at.x * fw * s;
      const y = (h - fh * s) / 2 + at.y * fh * s;
      const yy = Math.min(y, h - (tall ? 150 : 80));
      btn.style.left = `${x}px`;
      btn.style.top = `${yy}px`;
      // 飛び出す元(手の先)までの差
      const ha = tall ? HAND_AT.sp : HAND_AT.pc;
      handDx = (w - fw * s) / 2 + ha.x * fw * s - x;
      handDy = (h - fh * s) / 2 + ha.y * fh * s - yy;
    };
    const draw = (i: number) => {
      const k = nearest(i);
      if (k < 0 || k === drawn) return;
      const f = cache.get(k)!;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth * dpr, h = canvas.clientHeight * dpr;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const fw = "width" in f ? f.width : 1, fh = "height" in f ? f.height : 1;
      const s = Math.max(w / fw, h / fh);
      ctx.drawImage(f, (w - fw * s) / 2, (h - fh * s) / 2, fw * s, fh * s);
      drawn = k;
    };
    const progress = () => {
      const r = wrap.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, wrap.offsetHeight - window.innerHeight));
    };
    const onResize = () => {
      const t = isTall();
      if (t !== tall) { tall = t; gen++; cache.clear(); loading.clear(); }
      drawn = -1;
      place();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    place();

    let tx = 0, ty = 0;
    const pops = Array.from(btn.querySelectorAll<HTMLElement>(".dl-pop"));
    const tick = () => {
      if (!alive) return;
      const pr = progress();
      const target = clamp(pr / FILM_END) * (N - 1);
      current = reduce ? target : current + (target - current) * 0.15;
      const i = Math.round(current);
      for (let d = 0; d < 30; d++) { load(i + d); load(i - Math.floor(d / 3)); }
      draw(i);
      const q = current / (N - 1);
      // ③ くんの手が伸びきるコマで、ボタンが手の先から1つずつ飛び出し、画面の中央に並ぶ
      const t = pops.map((_, k) => clamp((q - POP_Q - k * POP_GAP) / POP_LEN));
      const b = Math.min(...t, 1);
      if (!reduce) {
        // ② 近づくほど画面全体を手前へ(1.0→1.08)、最後はくんの手元へもう少し寄る(+0.04)
        const push = clamp((pr - FILM_END) / (1 - FILM_END)) * 0.04;
        stage.style.transform = `perspective(1200px) rotateX(${(1 - q) * 6}deg) scale(${1 + q * 0.08 + push})`;
        // 着いたら PC はマウスで少し傾く
        tx += (b * -my * 8 - tx) * 0.1;
        ty += (b * mx * 10 - ty) * 0.1;
        btn.style.transform = `translate(-50%,-50%) perspective(900px) rotateX(${tx}deg) rotateY(${ty}deg)`;
        pops.forEach((el, k) => {
          const e = easeOutBack(t[k]), r = 1 - clamp(e);
          // 手の先(奥・小さい)から、回りながら手前へ飛び出す
          el.style.transform =
            `translate3d(${handDx * r}px, ${handDy * r}px, ${-500 * r}px) rotateY(${(k ? 1 : -1) * 35 * r}deg) rotateX(${30 * r}deg) scale(${0.15 + 0.85 * e})`;
          el.style.opacity = String(clamp(t[k] * 4));
        });
      } else {
        btn.style.transform = "translate(-50%,-50%)";
        pops.forEach((el, k) => { el.style.opacity = t[k] > 0 ? "1" : "0"; });
      }
      btn.style.opacity = "1";
      btn.style.pointerEvents = b > 0.6 ? "auto" : "none";
      if (Math.abs(pr - lastP) > 0.01) { lastP = pr; setP(pr); }
      raf = requestAnimationFrame(tick);
    };
    for (let k = 0; k < 12; k++) load(k);
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false; cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  const showTitle = p < 0.22;
  const showNote = p > FILM_END;

  return (
    <section ref={wrapRef} aria-label="サングラスの遊牧民くんがオープンカーで来て、ダウンロードのボタンを押そうとする映画" className="relative bg-[#bfe6f5]" style={{ height: "420vh" }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        <div ref={stageRef} className="absolute inset-0 origin-[50%_60%] will-change-transform">
          {/* canvas が動き出すまでの受け皿(1コマ目) */}
          <picture>
            <source media="(max-aspect-ratio: 9/10)" srcSet="/film-dl/sp/f_0001.jpg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/film-dl/pc/f_0001.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
          </picture>
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-hidden />
          {/* ③ くんが押そうとしているボタン = 本物のダウンロードボタン */}
          <div ref={btnRef} className="absolute z-10 w-max max-w-[92vw] will-change-transform" style={{ opacity: 0, left: "50%", top: "80%" }}>
            {children}
          </div>
        </div>
        {/* 冒頭の見出し(上に白の影を敷いて読みやすく。④ 1文字ずつ浮かぶ) */}
        <div className={`absolute inset-x-0 top-0 pt-[max(5rem,12svh)] pb-16 text-center transition-opacity duration-500 ${showTitle ? "opacity-100" : "opacity-0 pointer-events-none"}`}
          style={{ background: "linear-gradient(180deg, rgba(253,251,246,.85), rgba(253,251,246,0))" }}>
          {eyebrow}
          <h1 className="font-display font-bold text-[clamp(2rem,1.3rem+3vw,3.4rem)] leading-tight mt-1" aria-label={title.replace(/\n/g, "")}>
            {title.split("\n").map((line, li, lines) => (
              <span key={li} className="inline-block" aria-hidden>
                {Array.from(line).map((ch, ci) => {
                  const n = lines.slice(0, li).reduce((a, l) => a + l.length, 0) + ci;
                  return <span key={ci} className="dl-char" style={{ animationDelay: `${n * 34}ms` }}>{ch}</span>;
                })}
                {li < lines.length - 1 && <br className="sm:hidden" />}
              </span>
            ))}
          </h1>
          <p className="mt-4 text-sm font-bold text-lagoon-700 animate-bounce">↓ スクロールすると、遊牧民くんがやってきます</p>
        </div>
        {/* ボタンが着いたら、下に小さな一言(白の影の上) */}
        <div className={`absolute inset-x-0 bottom-0 px-4 pt-10 pb-[max(1rem,3svh)] text-center transition-opacity duration-500 ${showNote ? "opacity-100" : "opacity-0"}`}
          style={{ background: "linear-gradient(0deg, rgba(253,251,246,.9), rgba(253,251,246,0))" }}>
          <p className="text-sm font-bold text-ink-soft [word-break:auto-phrase]">月額0円・ずっと無料 ・ 登録不要 ・ <wbr />やめる時はフォルダを消すだけ</p>
        </div>
      </div>
    </section>
  );
}
