"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import Image from "next/image";
import { Box, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Loader2, Pause, Play, RotateCcw, Ruler } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { containerSize, type ProductContainer } from "@/data/productContainers";
import {
  containerViews,
  createContainerScene,
  initialContainerView,
  type ContainerSceneController,
  type ContainerView,
} from "@/lib/containerScene";
import type { ARMode } from "@/lib/containerAR";
import styles from "./ProductCartonViewer.module.css";
import { useLanguage } from "@/context/LanguageContext";
import { msg } from "@/data/hindi";

const motionQuery = "(prefers-reduced-motion: no-preference)";
const viewNames: Record<ContainerView, string> = {
  front: msg("Front"),
  back: msg("Back"),
  left: msg("Left side"),
  right: msg("Right side"),
  top: msg("Top"),
};
const turnButtons = [
  { label: msg("Rotate left"), icon: ChevronLeft, azimuth: -45, polar: 0 },
  { label: msg("Rotate right"), icon: ChevronRight, azimuth: 45, polar: 0 },
  { label: msg("Tilt up"), icon: ChevronUp, azimuth: 0, polar: -30 },
  { label: msg("Tilt down"), icon: ChevronDown, azimuth: 0, polar: 30 },
];

function subscribeToMotionPreference(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

let webglSupport: boolean | undefined;
function webglAvailable() {
  if (webglSupport === undefined) {
    try {
      const canvas = document.createElement("canvas");
      webglSupport = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}
const noSubscription = () => () => {};

export default function ProductContainerViewer({ container, name }: { container: ProductContainer; name: string }) {
  const { tx } = useLanguage();
  const allowAutoplay = useSyncExternalStore(subscribeToMotionPreference, () => window.matchMedia(motionQuery).matches, () => false);
  const canRender = useSyncExternalStore(noSubscription, webglAvailable, () => true);
  const [rotationChoice, setRotationChoice] = useState<boolean | null>(null);
  const rotating = rotationChoice ?? allowAutoplay;
  // Turning the glass by hand leaves the background moving; the pause button stops both.
  const [backdropChoice, setBackdropChoice] = useState<boolean | null>(null);
  const backdropPlaying = backdropChoice ?? allowAutoplay;
  const [view, setView] = useState<ContainerView | "free">("free");
  const [status, setStatus] = useState<"loading" | "ready" | "label-error">("loading");
  const [arMode, setArMode] = useState<ARMode | null>(null);
  const [arState, setArState] = useState<"idle" | "opening" | "error">("idle");
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<ContainerSceneController | null>(null);
  const rotatingRef = useRef(rotating);
  const backdropPlayingRef = useRef(backdropPlaying);
  const instructions = useId();
  const specKey = JSON.stringify(container);
  const { diameterMm, heightMm } = containerSize(container);
  const kindName = container.kind === "ampoule" ? "ampoule" : "vial";

  useEffect(() => {
    rotatingRef.current = rotating;
    scene.current?.setAutoRotate(rotating);
  }, [rotating]);

  useEffect(() => {
    backdropPlayingRef.current = backdropPlaying;
    scene.current?.setBackdropPlaying(backdropPlaying);
  }, [backdropPlaying]);

  useEffect(() => {
    const host = stage.current;
    if (!host || !canRender) return;
    const spec = JSON.parse(specKey) as ProductContainer;
    let ready = false;
    let labelFailed = false;
    const controller = createContainerScene(host, spec, {
      autoRotate: rotatingRef.current,
      backdropPlaying: backdropPlayingRef.current,
      onUserTurn: () => {
        setRotationChoice(false);
        setView("free");
      },
      onLabelError: () => {
        labelFailed = true;
      },
      onReady: () => {
        ready = true;
        setStatus(labelFailed ? "label-error" : "ready");
      },
    });
    scene.current = controller;
    return () => {
      controller.dispose();
      scene.current = null;
      if (ready) setStatus("loading");
    };
  }, [specKey, canRender]);

  useEffect(() => {
    let live = true;
    import("@/lib/containerAR")
      .then(({ detectAR }) => detectAR())
      .then(mode => { if (live) setArMode(mode); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  async function openAR() {
    if (!arMode || arState === "opening") return;
    setArState("opening");
    setRotationChoice(false);
    try {
      const { launchAR } = await import("@/lib/containerAR");
      await launchAR(JSON.parse(specKey) as ProductContainer, arMode);
      setArState("idle");
    } catch {
      setArState("error");
    }
  }

  function turn(azimuth: number, polar: number) {
    setRotationChoice(false);
    setView("free");
    scene.current?.turn(azimuth, polar);
  }

  function choose(next: ContainerView | "free") {
    setRotationChoice(false);
    setView(next);
    scene.current?.goTo(next === "free" ? initialContainerView : containerViews[next]);
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowLeft": turn(-15, 0); break;
      case "ArrowRight": turn(15, 0); break;
      case "ArrowUp": turn(0, -10); break;
      case "ArrowDown": turn(0, 10); break;
      case "Home": choose("free"); break;
      default: return;
    }
    event.preventDefault();
  }

  if (!canRender) {
    return (
      <div>
        <div className={`${styles.stage} grid place-items-center p-6`} style={{ cursor: "default" }}>
          <div className="relative h-full w-full">
            <Image src={container.label} alt={`${name} label`} fill unoptimized className="object-contain" />
          </div>
        </div>
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          Your browser cannot show the 3D {kindName}, so the flat label is shown instead.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div ref={stage} className={styles.stage} role="group" tabIndex={0}
        aria-label={`Interactive 3D ${kindName} of ${name}`} aria-describedby={instructions} onKeyDown={handleKey}>
        {status === "loading" && (
          <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground" aria-hidden="true">
            {tx(kindName === "ampoule" ? "Loading 3D ampoule…" : "Loading 3D vial…")}
          </div>
        )}
        {arMode && (
          <button type="button" onClick={openAR} disabled={arState === "opening"}
            className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-border bg-background/90 px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm backdrop-blur transition-colors hover:bg-background disabled:opacity-70"
            aria-label={`See the ${kindName} in AR, at real size, through your camera`}>
            {arState === "opening" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Box size={15} aria-hidden="true" />}
            {tx("AR view")}
          </button>
        )}
      </div>

      <div className="space-y-2.5 border-t border-border bg-background px-3 py-3.5 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-xs sm:text-sm font-semibold">
            {container.packLabel || `${container.sizeMl} mL ${container.glass === "amber" ? "amber " : ""}${kindName}`}
          </span>
          <span className="flex items-center gap-1.5 text-xs sm:text-sm tabular-nums text-muted-foreground">
            <Ruler size={15} aria-hidden="true" />
            <span aria-label={`Diameter ${diameterMm}, height ${heightMm} millimetres`}>⌀ {diameterMm} × {heightMm} mm</span>
          </span>
        </div>
        {arState === "error" && (
          <p className="text-xs text-muted-foreground">{tx("AR could not start on this device. Check that camera access is allowed.")}</p>
        )}
        {status === "label-error" && (
          <p className="text-xs text-muted-foreground">{tx("The label artwork could not be loaded.")}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Select value={view} onValueChange={value => choose(value as ContainerView | "free")}>
              <SelectTrigger aria-label={`${kindName} view`} className="h-9 w-[116px] sm:w-[124px] border-border text-xs sm:text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free">{tx("Free view")}</SelectItem>
                {(Object.keys(containerViews) as ContainerView[]).map(key => (
                  <SelectItem key={key} value={key}>{tx(viewNames[key])}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p id={instructions} className="text-xs sm:text-sm text-muted-foreground">{tx("Drag to rotate")}<span className="sr-only">{tx(", or use the arrow keys. Press Home to reset.")}</span></p>
          </div>
          <div className="flex items-center" role="group" aria-label={`${kindName} view controls`}>
            <button className={styles.control} type="button" aria-label={tx("Auto-rotate")} aria-pressed={rotating}
              title={rotating ? tx("Pause auto-rotation") : tx("Start auto-rotation")}
              onClick={() => {
                setBackdropChoice(!rotating);
                setRotationChoice(!rotating);
              }}>
              {rotating ? <Pause size={16} /> : <Play size={16} />}
            </button>
            {turnButtons.map(({ label, icon: Icon, azimuth, polar }) => (
              <button className={styles.control} type="button" key={label} aria-label={tx(label)} title={tx(label)} onClick={() => turn(azimuth, polar)}><Icon size={18} /></button>
            ))}
            <button className={styles.control} type="button" aria-label={tx("Reset view")} title={tx("Reset view")} onClick={() => choose("free")}><RotateCcw size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
