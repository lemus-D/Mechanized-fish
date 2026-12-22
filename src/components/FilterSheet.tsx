"use client";

import { useEffect, useRef, useState } from "react";
import type { FeedVideo } from "@/lib/feed";
import { matches, topicsApply, type Filters } from "@/lib/filters";
import { LEVELS } from "@/lib/levels";
import type { Strings } from "@/lib/strings";
import { TOPICS } from "@/lib/topics";

export function FilterSheet({
  t,
  videos,
  initial,
  onApply,
  onClose,
}: {
  t: Strings;
  videos: FeedVideo[];
  initial: Filters;
  onApply: (f: Filters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const count = videos.filter((v) => matches(v, draft)).length;

  return (
    <dialog
      ref={ref}
      aria-label={t.filters}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // The dialog itself is only hit outside its content, i.e. on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mb-0 mt-auto max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-neutral-900 text-white backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-6 px-5 pt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t.filters}</h2>
          <button type="button" aria-label={t.close} onClick={onClose} className="-m-2 h-11 w-11 text-xl text-white/70">
            ✕
          </button>
        </div>

        <fieldset>
          <legend className="mb-3 text-sm text-white/60">{t.level}</legend>
          <div className="flex flex-col gap-2">
            {[null, ...LEVELS].map((level) => (
              <button
                key={level ?? "all"}
                type="button"
                aria-pressed={draft.level === level}
                onClick={() => setDraft((d) => ({ ...d, level }))}
                className={`rounded-2xl border px-4 py-3 text-left ${draft.level === level ? "border-white bg-white/10" : "border-white/20"}`}
              >
                <span className="block font-medium">{level ? t.levels[level] : t.allLevels}</span>
                {level && <span className="block text-sm text-white/60">{t.levelHints[level]}</span>}
              </button>
            ))}
          </div>
        </fieldset>

        {topicsApply(draft.level) && (
          <fieldset>
            <legend className="mb-3 text-sm text-white/60">{t.topicsLabel}</legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((topic) => {
                const on = draft.topics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setDraft((d) => ({ ...d, topics: on ? d.topics.filter((x) => x !== topic) : [...d.topics, topic] }))
                    }
                    className={`min-h-11 rounded-full border px-4 text-sm ${on ? "border-white bg-white text-black" : "border-white/20"}`}
                  >
                    {t.topics[topic]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="sticky bottom-0 -mx-5 bg-neutral-900 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            disabled={count === 0}
            onClick={() => onApply(draft)}
            className="w-full rounded-full bg-white py-3 font-semibold text-black disabled:bg-neutral-600"
          >
            {t.show} {count} {count === 1 ? t.video : t.videos}
          </button>
        </div>
      </div>
    </dialog>
  );
}
