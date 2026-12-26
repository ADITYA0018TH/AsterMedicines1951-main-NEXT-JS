"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { homepageImage, type HomepageImages } from "@/data/homepageImages";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { msg } from "@/data/hindi";
import { cn } from "@/lib/utils";

const divisions = [
  {
    id: "third-party",
    title: msg("Your brand, made by us"),
    text: msg("Third-party injections from sourcing to printed carton, with your artwork and batch documents."),
    points: [msg("Custom Brand Artwork & Carton Printing"), msg("Batch-Level COA & Stability Backing")],
    href: "/manufacturing/third-party-injections",
    cta: msg("Explore Contract Manufacturing"),
    image: null, // the photo chosen in Admin > Settings > Homepage images
    alt: "",
  },
  {
    id: "dry-powder",
    title: msg("Dry powder vials"),
    text: msg("Sterile powder antibiotics for hospitals, tenders and intensive care."),
    points: [msg("Meropenem 1g & 500mg Presentations"), msg("Piperacillin + Tazobactam 4.5g Vials")],
    href: "/manufacturing/dry-powder-injections",
    cta: msg("View Dry Powder Range"),
    image: "/uploads/injectable_vial.webp",
    alt: "Glass injection vial with an Aster label",
  },
  {
    id: "ampoules",
    title: msg("Liquid ampoules"),
    text: msg("Amber and clear glass ampoules for emergency, allergy and steroid injections."),
    points: [msg("1 mL, 2 mL & 5 mL OPC Ampoules"), msg("10 × 2 mL Institutional Dispenser Cartons")],
    href: "/manufacturing/liquid-injection-ampoules",
    cta: msg("View Liquid Ampoules"),
    image: "/cartons/dexamethasone/packshot.webp",
    alt: "Dexamethasone carton beside two amber glass ampoules",
  },
];

const grow = { type: "spring", stiffness: 210, damping: 30 } as const;

/** What we make for others: three panels, the chosen one opens. */
const PharmaceuticalSection = ({ images }: { images?: HomepageImages }) => {
  const [openId, setOpenId] = useState(divisions[0].id);
  const { settings } = useSettings();
  const { tx } = useLanguage();
  const brandPhoto = homepageImage(images ?? settings.homepageImages, "hero");

  return (
    <section id="capabilities" className="bg-background pt-20 lg:pt-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="max-w-3xl font-display text-3xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl">
          {tx("What we can make for you")}
        </h2>

        <div className="mt-10 flex flex-col gap-3 lg:h-[680px] lg:flex-row">
          {divisions.map(division => {
            const open = division.id === openId;
            const photo = division.image ? { src: division.image, alt: division.alt } : brandPhoto;
            return (
              <motion.article
                key={division.id}
                initial={false}
                animate={{ flexGrow: open ? 2.6 : 1 }}
                transition={grow}
                className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-secondary lg:basis-0"
              >
                <div className={cn("relative w-full overflow-hidden bg-white lg:block lg:min-h-0 lg:flex-1", open ? "aspect-[4/3] lg:aspect-auto" : "hidden")}>
                  <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" />
                </div>
                <h3>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`division-${division.id}`}
                    onClick={() => setOpenId(division.id)}
                    className="flex w-full items-center justify-between gap-4 p-5 text-left text-xl font-semibold tracking-tight text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring sm:p-6 sm:text-2xl"
                  >
                    {tx(division.title)}
                    <motion.span animate={{ rotate: open ? 45 : 0, opacity: open ? 0 : 1 }} transition={{ duration: 0.2 }} aria-hidden="true">
                      <Plus className="h-6 w-6 shrink-0" />
                    </motion.span>
                  </button>
                </h3>
                <motion.div
                  id={`division-${division.id}`}
                  initial={false}
                  animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
                  transition={{ height: grow, opacity: { duration: open ? 0.3 : 0.1, delay: open ? 0.12 : 0 } }}
                  inert={!open}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-6 sm:px-6 lg:w-[34rem] lg:max-w-[46vw]">
                    <p className="max-w-[52ch] leading-relaxed text-muted-foreground">{tx(division.text)}</p>
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground marker:text-brand-accent sm:text-base">
                      {division.points.map(point => <li key={point}>{tx(point)}</li>)}
                    </ul>
                    <Link
                      href={division.href}
                      className="relative z-10 mt-3 inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent"
                    >
                      {tx(division.cta)}
                    </Link>
                  </div>
                </motion.div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PharmaceuticalSection;
