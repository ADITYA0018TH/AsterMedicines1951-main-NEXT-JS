"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, X } from "lucide-react";
import KineticHeading from "@/components/home/KineticHeading";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

gsap.registerPlugin(useGSAP, ScrollTrigger);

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

  const root = useRef<HTMLElement>(null);

  // The stills fly in from a loose pile and lock together into the grid as you scroll.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1024px)", () => {
        const from = [
          { xPercent: 26, yPercent: 30, rotation: -11, scale: 0.55 },
          { xPercent: -70, yPercent: 60, rotation: 16, scale: 0.8 },
          { xPercent: -95, yPercent: 20, rotation: -20, scale: 0.8 },
        ];
        gsap.utils.toArray<HTMLElement>(".film").forEach((film, index) => {
          gsap.from(film, { ...from[index], ease: "none", scrollTrigger: { trigger: ".films", start: "top bottom", end: "top 22%", scrub: 0.8 } });
        });
      });
      mm.add("(prefers-reduced-motion: no-preference) and (max-width: 1023px)", () => {
        gsap.utils.toArray<HTMLElement>(".film").forEach((film, index) => {
          gsap.from(film, { rotation: index % 2 ? 9 : -9, scale: 0.72, ease: "none", scrollTrigger: { trigger: film, start: "top bottom", end: "top 45%", scrub: 0.6 } });
        });
      });
    },
    { scope: root }
  );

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
    <section ref={root} id="media" className="overflow-x-clip bg-secondary py-20 lg:py-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <KineticHeading className="text-foreground">{tx("Watch our films")}</KineticHeading>
          <a
            href="https://www.youtube.com/@astermedicines13"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-brand-accent decoration-2 underline-offset-4 hover:text-brand-accent"
          >
            {tx("@astermedicines13 on YouTube")}
          </a>
        </div>

        <div className="films mt-8 grid gap-3 lg:grid-cols-3">
          {videos.map(video => (
            <div key={video.videoId} className={cn("film", video.className)}>
            <button
              type="button"
              onClick={event => { opener.current = event.currentTarget; setOpenId(video.videoId); }}
              className="group relative block aspect-video h-full w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
            </div>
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
