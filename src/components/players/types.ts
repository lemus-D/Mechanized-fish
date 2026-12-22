import type { CaptionMode } from "@/lib/captions";
import type { Language } from "@/lib/languages";

export interface PlayerProps {
  externalId: string;
  /** Whether this video is the one on screen (more than half visible). */
  active: boolean;
  muted: boolean;
  captions: CaptionMode;
  target: Language;
  native: Language;
  /** Unmuted autoplay was refused by the browser; the player fell back to muted. */
  onAutoplayBlocked: () => void;
  onUnavailable: () => void;
}
