"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pause, Play, RotateCcw, Ruler } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cartonFaces, type CartonFace, type ProductCarton } from "@/data/productCartons";
import styles from "./ProductCartonViewer.module.css";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const StageBackdrop = dynamic(() => import("@/components/StageBackdrop"), { ssr: false });

const initialView = { pitch: -15, yaw: 23 };
const revolutionMs = 18000;
const motionQuery = "(prefers-reduced-motion: no-preference)";

function subscribeToMotionPreference(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function cartonTransform({ pitch, yaw }: typeof initialView) {
  return `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
}

const faceViews: Record<CartonFace, typeof initialView> = {
  front: { pitch: 0, yaw: 0 },
  back: { pitch: 0, yaw: 180 },
  left: { pitch: 0, yaw: 90 },
  right: { pitch: 0, yaw: -90 },
  top: { pitch: -90, yaw: 0 },
  bottom: { pitch: 90, yaw: 0 },
};
const turnButtons = [
  { label: msg("Rotate left"), icon: ChevronLeft, pitch: 0, yaw: -45 },
  { label: msg("Rotate right"), icon: ChevronRight, pitch: 0, yaw: 45 },
  { label: msg("Tilt up"), icon: ChevronUp, pitch: -45, yaw: 0 },
  { label: msg("Tilt down"), icon: ChevronDown, pitch: 45, yaw: 0 },
];

/** liveBackdrop puts the moving liquid background behind the carton. */
export default function ProductCartonViewer({ carton, name, liveBackdrop = false }: { carton: ProductCarton; name: string; liveBackdrop?: boolean }) {
  const { tx } = useLanguage();
  const [view, setView] = useState(initialView);
  const allowAutoplay = useSyncExternalStore(subscribeToMotionPreference, () => window.matchMedia(motionQuery).matches, () => false);
  const [rotationChoice, setRotationChoice] = useState<boolean | null>(null);
  const rotating = rotationChoice ?? allowAutoplay;
  // Turning the carton by hand leaves the background moving; the pause button stops both.
  const [backdropChoice, setBackdropChoice] = useState<boolean | null>(null);
  const backdropPlaying = backdropChoice ?? allowAutoplay;
  const cartonElement = useRef<HTMLDivElement>(null);
  const spin = useRef<Animation | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; pitch: number; yaw: number } | null>(null);
  const instructions = useId();
  const { lengthMm, breadthMm, heightMm } = carton;
  const printedFaces = cartonFaces.filter(face => carton.faces[face]);
  const selectedFace = rotating ? undefined : cartonFaces.find(face =>
    (view.pitch - faceViews[face].pitch) % 360 === 0 && (view.yaw - faceViews[face].yaw) % 360 === 0
  );
  // Fit every carton proportion cleanly inside the 1.24 aspect stage with breathing room on narrow mobile viewports.
  const scale = Math.min(
    74 / Math.hypot(lengthMm, breadthMm, heightMm),
    52 / Math.max(breadthMm, heightMm),
    68 / Math.max(lengthMm, breadthMm)
  );
  const length = lengthMm * scale;
  const breadth = breadthMm * scale;
  const height = heightMm * scale;
  const panels: Record<CartonFace, [number, number, string, number]> = {
    front: [length, breadth, "rotateY(0deg)", height],
    back: [length, breadth, "rotateY(180deg)", height],
    left: [height, breadth, "rotateY(-90deg)", length],
    right: [height, breadth, "rotateY(90deg)", length],
    top: [length, height, "rotateX(90deg)", breadth],
    bottom: [length, height, "rotateX(-90deg)", breadth],
  };

  useEffect(() => {
    if (!rotating || !cartonElement.current) return;
    const animation = cartonElement.current.animate([
      { transform: cartonTransform(view) },
      { transform: cartonTransform({ ...view, yaw: view.yaw + 360 }) },
    ], { duration: revolutionMs, iterations: Infinity, easing: "linear" });
    spin.current = animation;
    // Only spend GPU/CPU on the spin while someone can see it: pause when the carton
    // scrolls off-screen or the tab is in the background, resume where it left off.
    let onScreen = true;
    const sync = () => (onScreen && document.visibilityState === "visible" ? animation.play() : animation.pause());
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(cartonElement.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      animation.cancel();
      spin.current = null;
    };
  }, [rotating, view]);

  function currentView() {
    const elapsed = Number(spin.current?.currentTime ?? 0);
    const angle = (elapsed % revolutionMs) * 360 / revolutionMs;
    return { pitch: view.pitch, yaw: (view.yaw + angle) % 360 };
  }

  function chooseView(next: typeof initialView) {
    setRotationChoice(false);
    setView(next);
  }

  function turn(pitch: number, yaw: number) {
    const current = currentView();
    chooseView({ pitch: (current.pitch + pitch) % 360, yaw: (current.yaw + yaw) % 360 });
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    const current = currentView();
    chooseView(current);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ...current };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const speed = 300 / event.currentTarget.clientWidth;
    setView({
      pitch: (start.pitch - (event.clientY - start.y) * speed) % 360,
      yaw: (start.yaw + (event.clientX - start.x) * speed) % 360,
    });
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowLeft": turn(0, -15); break;
      case "ArrowRight": turn(0, 15); break;
      case "ArrowUp": turn(-15, 0); break;
      case "ArrowDown": turn(15, 0); break;
      case "Home": chooseView(initialView); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div>
      <div className={styles.stage} role="group" tabIndex={0} aria-label={`Interactive 3D carton of ${name}`}
        aria-describedby={instructions} onKeyDown={handleKey} onPointerDown={startDrag}
        onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
        {liveBackdrop && <StageBackdrop playing={backdropPlaying} />}
        <div className={styles.shadow} aria-hidden="true" />
        <div ref={cartonElement} className={styles.carton} aria-hidden="true" style={{ transform: cartonTransform(view) }}>
          {cartonFaces.map(face => {
            const [width, faceHeight, rotation, depth] = panels[face];
            const faceStyle: CSSProperties = {
              width: `${width}cqw`, height: `${faceHeight}cqw`,
              transform: `translate(-50%, -50%) ${rotation} translateZ(${depth / 2}cqw)`,
            };
            const src = carton.faces[face];
            return (
              <div className={styles.face} data-panel={face} key={face} style={faceStyle}>
                {src && <Image src={src} alt="" draggable={false} fill unoptimized className="pointer-events-none" />}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-border bg-background px-3 py-3.5 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-xs sm:text-sm font-semibold">{carton.packLabel || tx("Carton dimensions")}</span>
          <span className="flex items-center gap-1.5 text-xs sm:text-sm tabular-nums text-muted-foreground">
            <Ruler size={15} aria-hidden="true" />
            <span aria-label={`Length ${lengthMm}, breadth ${breadthMm}, height ${heightMm} millimetres`}>{lengthMm} × {breadthMm} × {heightMm} mm</span>
          </span>
        </div>
        {carton.artworkNote && <p className="text-xs text-muted-foreground">{carton.artworkNote}</p>}
        {printedFaces.length < cartonFaces.length && (
          <p className="text-xs text-muted-foreground">Available artwork · {printedFaces.join(", ")}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Select
              value={selectedFace ?? "free"}
              onValueChange={face => {
                chooseView(face === "free" ? initialView : faceViews[face as CartonFace]);
              }}
            >
              <SelectTrigger aria-label="Carton view" className="h-9 w-[116px] sm:w-[124px] border-border text-xs sm:text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free">{tx("Free view")}</SelectItem>
                {cartonFaces.map(face => (
                  <SelectItem key={face} value={face}>
                    {tx(face[0].toUpperCase() + face.slice(1))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p id={instructions} className="text-xs sm:text-sm text-muted-foreground">{tx("Drag to rotate")}<span className="sr-only">{tx(", or use the arrow keys. Press Home to reset.")}</span></p>
          </div>
          <div className="flex items-center" role="group" aria-label="Carton view controls">
            <button className={styles.control} type="button" aria-label={tx("Auto-rotate")} aria-pressed={rotating}
              title={rotating ? tx("Pause auto-rotation") : tx("Start auto-rotation")}
              onClick={() => {
                setBackdropChoice(!rotating);
                if (rotating) chooseView(currentView());
                else setRotationChoice(true);
              }}>
              {rotating ? <Pause size={16} /> : <Play size={16} />}
            </button>
            {turnButtons.map(({ label, icon: Icon, pitch, yaw }) => (
              <button className={styles.control} type="button" key={label} aria-label={tx(label)} title={tx(label)} onClick={() => turn(pitch, yaw)}><Icon size={18} /></button>
            ))}
            <button className={styles.control} type="button" aria-label={tx("Reset view")} title={tx("Reset view")} onClick={() => chooseView(initialView)}><RotateCcw size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
