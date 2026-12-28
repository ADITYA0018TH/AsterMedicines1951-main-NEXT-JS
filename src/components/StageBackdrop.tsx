"use client";

import { useEffect, useRef, useState } from "react";
import { drawBackdrop, type BackdropController } from "@/lib/stageBackdrop";
import styles from "./ProductCartonViewer.module.css";

/** The live liquid background. Fills its parent; the parent's plain gradient shows until it is ready. */
export default function StageBackdrop({ playing }: { playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<BackdropController | null>(null);
  const playingRef = useRef(playing);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    playingRef.current = playing;
    controller.current?.setPlaying(playing);
  }, [playing]);

  useEffect(() => {
    const element = canvas.current;
    const host = element?.parentElement;
    if (!element || !host) return;
    controller.current = drawBackdrop(element, host, {
      playing: playingRef.current,
      onReady: () => setReady(true),
      onLost: () => setReady(false),
    });
    return () => {
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  return <canvas ref={canvas} className={styles.backdrop} data-ready={ready} aria-hidden="true" />;
}
