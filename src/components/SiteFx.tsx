"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { viewOf } from "@/lib/views";

/**
 * Visual flair, in the spirit of the Robot Café site but for a 3D-print lab:
 *  - page titles "print" in, layer by layer (public and member pages);
 *  - cards and sections rise in as they scroll into view (public and member);
 *  - a thin print-progress bar shows how far down the page you are;
 *  - on public pages with a mouse: a nozzle cursor that lays a filament trail,
 *    with a G-code readout (G1 X.. Y.. Z..) where Z climbs as you scroll;
 *  - on touch screens: press feedback and a small ring where you tap.
 * Operator and admin pages get only the light touches: they are work tools.
 * Everything is off when the device asks for reduced motion.
 */
export function SiteFx() {
  const path = usePathname();
  const view = viewOf(path);

  // Scroll progress, for the bar and the Z readout.
  useEffect(() => {
    const root = document.documentElement;
    let queued = false;
    const frame = () => {
      queued = false;
      const max = Math.max(1, root.scrollHeight - window.innerHeight);
      root.style.setProperty("--scroll", Math.min(1, window.scrollY / max).toFixed(4));
    };
    const onScroll = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(frame);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    frame();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [path]);

  // Printed titles and scroll reveal, run again on each page.
  useEffect(() => {
    if (view === "operator" || view === "admin") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const h1 = document.querySelector<HTMLElement>("main h1, .page h1");
    if (h1 && !h1.classList.contains("fx-print")) {
      h1.classList.add("fx-print");
      h1.addEventListener("animationend", () => h1.classList.add("fx-printed"), { once: true });
    }
    if (!("IntersectionObserver" in window)) return;
    const targets = document.querySelectorAll<HTMLElement>(".page > section:not(.manifesto), .page > .card, .page .grid > .card, .gallery > *, .figures > *, .manifesto-head, .manifesto-list > li, .glance > li, .terms-cards > li, .site-footer .footer-grid");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("is-in");
            io.unobserve(en.target);
          }
        });
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    let i = 0;
    targets.forEach((el) => {
      // Already shown: leave it. Set up but not yet shown (such as the footer, which stays
      // on screen between pages): watch it again, or it would stay hidden.
      if (el.classList.contains("is-in")) return;
      el.classList.add("reveal");
      el.style.setProperty("--d", `${(i++ % 4) * 0.07}s`);
      io.observe(el);
    });
    // Printing (or saving as PDF) never scrolls, so show everything first.
    const showAll = () => document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-in"));
    window.addEventListener("beforeprint", showAll);
    return () => {
      io.disconnect();
      window.removeEventListener("beforeprint", showAll);
    };
  }, [path, view]);

  // Nozzle cursor with a filament trail: public pages, mouse only.
  useEffect(() => {
    if (view !== "public") return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || calm) return;
    const root = document.documentElement;
    const dot = document.createElement("div");
    dot.className = "fx-nozzle";
    dot.setAttribute("aria-hidden", "true");
    const code = document.createElement("div");
    code.className = "fx-gcode";
    code.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    canvas.className = "fx-trail";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas, dot, code);
    root.classList.add("has-fx-cursor");
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const fit = () => {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const filament = getComputedStyle(root).getPropertyValue("--accent").trim() || "#2F6B4F";

    const TRAIL_MS = 650;
    const HOT = "a, button, [role='button'], label, summary, select, input[type='submit'], input[type='file'], .hero-cell";
    let pts: { x: number; y: number; t: number; jump?: boolean }[] = [];
    let x = -100, y = -100, cx = -100, cy = -100, shown = false, running = false, raf = 0;

    const frame = () => {
      cx += (x - cx) * 0.45;
      cy += (y - cy) * 0.45;
      dot.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      code.style.transform = `translate3d(${cx + 16}px, ${cy + 14}px, 0)`;
      let busy = Math.abs(x - cx) > 0.3 || Math.abs(y - cy) > 0.3;
      if (ctx) {
        const now = performance.now();
        while (pts.length && now - pts[0].t > TRAIL_MS) pts.shift();
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < pts.length; i++) {
          if (pts[i].jump) continue;
          const a = 1 - (now - pts[i].t) / TRAIL_MS;
          ctx.beginPath();
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
          // An extruded bead: thick and solid near the nozzle, thinning as it cools.
          ctx.globalAlpha = Math.max(0, a * 0.55);
          ctx.strokeStyle = filament;
          ctx.lineWidth = 1.5 + a * 3;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (pts.length) busy = true;
      }
      if (busy) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const wake = () => {
      if (!running) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    };
    const onMove = (e: MouseEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!shown) {
        shown = true;
        cx = x;
        cy = y;
        dot.classList.add("on");
        code.classList.add("on");
        pts.push({ x, y, t: performance.now(), jump: true });
      }
      pts.push({ x, y, t: performance.now() });
      const z = (window.scrollY / 100) * 0.2 + 0.2;
      code.textContent = `G1 X${Math.round(e.pageX)} Y${Math.round(e.pageY)} Z${z.toFixed(2)}`;
      wake();
    };
    const onLeave = () => {
      shown = false;
      dot.classList.remove("on");
      code.classList.remove("on");
    };
    const onOver = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!t.closest) return;
      const text = !!t.closest("input:not([type='submit']):not([type='file']):not([type='checkbox']):not([type='radio']), textarea, [contenteditable]");
      dot.classList.toggle("text", text);
      code.classList.toggle("off", text);
      dot.classList.toggle("hot", !text && !!t.closest(HOT));
    };
    const onDown = () => dot.classList.add("down");
    const onUp = () => dot.classList.remove("down");
    document.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("mouseup", onUp);
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("mouseup", onUp);
      window.removeEventListener("resize", fit);
      root.classList.remove("has-fx-cursor");
      canvas.remove();
      dot.remove();
      code.remove();
      pts = [];
    };
  }, [view]);

  // Touch screens: press feedback everywhere, a tap ring outside work pages.
  useEffect(() => {
    if (window.matchMedia("(hover: hover)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ring = !calm && view !== "operator" && view !== "admin";
    let pressed: Element | null = null;
    let y0 = 0;
    const release = () => {
      pressed?.classList.remove("is-pressed");
      pressed = null;
    };
    const onDown = (e: PointerEvent) => {
      const t = (e.target as Element).closest?.(".btn, .btn-outline, .view-switch a, a.card, .gallery > *");
      if (t) {
        pressed = t;
        y0 = window.scrollY;
        t.classList.add("is-pressed");
      }
      if (ring && e.pointerType === "touch") {
        const s = document.createElement("span");
        s.className = "fx-tap";
        s.style.left = `${e.clientX}px`;
        s.style.top = `${e.clientY}px`;
        document.body.appendChild(s);
        window.setTimeout(() => s.remove(), 700);
      }
    };
    const onUp = () => window.setTimeout(release, 120);
    const onScroll = () => {
      if (pressed && Math.abs(window.scrollY - y0) > 8) release();
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, [view]);

  return view === "operator" || view === "admin" ? null : <div className="fx-progress" aria-hidden="true" />;
}
