"use client";
// ダウンロードページ冒頭の全画面スクロール映画(2026-12-08 旦那様「スクロールに従って遊牧民くんが遠くから車で近づいてくる3Dアニメーション」)。
// 動画: ChatGPT の最初の絵(遠くの車)と最後の絵(目の前で止まって手を振る)から、自宅GPUの LTX で作った約10秒・無音。
// コマ: 01_web\261208_growvoice_film\2026-12-08\film\make_frames.py で public/film-dl/pc と sp に 15コマ/秒。
// 3Dの演出: 読む位置でコマを送るのに加えて、画面全体を少しずつ手前へ寄せ(拡大)、奥行きのある板として少し傾ける。
// 冒頭は見出し、最後(車が目の前で止まった所)でダウンロードのボタンを出す。
import { useEffect, useRef, useState, type ReactNode } from "react";

type Frame = ImageBitmap | HTMLImageElement;
const N = 151; // make_frames.py が出した枚数(作り直したら直す)
const pad = (n: number) => String(n).padStart(4, "0");

export default function DlDriveFilm({ title, children }: { title: ReactNode; children: ReactNode }) {
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [p, setP] = useState(0); // 0〜1 の読んだ割合(文字の出し入れ用。粗く更新)

  useEffect(() => {
    const wrap = wrapRef.current, stage = stageRef.current, canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !stage || !canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTall = () => window.innerWidth / window.innerHeight < 0.9;
    let tall = isTall();
    let gen = 0;
    const cache = new Map<number, Frame>();
    const loading = new Set<number>();
    let current = 0, drawn = -1, raf = 0, alive = true, lastP = -1;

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
      return Math.min(1, Math.max(0, -r.top / Math.max(1, wrap.offsetHeight - window.innerHeight)));
    };
    const onResize = () => {
      const t = isTall();
      if (t !== tall) { tall = t; gen++; cache.clear(); loading.clear(); drawn = -1; }
      drawn = -1;
    };
    window.addEventListener("resize", onResize);

    const tick = () => {
      if (!alive) return;
      const pr = progress();
      const target = pr * (N - 1);
      current = reduce ? target : current + (target - current) * 0.15;
      const i = Math.round(current);
      for (let d = 0; d < 30; d++) { load(i + d); load(i - Math.floor(d / 3)); }
      draw(i);
      // 3D: 近づくほど画面全体を手前へ(1.0→1.08)、始めは少し奥へ倒した板から正面へ起こす
      if (!reduce) {
        const q = current / (N - 1);
        stage.style.transform = `perspective(1200px) rotateX(${(1 - q) * 6}deg) scale(${1 + q * 0.08})`;
      }
      if (Math.abs(pr - lastP) > 0.01) { lastP = pr; setP(pr); }
      raf = requestAnimationFrame(tick);
    };
    for (let k = 0; k < 12; k++) load(k);
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);

  const showTitle = p < 0.25;
  const showCta = p > 0.82;

  return (
    <section ref={wrapRef} aria-label="遊牧民くんが車で近づいてくる映画" className="relative bg-[#bfe6f5]" style={{ height: "320vh" }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        <div ref={stageRef} className="absolute inset-0 origin-[50%_60%] will-change-transform">
          {/* canvas が動き出すまでの受け皿(1コマ目) */}
          <picture>
            <source media="(max-aspect-ratio: 9/10)" srcSet="/film-dl/sp/f_0001.jpg" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/film-dl/pc/f_0001.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
          </picture>
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-hidden />
        </div>
        {/* 冒頭の見出し(上に白の影を敷いて読みやすく) */}
        <div className={`absolute inset-x-0 top-0 pt-[max(5rem,12svh)] pb-16 text-center transition-opacity duration-500 ${showTitle ? "opacity-100" : "opacity-0 pointer-events-none"}`}
          style={{ background: "linear-gradient(180deg, rgba(253,251,246,.85), rgba(253,251,246,0))" }}>
          {title}
          <p className="mt-4 text-sm font-bold text-lagoon-700 animate-bounce">↓ スクロールすると、遊牧民くんがやってきます</p>
        </div>
        {/* 車が目の前で止まったら、ダウンロードのボタン */}
        <div className={`absolute inset-x-0 bottom-0 px-4 pt-16 pb-[max(1.5rem,5svh)] transition-all duration-500 ${showCta ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6 pointer-events-none"}`}
          style={{ background: "linear-gradient(0deg, rgba(253,251,246,.92), rgba(253,251,246,0))" }}>
          {children}
        </div>
      </div>
    </section>
  );
}
