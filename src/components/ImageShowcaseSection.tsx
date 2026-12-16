"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Droplets, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { homepageImage, type HomepageImages } from "@/data/homepageImages";
import { useSettings } from "@/context/SettingsContext";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const pillars = [
  {
    num: "01",
    icon: Shield,
    title: msg("Class 100 Clean Rooms"),
    desc: msg("HEPA-filtered aseptic filling suites engineered for zero-contamination parenteral vials and dry powder lines."),
  },
  {
    num: "02",
    icon: Droplets,
    title: msg("WFI Generation Plant"),
    desc: msg("Double Pass RO + EDI purified water loop producing IP/BP grade Water For Injection."),
  },
  {
    num: "03",
    icon: Zap,
    title: msg("High-Speed Vial & Ampoule Lines"),
    desc: msg("Automated washing, depyrogenation tunnels, liquid/powder filling, and seal inspection."),
  },
];

const ImageShowcaseSection = ({ images }: { images?: HomepageImages }) => {
  const { settings } = useSettings();
  const { tx } = useLanguage();
  // Server-read photos first, so the image never swaps after load.
  const photo = homepageImage(images ?? settings.homepageImages, "manufacturing");

  return (
    <section
      id="technology-showcase"
      className="relative overflow-hidden bg-[#08090D] text-white py-20 sm:py-24 lg:py-32 border-b border-white/10"
    >
      {/* Subtle architectural dark grid + warm amber bloom */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <div className="absolute top-0 right-1/4 h-[380px] w-[380px] rounded-full bg-brand-accent/15 blur-[140px]" />
      </div>

      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Column: Dark Architectural Typography */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-8"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2.5 text-xs font-mono uppercase tracking-[0.22em] text-orange-400">
                <span className="h-2 w-2 rounded-full bg-orange-400" />
                <span>03 // {tx("Hajipur GMP Unit")}</span>
              </div>

              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-white">
                {tx("Sterile Infrastructure.")}{" "}
                <span className="italic font-normal text-zinc-400">
                  {tx("Zero Compromise.")}
                </span>
              </h2>

              <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                {tx("Operating from Plot No. E/4, Industrial Area, Hajipur, every injectable batch goes through controlled airlock cascading, automated sterile filling, and validated QC quarantine.")}
              </p>
            </div>

            {/* Clean Hairline Rows (no nested card clutter) */}
            <div className="divide-y divide-white/10 border-y border-white/10">
              {pillars.map(pillar => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.num}
                    className="group flex items-start gap-4 py-5 transition-colors"
                  >
                    <span className="font-mono text-xs text-orange-400 pt-1">
                      {pillar.num}
                    </span>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-orange-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-white group-hover:text-orange-400 transition-colors">
                        {tx(pillar.title)}
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
                        {tx(pillar.desc)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-white text-black hover:bg-orange-500 hover:text-white font-semibold px-6 transition-colors"
              >
                <Link href="/manufacturing/hajipur" className="gap-2">
                  {tx("Explore Hajipur Plant")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-300 hover:text-orange-400 transition-colors"
              >
                <span>{tx("Our 1982 Story")}</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>

          {/* Right Column: High-Contrast Framed Visual */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-zinc-900/70 p-3">
              <div className="relative aspect-[4/3.6] w-full overflow-hidden rounded-[1.5rem]">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  className="object-cover transition-transform duration-700 hover:scale-105"
                  sizes="(max-width: 1024px) 100vw, 48vw"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-orange-400">
                      {tx("Manufacturing Unit")}
                    </p>
                    <p className="text-lg font-display font-semibold text-white">
                      {tx("Plot No. E/4 • Hajipur, Bihar")}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/20 bg-black/60 backdrop-blur-md px-3.5 py-1.5 text-xs font-mono text-white">
                    ISO 9001:2015
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default ImageShowcaseSection;
