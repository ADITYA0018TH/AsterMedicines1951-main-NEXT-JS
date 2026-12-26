"use client";

import { useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { ShelfItem } from "@/lib/homeShelf";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const COUNT = 12;

/** Packed cartons riding a belt towards the quote form. The belt runs by CSS; scrolling speeds it up. */
export default function Conveyor({ items }: { items: ShelfItem[] }) {
  const root = useRef<HTMLDivElement>(null);
  const load = items.slice(-COUNT);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const moving = root.current!.getAnimations({ subtree: true });
        const speed = { rate: 1 };
        const apply = () => moving.forEach(animation => { animation.playbackRate = speed.rate; });
        const setRate = gsap.quickTo(speed, "rate", { duration: 0.6, ease: "power2.out", onUpdate: apply });
        const belt = ScrollTrigger.create({
          trigger: root.current,
          start: "top bottom",
          end: "bottom top",
          onUpdate: self => setRate(1 + Math.min(5, Math.abs(self.getVelocity()) / 350)),
          onToggle: self => moving.forEach(animation => (self.isActive ? animation.play() : animation.pause())),
        });
        if (!belt.isActive) moving.forEach(animation => animation.pause());
        const settle = () => setRate(1);
        ScrollTrigger.addEventListener("scrollEnd", settle);
        return () => ScrollTrigger.removeEventListener("scrollEnd", settle);
      });
    },
    { scope: root }
  );

  return (
    <div ref={root} aria-hidden="true" className="overflow-clip bg-background pt-10">
      <div className="belt-load flex w-max items-end">
        {[...load, ...load].map((item, index) => {
          const { lengthMm, breadthMm, faces } = item.carton;
          return (
            <span
              key={index}
              className="relative mr-10 block shrink-0 sm:mr-16"
              style={{ width: `calc(var(--belt-mm) * ${lengthMm})`, height: `calc(var(--belt-mm) * ${breadthMm})` }}
            >
              <Image src={faces.front} alt="" fill sizes="220px" />
            </span>
          );
        })}
      </div>
      <div className="belt h-5 border-y-4 border-[#0A0F5C]" />
      <div className="flex justify-between bg-secondary px-4 py-2">
        {Array.from({ length: 14 }, (_, index) => (
          <span key={index} className="belt-wheel block h-7 w-7 rounded-full border-4 border-[#0A0F5C] bg-[#FEC600] max-sm:[&:nth-child(n+8)]:hidden">
            <span className="mx-auto block h-1/2 w-1 bg-[#0A0F5C]" />
          </span>
        ))}
      </div>
      <style href="home-belt" precedence="home">{`
        .belt-load { --belt-mm: 1.05px; animation: belt-load 46s linear infinite; }
        .belt { background: repeating-linear-gradient(115deg, #FEC600 0 22px, #0A0F5C 22px 44px); background-size: 200% 100%; }
        .belt-wheel { animation: belt-wheel 2.4s linear infinite; }
        @media (min-width: 1024px) { .belt-load { --belt-mm: 1.5px; } }
        @keyframes belt-load { from { transform: translateX(-50%); } to { transform: translateX(0); } }
        @keyframes belt-wheel { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .belt-load, .belt-wheel { animation: none; } }
      `}</style>
    </div>
  );
}
