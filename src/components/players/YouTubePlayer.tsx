"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/languages";
import { loadYouTubeApi, PlayerState, type YTPlayer } from "./youtube-api";

export interface PlayerProps {
  externalId: string;
  /** Whether this video is the one on screen (more than half visible). */
  active: boolean;
  muted: boolean;
  captions: boolean;
  target: Language;
  native: Language;
  /** Unmuted autoplay was refused by the browser; the player fell back to muted. */
  onAutoplayBlocked: () => void;
  onUnavailable: () => void;
}

/**
 * YouTube's official embedded player, driven through the IFrame Player API.
 * Our own overlay only adds playback controls (tap to pause), which YouTube's
 * developer policies allow as long as they don't conflict with the player UI.
 */
export function YouTubePlayer({ externalId, active, muted, captions, target, native, onAutoplayBlocked, onUnavailable }: PlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  // Latest values, readable from player callbacks without recreating the player.
  const latest = useRef({ captions, target, muted, onAutoplayBlocked, onUnavailable });
  useEffect(() => {
    latest.current = { captions, target, muted, onAutoplayBlocked, onUnavailable };
  });

  useEffect(() => {
    let cancelled = false;
    const mount = document.createElement("div");
    hostRef.current?.appendChild(mount);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        playerRef.current = new YT.Player(mount, {
          videoId: externalId,
          width: "100%",
          height: "100%",
          playerVars: {
            playsinline: 1,
            controls: 0,
            rel: 0,
            mute: latest.current.muted ? 1 : 0,
            cc_load_policy: latest.current.captions ? 1 : 0,
            cc_lang_pref: target,
            hl: native,
            origin: window.location.origin,
          },
          events: {
            onReady: () => !cancelled && setReady(true),
            onStateChange: (e) => {
              if (e.data === PlayerState.ENDED) {
                e.target.seekTo(0, true);
                e.target.playVideo();
              }
            },
            onApiChange: (e) => {
              if (latest.current.captions) {
                e.target.setOption("captions", "track", { languageCode: latest.current.target });
              }
            },
            onError: () => latest.current.onUnavailable(),
          },
        });
      })
      .catch(() => latest.current.onUnavailable());

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      mount.remove();
      setReady(false);
    };
    // target/native only affect initial params; the player is recreated per video.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalId]);

  // Play only while on screen and not paused by the user.
  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    if (!active || userPaused) {
      player.pauseVideo();
      return;
    }
    player.playVideo();
    if (muted) return;
    // Browsers may refuse unmuted autoplay; fall back to muted playback.
    const check = setTimeout(() => {
      const state = player.getPlayerState();
      if (state !== PlayerState.PLAYING && state !== PlayerState.BUFFERING) {
        player.mute();
        player.playVideo();
        latest.current.onAutoplayBlocked();
      }
    }, 1500);
    return () => clearTimeout(check);
  }, [ready, active, userPaused, muted]);

  // Swiping away clears a manual pause, so the video plays when swiped back to.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setUserPaused(false);
  }

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    if (muted) player.mute();
    else player.unMute();
  }, [ready, muted]);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    // The captions module isn't part of the documented API, but is the only way to toggle captions at runtime.
    if (captions) {
      player.loadModule("captions");
      player.setOption("captions", "track", { languageCode: target });
    } else {
      player.unloadModule("captions");
    }
  }, [ready, captions, target]);

  return (
    <div className="relative h-full w-full bg-black">
      <div ref={hostRef} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
      {/* Transparent tap layer: tap toggles pause; vertical swipes scroll the feed. */}
      <button
        type="button"
        aria-label={userPaused ? "Play" : "Pause"}
        className="absolute inset-0 z-10 cursor-pointer"
        onClick={() => setUserPaused((p) => !p)}
      >
        {userPaused && (
          <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/50 p-5">
            <svg viewBox="0 0 24 24" className="h-10 w-10 fill-white" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        )}
      </button>
    </div>
  );
}
