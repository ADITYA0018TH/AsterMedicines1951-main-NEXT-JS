"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import VialStage from "@/components/home/VialStage";
import { Button } from "@/components/ui/button";
import { homepageImage, type HomepageImages } from "@/data/homepageImages";
import { useSettings } from "@/context/SettingsContext";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

gsap.registerPlugin(useGSAP, ScrollTrigger);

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
        // A drop falls, hits the page and floods it navy; the heading was under the flood all along.
        gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: ".flood-track", start: "top 45%", end: "bottom bottom", scrub: 0.6,
            // The flood is still moving when scrolling stops: let the navbar re-read its backdrop.
            onScrubComplete: () => window.dispatchEvent(new Event("scroll")) },
        })
          .fromTo(".flood-drop", { yPercent: -160, scaleY: 1.3 }, { yPercent: 0, scaleY: 1, duration: 0.34, ease: "power2.in" }, 0)
          .to(".flood-drop", { scaleX: 1.9, scaleY: 0.15, autoAlpha: 0, duration: 0.06 }, 0.34)
          .fromTo(".flood", { clipPath: "circle(0% at 50% 60%)" }, { clipPath: "circle(125% at 50% 60%)", duration: 0.5, ease: "power1.in" }, 0.36)
          .fromTo(".flood-ring", { scale: 0, autoAlpha: 1 }, { scale: 1, autoAlpha: 0, duration: 0.3, stagger: 0.05, ease: "power2.out" }, 0.36)
          .from(".make-title", { scale: 0.7, yPercent: 30, duration: 0.45, ease: "power2.out" }, 0.45);

        // Starting state: an empty stage.
        gsap.set([".v-vial", ".v-cap", ".v-label", ".v-carton"], { autoAlpha: 0 });
        gsap.set(".v-vial", { rotation: 180, transformOrigin: "50% 50%" });
        gsap.set(".v-liquid", { scaleY: 0, transformOrigin: "50% 100%" });
        gsap.set(".v-stream", { scaleY: 0, transformOrigin: "50% 0%" });
        gsap.set(".v-needle", { y: -160 });
        gsap.set(".v-bubbles", { autoAlpha: 0 });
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
          .to(".v-bubbles", { autoAlpha: 1, duration: 0.1 }, 2.6)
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

        // The step number rolls behind the drawing like a counter.
        gsap.timeline({ scrollTrigger: { trigger: ".make-steps", start: `top ${line}`, end: `bottom ${line}`, scrub: 0.5 } })
          .to(".make-roll", { yPercent: (-100 * (steps.length - 1)) / steps.length, ease: `steps(${steps.length - 1})`, duration: 1 });
        gsap.to(".v-bubble", { y: -150, autoAlpha: 0, duration: 1.8, ease: "power1.in", stagger: { each: 0.35, repeat: -1 },
          scrollTrigger: { trigger: ".make-steps", start: "top bottom", end: "bottom top", toggleActions: "play pause resume pause" } });

        // The step level with the drawing is the bright one.
        gsap.utils.toArray<HTMLElement>(".make-step").forEach(step => {
          ScrollTrigger.create({ trigger: step, start: `top ${line}`, end: `bottom ${line}`, toggleClass: "is-now" });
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
    <section ref={root} id="technology-showcase" className="relative bg-background text-white">
      <div className="flood-track">
        <div className="flood-stage relative overflow-clip">
          {[0, 1, 2].map(ring => (
            <span key={ring} aria-hidden="true" className="flood-ring invisible absolute left-1/2 top-[60%] -ml-[35vmax] -mt-[35vmax] block h-[70vmax] w-[70vmax] rounded-full border-[6px] border-[#8FD3FF]" />
          ))}
          <svg aria-hidden="true" viewBox="0 0 68 102" className="flood-drop absolute left-1/2 top-[60%] -ml-14 -mt-[10.5rem] hidden h-[10.5rem] w-28 motion-safe:block">
            <path d="M34 0c22 32 34 50 34 68a34 34 0 0 1-68 0c0-18 12-36 34-68Z" fill="#0A0F5C" />
            <path d="M18 72a17 17 0 0 0 14 16" stroke="#8FD3FF" strokeWidth="4" strokeLinecap="round" fill="none" />
          </svg>
          <div className="flood relative flex h-full items-center bg-[#0A0F5C]">
            <div className="container mx-auto px-4 py-20 text-center sm:px-6 lg:px-8">
              <h2 className="make-title mx-auto max-w-5xl font-display text-5xl font-bold leading-[1.05] tracking-tight text-balance sm:text-7xl lg:text-8xl">
                {tx("How a vial is made in Hajipur")}
              </h2>
              <p className="mx-auto mt-6 max-w-[58ch] text-base leading-relaxed text-indigo-100/80 sm:text-lg">
                {tx("Six steps, all inside our plant at Plot E/4, Industrial Area. Scroll to follow one vial.")}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#0A0F5C]">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="lg:grid lg:grid-cols-12 lg:gap-14">
          <div className="sticky top-0 z-10 flex h-[46svh] items-end justify-center bg-[#0A0F5C] pb-4 pt-20 lg:col-span-6 lg:h-screen lg:items-center lg:pb-0 lg:pt-24">
            <div aria-hidden="true" className="make-count absolute left-0 top-1/2 h-[1em] -translate-y-1/2 overflow-hidden font-display text-[46svh] font-bold leading-none text-white/[0.09] motion-reduce:hidden lg:text-[78svh]">
              <div className="make-roll">{steps.map((step, index) => <span key={step.title} className="block h-[1em]">{index + 1}</span>)}</div>
            </div>
            <div className="relative h-full w-full max-w-[460px] lg:h-[min(76vh,680px)]">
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

      </div>
      <div className="relative z-20 bg-[#0A0F5C]">
      <div className="container mx-auto px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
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

      </div>
      <style href="home-make" precedence="home">{`
        @media (prefers-reduced-motion: no-preference) {
          .flood-track { height: 230svh; }
          .flood-stage { position: sticky; top: 0; height: 100svh; }
          .flood { clip-path: circle(0% at 50% 60%); }
        }
        .make-number { color: #fec600; }
        @media (prefers-reduced-motion: no-preference) {
          .make-step { opacity: 0.55; transition: opacity 0.35s ease-out; }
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
