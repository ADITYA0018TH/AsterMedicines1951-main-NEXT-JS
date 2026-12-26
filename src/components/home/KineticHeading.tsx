"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/** Section heading whose words swing up into place, like carton flaps closing, when it scrolls into view. */
export default function KineticHeading({ children, className }: { children: string; className?: string }) {
  const root = useRef<HTMLHeadingElement>(null);
  const { language } = useLanguage();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Whole words only: splitting letters would break Hindi conjuncts.
        const split = SplitText.create(root.current, { type: "words", tag: "span" });
        gsap.from(split.words, {
          yPercent: 90,
          rotationX: -95,
          transformPerspective: 700,
          transformOrigin: "50% 100%",
          autoAlpha: 0,
          duration: 1,
          ease: "back.out(1.6)",
          stagger: 0.09,
          onComplete: () => split.revert(),
          scrollTrigger: { trigger: root.current, start: "top 85%", end: "bottom top", once: true },
        });
        return () => split.revert();
      });
    },
    { scope: root, dependencies: [language, children], revertOnUpdate: true }
  );

  return (
    <h2 key={children} ref={root} className={cn("font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl", className)}>
      {children}
    </h2>
  );
}
