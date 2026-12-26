"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import VialStage from "@/components/home/VialStage";
import { Button } from "@/components/ui/button";
import { homepageImage, type HomepageImages } from "@/data/homepageImages";
import { useSettings } from "@/context/SettingsContext";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const steps = [
  { title: msg("Purify the water"), text: msg("Double pass RO and EDI turn raw water into Water For Injection of IP and BP grade.") },
  { title: msg("Wash and heat the glass"), text: msg("Vials and ampoules are washed automatically, then pass through a depyrogenation tunnel.") },
  { title: msg("Fill in clean air"), text: msg("Liquid and dry powder are filled in Class 100 rooms under HEPA-filtered air.") },
  { title: msg("Seal and inspect"), text: msg("Each container is sealed on the line and the seal is inspected.") },
  { title: msg("Hold until it passes"), text: msg("The batch waits in quarantine while our own laboratory runs its quality checks.") },
  { title: msg("Pack and dispatch"), text: msg("Released stock goes into its printed carton and leaves Hajipur for hospitals and distributors.") },
];

/** How one vial is made: the drawing stays put while the steps scroll past it. */
const ImageShowcaseSection = ({ images }: { images?: HomepageImages }) => {
  const { settings } = useSettings();
  const { tx, language } = useLanguage();
  // Server-read photos first, so the image never swaps after load.
  const photo = homepageImage(images ?? settings.homepageImages, "manufacturing");
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const motionOk = "(prefers-reduced-motion: no-preference)";
      const animate = (line: string) => {
        // Starting state: an empty stage.
        gsap.set([".v-vial", ".v-cap", ".v-label", ".v-carton"], { autoAlpha: 0 });
        gsap.set(".v-vial", { rotation: 180, transformOrigin: "50% 50%" });
        gsap.set(".v-liquid", { scaleY: 0, transformOrigin: "50% 100%" });
        gsap.set(".v-stream", { scaleY: 0, transformOrigin: "50% 0%" });
        gsap.set(".v-needle", { y: -160 });
        gsap.set(".v-cap", { y: -120 });
        gsap.set(".v-carton", { y: 460 });
        gsap.set(".v-jets", { scaleY: 0.2, transformOrigin: "50% 100%" });

        // One unit of time per step. The scroll position is the clock, so tweens stay linear.
        const tl = gsap.timeline({
          defaults: { ease: "none", duration: 0.3 },
          scrollTrigger: { trigger: ".make-steps", start: `top ${line}`, end: `bottom ${line}`, scrub: 0.6 },
        });
        tl.to(".v-water", { autoAlpha: 1, duration: 0.12 }, 0)
          .to(".v-drop", { y: 250, duration: 0.75 }, 0.12)
          .to(".v-specks", { y: 88, duration: 0.26 }, 0.12)
          .to(".v-specks", { autoAlpha: 0.35, duration: 0.2 }, 0.4)
          .to(".v-water", { autoAlpha: 0, duration: 0.12 }, 0.9)

          .to(".v-vial", { autoAlpha: 1, duration: 0.15 }, 1)
          .to(".v-jets", { autoAlpha: 1, scaleY: 1, duration: 0.2 }, 1.1)
          .to(".v-jets", { autoAlpha: 0, scaleY: 0.2, duration: 0.15 }, 1.4)
          .to(".v-vial", { rotation: 0, duration: 0.3 }, 1.45)
          .to(".v-heat", { autoAlpha: 1, duration: 0.15 }, 1.6)
          .to(".v-heat", { y: -40, autoAlpha: 0, duration: 0.2 }, 1.8)

          .to(".v-needle", { y: 0, autoAlpha: 1, duration: 0.2 }, 2)
          .to(".v-stream", { scaleY: 1, duration: 0.08 }, 2.2)
          .to(".v-liquid", { scaleY: 1, duration: 0.5 }, 2.26)
          .to(".v-stream", { autoAlpha: 0, duration: 0.05 }, 2.76)
          .to(".v-needle", { y: -220, autoAlpha: 0, duration: 0.18 }, 2.8)

          .to(".v-cap", { y: 0, autoAlpha: 1, duration: 0.3, ease: "power2.in" }, 3)
          .to(".v-scan", { autoAlpha: 1, duration: 0.08 }, 3.38)
          .to(".v-scan", { y: 290, duration: 0.45 }, 3.42)
          .to(".v-scan", { autoAlpha: 0, duration: 0.08 }, 3.88)

          .fromTo(".v-label", { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, autoAlpha: 1, duration: 0.35 }, 4.05)
          .fromTo(".v-stamp", { scale: 1.6, transformOrigin: "50% 50%" }, { scale: 1, autoAlpha: 1, duration: 0.2, ease: "power2.out" }, 4.42)

          .to(".v-carton", { autoAlpha: 1, duration: 0.03 }, 5)
          .to(".v-carton", { y: 0, duration: 0.5, ease: "power1.out" }, 5)
          .to([".v-pack", ".v-stamp"], { autoAlpha: 0, duration: 0.05 }, 5.56)
          .to({}, { duration: 0.39 }, 5.61);

        // The step level with the drawing is the bright one.
        gsap.utils.toArray<HTMLElement>(".make-step").forEach(step => {
          ScrollTrigger.create({ trigger: step, start: `top ${line}`, end: `bottom ${line}`, toggleClass: "is-now" });
        });

        SplitText.create(".make-title", {
          type: "lines",
          mask: "lines",
          linesClass: "make-line",
          autoSplit: true,
          onSplit: split =>
            gsap.from(split.lines, {
              yPercent: 105,
              duration: 0.9,
              ease: "power4.out",
              stagger: 0.12,
              // Back to one plain heading, so it wraps by itself again (Hindi lines measure slightly wider).
              onComplete: () => split.revert(),
              scrollTrigger: { trigger: ".make-title", start: "top 80%", end: "bottom top", once: true },
            }),
        });
      };
      // `line` is where on the screen a step counts as current. On phones the drawing covers the top half.
      mm.add(`${motionOk} and (min-width: 1024px)`, () => animate("50%"));
      mm.add(`${motionOk} and (max-width: 1023px)`, () => animate("66%"));
    },
    // Hindi and English wrap differently, so rebuild when the language changes.
    { scope: root, dependencies: [language], revertOnUpdate: true }
  );

  return (
    <section ref={root} id="technology-showcase" data-nav-tone="dark" className="relative bg-[#0A0F5C] text-white">
      <div className="container mx-auto px-4 pt-20 sm:px-6 lg:px-8 lg:pt-28">
        <h2 key={language} className="make-title max-w-4xl font-display text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
          {tx("How a vial is made in Hajipur")}
        </h2>
        <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-indigo-100/80 sm:text-lg">
          {tx("Six steps, all inside our plant at Plot E/4, Industrial Area. Scroll to follow one vial.")}
        </p>

        <div className="lg:grid lg:grid-cols-12 lg:gap-14">
          <div className="sticky top-0 z-10 flex h-[46svh] items-end justify-center bg-[#0A0F5C] pb-4 pt-20 lg:col-span-6 lg:h-screen lg:items-center lg:pb-0 lg:pt-24">
            <div className="h-full w-full max-w-[460px] lg:h-[min(70vh,620px)]">
              <VialStage cartonSrc="/cartons/phamag/front.webp" />
            </div>
          </div>

          <ol className="make-steps lg:col-span-6 lg:py-[22vh]">
            {steps.map((step, index) => (
              <li key={step.title} className="make-step flex min-h-[44svh] items-center lg:min-h-[56vh]">
                <div className="flex gap-5 sm:gap-7">
                  <span className="make-number font-display text-4xl font-bold leading-none tabular-nums sm:text-6xl">{index + 1}</span>
                  <div>
                    <h3 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{tx(step.title)}</h3>
                    <p className="mt-3 max-w-[42ch] text-base leading-relaxed sm:text-lg">{tx(step.text)}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="container relative z-20 mx-auto bg-[#0A0F5C] px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
          <div className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-white/5 lg:col-span-7">
            <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 1024px) 100vw, 56vw" className="object-cover" />
          </div>
          <div className="lg:col-span-5">
            <h3 className="font-display text-2xl font-bold leading-tight sm:text-4xl">{tx("See where it happens")}</h3>
            <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-indigo-100/80">
              {tx("The Hajipur plant is GMP certified. Read about its rooms, lines and laboratory, or ask us for the quality documents you need.")}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button asChild size="lg" className="h-12 rounded-full bg-[#FEC600] px-7 text-base font-semibold text-[#0A0F5C] hover:bg-white focus-visible:ring-white focus-visible:ring-offset-[#0A0F5C]">
                <Link href="/manufacturing/hajipur">{tx("Explore Hajipur Plant")}</Link>
              </Button>
              <Link href="/about" className="inline-flex min-h-11 items-center font-semibold underline decoration-[#FEC600] decoration-2 underline-offset-4 hover:text-[#FEC600]">
                {tx("Our 1982 Story")}
              </Link>
            </div>
          </div>
        </div>
      </div>

      <style href="home-make" precedence="home">{`
        /* Room for descenders inside the line masks. */
        .make-line { padding-bottom: 0.2em; }
        .make-number { color: #fec600; }
        @media (prefers-reduced-motion: no-preference) {
          .make-step { opacity: 0.38; transition: opacity 0.35s ease-out; }
          .make-step.is-now { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .make-step { min-height: 0; padding-block: 1.5rem; }
        }
      `}</style>
    </section>
  );
};

export default ImageShowcaseSection;
