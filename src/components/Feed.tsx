"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedPage, FeedVideo } from "@/lib/feed";
import type { LanguagePair } from "@/lib/languages";
import { STRINGS } from "@/lib/strings";
import { YouTubePlayer } from "./players/YouTubePlayer";

/** Players are mounted only for the active video and its neighbours. */
const MOUNT_RADIUS = 1;
/** Fetch the next page when this close to the end. */
const PREFETCH_AT = 3;

type Status = "loading" | "ready" | "error";

function newSeed() {
  return Math.random().toString(36).slice(2, 12) || "seed";
}

export function Feed({ pair }: { pair: LanguagePair }) {
  const t = STRINGS[pair.native];
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(0);
  const [status, setStatus] = useState<Status>("loading");
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState(false);
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());

  const seed = useRef<string | null>(null);
  const inFlight = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (inFlight.current || nextOffset === null) return;
    inFlight.current = true;
    seed.current ??= newSeed();
    try {
      const qs = new URLSearchParams({ lang: pair.target, seed: seed.current, offset: String(nextOffset) });
      const res = await fetch(`/api/feed?${qs}`);
      if (!res.ok) throw new Error(String(res.status));
      const page = (await res.json()) as FeedPage;
      setVideos((v) => [...v, ...page.videos]);
      setNextOffset(page.nextOffset);
      setStatus("ready");
    } catch {
      setStatus("error");
    } finally {
      inFlight.current = false;
    }
  }, [nextOffset, pair.target]);

  // First page.
  useEffect(() => {
    if (videos.length === 0 && status === "loading") void loadMore();
  }, [videos.length, status, loadMore]);

  // Next pages.
  useEffect(() => {
    if (status === "ready" && videos.length > 0 && active >= videos.length - PREFETCH_AT) void loadMore();
  }, [active, videos.length, status, loadMore]);

  // Track which video is more than half on screen.
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [videos.length]);

  const markUnavailable = useCallback((id: string) => {
    setUnavailable((s) => new Set(s).add(id));
  }, []);

  if (status === "loading" && videos.length === 0) {
    return <Centered>{t.loading}</Centered>;
  }
  if (status === "error" && videos.length === 0) {
    return (
      <Centered>
        <p>{t.error}</p>
        <button className="mt-4 rounded-full bg-white px-5 py-2 text-black" onClick={() => setStatus("loading")}>
          {t.retry}
        </button>
      </Centered>
    );
  }
  if (videos.length === 0) {
    return (
      <Centered>
        <p>{t.empty}</p>
        <Link href="/" className="mt-4 underline">{t.changeLanguage}</Link>
      </Centered>
    );
  }

  return (
    <div
      ref={containerRef}
      className="mx-auto h-dvh w-full md:max-w-[calc((100dvh-5rem)*9/16)] snap-y snap-mandatory overflow-y-scroll overscroll-contain bg-black [scrollbar-width:none]"
    >
      {videos.map((video, i) => (
        <section key={video.id} data-index={i} className="flex h-dvh snap-start snap-always flex-col">
          <div className="relative min-h-0 flex-1">
            {unavailable.has(video.id) ? (
              <Centered className="h-full">{t.unavailable}</Centered>
            ) : Math.abs(i - active) <= MOUNT_RADIUS ? (
              <YouTubePlayer
                externalId={video.externalId}
                active={i === active}
                muted={muted}
                captions={captions}
                target={pair.target}
                native={pair.native}
                onAutoplayBlocked={() => setMuted(true)}
                onUnavailable={() => markUnavailable(video.id)}
              />
            ) : (
              <Thumbnail video={video} />
            )}

            {i === active && !unavailable.has(video.id) && (
              <>
                {muted && (
                  <button
                    className="absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-sm text-white"
                    onClick={() => setMuted(false)}
                  >
                    🔇 {t.unmute}
                  </button>
                )}
                <div className="absolute bottom-6 right-3 z-20 flex flex-col gap-3">
                  <RoundButton label={muted ? t.unmute : t.mute} onClick={() => setMuted((m) => !m)}>
                    {muted ? "🔇" : "🔊"}
                  </RoundButton>
                  <RoundButton
                    label={captions ? t.captionsOn : t.captionsOff}
                    pressed={captions}
                    onClick={() => setCaptions((c) => !c)}
                  >
                    <span className="text-xs font-bold">CC</span>
                  </RoundButton>
                </div>
              </>
            )}
          </div>

          {/* Attribution sits below the player, outside YouTube's UI. */}
          <footer className="flex h-20 shrink-0 items-center gap-3 px-3 text-white">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{video.title}</p>
              <p className="truncate text-xs text-white/70">
                {video.creatorUrl ? (
                  <a href={video.creatorUrl} target="_blank" rel="noreferrer" className="hover:underline">
                    {video.creatorName}
                  </a>
                ) : (
                  video.creatorName
                )}
                {" · "}
                <a href={video.sourceUrl} target="_blank" rel="noreferrer" className="hover:underline">
                  {t.watchOn}
                </a>
              </p>
            </div>
            <Link href="/" aria-label={t.changeLanguage} className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs">
              {pair.native.toUpperCase()} → {pair.target.toUpperCase()}
            </Link>
          </footer>
        </section>
      ))}
      {nextOffset === null && <Centered className="h-40">{t.end}</Centered>}
    </div>
  );
}

function Thumbnail({ video }: { video: FeedVideo }) {
  if (!video.thumbnailUrl) return <div className="h-full w-full bg-black" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover opacity-60" loading="lazy" />;
}

function RoundButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={onClick}
      className={`flex h-12 w-12 items-center justify-center rounded-full text-white ${pressed ? "bg-white/40" : "bg-black/50"}`}
    >
      {children}
    </button>
  );
}

function Centered({ children, className = "h-dvh" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center bg-black px-6 text-center text-white ${className}`}>
      {children}
    </div>
  );
}
