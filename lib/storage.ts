export function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded – drop cached analyses and retry once.
    try {
      window.localStorage.removeItem(KEYS.analyses);
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  }
}

export const KEYS = {
  lang: "cc.lang",
  theme: "cc.theme",
  coachProfile: "cc.coachProfile",
  learnLevel: "cc.learnLevel",
  puzzleProgress: "cc.puzzleProgress",
  openingMastery: "cc.openingMastery",
  usernames: "cc.usernames",
  analyses: "cc.analyses",
  puzzles: "cc.puzzles",
  games: "cc.games",
  gamesMeta: "cc.gamesMeta",
  explorer: "cc.explorer",
} as const;
