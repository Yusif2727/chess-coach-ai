import type { Color, GameSummary, Lang, Outcome } from "./types";
import { HttpError, smartFetch } from "./net";

const MAX_GAMES = 20;

function header(pgn: string, name: string): string | undefined {
  const m = new RegExp(`\\[${name}\\s+"([^"]*)"\\]`).exec(pgn);
  return m?.[1];
}

export function openingFamily(name: string): string {
  if (!name) return "Naməlum açılış";
  const base = name.split(":")[0].trim();
  const m = /^(.*?\b(Defense|Defence|Opening|Game|Gambit|Attack|System|Indian|Variation))\b/i.exec(base);
  return (m ? m[1] : base).trim();
}

function chessComOpening(pgn: string): string {
  const ecoUrl = header(pgn, "ECOUrl");
  if (ecoUrl) {
    const slug = decodeURIComponent(ecoUrl.split("/").pop() ?? "");
    const parts: string[] = [];
    for (const p of slug.split("-")) {
      if (/^\d/.test(p)) break;
      parts.push(p);
    }
    if (parts.length) return parts.join(" ");
  }
  return header(pgn, "Opening") ?? "Naməlum açılış";
}

interface ChessComPlayer {
  username: string;
  rating?: number;
  result: string;
}
interface ChessComGame {
  url: string;
  pgn?: string;
  time_control: string;
  time_class?: string;
  end_time: number;
  rules: string;
  uuid?: string;
  white: ChessComPlayer;
  black: ChessComPlayer;
}

export async function fetchChessCom(username: string, lang: Lang = "en"): Promise<GameSummary[]> {
  const u = username.trim().toLowerCase();
  if (!u) return [];
  let archives: string[];
  try {
    const r = await smartFetch(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/archives`);
    archives = ((await r.json()) as { archives: string[] }).archives ?? [];
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      throw new Error(
        lang === "en"
          ? `User "${username}" was not found on Chess.com`
          : `Chess.com-da "${username}" istifadəçisi tapılmadı`,
      );
    }
    throw new Error(
      lang === "en" ? "Could not load Chess.com games" : "Chess.com oyunlarını yükləmək alınmadı",
    );
  }
  const out: GameSummary[] = [];
  for (let i = archives.length - 1; i >= 0 && out.length < MAX_GAMES && i >= archives.length - 4; i--) {
    try {
      const r = await smartFetch(archives[i]);
      const games = ((await r.json()) as { games: ChessComGame[] }).games ?? [];
      for (let j = games.length - 1; j >= 0 && out.length < MAX_GAMES; j--) {
        const g = games[j];
        if (g.rules !== "chess" || !g.pgn) continue;
        if (header(g.pgn, "SetUp") === "1") continue;
        const userColor: Color = g.white.username.toLowerCase() === u ? "w" : "b";
        const me = userColor === "w" ? g.white : g.black;
        const opp = userColor === "w" ? g.black : g.white;
        const outcome: Outcome = me.result === "win" ? "win" : opp.result === "win" ? "loss" : "draw";
        const opening = chessComOpening(g.pgn);
        out.push({
          id: `cc-${g.uuid ?? g.url.split("/").pop()}`,
          platform: "chesscom",
          url: g.url,
          pgn: g.pgn,
          white: g.white.username,
          black: g.black.username,
          whiteElo: g.white.rating,
          blackElo: g.black.rating,
          userColor,
          outcome,
          opening,
          openingFamily: openingFamily(opening),
          eco: header(g.pgn, "ECO"),
          endTime: g.end_time * 1000,
          timeControl: g.time_control,
          timeClass: g.time_class,
        });
      }
    } catch {
      /* skip broken month */
    }
  }
  return out;
}

interface LichessGame {
  id: string;
  variant: string;
  speed?: string;
  createdAt: number;
  lastMoveAt: number;
  winner?: "white" | "black";
  initialFen?: string;
  pgn?: string;
  moves?: string;
  clock?: { initial: number; increment: number };
  opening?: { eco: string; name: string; ply: number };
  players: {
    white: { user?: { name: string }; rating?: number; aiLevel?: number };
    black: { user?: { name: string }; rating?: number; aiLevel?: number };
  };
}

export async function fetchLichess(username: string, lang: Lang = "en"): Promise<GameSummary[]> {
  const u = username.trim();
  if (!u) return [];
  let text: string;
  try {
    const r = await smartFetch(
      `https://lichess.org/api/games/user/${encodeURIComponent(u)}?max=${MAX_GAMES}&clocks=true&opening=true&pgnInJson=true`,
      { headers: { Accept: "application/x-ndjson" } },
    );
    text = await r.text();
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      throw new Error(
        lang === "en"
          ? `User "${username}" was not found on Lichess`
          : `Lichess-də "${username}" istifadəçisi tapılmadı`,
      );
    }
    if (e instanceof HttpError && e.status === 429) {
      throw new Error(
        lang === "en"
          ? "Lichess rate limit reached — try again in a minute"
          : "Lichess limiti doldu, 1 dəqiqə sonra yenidən cəhd et",
      );
    }
    throw new Error(
      lang === "en" ? "Could not load Lichess games" : "Lichess oyunlarını yükləmək alınmadı",
    );
  }
  const out: GameSummary[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let g: LichessGame;
    try {
      g = JSON.parse(line);
    } catch {
      continue;
    }
    if (g.variant !== "standard" || !g.pgn || !g.moves || g.initialFen) continue;
    const wName = g.players.white.user?.name ?? (g.players.white.aiLevel ? `Stockfish ${g.players.white.aiLevel}` : "Anonim");
    const bName = g.players.black.user?.name ?? (g.players.black.aiLevel ? `Stockfish ${g.players.black.aiLevel}` : "Anonim");
    const userColor: Color = wName.toLowerCase() === u.toLowerCase() ? "w" : "b";
    const winnerColor = g.winner === "white" ? "w" : g.winner === "black" ? "b" : null;
    const outcome: Outcome = !winnerColor ? "draw" : winnerColor === userColor ? "win" : "loss";
    const opening = g.opening?.name ?? header(g.pgn, "Opening") ?? "Naməlum açılış";
    out.push({
      id: `li-${g.id}`,
      platform: "lichess",
      url: `https://lichess.org/${g.id}${userColor === "b" ? "/black" : ""}`,
      pgn: g.pgn,
      white: wName,
      black: bName,
      whiteElo: g.players.white.rating,
      blackElo: g.players.black.rating,
      userColor,
      outcome,
      opening,
      openingFamily: openingFamily(opening),
      eco: g.opening?.eco,
      openingPly: g.opening?.ply,
      endTime: g.lastMoveAt ?? g.createdAt,
      timeControl: g.clock ? `${g.clock.initial}+${g.clock.increment}` : "-",
      timeClass: g.speed,
    });
  }
  return out;
}

