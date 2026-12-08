"use client";
// ページ全体の背景の映画(2026-12-08 試作)。画面に貼り付けた canvas に、ページ全体の読む位置に合わせてコマを送る。
// 型は遊牧民ラボの lab-film.tsx(scroll-film-site スキル ③ Vercel 版・素の canvas)。違いは「冒頭だけ」でなくページ全体で進むこと。
// 冒頭より下の区画は、各区画が持つ白い薄幕(グラデーション)がこの映画の上にかぶさる。
// - コマは見ている所の前後だけ先に読む
// - 画面が縦長(幅/高さ < 0.9)ならスマホ用の縦のコマに切り替える
// - 検品用: 最初のコマを描いたら window.__ready = true、window.__film = { set, frame }
import { useEffect, useRef } from "react";

export const FILM = {
  frames: 151, // 1場面(10秒)を 15コマ/秒で切り出した数(make_frames.py が出す枚数)。場面を足したらここを増やす
  pcDir: "film/pc",
  spDir: "film/sp",
};

type Frame = ImageBitmap | HTMLImageElement;
const pad = (n: number) => String(n).padStart(4, "0");
const AHEAD = 45;
const BEHIND = 20;
const MAX_LOADING = 8;

export default function FilmBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const N = FILM.frames;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTall = () => window.innerWidth / window.innerHeight < 0.9;
    let tall = isTall();
    let gen = 0;
    const cache = new Map<number, Frame>();
    const loading = new Set<number>();
    let current = 0;
    let drawn = -1;
    let drawnKey = "";
    let raf = 0;
    let alive = true;
    let ready = false;

    const url = (i: number) => `${tall ? FILM.spDir : FILM.pcDir}/f_${pad(i + 1)}.jpg`;
    const free = (f: Frame) => { if ("close" in f) f.close(); };

    const load = (i: number) => {
      if (i < 0 || i >= N || cache.has(i) || loading.has(i)) return;
      loading.add(i);
      const g = gen;
      const img = new Image();
      img.decoding = "async";
      img.src = url(i);
      img.decode()
        .then(async () => {
          let f: Frame = img;
          try { f = await createImageBitmap(img); } catch { /* 古い端末は img のまま */ }
          if (!alive || g !== gen) { free(f); return; }
          cache.set(i, f);
        })
        .catch(() => {})
        .finally(() => { if (g === gen) loading.delete(i); });
    };

    const pump = (c: number) => {
      const order = [c];
      for (let d = 1; d <= AHEAD; d++) { order.push(c + d); if (d <= BEHIND) order.push(c - d); }
      for (const i of order) { if (loading.size >= MAX_LOADING) break; load(i); }
      for (const [i, f] of cache) {
        if (i < c - BEHIND * 2 || i > c + AHEAD * 2) { free(f); cache.delete(i); }
      }
    };

    const nearest = (c: number): number => {
      if (cache.has(c)) return c;
      for (let d = 1; d < 40; d++) {
        if (cache.has(c - d)) return c - d;
        if (cache.has(c + d)) return c + d;
      }
      return -1;
    };

    const resize = () => {
      const t = isTall();
      if (t !== tall) {
        tall = t; gen++;
        for (const f of cache.values()) free(f);
        cache.clear(); loading.clear();
      }
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const iw = tall ? 720 : 1280, ih = tall ? 1280 : 720;
      const cover = Math.max(w / iw, h / ih);
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 1 / cover));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      drawnKey = "";
    };

    const draw = (i: number) => {
      const f = cache.get(i);
      if (!f) return;
      const cw = canvas.width, ch = canvas.height;
      const s = Math.max(cw / f.width, ch / f.height); // 背景なので常に画面いっぱい(はみ出しは切る)
      const dw = f.width * s, dh = f.height * s;
      ctx.drawImage(f, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      drawn = i;
      drawnKey = `${gen}:${i}:${cw}x${ch}`;
      (window as unknown as { __film?: object }).__film = { set: tall ? "sp" : "pc", frame: i };
    };

    const progress = () => {
      const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return Math.min(1, Math.max(0, window.scrollY / total));
    };

    const tick = () => {
      if (!alive) return;
      const target = progress() * (N - 1);
      current = reduce ? target : current + (target - current) * 0.14;
      if (Math.abs(target - current) < 0.02) current = target;
      const c = Math.round(current);
      pump(c);
      const n = nearest(c);
      if (n >= 0 && (n !== drawn || drawnKey !== `${gen}:${n}:${canvas.width}x${canvas.height}`)) {
        draw(n);
        if (!ready) { ready = true; (window as unknown as { __ready?: boolean }).__ready = true; }
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    current = progress() * (N - 1);
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      for (const f of cache.values()) free(f);
      cache.clear();
    };
  }, []);

  return (
    <div className="fixed inset-0 -z-50 bg-[#0b0d12]" aria-hidden="true">
      {/* canvas が動き出すまでの受け皿(1コマ目) */}
      <picture>
        <source media="(max-aspect-ratio: 9/10)" srcSet={`${FILM.spDir}/f_0001.jpg`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${FILM.pcDir}/f_0001.jpg`} alt="" className="absolute inset-0 w-full h-full object-cover" />
      </picture>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
