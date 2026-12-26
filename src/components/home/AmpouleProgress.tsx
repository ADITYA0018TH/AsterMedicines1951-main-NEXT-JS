"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const GLASS = "M20 4c4 0 5 4 4 9l-2 15c0 5 14 8 14 20v98a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V48c0-12 14-15 14-20l-2-15c-1-5 0-9 4-9Z";

/** Reading progress as an ampoule that fills up. Wide screens only, where the margin has room for it. */
export default function AmpouleProgress() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1536px)", () => {
        gsap.fromTo(".ampoule-fill", { scaleY: 0, transformOrigin: "50% 100%" }, {
          scaleY: 1,
          ease: "none",
          scrollTrigger: { trigger: document.documentElement, start: "top top", end: "bottom bottom", scrub: 0.6 },
        });
      });
    },
    { scope: root }
  );

  return (
    <svg ref={root} viewBox="0 0 40 156" aria-hidden="true" className="pointer-events-none fixed right-5 top-1/2 z-40 hidden h-40 -translate-y-1/2 motion-reduce:!hidden 2xl:block">
      <defs><clipPath id="ampoule-glass"><path d={GLASS} /></clipPath></defs>
      <path d={GLASS} fill="#fff" fillOpacity="0.75" />
      <g clipPath="url(#ampoule-glass)"><rect className="ampoule-fill" width="40" height="156" fill="#E8650A" /></g>
      <path d={GLASS} fill="none" stroke="#0F158C" strokeWidth="3" />
    </svg>
  );
}
