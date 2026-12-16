"use client";

import { useEffect, useState, type RefObject } from "react";

export type BackdropTone = "light" | "dark";

type RGBA = { r: number; g: number; b: number; a: number };

// Stand-in colour for photos, videos and canvases, whose pixels we can't read.
// Most of the site's imagery is dark or carries a dark overlay, so treat it as dark.
const MEDIA_COLOR: RGBA = { r: 40, g: 40, b: 40, a: 1 };

const COLOR_RE = /rgba?\(([^)]+)\)/g;

function parseColor(value: string): RGBA | null {
  const m = /rgba?\(([^)]+)\)/.exec(value);
  if (!m) return null;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
}

// Average the colour stops of a CSS gradient (computed styles give them as rgb()/rgba()).
function gradientColor(image: string): RGBA | null {
  const stops = image.match(COLOR_RE);
  if (!stops) return null;
  const colors = stops.map(parseColor).filter((c): c is RGBA => c !== null);
  if (!colors.length) return null;
  const n = colors.length;
  return colors.reduce(
    (acc, c) => ({ r: acc.r + c.r / n, g: acc.g + c.g / n, b: acc.b + c.b / n, a: acc.a + c.a / n }),
    { r: 0, g: 0, b: 0, a: 0 }
  );
}

function luminance({ r, g, b }: { r: number; g: number; b: number }) {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

// Colour actually painted at one point of the page, ignoring the elements in `skip`.
function colorAt(x: number, y: number, skip: Element[]): { r: number; g: number; b: number } {
  let r = 0, g = 0, b = 0, alpha = 0;
  const add = (c: RGBA) => {
    const a = c.a * (1 - alpha);
    r += c.r * a; g += c.g * a; b += c.b * a; alpha += a;
  };

  for (const el of document.elementsFromPoint(x, y)) {
    if (skip.some((s) => s.contains(el))) continue;
    // An explicit hint wins: <section data-nav-tone="dark">
    const hint = (el as HTMLElement).dataset?.navTone;
    if (hint === "dark" || hint === "light") {
      add(hint === "dark" ? { r: 0, g: 0, b: 0, a: 1 } : { r: 255, g: 255, b: 255, a: 1 });
      break;
    }
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.opacity === "0") continue;

    const tag = el.tagName;
    if (tag === "IMG" || tag === "VIDEO" || tag === "CANVAS" || tag === "IFRAME") {
      add(MEDIA_COLOR);
    } else {
      const bg = parseColor(style.backgroundColor);
      if (bg && bg.a > 0) add(bg);
      const image = style.backgroundImage;
      if (alpha < 0.99 && image && image !== "none") {
        if (image.includes("url(")) add(MEDIA_COLOR);
        else {
          const grad = gradientColor(image);
          if (grad && grad.a > 0) add(grad);
        }
      }
    }
    if (alpha >= 0.99) break;
  }

  if (alpha < 0.99) {
    // Nothing opaque under the point: fall back to the page background.
    const dark = document.documentElement.classList.contains("dark");
    add(dark ? { r: 10, g: 10, b: 10, a: 1 } : { r: 255, g: 255, b: 255, a: 1 });
  }
  return { r: r / alpha, g: g / alpha, b: b / alpha };
}

/**
 * Watches what is painted behind `ref` (e.g. a floating, see-through navbar)
 * and reports whether it is light or dark, so text on top can pick a readable colour.
 * Returns null until the first measurement, so server HTML falls back to theme colours.
 */
export function useBackdropTone(ref: RefObject<HTMLElement | null>, deps: unknown[] = []): BackdropTone | null {
  const [tone, setTone] = useState<BackdropTone | null>(null);

  useEffect(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const skip = [el];
      const nav = el.closest("nav");
      if (nav) skip.push(nav);

      const y = rect.top + rect.height / 2;
      const xs = [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => rect.left + rect.width * f);
      let total = 0;
      let count = 0;
      for (const x of xs) {
        if (x < 0 || x > window.innerWidth || y < 0 || y > window.innerHeight) continue;
        total += luminance(colorAt(x, y, skip));
        count++;
      }
      if (!count) return;
      const avg = total / count;
      // 0.18 is where black and white text have equal contrast against the colour.
      setTone(avg > 0.18 ? "light" : "dark");
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    // Re-check once images, fonts and client components have settled.
    const timers = [150, 600, 1500].map((ms) => window.setTimeout(schedule, ms));

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Theme switches toggle the `dark` class on <html>.
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return tone;
}
