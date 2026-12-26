import { forwardRef } from "react";

/**
 * Line drawing of one vial going through the plant. Every part is on the canvas at once;
 * ImageShowcaseSection's GSAP timeline shows, moves and hides them step by step.
 * Drawn state = finished pack, which is what people who prefer less motion see.
 */
const VialStage = forwardRef<SVGSVGElement, { cartonSrc: string }>(function VialStage({ cartonSrc }, ref) {
  return (
    <svg ref={ref} viewBox="0 0 400 480" className="h-full w-full" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id="vial-inside">
          <path d="M150 196c0-14 18-20 22-32h56c4 12 22 18 22 32v196a14 14 0 0 1-14 14H164a14 14 0 0 1-14-14Z" />
        </clipPath>
        <linearGradient id="vial-scan" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FEC600" stopOpacity="0" />
          <stop offset="1" stopColor="#FEC600" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      {/* 1. Water: a drop falls through two membranes and leaves its specks behind. */}
      <g className="v-water" opacity="0">
        <g stroke="#fff" strokeWidth="3">
          <path d="M90 210h220" strokeDasharray="2 12" />
          <path d="M90 300h220" strokeDasharray="2 7" />
        </g>
        <g className="v-drop">
          <path d="M200 60c22 32 34 50 34 68a34 34 0 0 1-68 0c0-18 12-36 34-68Z" fill="#8FD3FF" />
          <path d="M184 132a17 17 0 0 0 14 16" stroke="#fff" strokeWidth="4" />
        </g>
        <g className="v-specks" fill="#FEC600">
          <circle cx="188" cy="118" r="5" /><circle cx="212" cy="128" r="4" /><circle cx="200" cy="146" r="5" /><circle cx="216" cy="110" r="3.5" />
        </g>
      </g>

      {/* 2. Washing jets and tunnel heat. */}
      <g className="v-jets" stroke="#8FD3FF" strokeWidth="5" opacity="0">
        <path d="M176 470v-70" /><path d="M200 470v-92" /><path d="M224 470v-70" />
      </g>
      <g className="v-heat" stroke="#FEC600" strokeWidth="5" opacity="0">
        <path d="M96 380c-14-22 14-36 0-60s14-36 0-60" /><path d="M304 380c-14-22 14-36 0-60s14-36 0-60" />
      </g>

      <g className="v-pack">
        <g className="v-vial">
          <g clipPath="url(#vial-inside)">
            <rect x="140" y="150" width="120" height="260" fill="#fff" fillOpacity="0.1" />
            <rect className="v-liquid" x="140" y="236" width="120" height="180" fill="#8FD3FF" fillOpacity="0.85" />
            <g className="v-bubbles" fill="#fff" fillOpacity="0.7">
              {[[172, 4], [204, 6], [228, 3], [188, 5], [216, 4]].map(([x, r]) => <circle key={x} className="v-bubble" cx={x} cy="400" r={r} />)}
            </g>
          </g>
          <g className="v-label">
            <rect x="150" y="262" width="100" height="98" fill="#fff" />
            <rect x="150" y="262" width="100" height="12" fill="#FEC600" />
            <path d="M164 294h58M164 310h72M164 326h44" stroke="#0F158C" strokeWidth="5" />
          </g>
          <path d="M150 196c0-14 18-20 22-32h56c4 12 22 18 22 32v196a14 14 0 0 1-14 14H164a14 14 0 0 1-14-14Z" stroke="#fff" strokeWidth="4" />
          <rect x="164" y="142" width="72" height="22" rx="5" stroke="#fff" strokeWidth="4" />
          <path d="M163 214v120" stroke="#fff" strokeOpacity="0.7" strokeWidth="4" />
        </g>
        <g className="v-cap">
          <rect x="160" y="112" width="80" height="34" rx="6" fill="#FEC600" />
          <path d="M160 130h80" stroke="#0F158C" strokeOpacity="0.35" strokeWidth="3" />
        </g>
      </g>

      {/* 3. Filling needle. */}
      <g className="v-needle" opacity="0">
        <rect x="186" y="-60" width="28" height="120" rx="4" fill="#fff" />
        <path d="M200 60v96" stroke="#fff" strokeWidth="6" />
        <path className="v-stream" d="M200 160v230" stroke="#8FD3FF" strokeWidth="6" />
      </g>

      {/* 4. Inspection light. */}
      <g className="v-scan" opacity="0">
        <rect x="110" y="60" width="180" height="60" fill="url(#vial-scan)" />
        <path d="M110 120h180" stroke="#FEC600" strokeWidth="4" />
      </g>

      {/* 5. Release stamp. */}
      <g className="v-stamp" opacity="0">
        <circle cx="272" cy="366" r="34" fill="#22A06B" stroke="#0A0F5C" strokeWidth="6" />
        <path d="m257 367 11 11 20-23" stroke="#fff" strokeWidth="7" />
      </g>

      {/* 6. The printed carton closes over the vial. */}
      <image className="v-carton" href={cartonSrc} x="96" y="40" width="208" height="392" preserveAspectRatio="xMidYMid slice" />
    </svg>
  );
});

export default VialStage;
