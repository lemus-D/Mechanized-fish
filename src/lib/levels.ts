import type { Language } from "@/lib/languages";

/** "advanced" is ordinary content made for native speakers. */
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

const INTERMEDIATE = /\b(b1|b2|intermedi(o|a|ate))\b/;
const BEGINNER =
  /\b(a1|a2|\w*beginners?|\w*principiantes?|basic|basico|basicos|basica|basicas|slow|slowly|easy|facil|facilito|simple|level 1|nivel 1|kids|ninos|desde cero)\b/;

/** Signs that a video teaches the language, rather than just being in it. Includes hashtags such as #learnenglish. */
const LESSON: Record<Language, RegExp> = {
  es: /spanish|\b(aprend\w*)?espanol\b|\bcastellano\b/,
  en: /english|ingles\b/,
};
const LESSON_WORDS =
  /\b(learn\w*|aprend\w*|listening|speaking|conversations?|conversacion(es)?|vocabular(y|io)|practice|practica\w*|phrases?|frases?|expresion(es)?|expressions?|grammar|gramatica|pronunci\w*|verbos?|verbs?|palabras?|words?|como se dice|como decir|how to say|comprehensible|stor(y|ies)|historias?|cuentos?|dele)\b/;

/** The level a lesson's title states, or null if it doesn't say. */
export function statedLevel(title: string): Level | null {
  const t = normalize(title);
  if (INTERMEDIATE.test(t)) return "intermediate";
  return BEGINNER.test(t) ? "beginner" : null;
}

/** A title in another script means the lesson is taught in a third language, e.g. Hindi. */
const OTHER_SCRIPT = /(?!\p{Script=Latin})\p{L}/u;

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Level of a video found by searching for language lessons, or null if it
 * isn't one. YouTube has no difficulty rating and doesn't share transcripts of
 * other people's videos, so this relies on what the creator says in the title
 * and channel name. Lessons that don't state a level count as intermediate.
 */
export function lessonLevel(title: string, channel: string, language: Language): Level | null {
  const t = normalize(title);
  const all = `${t} ${normalize(channel)}`;
  const other = language === "es" ? "en" : "es";
  if (OTHER_SCRIPT.test(title)) return null;
  // Lessons in this language that teach the other one, e.g. "Aprende inglés".
  if (LESSON[other].test(t) && !LESSON[language].test(t)) return null;
  if (!LESSON[language].test(all)) return null;
  if (INTERMEDIATE.test(t)) return "intermediate";
  if (BEGINNER.test(all)) return "beginner";
  return LESSON_WORDS.test(all) ? "intermediate" : null;
}
