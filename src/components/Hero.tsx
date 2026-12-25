"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { homepageImage, type HomepageImages } from "@/data/homepageImages";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";

const tickerItems = [
  "MEROPENEM 1g",
  "CEFTRIAXONE & SULBACTAM",
  "PIPERACILLIN + TAZOBACTAM",
  "DEXAMETHASONE 4 mg/mL",
  "PHENOVIL 2 mL AMPOULES",
  "STERILE DRY POWDER VIALS",
  "THIRD PARTY MANUFACTURING",
  "GMP CERTIFIED UNIT",
  "HAJIPUR & PATNA, BIHAR",
];

const Hero = ({ images }: { images?: HomepageImages }) => {
  // The ticker slides by one copy's width. A pixel distance (not -50%) keeps the
  // animation on the compositor in Chrome/Brave, so it stays smooth while the page is busy.
  const tickerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const track = tickerRef.current;
    const copy = track?.firstElementChild as HTMLElement | null;
    if (!track || !copy) return;
    const setShift = () => track.style.setProperty("--ticker-shift", `-${copy.getBoundingClientRect().width}px`);
    setShift();
    const ro = new ResizeObserver(setShift);
    ro.observe(copy);
    return () => ro.disconnect();
  }, []);
  const { settings } = useSettings();
  // Photos read on the server come first: the hero is the page's largest paint, so its
  // src must be in the first HTML and never change after hydration.
  const photo = homepageImage(images ?? settings.homepageImages, "hero");
  const { t, tx } = useLanguage();

  return (
    <section
      id="hero"
      className="relative w-full overflow-hidden bg-background pt-28 sm:pt-32 lg:pt-36 border-b border-border"
    >
      {/* Subtle architectural hairline blueprint + single focal warmth */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(#8882_1px,transparent_1px)] [background-size:28px_28px] opacity-35 dark:opacity-20" />
        <div className="absolute -top-24 right-[8%] h-[420px] w-[420px] rounded-full bg-brand-accent/10 blur-[140px]" />
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Editorial Ledger Strip */}
        <div
          className="hero-rise flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4 text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground"
        >
          <span className="inline-flex items-center gap-2 text-foreground font-medium">
            <span className="h-2 w-2 rounded-full bg-brand-accent" />
            <MapPin className="h-3.5 w-3.5 text-brand-accent" />
            {t("hero.est")}
          </span>
          <div className="hidden sm:flex items-center gap-6">
            <span>{tx("Schedule-M & ISO 9001:2015")}</span>
            <span className="text-brand-accent font-semibold">{tx("Est. 1982")}</span>
          </div>
        </div>

        {/* Main Asymmetric Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 py-10 sm:py-14 lg:py-16 items-end">
          {/* Left Typographic Monolith */}
          <div className="hero-rise lg:col-span-7 flex flex-col justify-between">
            <h1 className="font-display font-bold tracking-[-0.025em] text-foreground leading-[0.98]">
              <span className="block text-[2.9rem] sm:text-[4.5rem] lg:text-[5.25rem] xl:text-[5.75rem]">
                {t("hero.title_start")}
              </span>
              <span className="mt-2 block text-[2rem] sm:text-[3rem] lg:text-[3.6rem] font-semibold italic text-brand-accent leading-[1.08]">
                {t("hero.title_highlight")}
              </span>
              <span className="mt-2 block font-sans text-xl sm:text-2xl lg:text-[1.75rem] font-normal tracking-tight text-muted-foreground">
                {t("hero.title_end")}
              </span>
            </h1>

            <div className="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-12 gap-6 items-end border-t border-border pt-7">
              <p className="sm:col-span-7 text-sm sm:text-base text-muted-foreground leading-relaxed">
                {t("hero.description")}
              </p>

              <div className="sm:col-span-5 flex flex-wrap sm:justify-end gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-12 rounded-full bg-foreground text-background hover:bg-brand-accent hover:text-white transition-colors px-6 font-semibold"
                >
                  <Link href="/contact#contact-form" className="gap-2">
                    {t("hero.cta_quote")}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  size="lg"
                  className="h-12 rounded-full px-4 font-semibold hover:text-white"
                >
                  <Link href="/products" className="gap-1.5">
                    {tx("Catalogue")}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Key Architectural Specifications */}
            <div className="mt-8 grid grid-cols-3 border-t border-border pt-6 gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                  {tx("Legacy")}
                </p>
                <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-foreground">
                  {tx("40+ Years")}
                </p>
              </div>
              <div className="border-l border-border pl-4">
                <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                  {tx("Portfolio")}
                </p>
                <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-foreground">
                  {tx("50+ SKUs")}
                </p>
              </div>
              <div className="border-l border-border pl-4">
                <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                  {tx("Plant")}
                </p>
                <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-foreground">
                  {tx("Hajipur, BR")}
                </p>
              </div>
            </div>
          </div>

          {/* Right Editorial Visual Stage */}
          {/* No entrance fade here: the photo is the LCP element and must paint at once. */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[2rem] border border-border bg-muted">
              <div className="relative aspect-[4/4.4] sm:aspect-[4/3.6] w-full overflow-hidden">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  preload
                  fetchPriority="high"
                  sizes="(max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) calc(100vw - 3rem), 42vw"
                  className="object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                  <span className="rounded-full bg-black/70 backdrop-blur-md border border-white/15 px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-white">
                    {tx("Sterile Injectables & Baby Care")}
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-accent ring-4 ring-brand-accent/25" />
                </div>

                <Link
                  href="/manufacturing/hajipur"
                  className="group absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4 rounded-2xl bg-black/65 backdrop-blur-md border border-white/15 p-4 text-white transition-colors hover:border-brand-accent/60"
                >
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-orange-300">
                      {tx("Industrial Area E/4 • Hajipur")}
                    </p>
                    <p className="mt-1 text-base sm:text-lg font-display font-semibold">
                      {t("hero.facility")} — {tx("Parenteral Division")}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black transition-colors group-hover:bg-brand-accent group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Continuous Formulation Ticker Tape */}
      <div className="border-t border-border bg-secondary/40 py-3 overflow-hidden select-none">
        {/* Two identical copies, each with the gap as trailing padding, so moving by exactly -50%
            lands copy 2 where copy 1 started: no jump when the loop restarts. */}
        <div ref={tickerRef} className="animate-ticker flex w-max whitespace-nowrap text-xs font-mono uppercase tracking-[0.22em] text-muted-foreground">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 gap-10 pr-10" aria-hidden={copy === 1 || undefined}>
              {tickerItems.map((item) => (
                <span key={item} className="inline-flex items-center gap-4">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-accent" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <style jsx>{`
        @keyframes ticker-scroll {
          from {
            transform: translate3d(0, 0, 0);
          }
          to {
            transform: translate3d(var(--ticker-shift, -50%), 0, 0);
          }
        }
        /* Movement only, no opacity: text stays visible from the first paint (CSS, so no wait for JS). */
        @keyframes hero-rise {
          from {
            transform: translateY(14px);
          }
          to {
            transform: translateY(0);
          }
        }
        .hero-rise {
          animation: hero-rise 0.5s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-rise,
          .animate-ticker {
            animation: none;
          }
        }
        /* Own GPU layer: the strip slides on the compositor, so page work (hydration,
           scrolling, the navbar's colour sampling) can't make it stutter. */
        .animate-ticker {
          animation: ticker-scroll 34s linear infinite;
          will-change: transform;
          backface-visibility: hidden;
        }
        .animate-ticker:hover {
          animation-play-state: paused;
        }
      `}</style>
    </section>
  );
};

export default Hero;
