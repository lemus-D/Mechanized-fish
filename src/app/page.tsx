"use client";

import { useRouter } from "next/navigation";
import { LANGUAGE_NAMES, PAIRS, type LanguagePair } from "@/lib/languages";
import { savePair, usePair } from "@/lib/prefs";
import { STRINGS } from "@/lib/strings";

export default function Home() {
  const router = useRouter();
  const current = usePair();

  function choose(pair: LanguagePair) {
    savePair(pair);
    router.push("/feed");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-black px-6 text-white">
      <div className="text-center">
        <h1 className="text-3xl font-bold">Mechanized Fish</h1>
        <p className="mt-2 text-white/70">{STRINGS.en.tagline}</p>
        <p className="text-white/70">{STRINGS.es.tagline}</p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        {PAIRS.map((pair) => {
          const names = LANGUAGE_NAMES[pair.native];
          const t = STRINGS[pair.native];
          const selected = current?.native === pair.native && current?.target === pair.target;
          return (
            <button
              key={`${pair.native}-${pair.target}`}
              onClick={() => choose(pair)}
              className={`rounded-2xl border px-5 py-4 text-left transition hover:bg-white/10 ${selected ? "border-white" : "border-white/20"}`}
            >
              <span className="block text-sm text-white/60">
                {t.iSpeak} {names[pair.native]}, {t.learning}
              </span>
              <span className="block text-xl font-semibold capitalize">{names[pair.target]}</span>
            </button>
          );
        })}
      </div>
    </main>
  );
}
