"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { validateAndEnrichPuzzle } from "@/lib/analyzer";
import { clearGamesMemoryCache, fetchAllGames } from "@/lib/fetchGames";
import { COPY, DEFAULT_LANG } from "@/lib/i18n";
import { KEYS, load, save } from "@/lib/storage";
import type {
  CoachProfile,
  CoachResponse,
  GameAnalysis,
  GameSummary,
  Lang,
  LearnLevel,
  OpeningMastery,
  Puzzle,
  PuzzleProgress,
  Theme,
} from "@/lib/types";

export interface Usernames {
  chesscom: string;
  lichess: string;
}

export interface StoredAnalysis {
  analysis: GameAnalysis;
  coach?: CoachResponse;
  coachLang?: Lang;
}

const DEFAULT_COACH_PROFILE: CoachProfile = { name: "", avatar: null };
const DEFAULT_PUZZLE_PROGRESS: PuzzleProgress = { xp: 0, streak: 0, bestStreak: 0, solvedPackIds: [] };

function applyDocumentTheme(next: Theme) {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  if (next === "light") {
    el.classList.remove("dark");
    el.classList.add("light");
  } else {
    el.classList.remove("light");
    el.classList.add("dark");
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", next === "light" ? "#FFFFFF" : "#302E2B");
  }
}

interface Store {
  hydrated: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  coachProfile: CoachProfile;
  setCoachProfile: (patch: Partial<CoachProfile>) => void;
  resetCoachProfile: () => void;
  learnLevel: LearnLevel | null;
  setLearnLevel: (lvl: LearnLevel | null) => void;
  puzzleProgress: PuzzleProgress;
  recordPuzzleSolve: (packId?: string) => { xpGained: number; nextStreak: number };
  resetPuzzleStreak: () => void;
  openingMastery: OpeningMastery;
  recordOpeningMastery: (openingId: string, streak: number) => number;
  usernames: Usernames;
  setUsernames: (u: Usernames) => void;
  switchAccount: (u: Usernames) => Promise<GameSummary[]>;
  refreshGames: (u?: Usernames, force?: boolean) => Promise<GameSummary[]>;
  loadingGames: boolean;
  accountErrors: string[];
  clearAccountErrors: () => void;
  accountVersion: number;
  games: GameSummary[];
  setGames: (g: GameSummary[]) => void;
  current: StoredAnalysis | null;
  setCurrent: (a: StoredAnalysis | null) => void;
  getCached: (gameId: string) => StoredAnalysis | undefined;
  puzzles: Puzzle[];
  addPuzzles: (p: Puzzle[]) => number;
  updatePuzzle: (id: string, patch: Partial<Puzzle>) => void;
  removePuzzle: (id: string) => void;
  attachExplanations: (coach: CoachResponse) => void;
  pendingAnalyzeGame: GameSummary | null;
  queueAnalyzeGame: (g: GameSummary | null) => void;
}

