import type { Language } from "@/lib/languages";
import type { Level } from "@/lib/levels";
import type { Topic } from "@/lib/topics";

export interface Strings
  extends Record<
    | "tagline" | "iSpeak" | "learning" | "start" | "captions" | "off" | "mute" | "unmute" | "changeLanguage"
    | "watchOn" | "loading" | "empty" | "error" | "retry" | "unavailable" | "end" | "filters" | "close" | "level"
    | "allLevels" | "topicsLabel" | "show" | "video" | "videos" | "noMatches" | "clearFilters",
    string
  > {
  levels: Record<Level, string>;
  levelHints: Record<Level, string>;
  topics: Record<Topic, string>;
}

/** UI copy, shown in the learner's native language. */
export const STRINGS: Record<Language, Strings> = {
  en: {
    tagline: "Learn a language by scrolling short videos.",
    iSpeak: "I speak",
    learning: "learning",
    start: "Start watching",
    captions: "Captions",
    off: "off",
    mute: "Mute",
    unmute: "Tap for sound",
    changeLanguage: "Change language",
    watchOn: "Watch on YouTube",
    loading: "Loading…",
    empty: "No videos yet.",
    error: "Couldn't load videos.",
    retry: "Try again",
    unavailable: "This video can't be played here.",
    end: "You've seen everything for now.",
    filters: "Filters",
    close: "Close",
    level: "Level",
    allLevels: "All levels",
    levels: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" },
    levelHints: {
      beginner: "Slow, simple lessons",
      intermediate: "Lessons at a more natural pace",
      advanced: "Real videos made for native speakers",
    },
    topicsLabel: "Topics",
    topics: {
      food: "Food",
      travel: "Travel",
      comedy: "Comedy",
      facts: "Fun facts",
      history: "History",
      science: "Science",
      life: "Everyday life",
      culture: "Culture",
    },
    show: "Show",
    video: "video",
    videos: "videos",
    noMatches: "No videos match your filters.",
    clearFilters: "Clear filters",
  },
  es: {
    tagline: "Aprende un idioma viendo videos cortos.",
    iSpeak: "Hablo",
    learning: "aprendo",
    start: "Empezar",
    captions: "Subtítulos",
    off: "desactivados",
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
    filters: "Filtros",
    close: "Cerrar",
    level: "Nivel",
    allLevels: "Todos los niveles",
    levels: { beginner: "Principiante", intermediate: "Intermedio", advanced: "Avanzado" },
    levelHints: {
      beginner: "Lecciones lentas y sencillas",
      intermediate: "Lecciones a un ritmo más natural",
      advanced: "Videos reales hechos para nativos",
    },
    topicsLabel: "Temas",
    topics: {
      food: "Comida",
      travel: "Viajes",
      comedy: "Humor",
      facts: "Datos curiosos",
      history: "Historia",
      science: "Ciencia",
      life: "Vida diaria",
      culture: "Cultura",
    },
    show: "Ver",
    video: "video",
    videos: "videos",
    noMatches: "Ningún video coincide con tus filtros.",
    clearFilters: "Quitar filtros",
  },
};
