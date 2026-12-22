"use client";

import { useEffect, useRef, useState } from "react";
import { pickTrack, type CaptionMode, type CaptionTrack } from "@/lib/captions";
import type { Language } from "@/lib/languages";
import { loadYouTubeApi, PlayerState, type YTPlayer } from "./youtube-api";

export interface PlayerProps {
  externalId: string;
  /** Whether this video is the one on screen (more than half visible). */
  active: boolean;
  muted: boolean;
  captions: CaptionMode;
  target: Language;
  native: Language;
  /** Unmuted autoplay was refused by the browser; the player fell back to muted. */
  onAutoplayBlocked: () => void;
  onUnavailable: () => void;
}

/** What to ask the player's captions module for. An empty track hides captions. */
function wantedTrack(player: YTPlayer, mode: CaptionMode, target: Language, native: Language): CaptionTrack | object {
  if (mode === "off") return {};
  const tracks = player.getOption("captions", "tracklist");
  return pickTrack(mode, target, native, Array.isArray(tracks) ? (tracks as CaptionTrack[]) : []);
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

  /** The last track requested, as JSON; null until this video's captions module has loaded. */
  const requestedTrack = useRef<string | null>(null);

  // Every request makes the player download the captions again, and YouTube
  // limits how often it will translate them, so never ask for the same track twice.
  function requestCaptions(player: YTPlayer, mode: CaptionMode, target: Language, native: Language) {
    const track = wantedTrack(player, mode, target, native);
    const key = JSON.stringify(track);
    if (key === requestedTrack.current) return;
    requestedTrack.current = key;
    // Once captions have been hidden, a new track is ignored unless the module is loaded again.
    if (mode !== "off") player.loadModule("captions");
    player.setOption("captions", "track", track);
  }

  // Latest values, readable from player callbacks without recreating the player.
  const latest = useRef({ captions, target, native, muted, onAutoplayBlocked, onUnavailable });
  useEffect(() => {
    latest.current = { captions, target, native, muted, onAutoplayBlocked, onUnavailable };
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
            cc_load_policy: latest.current.captions === "off" ? 0 : 1,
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
              // Fires once playback starts and the captions module has loaded. Requests made earlier are ignored.
              const { captions, target, native } = latest.current;
              requestCaptions(e.target, captions, target, native);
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
      requestedTrack.current = null;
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
    // Off-screen videos wait until they're swiped to, and unplayed ones until onApiChange.
    if (!active || requestedTrack.current === null) return;
    // The captions module isn't part of the documented API, but is the only way to change captions at runtime.
    requestCaptions(player, captions, target, native);
  }, [ready, active, captions, target, native]);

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
