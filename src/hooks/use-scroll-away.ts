"use client";

import { useEffect, useState } from "react";

const TOP = 140; // always "back" this close to the top of the page
const TRAVEL = 24; // ignore smaller wobbles, such as iOS rubber-banding

/** True while the visitor is reading down the page; false near the top and as soon as they scroll back up. */
export function useScrollAway() {
  const [away, setAway] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let turn = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < TOP) {
        turn = y;
        setAway(false);
      } else if (Math.abs(y - turn) > TRAVEL) {
        setAway(y > turn);
        turn = y;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return away;
}
