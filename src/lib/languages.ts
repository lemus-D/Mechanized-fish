export const LANGUAGES = ["en", "es"] as const;
export type Language = (typeof LANGUAGES)[number];

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

export const LANGUAGE_NAMES: Record<Language, Record<Language, string>> = {
  en: { en: "English", es: "Spanish" },
  es: { en: "inglés", es: "español" },
};

export interface LanguagePair {
  native: Language;
  target: Language;
}

export const PAIRS: LanguagePair[] = [
  { native: "en", target: "es" },
  { native: "es", target: "en" },
];
