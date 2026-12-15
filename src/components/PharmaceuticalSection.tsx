"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const divisions = [
  {
    id: "third-party",
    num: "01",
    label: msg("Third Party Manufacturing"),
    headline: msg("Turnkey Contract Injection Manufacturing"),
    href: "/manufacturing/third-party-injections",
    cta: msg("Explore Contract Manufacturing"),
    image: "/uploads/injectable_vial.webp",
    alt: "Sterile glass injection vial production at Aster Medicines",
    description:
      msg("End-to-end contract production for Beta-Lactam and Non-Beta-Lactam sterile formulations. From sourcing pharmacopoeial APIs to custom carton printing and regulatory documentation."),
    specs: [
      msg("Dry Powder & Liquid Vial Lines"),
      msg("Custom Brand Artwork & Carton Printing"),
      msg("Batch-Level COA & Stability Backing"),
    ],
    presentations: [msg("Vials"), msg("Ampoules"), msg("Hospital Bulk Packs")],
  },
  {
    id: "dry-powder",
    num: "02",
    label: msg("Dry Powder Injections"),
    headline: msg("Critical Care Cephalosporin & Carbapenem Range"),
    href: "/manufacturing/dry-powder-injections",
    cta: msg("View Dry Powder Range"),
    image: "/cartons/pipzact-4-5g/front.webp",
    contain: true,
    alt: "Aster Pipzact 4.5g dry powder injection vial carton",
    description:
      msg("High-demand sterile powder formulations produced under humidity-controlled Grade-A zones, engineered for institutional tenders and ICU clinicians."),
    specs: [
      msg("Meropenem 1g & 500mg Presentations"),
      msg("Ceftriaxone + Sulbactam 1.5g Combinations"),
      msg("Piperacillin + Tazobactam 4.5g Vials"),
    ],
    presentations: [msg("1g Vials"), msg("1.5g Combipacks"), msg("4.5g Critical Care")],
  },
  {
    id: "ampoules",
    num: "03",
    label: msg("Liquid Injection Ampoules"),
    headline: msg("Precision Sterile Liquid Ampoules"),
    href: "/manufacturing/liquid-injection-ampoules",
    cta: msg("View Liquid Ampoules"),
    image: "/uploads/syrup_bottle.webp",
    alt: "Pharmaceutical liquid filling and oral preparations",
    description:
      msg("Amber and clear OPC glass ampoules engineered with tight fill-accuracy and particulate inspection for emergency medicine, antihistamines, and corticosteroids."),
    specs: [
      msg("1 mL, 2 mL & 5 mL OPC Ampoules"),
      msg("Dexamethasone, Phenovil, Atropine & Adrenaline"),
      msg("10 × 2 mL Institutional Dispenser Cartons"),
    ],
    presentations: [msg("2 mL Ampoules"), msg("10-Ampoule Trays"), msg("Oral Liquids")],
  },
  {
    id: "hajipur",
    num: "04",
    label: msg("Hajipur Sterile Facility"),
    headline: msg("Schedule-M Compliant Manufacturing Plant"),
    href: "/manufacturing/hajipur",
    cta: msg("Inspect Hajipur Plant"),
    image: "/uploads/lab_microscope.webp",
    alt: "Quality control microbiology laboratory at Hajipur plant",
    description:
      msg("Situated at Plot No. E/4, Industrial Area, Hajipur, our facility pairs ISO-classified sterile rooms with dedicated microbiology, sterility, and endotoxin testing labs."),
    specs: [
      msg("In-House QC & Microbiology Testing Lab"),
      msg("Full Supplier Qualification Documentation"),
      msg("Located Near Patna Commercial Hub"),
    ],
    presentations: [msg("WHO-GMP Aligned"), "ISO 9001:2015", msg("Bihar East Hub")],
  },
];

const PharmaceuticalSection = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const { tx } = useLanguage();
  const active = divisions[activeIndex];

  return (
    <section
      id="capabilities"
      className="bg-background py-20 sm:py-24 lg:py-28 border-b border-border"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Title Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-border pb-10 mb-12">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.22em] text-brand-accent mb-3">
              01 // {tx("Manufacturing Divisions")}
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-foreground max-w-2xl leading-[1.08]">
              {tx("Built for Critical Care.")}{" "}
              <span className="italic font-normal text-muted-foreground">
                {tx("Engineered in Bihar.")}
              </span>
            </h2>
          </div>

          <Link
            href="/products"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-foreground border-b border-foreground/30 pb-1 w-fit hover:border-brand-accent hover:text-brand-accent transition-colors"
          >
            <span>{tx("Browse Full Catalogue")}</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {/* Interactive Split Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Interactive Editorial Index */}
          <div className="lg:col-span-5 divide-y divide-border border-y border-border">
            {divisions.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={cn(
                    "w-full py-6 text-left transition-all flex items-center justify-between gap-4 group",
                    isSelected ? "pl-3" : "hover:pl-2"
                  )}
                >
                  <div className="flex items-baseline gap-5">
                    <span
                      className={cn(
                        "font-mono text-xs transition-colors",
                        isSelected
                          ? "text-brand-accent font-bold"
                          : "text-muted-foreground"
                      )}
                    >
                      {item.num}
                    </span>
                    <div>
                      <span
                        className={cn(
                          "block font-display text-xl sm:text-2xl font-bold transition-colors",
                          isSelected
                            ? "text-foreground"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                      >
                        {tx(item.label)}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {item.presentations.map(p => tx(p)).join(" · ")}
                      </span>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all",
                      isSelected
                        ? "border-brand-accent bg-brand-accent text-white"
                        : "border-border text-muted-foreground group-hover:border-foreground/40"
                    )}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Live Stage */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 md:grid-cols-12 gap-8 rounded-[2rem] border border-border bg-secondary/35 p-6 sm:p-8"
              >
                <div className="md:col-span-7 flex flex-col justify-between space-y-6">
                  <div>
                    <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-widest text-brand-accent mb-3">
                      <span>{tx("Division {num}", { num: active.num })}</span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-foreground leading-tight">
                      {tx(active.headline)}
                    </h3>
                    <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
                      {tx(active.description)}
                    </p>
                  </div>

                  <ul className="space-y-2.5 border-t border-border pt-5">
                    {active.specs.map(spec => (
                      <li
                        key={spec}
                        className="flex items-center gap-2.5 text-sm font-medium text-foreground"
                      >
                        <Check className="h-4 w-4 shrink-0 text-brand-accent" />
                        <span>{tx(spec)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2">
                    <Button
                      asChild
                      size="lg"
                      className="rounded-full bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold px-6"
                    >
                      <Link href={active.href} className="gap-2">
                        {tx(active.cta)}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </div>

                <div
                  className={cn(
                    "md:col-span-5 relative aspect-[4/4.6] md:aspect-auto min-h-[240px] overflow-hidden rounded-2xl border border-border",
                    "contain" in active && active.contain ? "bg-white" : "bg-muted"
                  )}
                >
                  <Image
                    src={active.image}
                    alt={active.alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 30vw"
                    className={
                      "contain" in active && active.contain
                        ? "object-contain p-4"
                        : "object-cover"
                    }
                  />
                  {!("contain" in active && active.contain) && (
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PharmaceuticalSection;
