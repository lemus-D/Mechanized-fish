"use client";

import { useMemo, useSyncExternalStore } from "react";
import { isLanguage, type LanguagePair } from "@/lib/languages";

const KEY = "mf:pair";
const listeners = new Set<() => void>();

function read(): string | null {
  return localStorage.getItem(KEY);
}

function parse(raw: string | null): LanguagePair | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return isLanguage(v?.native) && isLanguage(v?.target) && v.native !== v.target ? v : null;
  } catch {
    return null;
  }
}

export function savePair(pair: LanguagePair) {
  localStorage.setItem(KEY, JSON.stringify(pair));
  listeners.forEach((l) => l());
}

/** undefined while not yet read (server render / first paint), null when unset. */
export function usePair(): LanguagePair | null | undefined {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => read() ?? "",
    () => undefined,
  );
  return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
}
