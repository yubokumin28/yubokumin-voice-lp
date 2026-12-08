"use client";
// トップの冒頭の映画(2026-12-08)。背の高い区画の中に canvas を貼り付け、読む位置に合わせてコマを送る。
// 型は遊牧民ラボの lab-film.tsx(scroll-film-site スキル ③ Vercel 版・素の canvas・ライブラリなし)。音は無し。
// 文言は lib/film.ts の GROW_FILM。遊牧民くんは絵の右寄りにいるので、文字は PC では左、スマホでは下に置く。
// - コマは見ている所の前後だけ先に読む(全部を先に読むと重くなり、最初の表示が遅れる)
// - 画面が縦長(幅/高さ < 0.9)ならスマホ用の縦のコマに切り替える
// - 検品用: ?jump=<px> でその位置に着地、最初のコマを描いたら window.__ready = true、window.__film = { set, frame }
import { useEffect, useRef, useState } from "react";
import { GROW_FILM } from "@/lib/film";

type Frame = ImageBitmap | HTMLImageElement;
const pad = (n: number) => String(n).padStart(4, "0");
const AHEAD = 60; // 先に読むコマ(約4秒)
const BEHIND = 24; // 後ろに残すコマ
const MAX_LOADING = 8;
// page(B案)の時、冒頭の1画面に出し続ける章(Hero と同じ中身)
const HERO_I = GROW_FILM.chapters.findIndex((c) => "hero" in c && c.hero);

