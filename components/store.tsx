"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { validateAndEnrichPuzzle } from "@/lib/analyzer";
import { fetchAllGames } from "@/lib/fetchGames";
import { KEYS, load, save } from "@/lib/storage";
import type { CoachResponse, GameAnalysis, GameSummary, Puzzle } from "@/lib/types";

export interface Usernames {
  chesscom: string;
  lichess: string;
}

interface StoredAnalysis {
  analysis: GameAnalysis;
  coach?: CoachResponse;
}

interface Store {
  hydrated: boolean;
  usernames: Usernames;
  setUsernames: (u: Usernames) => void;
  switchAccount: (u: Usernames) => Promise<GameSummary[]>;
  refreshGames: (u?: Usernames) => Promise<GameSummary[]>;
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
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [usernames, setUsernamesState] = useState<Usernames>({ chesscom: "", lichess: "" });
  const [games, setGamesState] = useState<GameSummary[]>([]);
  const [current, setCurrentState] = useState<StoredAnalysis | null>(null);
  const [cache, setCache] = useState<Record<string, StoredAnalysis>>({});
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [loadingGames, setLoadingGames] = useState(false);
  const [accountErrors, setAccountErrors] = useState<string[]>([]);
  const [accountVersion, setAccountVersion] = useState(0);
  const fetchIdRef = useRef(0);

  useEffect(() => {
    const savedNames = load(KEYS.usernames, { chesscom: "", lichess: "" });
    const savedGames = load<GameSummary[]>(KEYS.games, []);
    setUsernamesState(savedNames);
    setGamesState(savedGames);
    const c = load<Record<string, StoredAnalysis>>(KEYS.analyses, {});
    setCache(c);
    const latest = Object.values(c).sort((a, b) => b.analysis.analyzedAt - a.analysis.analyzedAt)[0];
    if (latest) setCurrentState(latest);
    const storedPuzzles = load<Puzzle[]>(KEYS.puzzles, []);
    const validatedPuzzles = storedPuzzles
      .map(validateAndEnrichPuzzle)
      .filter((p): p is Puzzle => p !== null);
    setPuzzles(validatedPuzzles);
    if (validatedPuzzles.length !== storedPuzzles.length) {
      save(KEYS.puzzles, validatedPuzzles);
    }
    setHydrated(true);

    // If usernames exist on load but games list is empty, automatically fetch fresh games
    if ((savedNames.chesscom || savedNames.lichess) && savedGames.length === 0) {
      const reqId = ++fetchIdRef.current;
      setLoadingGames(true);
      fetchAllGames(savedNames)
        .then(({ games: list, errors }) => {
          if (reqId !== fetchIdRef.current) return;
          setGamesState(list);
          save(KEYS.games, list);
          if (errors.length) setAccountErrors(errors);
        })
        .finally(() => {
          if (reqId === fetchIdRef.current) setLoadingGames(false);
        });
    }
  }, []);

  const setUsernames = useCallback((u: Usernames) => {
    setUsernamesState(u);
    save(KEYS.usernames, u);
  }, []);

  const setGames = useCallback((g: GameSummary[]) => {
    setGamesState(g);
    save(KEYS.games, g);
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
    async (targetNames?: Usernames): Promise<GameSummary[]> => {
      const n = targetNames ?? usernames;
      if (!n.chesscom && !n.lichess) {
        setGamesState([]);
        save(KEYS.games, []);
        return [];
      }
      const reqId = ++fetchIdRef.current;
      setLoadingGames(true);
      setAccountErrors([]);
      try {
        const { games: list, errors } = await fetchAllGames(n);
        if (reqId !== fetchIdRef.current) return list;
        setGamesState(list);
        save(KEYS.games, list);
        if (errors.length > 0) {
          setAccountErrors(errors);
        } else if (list.length === 0) {
          setAccountErrors(["Bu hesabda son oyun tapılmadı"]);
        }
        return list;
      } finally {
        if (reqId === fetchIdRef.current) {
          setLoadingGames(false);
        }
      }
    },
    [usernames],
  );

  const switchAccount = useCallback(
    async (rawNames: Usernames): Promise<GameSummary[]> => {
      const clean: Usernames = {
        chesscom: rawNames.chesscom.trim(),
        lichess: rawNames.lichess.trim(),
      };

      // 1. Immediately clear all cached and in-memory state for the previous account
      setGamesState([]);
      save(KEYS.games, []);
      setCurrentState(null);
      setCache({});
      save(KEYS.analyses, {});
      setPuzzles([]);
      save(KEYS.puzzles, []);
      setAccountErrors([]);
      setAccountVersion((v) => v + 1);

      // 2. Persist new usernames
      setUsernamesState(clean);
      save(KEYS.usernames, clean);

      // 3. Immediately fetch fresh games for the new account(s)
      if (!clean.chesscom && !clean.lichess) {
        return [];
      }
      return await refreshGames(clean);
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

  const value = useMemo<Store>(
    () => ({
      hydrated,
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
    }),
    [
      hydrated,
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
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}
