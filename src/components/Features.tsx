"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Coins,
  FileText,
  PackageCheck,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";

const features = [
  {
    num: "01",
    title: "Cost-Effective Manufacturing",
    description:
      "Reduce capital expenditure with dependable end-to-end contract manufacturing and competitive bulk pricing on injection runs.",
    icon: Coins,
    href: "/manufacturing/third-party-injections",
    cta: "Contract terms",
  },
  {
    num: "02",
    title: "Regulatory & Tender Support",
    description:
      "Complete backing for COPP, WHO-GMP documentation, stability data, and institutional tender dossiers.",
    icon: FileText,
    href: "/contact?manufacturing=hajipur#contact-form",
    cta: "Request docs",
  },
  {
    num: "03",
    title: "PAN-India Supply Network",
    description:
      "Fast dispatch logistics serving Bihar, Jharkhand, West Bengal, Uttar Pradesh, and major state medical corporations.",
    icon: Truck,
  },
  {
    num: "04",
    title: "Scalable Ampoule & Vial Capacity",
    description:
      "Automated sterile filling lines built to fulfill large hospital tenders and urgent seasonal demand.",
    icon: TrendingUp,
    href: "/products",
    cta: "View SKUs",
  },
  {
    num: "05",
    title: "Pharma-Grade Packaging",
    description:
      "Tamper-evident flip-off seals, OPC ampoule cutting rings, and humidity-protective unit cartons.",
    icon: PackageCheck,
  },
  {
    num: "06",
    title: "PCD Franchise Enablement",
    description:
      "Exclusive regional monopoly support, visual aids, and practical minimum order quantities for distribution partners.",
    icon: Users,
    href: "/contact#contact-form",
    cta: "Start franchise",
  },
];

const Features = () => {
  return (
    <section
      id="why-choose-us"
      className="bg-background py-20 sm:py-24 lg:py-28 border-b border-border"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.22em] text-brand-accent">
              04 // Partner Advantage
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.08]">
              Your Growth.{" "}
              <span className="italic font-normal text-brand-accent">
                Our Infrastructure.
              </span>
            </h2>
          </div>
          <p className="max-w-md text-sm sm:text-base text-muted-foreground">
            We handle aseptic manufacturing, QA compliance, and packaging logistics so your brand scales with confidence.
          </p>
        </div>

        {/* Clean Swiss Hairline Index Table Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-border">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.num}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.35, delay: index * 0.04 }}
                className="group relative flex flex-col justify-between border-r border-b border-border p-7 sm:p-8 transition-colors hover:bg-secondary/40"
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground group-hover:text-brand-accent transition-colors">
                      {feature.num}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-secondary/60 text-foreground group-hover:border-brand-accent/40 group-hover:text-brand-accent transition-colors">
                      <Icon className="h-5 w-5" strokeWidth={1.6} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-foreground">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>

                {feature.href && feature.cta ? (
                  <div className="mt-6 pt-4 border-t border-border/60">
                    <Link
                      href={feature.href}
                      className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold text-foreground group-hover:text-brand-accent transition-colors"
                    >
                      <span>{feature.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 pt-4 border-t border-border/60">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground/70">
                      Aster Quality Standard
                    </span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Features;