export default function GrowFilm() {
  const wrapRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [chapter, setChapter] = useState(0);
  // A案 / B案(?plan=a|b)。B案の時は <html> に plan-b を付け、globals.css で下の区画の写真を隠す
  const [plan, setPlan] = useState<"a" | "b">(GROW_FILM.defaultPlan);
  const PAGE = plan === "b";

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("plan");
    if (q === "a" || q === "b") setPlan(q);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("plan-b", PAGE);
  }, [PAGE]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;

    const N = GROW_FILM.frames;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTall = () => window.innerWidth / window.innerHeight < 0.9;
    let tall = isTall();
    let gen = 0; // 縦横が切り替わったら番号を進め、古い読み込みを捨てる
    const cache = new Map<number, Frame>();
    const loading = new Set<number>();
    let current = 0;
    let drawn = -1;
    let drawnKey = "";
    let raf = 0;
    let alive = true;
    let lastChapter = 0;
    let ready = false;

    const url = (i: number) => `${tall ? GROW_FILM.spDir : GROW_FILM.pcDir}/f_${pad(i + 1)}.jpg`;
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
          try { f = await createImageBitmap(img); } catch { /* 古い端末は img のまま描く */ }
          if (!alive || g !== gen) { free(f); return; }
          cache.set(i, f);
        })
        .catch(() => {})
        .finally(() => { if (g === gen) loading.delete(i); });
    };

    // 見ている所から近い順に読む。遠くなったコマは手放す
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
        tall = t;
        gen++;
        for (const f of cache.values()) free(f);
        cache.clear();
        loading.clear();
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const iw = tall ? 720 : 1280;
      const ih = tall ? 1280 : 720;
      // 元の絵の細かさを超えて大きく描かない(重くなるだけ)
      const cover = Math.max(w / iw, h / ih);
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 1 / cover));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      drawnKey = "";
    };

    const draw = (i: number) => {
      const f = cache.get(i);
      if (!f) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const s = Math.max(cw / f.width, ch / f.height);
      const dw = f.width * s;
      const dh = f.height * s;
      // 横に余る時は右寄せ(遊牧民くんが右にいるので、切れるのは左の余白の側にする)
      const dx = dw > cw ? cw - dw : (cw - dw) / 2;
      ctx.fillStyle = "#0b0d12";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(f, dx, (ch - dh) / 2, dw, dh);
      drawn = i;
      drawnKey = `${gen}:${i}:${cw}x${ch}`;
      (window as unknown as { __film?: object }).__film = { set: tall ? "sp" : "pc", frame: i };
    };

    // 読んだ割合(0〜1)。page はページ全体、section は映画の区画の中で測る
    const progress = () => {
      const vh = window.innerHeight;
      if (PAGE) {
        const total = Math.max(1, document.documentElement.scrollHeight - vh);
        return Math.min(1, Math.max(0, window.scrollY / total));
      }
      const r = wrap.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, wrap.offsetHeight - vh)));
    };

    const tick = () => {
      if (!alive) return;
      const rect = wrap.getBoundingClientRect();
      const vh = window.innerHeight;
      const inView = PAGE || (rect.bottom > 0 && rect.top < vh);
      const p = progress();
      const target = p * (N - 1);
      current = reduce ? target : current + (target - current) * 0.14;
      if (Math.abs(target - current) < 0.02) current = target;
      const c = Math.round(current);

      if (inView || !ready) {
        pump(c);
        const n = nearest(c);
        if (n >= 0 && (n !== drawn || drawnKey !== `${gen}:${n}:${canvas.width}x${canvas.height}`)) {
          draw(n);
          if (!ready) { ready = true; (window as unknown as { __ready?: boolean }).__ready = true; }
        }
      }

      const ci = GROW_FILM.chapters.findIndex((x) => c >= x.from && c <= x.to);
      if (ci !== lastChapter) {
        lastChapter = ci;
        setChapter(ci);
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    const jump = new URLSearchParams(window.location.search).get("jump");
    if (jump) {
      window.scrollTo(0, Number(jump));
    }
    current = progress() * (N - 1);
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      for (const f of cache.values()) free(f);
      cache.clear();
    };
  }, [PAGE]);

  const shown = PAGE ? HERO_I : chapter;
  const cur = GROW_FILM.chapters[shown];
  const isHero = !!cur && "hero" in cur && cur.hero;
  const hasCta = !!cur && (("cta" in cur && cur.cta) || isHero);
  const H = GROW_FILM.hero;

  const media = (
    <>
      {/* canvas が動き出すまでの受け皿(1コマ目) */}
      <picture>
        <source media="(max-aspect-ratio: 9/10)" srcSet={`${GROW_FILM.spDir}/f_0001.jpg`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${GROW_FILM.pcDir}/f_0001.jpg`} alt="" className="absolute inset-0 w-full h-full object-cover object-right" />
      </picture>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-hidden />
    </>
  );

  return (
    <>
    {/* page: 映画を画面に貼り付けてページ全体の背景にする。下の区画は各区画の白い薄幕がかぶさる */}
    {PAGE && <div className="fixed inset-0 -z-50 bg-[#0b0d12]" aria-hidden>{media}</div>}
    <section
      ref={wrapRef}
      id="film"
      aria-label={GROW_FILM.label}
      className={PAGE ? "relative" : "relative bg-[#0b0d12]"}
      style={PAGE ? undefined : { height: `${GROW_FILM.heightVh}vh` }}
    >
      <div className={`${PAGE ? "relative" : "sticky top-0"} h-[100svh] w-full overflow-hidden`}>
        {!PAGE && media}
        {/* 文字を読みやすくする影(PC は左から、スマホは下から) */}
        <div
          className="absolute inset-0 pointer-events-none hidden md:block"
          aria-hidden
          style={{ background: "linear-gradient(90deg, rgba(4,20,32,.78) 0%, rgba(4,20,32,.5) 30%, rgba(4,20,32,.1) 52%, transparent 62%)" }}
        />
        <div
          className="absolute inset-0 pointer-events-none md:hidden"
          aria-hidden
          style={{ background: "linear-gradient(0deg, rgba(4,20,32,.88) 0%, rgba(4,20,32,.6) 32%, transparent 58%)" }}
        />
        {/* 最後の章(Hero と同じ中身)は文字が多いので、スマホだけ影を上まで伸ばす */}
        <div
          className={`absolute inset-0 pointer-events-none md:hidden transition-opacity duration-700 ${isHero ? "opacity-100" : "opacity-0"}`}
          aria-hidden
          style={{ background: "linear-gradient(0deg, rgba(4,20,32,.75) 0%, rgba(4,20,32,.55) 55%, rgba(4,20,32,.15) 80%, transparent 92%)" }}
        />

        {GROW_FILM.chapters.map((c, i) => {
          if (PAGE && i !== HERO_I) return null; // page は冒頭の1画面に Hero の文字だけ出す
          const on = shown === i;
          const brand = "brand" in c && c.brand;
          if ("hero" in c && c.hero) {
            // LP の Hero 区画と同じ中身。画面の高さに収まるよう少し小さめにし、スマホでは数字を省く
            return (
              <div
                key={i}
                className={`absolute inset-x-0 bottom-0 md:inset-y-0 flex items-end md:items-center transition-all duration-700 ease-out ${
                  on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
                }`}
                aria-hidden={!on}
              >
                <div className="mx-auto w-[min(100%-2rem,1200px)] md:pt-[68px]">
                  <div className="max-w-[36rem] pb-8 md:pb-0 text-white [text-shadow:0_2px_14px_rgba(4,24,44,.72)]">
                    <p className="text-[11px] md:text-sm tracking-[.18em] text-lagoon-200">{c.eyebrow}</p>
                    <p className="font-latin font-extrabold tracking-tight leading-none mt-2 md:mt-3 text-[clamp(2.6rem,1.6rem+5vw,5.6rem)] [@media(max-height:700px)]:text-[3.6rem]">
                      Grow <span className="bg-gradient-to-br from-sun via-[#ff9b76] to-coral bg-clip-text text-transparent [text-shadow:none]">Voice</span>
                    </p>
                    <p className="text-lagoon-100 tracking-[.14em] mt-1.5 text-[clamp(.85rem,.75rem+.4vw,1.1rem)]">{H.kana}</p>
                    <p className="display-1 mt-2 md:mt-3 mb-3 md:mb-4 text-[clamp(1.35rem,1rem+2.2vw,2.6rem)]">
                      <span className="bg-gradient-to-br from-sun via-[#ff9b76] to-coral bg-clip-text text-transparent [text-shadow:none]">{H.subAccent}</span>
                      {H.sub}
                    </p>
                    <div className="text-[clamp(.9rem,.82rem+.4vw,1.15rem)] leading-relaxed space-y-1 md:space-y-1.5 [text-wrap:pretty]">
                      {H.lines.map((ln, k) => (
                        <p key={k}>
                          {"accent" in ln && <strong className="text-sun">{ln.accent}</strong>}
                          {"text" in ln && ln.text}
                          {"strong" in ln && <strong className="text-sun">{ln.strong}</strong>}
                        </p>
                      ))}
                    </div>
                    <div className="mt-5 md:mt-6 flex flex-wrap gap-3">
                      <a
                        href={GROW_FILM.ctaPrimary.href}
                        tabIndex={on ? 0 : -1}
                        className="inline-flex items-center gap-2 min-h-12 rounded-full px-7 text-base font-bold text-ink bg-gradient-to-br from-sun to-coral shadow-[0_10px_30px_rgba(255,122,89,.35)] hover:brightness-105"
                      >
                        {GROW_FILM.ctaPrimary.label}
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                      </a>
                      <a
                        href={GROW_FILM.ctaSecondary.href}
                        tabIndex={on ? 0 : -1}
                        className="inline-flex items-center min-h-12 rounded-full border border-white/60 bg-white/10 px-6 text-base text-white hover:bg-white/20"
                      >
                        {GROW_FILM.ctaSecondary.label}
                      </a>
                    </div>
                    <p className="mt-2.5 text-xs md:text-sm text-lagoon-100/90">{H.note}</p>
                    <a
                      href={H.peek.href}
                      tabIndex={on ? 0 : -1}
                      className="group mt-3 md:mt-4 inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/30 backdrop-blur-md px-4 py-2 text-xs md:text-sm text-lagoon-100 hover:bg-white/20 transition-colors [text-shadow:none]"
                    >
                      <span className="text-base" aria-hidden>👀</span>
                      <span>{H.peek.label}</span>
                      <span className="transition-transform group-hover:translate-x-1" aria-hidden>→</span>
                    </a>
                    <div className="hidden md:flex gap-x-10 gap-y-4 mt-7 flex-wrap items-end">
                      {H.stats.map((s) => (
                        <div key={s.l}>
                          <div className="font-latin font-extrabold text-sun leading-none text-[clamp(1.5rem,1rem+2vw,2.6rem)]">{s.n}</div>
                          <div className="text-xs text-lagoon-200 tracking-wider mt-1">{s.l}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div
              key={i}
              className={`absolute inset-x-0 bottom-0 md:inset-y-0 flex items-end md:items-center transition-all duration-700 ease-out ${
                on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
              }`}
              aria-hidden={!on}
            >
              <div className="mx-auto w-[min(100%-2rem,1200px)]">
                <div className="max-w-[34rem] pb-20 md:pb-0 text-white [text-shadow:0_2px_14px_rgba(4,24,44,.7)]">
                  <p className="text-xs md:text-sm tracking-[.18em] text-lagoon-200">{c.eyebrow}</p>
                  {brand ? (
                    <p className="font-latin font-extrabold tracking-tight leading-none mt-3 text-[clamp(3rem,1.8rem+6vw,6.5rem)]">
                      Grow <span className="bg-gradient-to-br from-sun via-[#ff9b76] to-coral bg-clip-text text-transparent [text-shadow:none]">Voice</span>
                    </p>
                  ) : (
                    <p className="display-1 mt-3 leading-tight text-[clamp(1.9rem,1.2rem+3vw,3.6rem)] [word-break:keep-all] [overflow-wrap:anywhere]">
                      {c.title}
                    </p>
                  )}
                  {c.body && <p className="mt-4 text-[clamp(1rem,.9rem+.5vw,1.25rem)] leading-relaxed text-white/95">{c.body}</p>}
                  {"cta" in c && c.cta && (
                    <div className="mt-7 flex flex-wrap gap-3">
                      <a
                        href={GROW_FILM.ctaPrimary.href}
                        tabIndex={on ? 0 : -1}
                        className="inline-flex items-center gap-2 min-h-12 rounded-full px-7 text-base font-bold text-ink bg-gradient-to-br from-sun to-coral shadow-[0_10px_30px_rgba(255,122,89,.35)] hover:brightness-105"
                      >
                        {GROW_FILM.ctaPrimary.label}
                        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                      </a>
                      <a
                        href={GROW_FILM.ctaSecondary.href}
                        tabIndex={on ? 0 : -1}
                        className="inline-flex items-center min-h-12 rounded-full border border-white/60 px-6 text-base text-white hover:bg-white/10"
                      >
                        {GROW_FILM.ctaSecondary.label}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {!hasCta && (
          <a
            href={GROW_FILM.skipHref}
            className="absolute bottom-5 right-4 md:right-8 z-10 inline-flex items-center gap-1.5 min-h-11 rounded-full bg-black/35 backdrop-blur px-4 text-sm text-white/90 border border-white/20 hover:bg-black/50"
          >
            {GROW_FILM.skip}
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="M12 5v14M6 13l6 6 6-6" /></svg>
          </a>
        )}
      </div>
    </section>
    {/* 見比べ用の切り替え(lib/film.ts の planSwitch)。押すと ?plan=a / ?plan=b で読み直す */}
    {GROW_FILM.planSwitch && (
      <div className="fixed bottom-4 left-4 z-[60] flex rounded-full bg-black/60 backdrop-blur p-1 text-sm text-white border border-white/20">
        {(["a", "b"] as const).map((p) => (
          <a
            key={p}
            href={`?plan=${p}`}
            className={`min-h-9 px-3 inline-flex items-center rounded-full ${plan === p ? "bg-white text-black font-bold" : "text-white/80 hover:text-white"}`}
          >
            {p === "a" ? "A案" : "B案"}
          </a>
        ))}
      </div>
    )}
    </>
  );
}
