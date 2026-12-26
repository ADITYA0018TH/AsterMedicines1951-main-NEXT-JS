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
/** The ring needs height for the whole shelf; short screens and reduced motion get the plain shelf. Keep in step with the CSS below. */
const RING_MEDIA = "(prefers-reduced-motion: no-preference) and (min-height: 640px)";

/** Cartons left of centre face right and the other way round, so the row reads as one group. */
const restYaw = (index: number, count: number) => {
  const side = (index - (count - 1) / 2) / ((count - 1) / 2 || 1);
  return Math.round(-side * 24 + (side <= 0 ? 6 : -6));
};

/** Drop order: a shuffle, so the shelf fills up unpredictably instead of from left to right. */
const dropOrder = (index: number, count: number) => (index * 4 + 2) % count;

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
      mm.add(RING_MEDIA, () => {
        const row = root.current!.querySelector<HTMLElement>(".shelf-row")!;
        const boxes = gsap.utils.toArray<HTMLElement>(".shelf-row > li").filter(box => box.offsetWidth > 0);
        const setters = boxes.map(box => ({
          x: gsap.quickSetter(box, "x", "px"),
          y: gsap.quickSetter(box, "y", "px"),
          z: gsap.quickSetter(box, "z", "px"),
          turn: gsap.quickSetter(box, "rotationY", "deg"),
          scale: gsap.quickSetter(box, "scale"),
        }));
        // leave: 0 = on the shelf, 1 = in the ring. spin: how far the ring has turned, in degrees.
        const state = { leave: 0, spin: 0 };
        const shelfX: number[] = [];
        const size = { radius: 0, depth: 0, lift: 0, grow: 1 };
        const measure = () => {
          // Read the layout once here, never while scrolling.
          boxes.forEach((box, index) => { shelfX[index] = box.offsetLeft + (box.offsetWidth - row.offsetWidth) / 2; });
          size.radius = Math.min(row.offsetWidth * 0.4, 620);
          size.depth = Math.max(size.radius, 460);
          // Phones stack the page higher, so the ring rises further and its cartons grow more.
          const phone = window.innerWidth < 640;
          size.lift = window.innerHeight * (phone ? 0.24 : 0.19);
          size.grow = phone ? 1.75 : 1.4;
        };
        const place = () => {
          boxes.forEach((_, index) => {
            // Cartons leave one after another, the middle ones first.
            const late = Math.abs(index - (boxes.length - 1) / 2) / boxes.length;
            const go = gsap.parseEase("power2.inOut")(gsap.utils.clamp(0, 1, state.leave * 1.5 - late));
            const angle = ((index - (boxes.length - 1) / 2) * 360) / boxes.length + state.spin;
            const rad = (angle * Math.PI) / 180;
            setters[index].x((size.radius * Math.sin(rad) - shelfX[index]) * go);
            setters[index].z(size.depth * (Math.cos(rad) - 0.9) * go);
            setters[index].y(-size.lift * go - Math.sin(go * Math.PI) * 90);
            // Swinging with the sine keeps every printed front towards the visitor, all the way round.
            setters[index].scale(1 + (size.grow - 1) * go);
            setters[index].turn(Math.sin(rad) * 52 * go + Math.sin(go * Math.PI) * 180 * (index % 2 ? 1 : -1) * late);
          });
        };
        measure();
        gsap.set(".ring-count", { xPercent: -50, z: () => -size.depth, scale: 0.4, autoAlpha: 0 });

        gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: ".hero-track",
            start: "top top",
            end: "bottom bottom",
            scrub: 0.8,
            invalidateOnRefresh: true,
            onRefresh: () => { measure(); place(); },
          },
        })
          .to(state, { leave: 1, duration: 0.42, onUpdate: place }, 0)
          .to(state, { spin: 400, duration: 0.8, onUpdate: place }, 0.2)
          .to(".hero-copy", { y: () => -window.innerHeight * 0.6, rotationX: 24, transformPerspective: 900, duration: 0.32 }, 0)
          .to(".hero-copy", { autoAlpha: 0, duration: 0.1 }, 0.2)
          .to([".shelf-floor", ".shelf-shadows", ".shelf-caption"], { y: 160, autoAlpha: 0, duration: 0.22 }, 0)
          .fromTo(".ring-label", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.18 }, 0.34)
          .to(".ring-count", { autoAlpha: 1, scale: 1, duration: 0.25, ease: "power2.out" }, 0.24);
      });
      mm.add("(prefers-reduced-motion: no-preference) and (pointer: fine)", () => {
        const leanY = gsap.quickTo(".shelf-lean", "rotationY", { duration: 0.8, ease: "power2.out" });
        const leanX = gsap.quickTo(".shelf-lean", "rotationX", { duration: 0.8, ease: "power2.out" });
        const onMove = (event: PointerEvent) => {
          leanY((event.clientX / window.innerWidth - 0.5) * 12);
          leanX((0.5 - event.clientY / window.innerHeight) * 5);
        };
        const section = root.current!;
        section.addEventListener("pointermove", onMove);
        return () => section.removeEventListener("pointermove", onMove);
      });
    },
    { scope: root }
  );

  const total = productCount >= 50 ? "50+" : String(productCount);
  const facts = [
    { term: tx("Established"), value: "1982" },
    { term: tx("Products"), value: total },
    { term: tx("Plant"), value: tx("GMP certified") },
    ...(isCertificateValid(isoCertificate) ? [{ term: tx("Quality system"), value: "ISO 9001:2015", href: "/quality" }] : []),
  ];

  return (
    <section ref={root} id="hero" className="relative bg-background">
      <div className="hero-track">
        <div className="hero-stage relative flex flex-col overflow-clip pt-28 md:pt-32">
          <div className="hero-copy container mx-auto px-4 sm:px-6 lg:px-8">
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
          <div className="relative mt-auto pt-10">
            <div className="shelf-floor absolute inset-x-0 bottom-0 h-[168px] border-t border-border bg-secondary sm:h-28" aria-hidden="true" />
            <div className="relative mx-auto max-w-[1500px] px-3 [container-type:inline-size] [perspective-origin:50%_20%] [perspective:1500px] sm:px-8">
              {/* Shadows sit in their own flat row, so a turned carton can never cut through one. */}
              <div aria-hidden="true" className="shelf-shadows hero-row absolute inset-x-3 -bottom-2 flex justify-center sm:inset-x-8" style={rowStyle}>
                {shelf.map((item, index) => (
                  <span
                    key={item.id}
                    className={cn("carton-shadow h-4 shrink-0 scale-x-110 rounded-[50%] bg-black/35 blur-md dark:bg-black", !onPhone.has(item) && "hidden sm:block")}
                    style={{ width: `calc(var(--mm) * ${item.carton.lengthMm})`, animationDelay: `${dropOrder(index, shelf.length) * 90 + 420}ms` }}
                  />
                ))}
              </div>
              <div className="shelf-lean [transform-style:preserve-3d]">
                <p className="ring-count invisible absolute bottom-[24svh] left-1/2 whitespace-nowrap font-display text-[68vw] font-bold leading-none tracking-tighter text-brand-accent sm:bottom-[16svh] sm:text-[36vw]" aria-hidden="true">{total}</p>
                <ul className="shelf-row hero-row relative flex items-end justify-center [transform-style:preserve-3d]" style={rowStyle}>
                  {shelf.map((item, index) => {
                    const rest = restYaw(index, shelf.length);
                    return (
                      <li key={item.id} className={cn("relative [transform-style:preserve-3d]", !onPhone.has(item) && "hidden sm:block")}>
                        <MotionLink
                          href={item.href}
                          aria-label={item.fullName}
                          className="block rounded-sm outline-none [transform-style:preserve-3d] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                          whileHover={{ y: -22, scale: 1.06, rotateY: -rest * 0.9 }}
                          whileTap={{ y: -6 }}
                          transition={{ type: "spring", stiffness: 260, damping: 18 }}
                          onHoverStart={() => setNamed(item)}
                          onHoverEnd={() => setNamed(null)}
                          onFocus={() => setNamed(item)}
                          onBlur={() => setNamed(null)}
                        >
                          <span
                            className="carton-drop block [transform-style:preserve-3d]"
                            style={{
                              "--rest": `${rest}deg`,
                              "--tumble": `${rest + (index % 2 ? 200 : -200)}deg`,
                              "--tilt": `${index % 2 ? 26 : -26}deg`,
                              animationDelay: `${dropOrder(index, shelf.length) * 90}ms`,
                            } as CSSProperties}
                          >
                            <CartonBox carton={item.carton} eager />
                          </span>
                        </MotionLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <p className="ring-label invisible absolute inset-x-0 bottom-44 text-center text-2xl font-semibold text-foreground sm:bottom-14 sm:text-4xl" aria-hidden="true">
              {tx("products in our range")}
            </p>
            <p className="shelf-caption relative flex h-36 items-start justify-center pt-6 sm:h-20 sm:items-center sm:pt-0 overflow-hidden px-4 text-center text-sm text-foreground/75">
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
          </div>
        </div>
      </div>

      <div className="bg-secondary pb-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <dl className="grid pt-10 grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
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
        @media (prefers-reduced-motion: no-preference) and (min-height: 640px) {
          .hero-track { height: 300svh; }
          /* Taller than a short screen: then it sticks by its bottom edge, so nothing is cut off. */
          .hero-stage { --stage: max(100svh, 780px); position: sticky; top: calc(100svh - var(--stage)); height: var(--stage); }
        }
        /* CSS, not GSAP, so the cartons land before the page's scripts have loaded. */
        .carton-drop { transform: rotateY(var(--rest)); transform-origin: 50% 100%; }
        @media (prefers-reduced-motion: no-preference) { .carton-drop { animation: carton-drop 1.15s both; } .carton-shadow { animation: carton-shadow 0.18s ease-in both; } }
        @keyframes carton-shadow { from { opacity: 0; } }
        @keyframes carton-drop {
          0% { transform: translateY(-115svh) rotateY(var(--tumble)) rotateZ(var(--tilt)); animation-timing-function: cubic-bezier(.5,0,.9,.6); }
          52% { transform: translateY(0) rotateY(var(--rest)) scale(1.05,.93); animation-timing-function: cubic-bezier(.2,.6,.4,1); }
          70% { transform: translateY(-9%) rotateY(var(--rest)) scale(.99,1.01); animation-timing-function: cubic-bezier(.6,0,.8,.4); }
          86% { transform: translateY(0) rotateY(var(--rest)) scale(1.02,.98); }
          100% { transform: rotateY(var(--rest)); }
        }
      `}</style>
    </section>
  );
};

export default Hero;
