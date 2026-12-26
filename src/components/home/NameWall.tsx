"use client";

import { useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { ShelfItem } from "@/lib/homeShelf";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const PER_ROW = 5;
const rowColors = ["text-foreground", "text-brand-accent", "text-foreground"];

/** Brand names as wide as the wall. Scrolling drags the rows apart and leans them with the scroll speed. */
export default function NameWall({ items }: { items: ShelfItem[] }) {
  const root = useRef<HTMLDivElement>(null);
  // Every third product, so neighbours come from different groups.
  const picks = [0, 1, 2].flatMap(start => items.filter((_, index) => index % 3 === start)).slice(0, PER_ROW * 3);
  const rows = [0, 1, 2].map(row => picks.slice(row * PER_ROW, (row + 1) * PER_ROW)).filter(row => row.length === PER_ROW);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".wall-row").forEach((row, index) => {
          const [from, to] = index % 2 ? [-32, -4] : [-4, -32];
          gsap.fromTo(row, { xPercent: from }, {
            xPercent: to,
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: 0.8 },
          });
        });
        const lean = gsap.quickTo(".wall-lean", "skewX", { duration: 0.5, ease: "power3.out" });
        ScrollTrigger.create({
          trigger: root.current,
          start: "top bottom",
          end: "bottom top",
          onUpdate: self => lean(gsap.utils.clamp(-14, 14, self.getVelocity() / -160)),
          onToggle: () => lean(0),
        });
        const settle = () => lean(0);
        ScrollTrigger.addEventListener("scrollEnd", settle);
        return () => ScrollTrigger.removeEventListener("scrollEnd", settle);
      });
    },
    { scope: root }
  );

  if (!rows.length) return null;
  return (
    <div ref={root} aria-hidden="true" className="overflow-clip bg-background py-14 lg:py-24">
      {rows.map((row, index) => (
        <div key={row[0].id} className="wall-lean">
          <div className={cn("wall-row flex w-max items-center gap-[3vw] py-1", rowColors[index])}>
            {row.map(item => {
              const { lengthMm, breadthMm, faces } = item.carton;
              return (
                <span key={item.id} className="flex items-center gap-[3vw] whitespace-nowrap font-display text-[15vw] font-bold leading-[1.05] tracking-tight lg:text-[10.5vw]">
                  {item.name.split(" ").slice(0, 2).join(" ")}
                  <span className="relative block h-[12vw] -rotate-6 shadow-xl lg:h-[8.5vw]" style={{ aspectRatio: `${lengthMm} / ${breadthMm}` }}>
                    <Image src={faces.front} alt="" fill sizes="(max-width: 1024px) 24vw, 17vw" />
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