const GAMES_CACHE_TTL_MS = 5 * 60 * 1000;
const gamesMemCache = new Map<string, { games: GameSummary[]; fetchedAt: number }>();

export function clearGamesMemoryCache() {
  gamesMemCache.clear();
}

export async function fetchAllGames(
  names: { chesscom?: string; lichess?: string },
  options?: { force?: boolean; lang?: Lang },
): Promise<{ games: GameSummary[]; errors: string[]; fromCache?: boolean }> {
  const lang = options?.lang ?? "en";
  const ccKey = (names.chesscom ?? "").trim().toLowerCase();
  const liKey = (names.lichess ?? "").trim().toLowerCase();
  const cacheKey = `${ccKey}|${liKey}`;
  const cached = gamesMemCache.get(cacheKey);
  if (!options?.force && cached && Date.now() - cached.fetchedAt < GAMES_CACHE_TTL_MS) {
    return { games: cached.games, errors: [], fromCache: true };
  }

  const errors: string[] = [];
  const [cc, li] = await Promise.all([
    names.chesscom ? fetchChessCom(names.chesscom, lang).catch((e: Error) => (errors.push(e.message), [])) : [],
    names.lichess ? fetchLichess(names.lichess, lang).catch((e: Error) => (errors.push(e.message), [])) : [],
  ]);
  const games = [...cc, ...li].sort((a, b) => b.endTime - a.endTime);
  if (games.length > 0 && errors.length === 0) {
    gamesMemCache.set(cacheKey, { games, fetchedAt: Date.now() });
  }
  return { games, errors, fromCache: false };
}
