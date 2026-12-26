"use client";

import { useEffect, useState, type RefObject } from "react";

export type BackdropTone = "light" | "dark";

type RGBA = { r: number; g: number; b: number; a: number };

// Stand-in colour for photos, videos and canvases, whose pixels we can't read.
// Most of the site's imagery is dark or carries a dark overlay, so treat it as dark.
const MEDIA_COLOR: RGBA = { r: 40, g: 40, b: 40, a: 1 };

const GAP_MS = 140;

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
  // Weight each stop by its alpha, so transparent stops don't pull the colour towards black.
  const weight = colors.reduce((sum, c) => sum + c.a, 0);
  if (weight === 0) return null;
  const sum = colors.reduce(
    (acc, c) => ({ r: acc.r + c.r * c.a, g: acc.g + c.g * c.a, b: acc.b + c.b * c.a }),
    { r: 0, g: 0, b: 0 }
  );
  return { r: sum.r / weight, g: sum.g / weight, b: sum.b / weight, a: weight / colors.length };
}

function luminance({ r, g, b }: { r: number; g: number; b: number }) {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

// Small thumbnails of same-origin images (next/image serves Cloudinary through /_next/image),
// so we can read the real pixel behind the navbar instead of guessing.
const THUMB = 24;
const thumbs = new Map<string, Uint8ClampedArray | null>();

function imageThumb(img: HTMLImageElement): Uint8ClampedArray | null {
  const src = img.currentSrc || img.src;
  if (!src || !img.complete || img.naturalWidth === 0) return null;
  if (thumbs.has(src)) return thumbs.get(src) ?? null;
  let data: Uint8ClampedArray | null = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = THUMB;
    canvas.height = THUMB;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(img, 0, 0, THUMB, THUMB);
      data = ctx.getImageData(0, 0, THUMB, THUMB).data; // throws if the image is cross-origin
    }
  } catch {
    data = null;
  }
  if (thumbs.size > 200) thumbs.clear();
  thumbs.set(src, data);
  return data;
}

// Pixel of an <img> at a viewport point (object-fit: cover/contain cropping is ignored; close enough).
function imagePixel(img: HTMLImageElement, x: number, y: number): RGBA | null {
  if (!img.complete) return null;
  if (img.naturalWidth === 0) return { r: 0, g: 0, b: 0, a: 0 }; // broken image paints nothing
  const data = imageThumb(img);
  if (!data) return null;
  const rect = img.getBoundingClientRect();
  const px = Math.min(THUMB - 1, Math.max(0, Math.floor(((x - rect.left) / rect.width) * THUMB)));
  const py = Math.min(THUMB - 1, Math.max(0, Math.floor(((y - rect.top) / rect.height) * THUMB)));
  const i = (py * THUMB + px) * 4;
  return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] / 255 };
}

// Colour actually painted at one point of the page, ignoring the elements in `skip`.
function colorAt(x: number, y: number, skip: Element[], countTint: boolean): { r: number; g: number; b: number } {
  let r = 0, g = 0, b = 0, alpha = 0;
  const add = (c: RGBA) => {
    const a = c.a * (1 - alpha);
    r += c.r * a; g += c.g * a; b += c.b * a; alpha += a;
  };

  for (const el of document.elementsFromPoint(x, y)) {
    if (skip.some((s) => s.contains(el))) {
      // The bar's own tint (e.g. a frosted glass fill) still sits between the text and the page.
      const own = countTint ? parseColor(getComputedStyle(el).backgroundColor) : null;
      if (own && own.a > 0 && own.a < 1) add(own);
      continue;
    }
    // An explicit hint wins, also over what sits inside it: <section data-nav-tone="dark">
    const hint = el.closest<HTMLElement>("[data-nav-tone]")?.dataset.navTone;
    if (hint === "dark" || hint === "light") {
      add(hint === "dark" ? { r: 0, g: 0, b: 0, a: 1 } : { r: 255, g: 255, b: 255, a: 1 });
      break;
    }
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.opacity === "0") continue;

    const tag = el.tagName;
    if (tag === "IMG") {
      add(imagePixel(el as HTMLImageElement, x, y) ?? MEDIA_COLOR);
    } else if (tag === "VIDEO" || tag === "CANVAS" || tag === "IFRAME") {
      add(MEDIA_COLOR);
    } else if (style.backgroundClip === "text" || style.getPropertyValue("-webkit-background-clip") === "text") {
      // Gradient text (bg-clip-text) only paints the letters, not a backdrop.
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

// Tone of the backdrop behind one element, sampled on a small grid across it.
function toneBehind(el: Element, skip: Element[], countTint: boolean): BackdropTone | null {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  let total = 0;
  let count = 0;
  for (const fy of [0.3, 0.7]) {
    const y = rect.top + rect.height * fy;
    if (y < 0 || y > window.innerHeight) continue;
    for (const fx of [0.2, 0.5, 0.8]) {
      const x = rect.left + rect.width * fx;
      if (x < 0 || x > window.innerWidth) continue;
      total += luminance(colorAt(x, y, skip, countTint));
      count++;
    }
  }
  if (!count) return null;
  // 0.18 is where black and white text have equal contrast against the colour.
  return total / count > 0.18 ? "light" : "dark";
}

/**
 * Watches what is painted behind each element matching `selector` inside `ref`
 * (e.g. the links of a floating, see-through navbar) and reports, per element,
 * whether that backdrop is light or dark, so each can pick a readable text colour.
 * Pass countTint = false when the reading decides the bar's own background: a plate caught halfway
 * through its fade would otherwise be mistaken for the page.
 * Entries stay null until measured, so server HTML falls back to the theme colours.
 */
export function useBackdropTones(
  ref: RefObject<HTMLElement | null>,
  selector: string,
  deps: unknown[] = [],
  countTint = true
): (BackdropTone | null)[] {
  const [tones, setTones] = useState<(BackdropTone | null)[]>([]);

  useEffect(() => {
    let frame = 0;

    let pause = 0;
    let again = false;

    const measure = () => {
      frame = 0;
      // Hit-testing the page is slow on phones: at most one reading per GAP_MS, plus one after the last event.
      pause = window.setTimeout(() => {
        pause = 0;
        if (again) { again = false; schedule(); }
      }, GAP_MS);
      const root = ref.current;
      if (!root) return;
      // Skip the bar itself (and the whole <nav>, with the logo and glass pills).
      const skip: Element[] = [root];
      const nav = root.closest("nav");
      if (nav) skip.push(nav);
      const next = Array.from(root.querySelectorAll(selector)).map((el) => toneBehind(el, skip, countTint));
      setTones((prev) =>
        prev.length === next.length && prev.every((t, i) => t === next[i]) ? prev : next
      );
    };

    const schedule = () => {
      if (pause) again = true;
      else if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    // Re-check once images, fonts and client components have settled.
    const timers = [150, 600, 1500].map((ms) => window.setTimeout(schedule, ms));

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Images arriving can change what's behind the bar (load doesn't bubble, so capture it).
    document.addEventListener("load", schedule, true);
    // Theme switches toggle the `dark` class on <html>.
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      clearTimeout(pause);
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("load", schedule, true);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selector, ...deps]);

  return tones;
}
