"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import KineticHeading from "@/components/home/KineticHeading";
import ProductCartonViewer from "@/components/ProductCartonViewer";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/LanguageContext";
import { shelfGroups, type ShelfGroup, type ShelfItem } from "@/lib/homeShelf";
import { cn } from "@/lib/utils";

const PER_SHELF = 8;
const settle = { type: "spring", stiffness: 260, damping: 32 } as const;

/** Browse the range by use; the chosen carton can be turned over in the viewer. */
export default function SpecsSection({ items, productCount }: { items: ShelfItem[]; productCount: number }) {
  const { tx } = useLanguage();
  const groups = shelfGroups.filter(group => items.some(item => item.group === group.id));
  const [group, setGroup] = useState<ShelfGroup>(groups[0].id);
  const shown = items.filter(item => item.group === group).slice(0, PER_SHELF);
  const [selectedId, setSelectedId] = useState(shown[0].id);
  const selected = items.find(item => item.id === selectedId) ?? shown[0];

  // The shelf is as high as the tallest carton on it, with room to lift one.
  const tallest = Math.max(...shown.map(item => item.carton.breadthMm));

  const chooseGroup = (id: ShelfGroup) => {
    setGroup(id);
    const first = items.find(item => item.group === id);
    if (first) setSelectedId(first.id);
  };

  return (
    <section id="specifications" className="bg-background py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <KineticHeading className="max-w-3xl text-foreground">{tx("Pick a carton and turn it over.")}</KineticHeading>
        <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-muted-foreground">
          {tx("Choose what it is used for, then drag the box to read every printed side before you order.")}
        </p>

        <div className="-mx-4 mt-8 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" role="group" aria-label={tx("Filter by use")}>
          <div className="flex w-max gap-1 sm:w-auto sm:flex-wrap">
            {groups.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === group}
                onClick={() => chooseGroup(id)}
                className={cn(
                  "relative min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  id === group ? "text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {id === group && <motion.span layoutId="range-tab" transition={settle} className="absolute inset-0 rounded-full bg-foreground" />}
                <span className="relative">{tx(label)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="order-2 min-w-0 lg:order-none lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-border bg-background lg:sticky lg:top-28">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected.id}
                  style={{ transformPerspective: 1200 }}
                  initial={{ opacity: 0, rotateY: -70, scale: 0.92 }}
                  animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                  exit={{ opacity: 0, rotateY: 70, scale: 0.92, transition: { duration: 0.16 } }}
                  transition={{ type: "spring", stiffness: 210, damping: 22 }}
                >
                  <ProductCartonViewer carton={selected.carton} name={selected.fullName} />
                  <div className="border-t border-border p-4 sm:p-6">
                    <h3 className="text-lg font-semibold leading-snug text-foreground">{selected.fullName}</h3>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button asChild className="h-11 rounded-full px-6 font-semibold">
                        <Link href={selected.href}>{tx("Open product page")}</Link>
                      </Button>
                      <Button asChild variant="outline" className="h-11 rounded-full px-6 font-semibold hover:bg-secondary hover:text-foreground">
                        <Link href="/contact?manufacturing=hajipur#contact-form">{tx("Request QA Dossier")}</Link>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <ul
              className="range-shelf -mx-4 flex snap-x scroll-px-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0"
              style={{ "--tallest": tallest } as CSSProperties}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((item, index) => {
                  const { lengthMm, breadthMm, faces } = item.carton;
                  const active = item.id === selected.id;
                  return (
                    <motion.li
                      key={item.id}
                      layout="position"
                      className="w-[44vw] shrink-0 snap-start sm:w-auto"
                      style={{ transformPerspective: 700, transformOrigin: "50% 0%" }}
                      initial={{ opacity: 0, y: -110, rotateY: index % 2 ? 100 : -100, rotateZ: index % 2 ? 10 : -10 }}
                      animate={{ opacity: 1, y: 0, rotateY: 0, rotateZ: 0, transition: { type: "spring", stiffness: 190, damping: 17, delay: index * 0.05 } }}
                      exit={{ opacity: 0, y: 60, rotateZ: index % 2 ? 14 : -14, transition: { duration: 0.18 } }}
                    >
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedId(item.id)}
                        className="group flex h-full w-full flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span className="flex h-[calc(var(--mm)*var(--tallest)+20px)] w-full items-end justify-center border-b-2 border-border">
                          <motion.span
                            className="relative block bg-white shadow-[0_1px_0_1px_rgba(0,0,0,0.08)]"
                            animate={{ y: active ? -8 : 0 }}
                            whileHover={{ y: -12, rotate: index % 2 ? 5 : -5, scale: 1.08 }}
                            transition={settle}
                            style={{ width: `calc(var(--mm) * ${lengthMm})`, height: `calc(var(--mm) * ${breadthMm})` } as CSSProperties}
                          >
                            <Image src={faces.front} alt="" fill sizes="200px" />
                          </motion.span>
                        </span>
                        <span className="relative block w-full px-2 pb-8 pt-3">
                          {active && <motion.span layoutId="range-mark" transition={settle} className="absolute inset-x-0 -top-0.5 h-0.5 bg-brand-accent" />}
                          <span className={cn("line-clamp-3 text-sm leading-snug transition-colors", active ? "font-semibold text-foreground" : "text-muted-foreground group-hover:text-foreground")}>
                            {item.name}
                          </span>
                        </span>
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            <Link
              href="/products"
              className="mt-2 inline-flex min-h-11 items-center px-2 font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent"
            >
              {tx("See all {count} products", { count: productCount })}
            </Link>
          </div>
        </div>
      </div>

      <style href="home-range" precedence="home">{`
        .range-shelf { --mm: 0.255vw; }
        @media (min-width: 1400px) { .range-shelf { --mm: 1.06px; } }
        @media (min-width: 640px) and (max-width: 1023px) { .range-shelf { --mm: 0.135vw; } }
        @media (min-width: 1024px) and (max-width: 1399px) { .range-shelf { --mm: 0.072vw; } }
      `}</style>
    </section>
  );
}
