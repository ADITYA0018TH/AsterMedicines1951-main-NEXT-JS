"use client";

import { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import KineticHeading from "@/components/home/KineticHeading";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const features = [
  {
    title: msg("Cost-Effective Manufacturing"),
    description: msg("Reduce capital expenditure with dependable end-to-end contract manufacturing and competitive bulk pricing on injection runs."),
  },
  {
    title: msg("Regulatory & Tender Support"),
    description: msg("Complete backing for COPP, GMP documentation, stability data, and institutional tender dossiers."),
  },
  {
    title: msg("PAN-India Supply Network"),
    description: msg("Fast dispatch logistics serving Bihar, Jharkhand, West Bengal, Uttar Pradesh, and major state medical corporations."),
  },
  {
    title: msg("Scalable Ampoule & Vial Capacity"),
    description: msg("Automated sterile filling lines built to fulfill large hospital tenders and urgent seasonal demand."),
  },
  {
    title: msg("Pharma-Grade Packaging"),
    description: msg("Tamper-evident flip-off seals, OPC ampoule cutting rings, and humidity-protective unit cartons."),
  },
  {
    title: msg("PCD Franchise Enablement"),
    description: msg("Exclusive regional monopoly support, visual aids, and practical minimum order quantities for distribution partners."),
    href: "/contact#contact-form",
    cta: msg("Start franchise"),
  },
];

/** Reasons to work with us, in poster-size type. Each line slides in from its side and fills with colour as it is read. */
const Features = () => {
  const { tx } = useLanguage();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>(".reason").forEach((reason, index) => {
          const title = reason.querySelector(".reason-title");
          gsap.fromTo(title, { xPercent: index % 2 ? 12 : 5 }, {
            xPercent: 0,
            ease: "none",
            scrollTrigger: { trigger: reason, start: "top bottom", end: "top 55%", scrub: 0.6 },
          });
          gsap.fromTo(title, { backgroundPositionX: "100%" }, {
            backgroundPositionX: "0%",
            ease: "none",
            scrollTrigger: { trigger: reason, start: "top 78%", end: "top 38%", scrub: 0.4 },
          });
        });
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} id="why-choose-us" className="overflow-x-clip bg-background py-20 lg:py-32">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <KineticHeading className="text-foreground">{tx("Why partners work with us")}</KineticHeading>
        <ul className="mt-10 lg:mt-16">
          {features.map(feature => (
            <li key={feature.title} className="reason grid gap-x-12 gap-y-3 border-t border-border py-8 lg:grid-cols-12 lg:items-center lg:py-10">
              <h3 className="reason-title font-display text-[2rem] font-bold leading-[1.15] tracking-tight text-foreground sm:text-5xl lg:col-span-8 lg:text-6xl">{tx(feature.title)}</h3>
              <div className="lg:col-span-4">
                <p className="max-w-[48ch] leading-relaxed text-muted-foreground">{tx(feature.description)}</p>
                {feature.href && (
                  <Link href={feature.href} className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent">
                    {tx(feature.cta)}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <style href="home-reasons" precedence="home">{`
        /* The unread half stays dark enough to read (3:1 for large type). */
        .reason-title {
          background: linear-gradient(90deg, hsl(var(--accent)) 50%, hsl(var(--foreground) / 0.55) 50%) 0 0 / 200% 100%;
          -webkit-background-clip: text; background-clip: text; color: transparent; padding-bottom: 0.18em;
        }
      `}</style>
    </section>
  );
};

export default Features;
