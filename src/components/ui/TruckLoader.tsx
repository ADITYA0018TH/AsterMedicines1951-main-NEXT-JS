import React from "react";
import Image from "next/image";

export default function TruckLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Aster Medicines"
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground"
    >
      {/* Ambient subtle brand halo */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-64 w-64 rounded-full bg-brand-accent/10 blur-[100px]" />
      </div>

      {/* Masked Seamless Stage */}
      <div className="relative z-10 flex flex-col items-center">
        <div
          className="relative h-28 w-[300px] sm:w-[360px] overflow-hidden"
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0%, black 15%, black 85%, transparent 100%)",
            maskImage:
              "linear-gradient(to right, transparent 0%, black 15%, black 85%, transparent 100%)",
          }}
        >
          {/* Aero speed trails behind trailer */}
          <div className="pointer-events-none absolute left-6 top-7 flex flex-col gap-2.5">
            <span className="aster-aero-line h-[2px] w-11 rounded-full bg-gradient-to-l from-brand-accent/80 to-transparent" />
            <span
              className="aster-aero-line h-[2px] w-14 rounded-full bg-gradient-to-l from-foreground/45 to-transparent"
              style={{ animationDelay: "0.32s" }}
            />
            <span
              className="aster-aero-line h-[2px] w-8 rounded-full bg-gradient-to-l from-brand-accent/55 to-transparent"
              style={{ animationDelay: "0.64s" }}
            />
          </div>

          {/* Centered Truck Assembly */}
          <div className="absolute bottom-[12px] left-1/2 -translate-x-1/2 w-[176px] h-[76px]">
            {/* Warm headlight beam projecting ahead */}
            <div
              className="aster-headlight-glow pointer-events-none absolute left-[167px] bottom-[11px] h-9 w-28 origin-left"
              style={{
                background:
                  "linear-gradient(90deg, rgba(254, 240, 138, 0.42) 0%, rgba(254, 240, 138, 0.1) 55%, transparent 100%)",
                clipPath: "polygon(0 38%, 100% 0%, 100% 100%, 0 62%)",
              }}
            />

            {/* Soft chassis road shadow */}
            <div className="aster-truck-shadow absolute -bottom-[1px] left-3 right-3 h-1.5 rounded-full bg-black/25 dark:bg-black/70 blur-[2.5px]" />

            {/* Suspended Body + Cargo Trailer + Logo */}
            <div className="aster-truck-suspension relative h-[76px] w-[176px]">
              {/* Refrigerated Cargo Box Logo */}
              <div className="absolute left-[10px] top-[14px] z-10 flex h-[40px] w-[96px] items-center justify-center px-2">
                <Image
                  src="/uploads/logo.webp"
                  alt="Aster Medicines"
                  width={76}
                  height={34}
                  className="h-auto max-h-[30px] w-auto object-contain"
                  priority
                />
              </div>

              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 176 76"
                fill="none"
                className="h-full w-full drop-shadow-sm"
                aria-hidden="true"
              >
                {/* Undercarriage chassis beam */}
                <rect x="10" y="59" width="154" height="7" rx="3" fill="#1E293B" />

                {/* Refrigerated Cargo Container */}
                <rect
                  x="6"
                  y="4"
                  width="106"
                  height="57"
                  rx="7"
                  fill="#F8FAFC"
                  stroke="#CBD5E1"
                  strokeWidth="1.8"
                />
                {/* Top Aster Orange Brand Stripe */}
                <path
                  d="M6.9 10.5C6.9 7.3 9.5 4.8 12.7 4.8H105.3C108.5 4.8 111.1 7.3 111.1 10.5V11.2H6.9V10.5Z"
                  fill="#FF6B00"
                />
                {/* Subtle cargo door detail */}
                <line
                  x1="15"
                  y1="53"
                  x2="103"
                  y2="53"
                  stroke="#E2E8F0"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />

                {/* Aerodynamic Tractor Cab */}
                <path
                  d="M115 18H146.5C150.2 18 153.5 20.1 155.1 23.4L165.4 44.1C166.4 46.1 167 48.3 167 50.6V61C167 63.2 165.2 65 163 65H115C113.3 65 112 63.7 112 62V21C112 19.3 113.3 18 115 18Z"
                  fill="#FF6B00"
                />
                {/* Cab Windshield */}
                <path
                  d="M126 24H144.8C147.1 24 149.2 25.3 150.2 27.4L157.2 41.4C158.1 43.2 156.8 45.3 154.8 45.3H126C124.3 45.3 123 44 123 42.3V27C123 25.3 124.3 24 126 24Z"
                  fill="#0F172A"
                />
                {/* Windshield Glass Reflection */}
                <path
                  d="M129 26.5H136L131 42.5H126.5L129 26.5Z"
                  fill="white"
                  fillOpacity="0.16"
                />
                {/* Cab Side Door Handle */}
                <rect x="123" y="51" width="7" height="2.4" rx="1.2" fill="#9A3412" />
                {/* Front Bumper & Amber Headlight */}
                <rect x="163" y="56" width="8" height="7" rx="2.5" fill="#1E293B" />
                <rect x="162" y="48" width="5" height="5.5" rx="1.5" fill="#FEF08A" />

                {/* Wheel Well Arches */}
                <circle cx="38" cy="65" r="14" className="fill-background" />
                <circle cx="141" cy="65" r="14" className="fill-background" />
              </svg>
            </div>

            {/* Smoothly Spinning Rear & Front Alloy Wheels (aligned to cx=38, cx=141, cy=65) */}
            <div className="aster-wheel-spin absolute top-[54px] left-[27px] h-[22px] w-[22px]">
              <WheelSvg />
            </div>
            <div className="aster-wheel-spin absolute top-[54px] left-[130px] h-[22px] w-[22px]">
              <WheelSvg />
            </div>
          </div>

          {/* Endless Seamless Highway Surface & Dash Loop */}
          <div className="absolute bottom-[11px] left-0 right-0 h-[1.5px] bg-border" />
          <div className="aster-road-loop absolute bottom-[3.5px] left-0 flex w-[200%] items-center">
            <div className="flex w-1/2 justify-around">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={`a-${i}`} className="h-[2.5px] w-7 rounded-full bg-foreground/45" />
              ))}
            </div>
            <div className="flex w-1/2 justify-around">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={`b-${i}`} className="h-[2.5px] w-7 rounded-full bg-foreground/45" />
              ))}
            </div>
          </div>
        </div>

        {/* Sleek Smooth Progress Shimmer & Brand Caption */}
        <div className="mt-4 flex flex-col items-center gap-3">
          <div className="relative h-[3px] w-44 overflow-hidden rounded-full bg-secondary">
            <div className="aster-progress-sweep absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-brand-accent to-orange-400" />
          </div>
          <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-muted-foreground">
            Aster Medicines <span className="text-brand-accent">·</span> Loading
          </p>
        </div>
      </div>
    </div>
  );
}

function WheelSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-full w-full" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#18181B" stroke="#3F3F46" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="6.2" fill="#E2E8F0" />
      <line x1="12" y1="6.2" x2="12" y2="17.8" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="6.2" y1="12" x2="17.8" y2="12" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.1" fill="#FF6B00" />
    </svg>
  );
}
