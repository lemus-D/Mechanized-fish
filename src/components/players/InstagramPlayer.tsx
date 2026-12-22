"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerProps } from "./types";
import { useLoadTimeout } from "./useLoadTimeout";

const ORIGIN = "https://www.instagram.com";

/**
 * Instagram's official embed. It has no player API: the viewer taps the Reel to
 * play or pause it, and reloading the embed is the only way for us to stop it.
 */
export function InstagramPlayer({ externalId, active, onUnavailable }: Pick<PlayerProps, "externalId" | "active" | "onUnavailable">) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);

  // Leaving the Reel replaces the embed, or it would keep playing off screen.
  const [visit, setVisit] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) {
      setVisit(visit + 1);
      setLoaded(false);
    }
  }

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== ORIGIN || e.source !== frameRef.current?.contentWindow) return;
      if (typeof e.data === "string" && e.data.includes('"MOUNTED"')) setLoaded(true);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // A removed Reel never reports that it loaded.
  useLoadTimeout(active && !loaded, onUnavailable);

  return (
    // The card is a 4:5 video plus about 208px of Instagram's own header and
    // footer. Narrow it on short screens so all of it fits above our buttons,
    // but on very short ones (a phone on its side) let the bottom be cut off instead.
    <div className="h-full w-full bg-black pb-16 [container-type:size]">
      <iframe
        key={visit}
        ref={frameRef}
        src={`${ORIGIN}/reel/${externalId}/embed/`}
        title="Instagram"
        allow="autoplay; encrypted-media; fullscreen"
        scrolling="no"
        className="mx-auto h-full w-[min(100%,max(15rem,calc((100cqh-208px)/1.25)))] bg-white"
      />
    </div>
  );
}
