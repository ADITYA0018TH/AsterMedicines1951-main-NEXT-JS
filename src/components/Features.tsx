"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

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

const Features = () => {
  const { tx } = useLanguage();
  return (
    <section id="why-choose-us" className="bg-background py-16 lg:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="sr-only">{tx("Why partners work with us")}</h2>
        <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(feature => (
            <li key={feature.title}>
              <h3 className="text-lg font-semibold tracking-tight text-foreground">{tx(feature.title)}</h3>
              <p className="mt-2 max-w-[48ch] leading-relaxed text-muted-foreground">{tx(feature.description)}</p>
              {feature.href && (
                <Link href={feature.href} className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent">
                  {tx(feature.cta)}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Features;
