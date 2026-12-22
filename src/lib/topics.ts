export const TOPICS = ["food", "travel", "comedy", "facts", "history", "science", "life", "culture"] as const;
export type Topic = (typeof TOPICS)[number];
