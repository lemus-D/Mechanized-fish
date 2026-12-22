"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { arrange, loadFeed, type FeedVideo } from "@/lib/feed";
import { NEXT_CAPTION_MODE, type CaptionMode } from "@/lib/captions";
import { NO_FILTERS, isFiltering, loadFilters, matches, saveFilters, type Filters } from "@/lib/filters";
import { LANGUAGE_NAMES, type LanguagePair } from "@/lib/languages";
import type { Platform } from "@/lib/sources/types";
import { STRINGS } from "@/lib/strings";
import { FilterSheet } from "./FilterSheet";
import { InstagramPlayer } from "./players/InstagramPlayer";
import { TikTokPlayer } from "./players/TikTokPlayer";
import type { PlayerProps } from "./players/types";
import { YouTubePlayer } from "./players/YouTubePlayer";

/** Players are mounted only for the active video and its neighbours. */
const MOUNT_RADIUS = 1;
/** Sections are added to the page in batches of this size. */
const BATCH = 10;
/** Add the next batch when this close to the end. */
const EXTEND_AT = 3;

interface PlatformUi {
  name: string;
  Player: ComponentType<PlayerProps>;
  canMute: boolean;
  canCaption: boolean;
  /** Our buttons keep clear of the ones inside each player. */
  buttons: string;
  soundPrompt: string;
}

const PLATFORMS: Record<Platform, PlatformUi> = {
  youtube: {
    name: "YouTube",
    Player: YouTubePlayer,
    canMute: true,
    canCaption: true,
    buttons: "bottom-6 right-3",
    soundPrompt: "top-[calc(1rem+env(safe-area-inset-top))]",
  },
  tiktok: {
    name: "TikTok",
    Player: TikTokPlayer,
    canMute: true,
    canCaption: false,
    buttons: "bottom-6 left-3",
    soundPrompt: "top-[calc(5rem+env(safe-area-inset-top))]",
  },
  instagram: {
    name: "Instagram",
    Player: InstagramPlayer,
    canMute: false,
    canCaption: false,
    buttons: "bottom-2 right-3",
    soundPrompt: "",
  },
};

type Status = "loading" | "ready" | "error";

