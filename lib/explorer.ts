"use client";
import type { ExplorerMove } from "./types";
import { load, save, KEYS } from "./storage";
import { sleep } from "./net";

export interface ExplorerResult {
  white: number;
  draws: number;
  black: number;
  moves: ExplorerMove[];
  opening?: { eco: string; name: string } | null;
}

const mem = new Map<string, ExplorerResult>();
let cooldownUntil = 0;
let lastCall = 0;

function keyOf(fen: string) {
  // ignore move counters for caching
  return fen.split(" ").slice(0, 4).join(" ");
}

/** Lichess masters Opening Explorer. Returns null if unavailable / rate limited. */
export async function explorerMasters(fen: string): Promise<ExplorerResult | null> {
  const k = keyOf(fen);
  if (mem.has(k)) return mem.get(k)!;
  const disk = load<Record<string, ExplorerResult>>(KEYS.explorer, {});
  if (disk[k]) {
    mem.set(k, disk[k]);
    return disk[k];
  }
  if (Date.now() < cooldownUntil) return null;
  // be polite: max ~4 req/s
  const wait = 250 - (Date.now() - lastCall);
  if (wait > 0) await sleep(wait);
  lastCall = Date.now();
  try {
    const r = await fetch(`https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=6&topGames=0`);
    if (r.status === 429) {
      cooldownUntil = Date.now() + 60_000;
      return null;
    }
    if (!r.ok) return null;
    const j = (await r.json()) as ExplorerResult;
    const res: ExplorerResult = {
      white: j.white,
      draws: j.draws,
      black: j.black,
      opening: j.opening ?? null,
      moves: (j.moves ?? []).map((m) => ({ san: m.san, uci: m.uci, white: m.white, draws: m.draws, black: m.black })),
    };
    mem.set(k, res);
    const keys = Object.keys(disk);
    if (keys.length > 600) for (const old of keys.slice(0, 200)) delete disk[old];
    disk[k] = res;
    save(KEYS.explorer, disk);
    return res;
  } catch {
    return null;
  }
}

export function totalGames(m: { white: number; draws: number; black: number }) {
  return m.white + m.draws + m.black;
}

/** Score (0-100) of a move for the side that plays it. */
export function scoreForMover(m: ExplorerMove, moverIsWhite: boolean): number {
  const t = totalGames(m);
  if (!t) return 50;
  const wins = moverIsWhite ? m.white : m.black;
  return Math.round(((wins + m.draws / 2) / t) * 100);
}