const Ctx = createContext<Store | null>(null);
const GAMES_STORAGE_TTL_MS = 5 * 60 * 1000;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);
  const [theme, setThemeState] = useState<Theme>("dark");
  const [coachProfile, setCoachProfileState] = useState<CoachProfile>(DEFAULT_COACH_PROFILE);
  const [learnLevel, setLearnLevelState] = useState<LearnLevel | null>(null);
  const [puzzleProgress, setPuzzleProgress] = useState<PuzzleProgress>(DEFAULT_PUZZLE_PROGRESS);
  const [openingMastery, setOpeningMastery] = useState<OpeningMastery>({});
  const [usernames, setUsernamesState] = useState<Usernames>({ chesscom: "", lichess: "" });
  const [games, setGamesState] = useState<GameSummary[]>([]);
  const [current, setCurrentState] = useState<StoredAnalysis | null>(null);
  const [cache, setCache] = useState<Record<string, StoredAnalysis>>({});
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [loadingGames, setLoadingGames] = useState(false);
  const [accountErrors, setAccountErrors] = useState<string[]>([]);
  const [accountVersion, setAccountVersion] = useState(0);
  const [pendingAnalyzeGame, setPendingAnalyzeGame] = useState<GameSummary | null>(null);
  const fetchIdRef = useRef(0);
  const gamesFetchedAtRef = useRef<number>(0);

  useEffect(() => {
    const savedLang = load<Lang>(KEYS.lang, DEFAULT_LANG);
    const validLang: Lang = savedLang === "az" ? "az" : "en";
    setLangState(validLang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = validLang;
      document.title = validLang === "en" ? "Chess Coach AI" : "Şahmat Məşqçisi AI";
    }

    const savedTheme = load<Theme>(KEYS.theme, "dark");
    const validTheme: Theme = savedTheme === "light" ? "light" : "dark";
    setThemeState(validTheme);
    applyDocumentTheme(validTheme);

    const savedCoach = load<CoachProfile>(KEYS.coachProfile, DEFAULT_COACH_PROFILE);
    setCoachProfileState({
      name: typeof savedCoach?.name === "string" ? savedCoach.name : "",
      avatar: typeof savedCoach?.avatar === "string" ? savedCoach.avatar : null,
    });

    const savedLevel = load<LearnLevel | null>(KEYS.learnLevel, null);
    if (savedLevel === "beginner" || savedLevel === "intermediate" || savedLevel === "advanced") {
      setLearnLevelState(savedLevel);
    }

    const savedProg = load<PuzzleProgress>(KEYS.puzzleProgress, DEFAULT_PUZZLE_PROGRESS);
    setPuzzleProgress({
      xp: typeof savedProg?.xp === "number" ? savedProg.xp : 0,
      streak: typeof savedProg?.streak === "number" ? savedProg.streak : 0,
      bestStreak: typeof savedProg?.bestStreak === "number" ? savedProg.bestStreak : 0,
      solvedPackIds: Array.isArray(savedProg?.solvedPackIds) ? savedProg.solvedPackIds : [],
    });

    const savedMastery = load<OpeningMastery>(KEYS.openingMastery, {});
    setOpeningMastery(savedMastery && typeof savedMastery === "object" ? savedMastery : {});

    const savedNames = load(KEYS.usernames, { chesscom: "", lichess: "" });
    const savedGames = load<GameSummary[]>(KEYS.games, []);
    const meta = load<{ fetchedAt?: number }>(KEYS.gamesMeta, {});
    gamesFetchedAtRef.current = meta.fetchedAt ?? 0;

    setUsernamesState(savedNames);
    setGamesState(savedGames);

    const c = load<Record<string, StoredAnalysis>>(KEYS.analyses, {});
    setCache(c);
    const latest = Object.values(c).sort((a, b) => b.analysis.analyzedAt - a.analysis.analyzedAt)[0];
    if (latest) setCurrentState(latest);

    const storedPuzzles = load<Puzzle[]>(KEYS.puzzles, []);
    setPuzzles(storedPuzzles);
    setHydrated(true);

    if (storedPuzzles.length > 0) {
      const needsValidation = storedPuzzles.some(
        (p) =>
          !p.verified ||
          p.bestCpMover === undefined ||
          !p.themeLabel ||
          !p.tacticalSummary ||
          p.altMoves?.some((a) => a.cpMover >= 300),
      );
      if (needsValidation) {
        setTimeout(() => {
          const validated = storedPuzzles
            .map(validateAndEnrichPuzzle)
            .filter((p): p is Puzzle => p !== null);
          setPuzzles(validated);
          save(KEYS.puzzles, validated);
        }, 0);
      }
    }

    if ((savedNames.chesscom || savedNames.lichess) && savedGames.length === 0) {
      const reqId = ++fetchIdRef.current;
      setLoadingGames(true);
      fetchAllGames(savedNames, { lang: validLang })
        .then(({ games: list, errors }) => {
          if (reqId !== fetchIdRef.current) return;
          setGamesState(list);
          save(KEYS.games, list);
          gamesFetchedAtRef.current = Date.now();
          save(KEYS.gamesMeta, { fetchedAt: gamesFetchedAtRef.current });
          if (errors.length) setAccountErrors(errors);
        })
        .finally(() => {
          if (reqId === fetchIdRef.current) setLoadingGames(false);
        });
    }
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    save(KEYS.lang, next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
      document.title = next === "en" ? "Chess Coach AI" : "Şahmat Məşqçisi AI";
    }
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    save(KEYS.theme, next);
    applyDocumentTheme(next);
  }, []);

  const setCoachProfile = useCallback((patch: Partial<CoachProfile>) => {
    setCoachProfileState((prev) => {
      const next: CoachProfile = {
        name: patch.name !== undefined ? patch.name : prev.name,
        avatar: patch.avatar !== undefined ? patch.avatar : prev.avatar,
      };
      save(KEYS.coachProfile, next);
      return next;
    });
  }, []);

  const resetCoachProfile = useCallback(() => {
    setCoachProfileState(DEFAULT_COACH_PROFILE);
    save(KEYS.coachProfile, DEFAULT_COACH_PROFILE);
  }, []);

  const setLearnLevel = useCallback((lvl: LearnLevel | null) => {
    setLearnLevelState(lvl);
    save(KEYS.learnLevel, lvl);
  }, []);

  const recordPuzzleSolve = useCallback((packId?: string) => {
    let xpGained = 25;
    let nextStreak = 1;
    setPuzzleProgress((prev) => {
      nextStreak = prev.streak + 1;
      xpGained = 20 + Math.min(30, nextStreak * 5);
      const solvedPackIds =
        packId && !prev.solvedPackIds.includes(packId)
          ? [...prev.solvedPackIds, packId]
          : prev.solvedPackIds;
      const next: PuzzleProgress = {
        xp: prev.xp + xpGained,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        solvedPackIds,
      };
      save(KEYS.puzzleProgress, next);
      return next;
    });
    return { xpGained, nextStreak };
  }, []);

  const resetPuzzleStreak = useCallback(() => {
    setPuzzleProgress((prev) => {
      if (prev.streak === 0) return prev;
      const next: PuzzleProgress = { ...prev, streak: 0 };
      save(KEYS.puzzleProgress, next);
      return next;
    });
  }, []);

  const recordOpeningMastery = useCallback((openingId: string, streak: number) => {
    const xpGained = 35;
    setOpeningMastery((prev) => {
      const cur = prev[openingId];
      const next: OpeningMastery = {
        ...prev,
        [openingId]: {
          completions: (cur?.completions ?? 0) + 1,
          bestStreak: Math.max(cur?.bestStreak ?? 0, streak),
          masteredAt: Date.now(),
        },
      };
      save(KEYS.openingMastery, next);
      return next;
    });
    setPuzzleProgress((prev) => {
      const next: PuzzleProgress = { ...prev, xp: prev.xp + xpGained };
      save(KEYS.puzzleProgress, next);
      return next;
    });
    return xpGained;
  }, []);

  const setUsernames = useCallback((u: Usernames) => {
    setUsernamesState(u);
    save(KEYS.usernames, u);
  }, []);

  const setGames = useCallback((g: GameSummary[]) => {
    setGamesState(g);
    save(KEYS.games, g);
    gamesFetchedAtRef.current = Date.now();
    save(KEYS.gamesMeta, { fetchedAt: gamesFetchedAtRef.current });
  }, []);

  const setCurrent = useCallback((a: StoredAnalysis | null) => {
    setCurrentState(a);
    if (!a) return;
    setCache((prev) => {
      const next = { ...prev, [a.analysis.gameId]: a };
      const keep = Object.values(next)
        .sort((x, y) => y.analysis.analyzedAt - x.analysis.analyzedAt)
        .slice(0, 8);
      const trimmed = Object.fromEntries(keep.map((k) => [k.analysis.gameId, k]));
      save(KEYS.analyses, trimmed);
      return trimmed;
    });
  }, []);

  const refreshGames = useCallback(
    async (targetNames?: Usernames, force = false): Promise<GameSummary[]> => {
      const n = targetNames ?? usernames;
      if (!n.chesscom && !n.lichess) {
        setGamesState([]);
        save(KEYS.games, []);
        return [];
      }
      if (
        !force &&
        !targetNames &&
        games.length > 0 &&
        Date.now() - gamesFetchedAtRef.current < GAMES_STORAGE_TTL_MS
      ) {
        return games;
      }
      const reqId = ++fetchIdRef.current;
      setLoadingGames(true);
      setAccountErrors([]);
      try {
        const { games: list, errors } = await fetchAllGames(n, { force, lang });
        if (reqId !== fetchIdRef.current) return list;
        setGamesState(list);
        save(KEYS.games, list);
        gamesFetchedAtRef.current = Date.now();
        save(KEYS.gamesMeta, { fetchedAt: gamesFetchedAtRef.current });
        if (errors.length > 0) {
          setAccountErrors(errors);
        } else if (list.length === 0) {
          setAccountErrors([COPY[lang].errNoGames]);
        }
        return list;
      } finally {
        if (reqId === fetchIdRef.current) {
          setLoadingGames(false);
        }
      }
    },
    [usernames, games, lang],
  );

  const switchAccount = useCallback(
    async (rawNames: Usernames): Promise<GameSummary[]> => {
      const clean: Usernames = {
        chesscom: rawNames.chesscom.trim(),
        lichess: rawNames.lichess.trim(),
      };

      clearGamesMemoryCache();
      gamesFetchedAtRef.current = 0;

      setGamesState([]);
      save(KEYS.games, []);
      save(KEYS.gamesMeta, { fetchedAt: 0 });
      setCurrentState(null);
      setCache({});
      save(KEYS.analyses, {});
      setPuzzles([]);
      save(KEYS.puzzles, []);
      setAccountErrors([]);
      setAccountVersion((v) => v + 1);

      setUsernamesState(clean);
      save(KEYS.usernames, clean);

      if (!clean.chesscom && !clean.lichess) {
        return [];
      }
      return await refreshGames(clean, true);
    },
    [refreshGames],
  );

  const clearAccountErrors = useCallback(() => {
    setAccountErrors([]);
  }, []);

  const getCached = useCallback((id: string) => cache[id], [cache]);

  const persistPuzzles = (p: Puzzle[]) => {
    save(KEYS.puzzles, p);
    return p;
  };

  const addPuzzles = useCallback((list: Puzzle[]) => {
    let added = 0;
    const validList = list.map(validateAndEnrichPuzzle).filter((p): p is Puzzle => p !== null);
    setPuzzles((prev) => {
      const ids = new Set(prev.map((p) => p.id));
      const fresh = validList.filter((p) => !ids.has(p.id));
      added = fresh.length;
      return persistPuzzles([...fresh, ...prev].slice(0, 200));
    });
    return added;
  }, []);

  const updatePuzzle = useCallback((id: string, patch: Partial<Puzzle>) => {
    setPuzzles((prev) => persistPuzzles(prev.map((p) => (p.id === id ? { ...p, ...patch } : p))));
  }, []);

  const removePuzzle = useCallback((id: string) => {
    setPuzzles((prev) => persistPuzzles(prev.filter((p) => p.id !== id)));
  }, []);

  const attachExplanations = useCallback((coach: CoachResponse) => {
    const map = new Map(coach.moments.map((m) => [m.id, m]));
    setPuzzles((prev) => persistPuzzles(prev.map((p) => (map.has(p.id) ? { ...p, explanation: map.get(p.id) } : p))));
  }, []);

  const queueAnalyzeGame = useCallback((g: GameSummary | null) => {
    setPendingAnalyzeGame(g);
  }, []);

  const value = useMemo<Store>(
    () => ({
      hydrated,
      lang,
      setLang,
      theme,
      setTheme,
      coachProfile,
      setCoachProfile,
      resetCoachProfile,
      learnLevel,
      setLearnLevel,
      puzzleProgress,
      recordPuzzleSolve,
      resetPuzzleStreak,
      openingMastery,
      recordOpeningMastery,
      usernames,
      setUsernames,
      switchAccount,
      refreshGames,
      loadingGames,
      accountErrors,
      clearAccountErrors,
      accountVersion,
      games,
      setGames,
      current,
      setCurrent,
      getCached,
      puzzles,
      addPuzzles,
      updatePuzzle,
      removePuzzle,
      attachExplanations,
      pendingAnalyzeGame,
      queueAnalyzeGame,
    }),
    [
      hydrated,
      lang,
      setLang,
      theme,
      setTheme,
      coachProfile,
      setCoachProfile,
      resetCoachProfile,
      learnLevel,
      setLearnLevel,
      puzzleProgress,
      recordPuzzleSolve,
      resetPuzzleStreak,
      openingMastery,
      recordOpeningMastery,
      usernames,
      setUsernames,
      switchAccount,
      refreshGames,
      loadingGames,
      accountErrors,
      clearAccountErrors,
      accountVersion,
      games,
      setGames,
      current,
      setCurrent,
      getCached,
      puzzles,
      addPuzzles,
      updatePuzzle,
      removePuzzle,
      attachExplanations,
      pendingAnalyzeGame,
      queueAnalyzeGame,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}
