"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CoachResponse, GameAnalysis, GameSummary, Puzzle } from "@/lib/types";
import { KEYS, load, save } from "@/lib/storage";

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

  useEffect(() => {
    setUsernamesState(load(KEYS.usernames, { chesscom: "", lichess: "" }));
    setGamesState(load(KEYS.games, []));
    const c = load<Record<string, StoredAnalysis>>(KEYS.analyses, {});
    setCache(c);
    const latest = Object.values(c).sort((a, b) => b.analysis.analyzedAt - a.analysis.analyzedAt)[0];
    if (latest) setCurrentState(latest);
    setPuzzles(load(KEYS.puzzles, []));
    setHydrated(true);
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
      // keep only the 8 most recent analyses to stay within localStorage limits
      const keep = Object.values(next)
        .sort((x, y) => y.analysis.analyzedAt - x.analysis.analyzedAt)
        .slice(0, 8);
      const trimmed = Object.fromEntries(keep.map((k) => [k.analysis.gameId, k]));
      save(KEYS.analyses, trimmed);
      return trimmed;
    });
  }, []);

  const getCached = useCallback((id: string) => cache[id], [cache]);

  const persistPuzzles = (p: Puzzle[]) => {
    save(KEYS.puzzles, p);
    return p;
  };

  const addPuzzles = useCallback((list: Puzzle[]) => {
    let added = 0;
    setPuzzles((prev) => {
      const ids = new Set(prev.map((p) => p.id));
      const fresh = list.filter((p) => !ids.has(p.id));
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
    [hydrated, usernames, setUsernames, games, setGames, current, setCurrent, getCached, puzzles, addPuzzles, updatePuzzle, removePuzzle, attachExplanations],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}
