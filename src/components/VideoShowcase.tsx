"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const videos = [
  {
    id: "1",
    title: "नन्हे सितारों की कोमल त्वचा के लिए... Aster का स्पर्श",
    thumbnail: "https://img.youtube.com/vi/bJf-X2QSWdw/hqdefault.jpg",
    videoId: "bJf-X2QSWdw",
    desc: msg("Aster Baby Care Ad - Gentle Protection"),
    className: "lg:col-span-2 lg:row-span-2 min-h-[300px] lg:min-h-[430px]",
  },
  {
    id: "2",
    title: "BABY CARE ASTER AD OIL",
    thumbnail: "https://img.youtube.com/vi/kiS6EiIzNhA/hqdefault.jpg",
    videoId: "kiS6EiIzNhA",
    desc: msg("Essential Care for Delicate Skin"),
    className: "lg:col-span-1 lg:row-span-1 min-h-[210px]",
  },
  {
    id: "3",
    title: msg("Aster Medicines - Latest Update"),
    thumbnail: "https://img.youtube.com/vi/iizGan_HXj8/hqdefault.jpg",
    videoId: "iizGan_HXj8",
    desc: msg("Corporate Highlights & Updates"),
    className: "lg:col-span-1 lg:row-span-1 min-h-[210px]",
  },
];

const VideoShowcase = () => {
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const { tx } = useLanguage();

  useEffect(() => {
    if (!activeVideo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveVideo(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeVideo]);

  return (
    <section
      id="media"
      className="bg-background py-20 sm:py-24 lg:py-28 border-b border-border"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-border pb-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-mono uppercase tracking-[0.22em] text-brand-accent">
              05 // {tx("Media & Campaigns")}
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-foreground">
              {tx("Visual")} <span className="italic font-normal text-muted-foreground">{tx("Stories.")}</span>
            </h2>
          </div>

          <a
            href="https://www.youtube.com/@astermedicines13"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground border-b border-foreground/30 pb-1 w-fit hover:border-brand-accent hover:text-brand-accent transition-colors"
          >
            <span>{tx("@astermedicines13 on YouTube")}</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {videos.map(video => (
            <SpotlightCard
              key={video.id}
              className={video.className}
              onClick={() => setActiveVideo(video.videoId)}
            >
              <div className="relative w-full h-full min-h-[inherit] overflow-hidden">
                <Image
                  src={video.thumbnail}
                  alt={video.title}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  sizes="(max-width: 1024px) 100vw, 45vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col items-start justify-end">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-accent text-white shadow-lg transition-transform duration-300 group-hover:scale-110">
                    <Play className="h-4 w-4 ml-0.5 fill-current" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-display font-bold text-white leading-snug">
                    {tx(video.title)}
                  </h3>
                  <p className="text-xs text-white/75 mt-1 line-clamp-1">
                    {tx(video.desc)}
                  </p>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {activeVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl"
            onClick={() => setActiveVideo(null)}
          >
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={tx("Close video")}
              className="absolute top-6 right-6 rounded-full h-11 w-11"
              onClick={e => {
                e.stopPropagation();
                setActiveVideo(null);
              }}
            >
              <X className="h-5 w-5" />
            </Button>

            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="w-full max-w-5xl aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/15"
              onClick={e => e.stopPropagation()}
            >
              <iframe
                width="100%"
                height="100%"
                src={`https://www.youtube.com/embed/${activeVideo}?autoplay=1`}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

const SpotlightCard = ({
  children,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) => {
  const divRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return;
    const rect = divRef.current.getBoundingClientRect();
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <motion.div
      ref={divRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      onClick={onClick}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      className={cn(
        "relative rounded-2xl overflow-hidden bg-muted border border-border cursor-pointer group hover:border-brand-accent/40 transition-colors",
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(500px circle at ${position.x}px ${position.y}px, rgba(255,107,0,0.16), transparent 45%)`,
        }}
      />
      {children}
    </motion.div>
  );
};

export default VideoShowcase;
