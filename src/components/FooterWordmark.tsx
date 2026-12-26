"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

const WAVE = 500; // one wave length, in viewBox units (the box is 1000 wide)

/** Wavy top edge across three box widths, closed far below the letters so the liquid can tilt. */
function liquid(swell: number, depth: number) {
  const crests = Array.from({ length: 6 }, () => `q${WAVE / 4} ${-swell} ${WAVE / 2} 0t${WAVE / 2} 0`).join("");
  return `M-1000 0${crests}V${depth}H-1000Z`;
}

interface Line {
  text: string;
  y: number;
  size: number;
}

function Vessel({ id, lines, height, rest, outline, className }: { id: string; lines: Line[]; height: number; rest: number; outline: boolean; className?: string }) {
  const letters = lines.map(line => (
    <text key={line.text} x="500" y={line.y} fontSize={line.size} textAnchor="middle" textLength="985" lengthAdjust="spacingAndGlyphs">
      {line.text}
    </text>
  ));
  return (
    <svg viewBox={`0 0 1000 ${height}`} data-height={height} data-rest={rest} className={cn("vessel w-full overflow-visible font-display font-bold", className)}>
      <defs><clipPath id={id}>{letters}</clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect width="1000" height={height * 1.2} fill="#fff" fillOpacity={outline ? 0.1 : 0.2} />
        <g className="vessel-tilt">
          <g className="vessel-level" transform={`translate(0 ${rest})`}>
            <path className="vessel-back" d={liquid(height * 0.09, height * 3)} fill="#8FD3FF" />
            <path className="vessel-front" d={liquid(height * 0.07, height * 3)} transform={`translate(0 ${height * 0.05})`} fill="#FEC600" />
          </g>
        </g>
      </g>
      {outline && <g fill="none" stroke="#fff" strokeOpacity="0.55">{letters}</g>}
      <path className="vessel-drop" d="M500 -34c9 15 14 21 14 28a14 14 0 0 1-28 0c0-7 5-13 14-28Z" fill="#FEC600" opacity="0" />
    </svg>
  );
}

/**
 * The company name as glass: a drop lands and the letters fill up when the end of the page comes into
 * view, then the liquid keeps lapping and leans away from the pointer. Decorative, so hidden from
 * screen readers. Uses an observer, not ScrollTrigger: many pages grow after load, which would leave
 * cached scroll positions stale.
 */
export default function FooterWordmark() {
  const root = useRef<HTMLDivElement>(null);
  const { language, tx } = useLanguage();
  const hindi = language === "hi";
  const [first, ...others] = tx("Aster Medicines").split(" ");
  const second = others.join(" ");

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const stops = gsap.utils.toArray<SVGSVGElement>(".vessel").map(vessel => {
          const part = gsap.utils.selector(vessel);
          const height = Number(vessel.dataset.height);
          const rest = Number(vessel.dataset.rest);

          const lap = gsap.timeline({ paused: true })
            .to(part(".vessel-front"), { x: -WAVE, duration: 5, ease: "none", repeat: -1 }, 0)
            .fromTo(part(".vessel-back"), { x: -WAVE }, { x: 0, duration: 7, ease: "none", repeat: -1 }, 0);

          const fill = gsap.timeline({ paused: true })
            .set(part(".vessel-level"), { y: height * 1.15 })
            .fromTo(part(".vessel-drop"), { y: -60, scale: 0, opacity: 1, transformOrigin: "50% 0%" }, { scale: 1, duration: 0.35, ease: "back.out(2)" })
            .to(part(".vessel-drop"), { y: height * 0.95, duration: 0.45, ease: "power2.in" })
            .set(part(".vessel-drop"), { opacity: 0 })
            .to(part(".vessel-level"), { y: rest, duration: 2.4, ease: "elastic.out(0.7, 0.55)" })
            .fromTo(part(".vessel-tilt"), { rotation: 0 }, { keyframes: { rotation: [0, 2.4, -1.6, 0.8, 0] }, svgOrigin: `500 ${rest}`, duration: 2.4, ease: "sine.inOut" }, "<");
          fill.progress(0.0001).pause();

          const watcher = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) {
              lap.pause();
              return;
            }
            lap.play();
            if (entry.intersectionRatio > 0.35) fill.play();
          }, { threshold: [0, 0.4] });
          watcher.observe(vessel);

          const lean = gsap.quickTo(part(".vessel-tilt"), "rotation", { duration: 1.1, ease: "elastic.out(1, 0.5)" });
          const onMove = (event: PointerEvent) => {
            if (event.pointerType !== "mouse" || fill.progress() < 1) return;
            const box = vessel.getBoundingClientRect();
            lean(gsap.utils.mapRange(0, 1, -3, 3, (event.clientX - box.left) / box.width));
          };
          const onLeave = () => { if (fill.progress() === 1) lean(0); };
          vessel.addEventListener("pointermove", onMove);
          vessel.addEventListener("pointerleave", onLeave);
          return () => {
            watcher.disconnect();
            vessel.removeEventListener("pointermove", onMove);
            vessel.removeEventListener("pointerleave", onLeave);
          };
        });
        return () => stops.forEach(stop => stop());
      });
    },
    { scope: root, dependencies: [language], revertOnUpdate: true }
  );

  return (
    <div ref={root} key={language} aria-hidden="true" className="select-none">
      <Vessel
        id="footer-vessel-wide"
        className="hidden md:block"
        height={hindi ? 190 : 118}
        outline={!hindi} // Devanagari glyphs overlap, so an outline would show their seams
        rest={hindi ? 62 : 36}
        lines={[{ text: `${first} ${second}`, y: hindi ? 145 : 110, size: hindi ? 165 : 138 }]}
      />
      <Vessel
        id="footer-vessel-tall"
        className="md:hidden"
        height={hindi ? 560 : 520}
        outline={!hindi}
        rest={hindi ? 150 : 110}
        lines={[
          { text: first, y: hindi ? 250 : 292, size: hindi ? 330 : 400 },
          { text: second, y: hindi ? 510 : 508, size: hindi ? 240 : 222 },
        ]}
      />
    </div>
  );
}