export function Feed({ pair }: { pair: LanguagePair }) {
  const t = STRINGS[pair.native];
  const [all, setAll] = useState<FeedVideo[]>([]);
  // Only rendered in the browser (the page waits for the stored language), so storage is available.
  const [filters, setFilters] = useState(loadFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState<CaptionMode>("off");
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());

  // Grows as the viewer scrolls; `active` only moves back within what's already shown.
  const [furthest, setFurthest] = useState(0);
  if (active > furthest) setFurthest(active);
  const shown = Math.ceil((furthest + 1 + EXTEND_AT) / BATCH) * BATCH;
  const matching = useMemo(() => arrange(all.filter((v) => matches(v, filters))), [all, filters]);
  const videos = matching.slice(0, shown);

  const captionLanguage = captions === "off" ? null : pair[captions];

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status !== "loading") return;
    let cancelled = false;
    loadFeed(pair.target).then(
      (loaded) => {
        if (cancelled) return;
        setAll(loaded);
        setStatus("ready");
      },
      () => !cancelled && setStatus("error"),
    );
    return () => {
      cancelled = true;
    };
  }, [status, pair.target]);

  // A video that couldn't play may only have hit a passing problem, so let it try again after it's swiped away.
  const activeId = videos[active]?.id;
  useEffect(() => {
    if (!activeId) return;
    return () =>
      setUnavailable((s) => {
        if (!s.has(activeId)) return s;
        const next = new Set(s);
        next.delete(activeId);
        return next;
      });
  }, [activeId]);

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
  }, [videos.length, filters]);

  function applyFilters(next: Filters) {
    saveFilters(next);
    setFilters(next);
    setFiltersOpen(false);
    setActive(0);
    setFurthest(0);
    containerRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }

  const markUnavailable = useCallback((id: string) => {
    setUnavailable((s) => new Set(s).add(id));
  }, []);

  if (status === "loading") {
    return <Centered>{t.loading}</Centered>;
  }
  if (status === "error") {
    return (
      <Centered>
        <p>{t.error}</p>
        <button className="mt-4 rounded-full bg-white px-5 py-2 text-black" onClick={() => setStatus("loading")}>
          {t.retry}
        </button>
      </Centered>
    );
  }
  if (videos.length === 0 && all.length > 0) {
    return (
      <Centered>
        <p>{t.noMatches}</p>
        <button className="mt-4 rounded-full bg-white px-5 py-2 text-black" onClick={() => applyFilters(NO_FILTERS)}>
          {t.clearFilters}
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
    <>
      <div
        ref={containerRef}
        className="mx-auto h-dvh w-full md:max-w-[calc((100dvh-5rem)*9/16)] snap-y snap-mandatory overflow-y-scroll overscroll-contain bg-black [scrollbar-width:none]"
      >
        {videos.map((video, i) => {
          const { name, Player, canMute, canCaption, buttons, soundPrompt } = PLATFORMS[video.platform];
          return (
            <section key={video.id} data-index={i} className="flex h-dvh snap-start snap-always flex-col">
              <div className="relative min-h-0 flex-1">
                {unavailable.has(video.id) ? (
                  <Centered className="h-full">{t.unavailable}</Centered>
                ) : Math.abs(i - active) <= MOUNT_RADIUS ? (
                  <Player
                    externalId={video.externalId}
                    active={i === active && !filtersOpen}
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
                    {muted && canMute && (
                      <button
                        className={`absolute left-1/2 ${soundPrompt} z-20 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-sm text-white`}
                        onClick={() => setMuted(false)}
                      >
                        🔇 {t.unmute}
                      </button>
                    )}
                    <div className={`absolute ${buttons} z-20 flex flex-col gap-3`}>
                      <RoundButton label={t.filters} pressed={isFiltering(filters)} onClick={() => setFiltersOpen(true)}>
                        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-white stroke-2" strokeLinecap="round" aria-hidden>
                          <path d="M4 7h16M7 12h10M10 17h4" />
                        </svg>
                      </RoundButton>
                      {canMute && (
                        <RoundButton label={muted ? t.unmute : t.mute} onClick={() => setMuted((m) => !m)}>
                          {muted ? "🔇" : "🔊"}
                        </RoundButton>
                      )}
                      {canCaption && (
                        <RoundButton
                          label={`${t.captions}: ${captionLanguage ? LANGUAGE_NAMES[pair.native][captionLanguage] : t.off}`}
                          pressed={captions !== "off"}
                          onClick={() => setCaptions((c) => NEXT_CAPTION_MODE[c])}
                        >
                          <span className="text-xs font-bold leading-tight">
                            CC
                            {captionLanguage && <span className="block">{captionLanguage.toUpperCase()}</span>}
                          </span>
                        </RoundButton>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Attribution sits below the player, outside the platform's UI. */}
              <footer className="flex h-[calc(5rem+env(safe-area-inset-bottom))] shrink-0 items-center gap-3 px-3 pb-[env(safe-area-inset-bottom)] text-white">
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
                      {t.watchOn} {name}
                    </a>
                  </p>
                </div>
                <Link href="/" aria-label={t.changeLanguage} className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs">
                  {pair.native.toUpperCase()} → {pair.target.toUpperCase()}
                </Link>
              </footer>
            </section>
          );
        })}
      {shown >= matching.length && <Centered className="h-40">{t.end}</Centered>}
    </div>
    {filtersOpen && (
      <FilterSheet t={t} videos={all} initial={filters} onApply={applyFilters} onClose={() => setFiltersOpen(false)} />
    )}
    </>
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
