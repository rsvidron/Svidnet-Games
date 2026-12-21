export const STATUSES = ["watchlist", "watched", "dropped"] as const;
export type Status = (typeof STATUSES)[number];
