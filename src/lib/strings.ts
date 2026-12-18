import type { Language } from "@/lib/languages";

/** UI copy, shown in the learner's native language. */
export const STRINGS = {
  en: {
    tagline: "Learn a language by scrolling short videos.",
    iSpeak: "I speak",
    learning: "learning",
    start: "Start watching",
    captionsOn: "Captions on",
    captionsOff: "Captions off",
    mute: "Mute",
    unmute: "Tap for sound",
    changeLanguage: "Change language",
    watchOn: "Watch on YouTube",
    loading: "Loading…",
    empty: "No videos yet. Run the ingest script to add some.",
    error: "Couldn't load videos.",
    retry: "Try again",
    unavailable: "This video can't be played here.",
    end: "You've seen everything for now.",
  },
  es: {
    tagline: "Aprende un idioma viendo videos cortos.",
    iSpeak: "Hablo",
    learning: "aprendo",
    start: "Empezar",
    captionsOn: "Subtítulos activados",
    captionsOff: "Subtítulos desactivados",
    mute: "Silenciar",
    unmute: "Toca para activar el sonido",
    changeLanguage: "Cambiar idioma",
    watchOn: "Ver en YouTube",
    loading: "Cargando…",
    empty: "Todavía no hay videos.",
    error: "No se pudieron cargar los videos.",
    retry: "Reintentar",
    unavailable: "Este video no se puede reproducir aquí.",
    end: "Ya viste todo por ahora.",
  },
} satisfies Record<Language, Record<string, string>>;

export type Strings = (typeof STRINGS)["en"];
