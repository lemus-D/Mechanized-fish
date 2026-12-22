import { LANGUAGE_NAMES, type Language } from "@/lib/languages";

/** Which language captions are shown in: the one being learned, or the viewer's own. */
export type CaptionMode = "off" | "target" | "native";

export const NEXT_CAPTION_MODE: Record<CaptionMode, CaptionMode> = { off: "target", target: "native", native: "off" };

/** A caption track as the YouTube player reports and accepts it. */
export interface CaptionTrack {
  languageCode: string;
  /** "asr" for auto-generated captions. */
  kind?: string;
  translationLanguage?: { languageCode: string; languageName: string };
}

/**
 * The track to ask the player for. The viewer's own language uses captions the
 * creator uploaded in it, or else YouTube's machine translation of the original.
 */
export function pickTrack(
  mode: Exclude<CaptionMode, "off">,
  target: Language,
  native: Language,
  tracks: CaptionTrack[],
): CaptionTrack {
  const find = (language: Language) => {
    const matches = tracks.filter((t) => t.languageCode?.toLowerCase().split("-")[0] === language);
    return matches.find((t) => t.kind !== "asr") ?? matches[0];
  };
  const original = find(target) ?? { languageCode: target };
  if (mode === "target") return original;
  return (
    find(native) ?? {
      ...original,
      // The player displays the name, so it can't be left out.
      translationLanguage: { languageCode: native, languageName: LANGUAGE_NAMES[native][native] },
    }
  );
}
