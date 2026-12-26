"use client";

import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "framer-motion";
import CartonBox from "@/components/home/CartonBox";
import { Button } from "@/components/ui/button";
import { isCertificateValid, isoCertificate } from "@/data/certifications";
import { useLanguage } from "@/context/LanguageContext";
import { cartonShape, type ShelfItem } from "@/lib/homeShelf";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const MotionLink = motion.create(Link);
const GAP_MM = 17;
const TURN_IN = { duration: 1.4, ease: "power3.out" };

/** Cartons left of centre face right and the other way round, so the row reads as one group. */
const restYaw = (index: number, count: number) => {
  const side = (index - (count - 1) / 2) / ((count - 1) / 2 || 1);
  return Math.round(-side * 24 + (side <= 0 ? 6 : -6));
};

const rowWidth = (items: ShelfItem[]) =>
  items.reduce((sum, item) => sum + item.carton.lengthMm, 0) + GAP_MM * (items.length + 1);

const Hero = ({ shelf, productCount }: { shelf: ShelfItem[]; productCount: number }) => {
  const { tx } = useLanguage();
  const root = useRef<HTMLElement>(null);
  const [named, setNamed] = useState<ShelfItem | null>(null);

  // Phones show the upright cartons only: the wide ampoule boxes would shrink the whole row.
  const upright = shelf.filter(item => cartonShape(item.carton) !== "wide").slice(0, 5);
  const onPhone = new Set(upright.length >= 3 ? upright : shelf.slice(0, 3));

  const rowStyle = {
    "--row": rowWidth(shelf),
    "--row-phone": rowWidth(shelf.filter(item => onPhone.has(item))),
    gap: `calc(var(--mm) * ${GAP_MM})`,
  } as CSSProperties;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const turns = gsap.utils.toArray<HTMLElement>(".carton-turn");
        // Page load: the cartons turn from their side panel to the front, from the middle outwards.
        gsap.fromTo(
          turns,
          { rotationY: (_, el: HTMLElement) => Number(el.dataset.start) },
          { rotationY: (_, el: HTMLElement) => Number(el.dataset.rest), ...TURN_IN, stagger: { each: 0.07, from: "center" } }
        );
        // Leaving the hero turns the row a little further, so the side panels come into view.
        gsap.to(".carton-sway", {
          rotationY: -34,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 1 },
        });
      });
      mm.add("(prefers-reduced-motion: no-preference) and (pointer: fine)", () => {
        const lean = gsap.quickTo(".shelf-lean", "rotationY", { duration: 0.8, ease: "power2.out" });
        const onMove = (event: PointerEvent) => lean((event.clientX / window.innerWidth - 0.5) * 7);
        const section = root.current!;
        section.addEventListener("pointermove", onMove);
        return () => section.removeEventListener("pointermove", onMove);
      });
    },
    { scope: root }
  );

  const facts = [
    { term: tx("Established"), value: "1982" },
    { term: tx("Products"), value: productCount >= 50 ? "50+" : String(productCount) },
    { term: tx("Plant"), value: tx("GMP certified") },
    ...(isCertificateValid(isoCertificate) ? [{ term: tx("Quality system"), value: "ISO 9001:2015", href: "/quality" }] : []),
  ];

  return (
    <section ref={root} id="hero" className="relative overflow-hidden bg-background pt-28 md:pt-36">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12 lg:items-end">
          <h1 className="font-display text-[2.5rem] font-bold leading-[1.04] text-balance tracking-[-0.02em] text-foreground sm:text-6xl lg:col-span-7 xl:text-7xl">
            {tx("Injections, syrups and baby care, made in Bihar.")}
          </h1>
          <div className="lg:col-span-5 lg:pb-2">
            <p className="max-w-[52ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
              {tx("Aster Medicines is a pharmaceutical manufacturer in Hajipur and Patna. We supply hospitals and distributors, and make injections for other brands.")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 rounded-full px-7 text-base font-semibold">
                <Link href="/contact#contact-form">{tx("Get a quote")}</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-full px-7 text-base font-semibold hover:bg-secondary hover:text-foreground">
                <Link href="/products">{tx("See all products")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* The shelf: real cartons, drawn to one scale from their size in millimetres. */}
      <div className="relative mt-10 sm:mt-12">
        <div className="absolute inset-x-0 bottom-0 h-14 border-t border-border bg-secondary sm:h-16" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1500px] px-3 pb-8 [container-type:inline-size] [perspective-origin:50%_20%] [perspective:1500px] sm:px-8 sm:pb-9">
          {/* Shadows sit in their own flat row, so a turned carton can never cut through one. */}
          <div aria-hidden="true" className="hero-row absolute inset-x-3 bottom-6 flex justify-center sm:inset-x-8 sm:bottom-7" style={rowStyle}>
            {shelf.map(item => (
              <span
                key={item.id}
                className={cn("h-4 shrink-0 scale-x-110 rounded-[50%] bg-black/35 blur-md dark:bg-black", !onPhone.has(item) && "hidden sm:block")}
                style={{ width: `calc(var(--mm) * ${item.carton.lengthMm})` }}
              />
            ))}
          </div>
          <ul className="hero-row shelf-lean flex items-end justify-center [transform-style:preserve-3d]" style={rowStyle}>
            {shelf.map((item, index) => {
              const rest = restYaw(index, shelf.length);
              const start = rest + (rest >= 0 ? 72 : -72);
              return (
                <li
                  key={item.id}
                  className={cn("relative [transform-style:preserve-3d]", !onPhone.has(item) && "hidden sm:block")}
                >
                  <MotionLink
                    href={item.href}
                    aria-label={item.fullName}
                    className="block rounded-sm outline-none [transform-style:preserve-3d] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                    whileHover={{ y: -16 }}
                    whileTap={{ y: -6 }}
                    transition={{ type: "spring", stiffness: 320, damping: 30 }}
                    onHoverStart={() => setNamed(item)}
                    onHoverEnd={() => setNamed(null)}
                    onFocus={() => setNamed(item)}
                    onBlur={() => setNamed(null)}
                  >
                    <span className="carton-sway block [transform-style:preserve-3d]">
                      <span
                        className="carton-turn block [transform-style:preserve-3d]"
                        data-start={start}
                        data-rest={rest}
                        style={{ "--start": `${start}deg`, "--rest": `${rest}deg` } as CSSProperties}
                      >
                        <CartonBox carton={item.carton} eager />
                      </span>
                    </span>
                  </MotionLink>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="bg-secondary pb-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <p className="h-6 overflow-hidden text-center text-sm text-foreground/75">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={named?.id ?? "scale"}
                className={cn("block truncate", named && "font-semibold text-foreground")}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
              >
                {named ? named.fullName : tx("Our own cartons, shown at their true relative size.")}
              </motion.span>
            </AnimatePresence>
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
            {facts.map(fact => (
              <div key={fact.term}>
                <dt className="text-sm text-foreground/75">{fact.term}</dt>
                <dd className="mt-0.5 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  {fact.href ? (
                    <Link href={fact.href} className="underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent">
                      {fact.value}
                    </Link>
                  ) : fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <style href="home-shelf" precedence="home">{`
        .hero-row { --mm: calc(100cqw / var(--row-phone)); }
        @media (min-width: 640px) { .hero-row { --mm: min(calc(100cqw / var(--row)), 0.23svh, 1.9px); } }
        /* First paint matches the first frame of the turn; without motion the cartons simply stand at rest. */
        .carton-turn { transform: rotateY(var(--start)); }
        @media (prefers-reduced-motion: reduce) { .carton-turn { transform: rotateY(var(--rest)); } }
      `}</style>
    </section>
  );
};

export default Hero;
