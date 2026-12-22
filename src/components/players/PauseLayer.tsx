"use client";

import { useState } from "react";

/** Whether the viewer paused this video. Swiping away clears it, so the video plays when swiped back to. */
export function useUserPause(active: boolean) {
  const [paused, setPaused] = useState(false);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setPaused(false);
  }
  return [paused, () => setPaused((p) => !p)] as const;
}

/** Transparent layer over a player: tap toggles pause; vertical swipes scroll the feed. */
export function PauseLayer({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label={paused ? "Play" : "Pause"}
      className="absolute inset-0 z-10 cursor-pointer"
      onClick={onToggle}
    >
      {paused && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/50 p-5">
          <svg viewBox="0 0 24 24" className="h-10 w-10 fill-white" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      )}
    </button>
  );
}
