"use client";

import { useEffect, useRef } from "react";

const TIMEOUT_MS = 20_000;

/**
 * Calls `onTimeout` if an embed on screen hasn't loaded in time, since a blocked
 * or removed one may never report anything. Time spent in the background doesn't count.
 */
export function useLoadTimeout(waiting: boolean, onTimeout: () => void) {
  const latest = useRef(onTimeout);
  useEffect(() => {
    latest.current = onTimeout;
  });

  useEffect(() => {
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function restart() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(() => latest.current(), TIMEOUT_MS);
    }
    restart();
    document.addEventListener("visibilitychange", restart);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [waiting]);
}
