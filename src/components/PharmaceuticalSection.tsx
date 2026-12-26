"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { motion } from "framer-motion";
import KineticHeading from "@/components/home/KineticHeading";
import { homepageImage, type HomepageImages } from "@/data/homepageImages";
import { useLanguage } from "@/context/LanguageContext";
import { useSettings } from "@/context/SettingsContext";
import { msg } from "@/data/hindi";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const divisions = [
  {
    id: "third-party",
    color: "bg-[#FEC600] text-[#0A0F5C]",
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
    color: "bg-[#8FD3FF] text-[#0A0F5C]",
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
    color: "bg-[#0A0F5C] text-white",
    title: msg("Liquid ampoules"),
    text: msg("Amber and clear glass ampoules for emergency, allergy and steroid injections."),
    points: [msg("1 mL, 2 mL & 5 mL OPC Ampoules"), msg("10 × 2 mL Institutional Dispenser Cartons")],
    href: "/manufacturing/liquid-injection-ampoules",
    cta: msg("View Liquid Ampoules"),
    image: "/cartons/dexamethasone/packshot.webp",
    alt: "Dexamethasone carton beside two amber glass ampoules",
  },
];

/** What we make for others: full-screen cards that pile up, each one pushing the last back. */
const PharmaceuticalSection = ({ images }: { images?: HomepageImages }) => {
  const root = useRef<HTMLElement>(null);
  const { settings } = useSettings();
  const { tx } = useLanguage();
  const brandPhoto = homepageImage(images ?? settings.homepageImages, "hero");

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-height: 640px)", () => {
        const slots = gsap.utils.toArray<HTMLElement>(".division");
        slots.forEach((slot, index) => {
          const card = slot.querySelector(".division-card");
          gsap.from(slot.querySelector(".division-photo"), {
            scale: 0.55,
            rotation: index % 2 ? 14 : -14,
            ease: "none",
            scrollTrigger: { trigger: slot, start: "top 90%", end: "top 12%", scrub: 0.7 },
          });
          const next = slots[index + 1];
          if (!next) return;
          gsap.to(card, {
            scale: 0.86,
            rotationX: 9,
            rotationZ: index % 2 ? 2.5 : -2.5,
            transformPerspective: 1400,
            transformOrigin: "50% 0%",
            ease: "none",
            scrollTrigger: { trigger: next, start: "top bottom", end: "top 10%", scrub: 0.5 },
          });
        });
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} id="capabilities" className="bg-background py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <KineticHeading className="max-w-3xl text-foreground">{tx("What we can make for you")}</KineticHeading>

        <div className="mt-10 lg:mt-14">
          {divisions.map(division => {
            const photo = division.image ? { src: division.image, alt: division.alt } : brandPhoto;
            return (
              <article key={division.id} className="division pb-6">
                <div className={cn("division-card grid overflow-hidden rounded-[28px] lg:grid-cols-2", division.color)}>
                  <div className="order-2 flex flex-col justify-center p-6 sm:p-10 lg:order-none lg:p-14">
                    <h3 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{tx(division.title)}</h3>
                    <p className="mt-4 max-w-[44ch] text-base leading-relaxed sm:text-lg">{tx(division.text)}</p>
                    <ul className="mt-4 list-disc space-y-1 pl-5 font-medium">
                      {division.points.map(point => <li key={point}>{tx(point)}</li>)}
                    </ul>
                    <Link href={division.href} className="mt-4 inline-flex min-h-11 items-center self-start font-semibold underline decoration-2 underline-offset-4 hover:decoration-4">
                      {tx(division.cta)}
                    </Link>
                  </div>
                  <div className="flex min-h-0 items-center justify-center p-5 pb-0 sm:p-10 lg:pb-10">
                    <motion.div whileHover={{ rotate: -3, scale: 1.03 }} transition={{ type: "spring", stiffness: 220, damping: 14 }} className="h-full w-full">
                      <div className="division-photo relative h-full min-h-[20svh] w-full overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" />
                      </div>
                    </motion.div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <style href="home-divisions" precedence="home">{`
        @media (prefers-reduced-motion: no-preference) and (min-height: 640px) {
          .division { position: sticky; top: 5.5rem; }
          .division-card { height: calc(100svh - 12.5rem); max-height: 680px; }
        }
        @media (min-width: 1024px) and (prefers-reduced-motion: no-preference) { .division-card { height: calc(100svh - 8rem); } }
        @media (max-width: 1023px) { .division-card { grid-template-rows: minmax(0, 1fr) auto; } }
      `}</style>
    </section>
  );
};

export default PharmaceuticalSection;
