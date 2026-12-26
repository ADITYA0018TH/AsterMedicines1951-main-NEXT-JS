"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const videos = [
  {
    title: "नन्हे सितारों की कोमल त्वचा के लिए... Aster का स्पर्श",
    videoId: "bJf-X2QSWdw",
    desc: msg("Aster Baby Care Ad - Gentle Protection"),
    className: "lg:col-span-2 lg:row-span-2",
  },
  { title: "BABY CARE ASTER AD OIL", videoId: "kiS6EiIzNhA", desc: msg("Essential Care for Delicate Skin"), className: "" },
  { title: msg("Aster Medicines - Latest Update"), videoId: "iizGan_HXj8", desc: msg("Corporate Highlights & Updates"), className: "" },
];

const morph = { type: "spring", stiffness: 240, damping: 30 } as const;

/** Films: the clicked still grows into the player and shrinks back when closed. */
const VideoShowcase = () => {
  const [openId, setOpenId] = useState<string | null>(null);
  const { tx } = useLanguage();
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const openVideo = videos.find(video => video.videoId === openId);

  useEffect(() => {
    if (!openId) return;
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenId(null);
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKeyDown);
      opener.current?.focus({ preventScroll: true });
    };
  }, [openId]);

  return (
    <section id="media" className="bg-secondary py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl">{tx("Watch our films")}</h2>
          <a
            href="https://www.youtube.com/@astermedicines13"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent"
          >
            {tx("@astermedicines13 on YouTube")}
          </a>
        </div>

        <div className="mt-8 grid gap-3 lg:grid-cols-3">
          {videos.map(video => (
            <button
              key={video.videoId}
              type="button"
              onClick={event => { opener.current = event.currentTarget; setOpenId(video.videoId); }}
              className={cn("group relative block aspect-video w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", video.className)}
            >
              <motion.span layoutId={`film-${video.videoId}`} transition={morph} className="absolute inset-0 block overflow-hidden bg-black" style={{ borderRadius: 16 }}>
                <Image src={`https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`} alt="" fill sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              </motion.span>
              <span className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5 text-white">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FEC600] text-[#0A0F5C] transition-transform duration-200 group-hover:scale-110">
                  <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 block font-semibold leading-snug sm:text-lg">{tx(video.title)}</span>
                  <span className="line-clamp-1 block text-sm text-white/80">{tx(video.desc)}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {openVideo && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={tx(openVideo.title)}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            onClick={() => setOpenId(null)}
          >
            <motion.div className="absolute inset-0 bg-black/90" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
            <Button
              ref={closeButton}
              type="button"
              variant="secondary"
              size="icon"
              aria-label={tx("Close video")}
              className="absolute right-5 top-5 z-10 h-11 w-11 rounded-full"
              onClick={() => setOpenId(null)}
            >
              <X className="h-5 w-5" />
            </Button>
            <motion.div
              layoutId={`film-${openVideo.videoId}`}
              transition={morph}
              className="relative aspect-video w-full max-w-5xl overflow-hidden bg-black"
              style={{ borderRadius: 16 }}
              onClick={event => event.stopPropagation()}
            >
              <iframe
                src={`https://www.youtube.com/embed/${openVideo.videoId}?autoplay=1`}
                title={tx(openVideo.title)}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default VideoShowcase;
