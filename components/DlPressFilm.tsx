"use client";
// ダウンロードページ冒頭の「遊牧民くんが3Dのダウンロードボタンを押す」動画(2026-12-08)。
// 動画は自宅GPUの LTX(ChatGPT の最初と最後の絵から作った約10秒・無音)を、行って戻るループにした mp4。
// 3Dの演出: 枠ごと奥行きのある板にして、マウスの位置で少し傾ける(スマホと「動きを減らす」設定では傾けず、ゆっくり浮かぶだけ)。
import { useEffect, useRef } from "react";

export default function DlPressFilm() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (reduce || !fine) return;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2; // -1〜1
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      card.style.transform = `rotateY(${cx * 7}deg) rotateX(${-cy * 5}deg) translateZ(0)`;
      card.style.setProperty("--gx", `${50 + cx * 30}%`);
      card.style.setProperty("--gy", `${30 + cy * 20}%`);
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="dl-stage mx-auto w-full max-w-[720px]" style={{ perspective: "1100px" }}>
      <div
        ref={cardRef}
        className="dl-card relative rounded-[28px] overflow-hidden border-4 border-white bg-sand-50 shadow-[0_30px_70px_rgba(7,59,76,.28),0_8px_0_rgba(7,59,76,.10)] will-change-transform"
        style={{ transformStyle: "preserve-3d" }}
      >
        <video
          className="block w-full aspect-[16/9] object-cover"
          src="/img/dl-press.mp4"
          poster="/img/dl-press.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="遊牧民くんが大きなダウンロードボタンを押すアニメーション"
        />
        {/* 光沢(マウスで動く)。板の表面にガラスが乗っているように見せる */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(60% 50% at var(--gx,50%) var(--gy,30%), rgba(255,255,255,.28), transparent 70%)" }}
          aria-hidden
        />
      </div>
    </div>
  );
}
