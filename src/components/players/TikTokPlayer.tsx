"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PauseLayer, useUserPause } from "./PauseLayer";
import type { PlayerProps } from "./types";
import { useLoadTimeout } from "./useLoadTimeout";

const ORIGIN = "https://www.tiktok.com";
const State = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } as const;
/** The browser refused to autoplay; the video itself is fine. */
const AUTOPLAY_ERROR = 3002;
/** Invalid or not embeddable. Other errors, such as too many requests, may pass. */
const PERMANENT_ERRORS = [1001, 1002];
/** How often to undo TikTok muting a video that should have sound, per visit. */
const MAX_UNMUTES = 3;

const PARAMS = new URLSearchParams({
  // Without autoplay the player never reports ready and ignores commands. It
  // always starts muted, and waits until it's on screen.
  autoplay: "1",
  loop: "1",
  controls: "0",
  progress_bar: "0",
  timestamp: "0",
  play_button: "0",
  volume_control: "0",
  fullscreen_button: "0",
  rel: "0",
});

interface PlayerMessage {
  "x-tiktok-player"?: boolean;
  type?: string;
  value?: unknown;
}

/** TikTok's official embedded player: https://developers.tiktok.com/doc/embed-player */
export function TikTokPlayer({ externalId, active, muted, onAutoplayBlocked, onUnavailable }: PlayerProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stateRef = useRef<number | null>(null);
  const unmutesLeft = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [userPaused, togglePause] = useUserPause(active);

  // A video that failed for a passing reason while off screen gets another try when swiped to.
  const [attempt, setAttempt] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (active && failed) {
      setAttempt(attempt + 1);
      setFailed(false);
      setReady(false);
    }
  }

  // Latest values, readable from the message listener and timers.
  const latest = useRef({ onAutoplayBlocked, onUnavailable });
  useEffect(() => {
    latest.current = { onAutoplayBlocked, onUnavailable };
  });

  const send = useCallback((type: "play" | "pause" | "mute" | "unMute") => {
    frameRef.current?.contentWindow?.postMessage({ "x-tiktok-player": true, type }, ORIGIN);
  }, []);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== ORIGIN || e.source !== frameRef.current?.contentWindow) return;
      const data = e.data as PlayerMessage | null;
      if (!data?.["x-tiktok-player"]) return;
      if (data.type === "onPlayerReady") setReady(true);
      else if (data.type === "onStateChange") stateRef.current = data.value as number;
      else if (data.type === "onPlayerError") {
        const code = (data.value as { errorCode?: number } | undefined)?.errorCode;
        if (PERMANENT_ERRORS.includes(code!)) latest.current.onUnavailable();
        else if (code !== AUTOPLAY_ERROR) setFailed(true);
      } else if (data.type === "onMute" && data.value === true && unmutesLeft.current > 0) {
        // TikTok mutes the video when its own autoplay starts, which can be after we turned the sound on.
        unmutesLeft.current--;
        send("unMute");
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send]);

  useEffect(() => {
    if (active && failed) latest.current.onUnavailable();
  }, [active, failed]);
  useLoadTimeout(active && !ready, onUnavailable);

  // Play only while on screen and not paused by the user.
  useEffect(() => {
    unmutesLeft.current = 0;
    if (!ready) return;
    if (!active || userPaused) {
      send("pause");
      return;
    }
    send("play");
    send(muted ? "mute" : "unMute");
    if (muted) return;
    unmutesLeft.current = MAX_UNMUTES;
    // Browsers may refuse to play with sound, which TikTok doesn't report; fall back to muted playback.
    const check = setTimeout(() => {
      if (stateRef.current === State.PLAYING || stateRef.current === State.BUFFERING) return;
      unmutesLeft.current = 0;
      send("mute");
      send("play");
      latest.current.onAutoplayBlocked();
    }, 1500);
    return () => clearTimeout(check);
  }, [ready, active, userPaused, muted, send]);

  return (
    <div className="relative h-full w-full bg-black">
      <iframe
        key={attempt}
        ref={frameRef}
        src={`${ORIGIN}/player/v1/${externalId}?${PARAMS}`}
        title="TikTok"
        allow="autoplay; encrypted-media; fullscreen"
        className="absolute inset-0 h-full w-full"
      />
      <PauseLayer paused={userPaused} onToggle={togglePause} />
    </div>
  );
}
