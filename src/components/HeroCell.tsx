"use client";
import { useEffect, useRef } from "react";

// The large battery-cell illustration for the front page, from
// media/dcel-logo-set (dcel-hero-battery.svg). Inline so it can move:
// it floats, tilts in 3D towards the pointer, its leaves lean towards the
// pointer and rustle when it comes close, and a click or tap gives it a
// charge (a bounce, a pulse and a flick of the leaves). On touch screens a
// tap anywhere makes it look that way, then settle. Still for reduced motion.

export function HeroCell({ tags = [] }: { tags?: readonly string[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    // target and current: x, y in -1..1 (pointer direction), near 0..1
    const t = { x: 0, y: 0, near: 0 };
    const c = { x: 0, y: 0, near: 0, kick: 0 };
    let raf = 0;
    let running = false;
    let settle: number | undefined;

    const frame = () => {
      c.x += (t.x - c.x) * 0.08;
      c.y += (t.y - c.y) * 0.08;
      c.near += (t.near - c.near) * 0.1;
      c.kick *= 0.9;
      el.style.setProperty("--tx", c.x.toFixed(4));
      el.style.setProperty("--ty", c.y.toFixed(4));
      el.style.setProperty("--near", c.near.toFixed(4));
      el.style.setProperty("--kick", c.kick.toFixed(4));
      const busy = Math.abs(t.x - c.x) + Math.abs(t.y - c.y) + Math.abs(t.near - c.near) + Math.abs(c.kick) > 0.002;
      if (busy) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const wake = () => {
      if (!running) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    };
    const aim = (px: number, py: number) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height / 2);
      const reach = Math.max(window.innerWidth, 600) * 0.5;
      t.x = Math.max(-1, Math.min(1, dx / reach));
      t.y = Math.max(-1, Math.min(1, dy / reach));
      const d = Math.hypot(dx, dy);
      t.near = Math.max(0, Math.min(1, 1 - (d - r.width * 0.35) / (r.width * 0.9)));
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") aim(e.clientX, e.clientY);
    };
    const onLeave = () => {
      t.x = t.y = t.near = 0;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      aim(e.clientX, e.clientY);
      window.clearTimeout(settle);
      settle = window.setTimeout(onLeave, 1400);
    };
    const charge = () => {
      c.kick = 1;
      el.classList.remove("zap");
      void el.offsetWidth; // restart the animation
      el.classList.add("zap");
      wake();
    };
    const onAnimEnd = (e: AnimationEvent) => {
      if (e.animationName === "zap") el.classList.remove("zap");
    };

    if (fine) {
      document.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("mouseleave", onLeave);
    }
    document.addEventListener("pointerdown", onDown, { passive: true });
    el.addEventListener("click", charge);
    el.addEventListener("animationend", onAnimEnd);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("pointerdown", onDown);
      el.removeEventListener("click", charge);
      el.removeEventListener("animationend", onAnimEnd);
    };
  }, []);

  return (
    <div className="hero-cell" ref={ref} aria-hidden="true">
      <div className="hero-tilt">
        <span className="hero-pulse" />
        <svg viewBox="0 0 260 260">
          <g transform="translate(130 132) rotate(32) translate(-120 -118)">
            <defs>
              <clipPath id="hc-top"><path d="M70 62V100A50 14 0 0 0 170 100V62Z" /></clipPath>
              <clipPath id="hc-bot"><path d="M70 178A50 14 0 0 0 170 178V205A50 14 0 0 1 70 205Z" /></clipPath>
            </defs>
            <path d="M70 62V205A50 14 0 0 0 170 205V62Z" fill="#F6F3EC" />
            <path d="M70 62V100A50 14 0 0 0 170 100V62Z" fill="#1F2421" />
            <path d="M70 178A50 14 0 0 0 170 178V205A50 14 0 0 1 70 205Z" fill="#1F2421" />
            <rect x="76" y="50" width="13" height="80" fill="#5A615C" clipPath="url(#hc-top)" />
            <rect x="76" y="160" width="13" height="70" fill="#5A615C" clipPath="url(#hc-bot)" />
            <path d="M96 120H120C142 120 155 135 155 153C155 171 142 186 120 186H96ZM110 133V173H120C133 173 141 164 141 153C141 142 133 133 120 133Z" fill="#1F2421" fillRule="evenodd" />
            <path className="hc-plus" d="M117.75 84H122.25V89.75H128V94.25H122.25V100H117.75V94.25H112V89.75H117.75Z" fill="#F6F3EC" />
            <rect x="110" y="203.5" width="20" height="4.5" rx="1" fill="#F6F3EC" />
            <path d="M70 62V205A50 14 0 0 0 170 205V62Z" fill="none" stroke="#1F2421" strokeWidth="4.5" strokeLinejoin="round" />
            <path d="M70 100A50 14 0 0 0 170 100M70 178A50 14 0 0 0 170 178" fill="none" stroke="#1F2421" strokeWidth="4.5" />
            <ellipse cx="120" cy="62" rx="50" ry="14" fill="#BDB9A9" stroke="#1F2421" strokeWidth="4.5" />
            <ellipse cx="120" cy="62" rx="36" ry="9" fill="#F6F3EC" stroke="#1F2421" strokeWidth="3.5" />
            <path d="M105 45V59A15 5 0 0 0 135 59V45Z" fill="#BDB9A9" stroke="#1F2421" strokeWidth="3.5" strokeLinejoin="round" />
            <ellipse cx="120" cy="45" rx="15" ry="5" fill="#F6F3EC" stroke="#1F2421" strokeWidth="3.5" />
            <path d="M120 45C118 36 124 28 120 20" fill="none" stroke="#1F2421" strokeWidth="3.4" strokeLinecap="round" />
            <path className="hc-leaf-l" d="M120.5 24C108 26 97 19 94 7C108 4 119.5 11 120.5 24Z" fill="#2F6B4F" stroke="#1F2421" strokeWidth="2.8" strokeLinejoin="round" />
            <path className="hc-leaf-r" d="M120.5 20C123 10 135 4 148 6C147 19 136 25 120.5 20Z" fill="#2F6B4F" stroke="#1F2421" strokeWidth="2.8" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
      {/* The principles float around the cell (wide screens), each at its own depth. */}
      {tags.map((t, i) => (
        <span key={t} className={`hero-tag hero-tag-${i + 1}`}>{t}</span>
      ))}
    </div>
  );
}
