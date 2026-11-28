"use client";
import { Chess, type Move } from "chess.js";
import type {
  Classification,
  CoachRequest,
  Color,
  Deviation,
  GameAnalysis,
  GameSummary,
  MoveAnalysis,
  Phase,
  PhaseStat,
  PositionEval,
  Puzzle,
  Score,
} from "./types";
import { parsePgnTiming } from "./clock";
import { cloudEval, defaultDepth, getEngine } from "./engine";
import { explorerMasters, scoreForMover, totalGames } from "./explorer";

export const RUSH_SECONDS = 3;
export const RUSH_LOSS = 150;
const CLAMP = 1000;

export function scoreToCp(s: Score): number {
  if (s.mate != null) {
    if (s.mate === 0) return 0;
    return s.mate > 0 ? 10000 - s.mate * 10 : -10000 - s.mate * 10;
  }
  return s.cp ?? 0;
}
const clamp = (x: number) => Math.max(-CLAMP, Math.min(CLAMP, x));

export function winPct(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function uciToMove(fen: string, uci: string | undefined): Move | null {
  if (!uci || uci.length < 4) return null;
  const c = new Chess(fen);
  const from = uci.slice(0, 2);
  let to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  try {
    return c.move({ from, to, promotion });
  } catch {
    // Lichess cloud eval uses king-takes-rook castling notation (e1h1)
    const piece = c.get(from as never);
    if (piece?.type === "k") {
      if (to[0] === "h") to = "g" + to[1];
      else if (to[0] === "a") to = "c" + to[1];
      try {
        return c.move({ from, to });
      } catch {
        return null;
      }
    }
    return null;
  }
}

const moveUci = (m: Move) => m.from + m.to + (m.promotion ?? "");

function materialNonPawn(fen: string): number {
  const board = fen.split(" ")[0];
  let t = 0;
  for (const ch of board.toLowerCase()) {
    if (ch === "q") t += 9;
    else if (ch === "r") t += 5;
    else if (ch === "b" || ch === "n") t += 3;
  }
  return t;
}

function phaseOf(fen: string, ply: number, isBook: boolean): Phase {
  const mat = materialNonPawn(fen);
  if (mat <= 26) return "endgame";
  if (isBook || ply < 20) return "opening";
  return "middlegame";
}

function classify(loss: number, isBook: boolean): Classification {
  if (isBook) return "book";
  if (loss >= 300) return "blunder";
  if (loss >= RUSH_LOSS) return "mistake";
  if (loss >= 80) return "inaccuracy";
  if (loss <= 15) return "best";
  return "good";
}

function terminalEval(fen: string): PositionEval | null {
  const c = new Chess(fen);
  if (c.isCheckmate()) {
    return { score: { cp: c.turn() === "w" ? -10000 : 10000 }, depth: 0, source: "terminal" };
  }
  if (c.isDraw() || c.isStalemate()) return { score: { cp: 0 }, depth: 0, source: "terminal" };
  return null;
}

interface DeviationResult {
  deviation: Deviation | null;
  bookUntil: number;
}

async function findDeviation(
  hist: Move[],
  userColor: Color,
  game: GameSummary,
  onStep?: (i: number) => void,
): Promise<DeviationResult> {
  const maxPly = Math.min(hist.length, 30);
  let openingName: string | undefined = game.opening;
  for (let i = 0; i < maxPly; i++) {
    onStep?.(i);
    const m = hist[i];
    const res = await explorerMasters(m.before);
    if (!res) {
      // Explorer unavailable: fall back to heuristic book depth.
      const bookUntil = i > 0 ? i : Math.min(game.openingPly ?? 8, hist.length);
      if (i > 0) return { deviation: null, bookUntil };
      const d = hist[bookUntil];
      return {
        bookUntil,
        deviation: d
          ? {
              ply: bookUntil,
              moveNumber: Math.floor(bookUntil / 2) + 1,
              color: d.color,
              san: d.san,
              byUser: d.color === userColor,
              fenBefore: d.before,
              openingName,
              alternatives: [],
              source: "heuristic",
            }
          : null,
      };
    }
    if (res.opening?.name) openingName = res.opening.name;
    const found = res.moves.find((x) => x.san === m.san);
    if (!found || totalGames(found) < 3) {
      const moverWhite = m.color === "w";
      return {
        bookUntil: i,
        deviation: {
          ply: i,
          moveNumber: Math.floor(i / 2) + 1,
          color: m.color,
          san: m.san,
          byUser: m.color === userColor,
          fenBefore: m.before,
          openingName,
          alternatives: res.moves
            .filter((x) => x.san !== m.san)
            .slice(0, 3)
            .map((x) => ({ san: x.san, games: totalGames(x), scoreForMover: scoreForMover(x, moverWhite) })),
          source: "explorer",
        },
      };
    }
  }
  return { deviation: null, bookUntil: maxPly };
}

export type ProgressFn = (pct: number, label: string) => void;

export async function analyzeGame(game: GameSummary, onProgress: ProgressFn): Promise<GameAnalysis> {
  const chess = new Chess();
  try {
    chess.loadPgn(game.pgn);
  } catch {
    throw new Error("PGN oxunmadı");
  }
  const hist = chess.history({ verbose: true });
  const n = hist.length;
  if (n === 0) throw new Error("Oyunda gediş yoxdur");
  const userColor = game.userColor;
  const timing = parsePgnTiming(game.pgn, n);

  onProgress(2, "Nəzəriyyə yoxlanılır…");
  const { deviation, bookUntil } = await findDeviation(hist, userColor, game, (i) =>
    onProgress(2 + Math.round((i / 30) * 8), "Nəzəriyyə yoxlanılır…"),
  );

  // Evaluate every position (start + after each ply)
  const fens = [hist[0].before, ...hist.map((m) => m.after)];
  const evals: PositionEval[] = [];
  const depth = defaultDepth();
  const engine = getEngine();
  engine.newGame();
  let cloudMisses = 0;
  let cloudHits = 0;
  let engineHits = 0;
  for (let i = 0; i < fens.length; i++) {
    onProgress(10 + Math.round((i / fens.length) * 88), `Mövqe ${i + 1}/${fens.length} analiz edilir…`);
    const fen = fens[i];
    let ev = terminalEval(fen);
    if (!ev && cloudMisses < 2) {
      ev = await cloudEval(fen);
      if (ev) {
        cloudHits++;
        cloudMisses = 0;
      } else cloudMisses++;
    }
    if (!ev) {
      ev = await engine.evaluate(fen, depth);
      engineHits++;
    }
    evals.push(ev);
  }

  const moves: MoveAnalysis[] = hist.map((m, i) => {
    const before = clamp(scoreToCp(evals[i].score));
    const after = clamp(scoreToCp(evals[i + 1].score));
    const best = uciToMove(m.before, evals[i].bestUci);
    const playedIsBest = best ? best.san === m.san : false;
    let loss = m.color === "w" ? before - after : after - before;
    loss = playedIsBest ? 0 : Math.max(0, Math.round(loss));
    const isBook = i < bookUntil;
    const pos = new Chess(m.before);
    const legal = pos.moves({ verbose: true });
    const isOnlyMove = legal.length === 1;
    const prev = hist[i - 1];
    const isRecapture = !!(prev && prev.captured && m.captured && prev.to === m.to);
    const isForcedRecapture =
      isRecapture && (playedIsBest || legal.filter((x) => x.to === m.to && x.captured).length === 1);
    const spent = timing.spent[i];
    const rushed =
      spent != null && spent < RUSH_SECONDS && loss > RUSH_LOSS && !isBook && !isForcedRecapture && !isOnlyMove;
    return {
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: m.color,
      san: m.san,
      uci: moveUci(m),
      fenBefore: m.before,
      fenAfter: m.after,
      evalBefore: before,
      evalAfter: after,
      loss,
      bestUci: best ? moveUci(best) : undefined,
      bestSan: best?.san,
      timeSpent: spent,
      clockAfter: timing.clocks[i],
      phase: phaseOf(m.before, i, isBook),
      isBook,
      isForcedRecapture,
      isOnlyMove,
      classification: classify(loss, isBook),
      rushed,
    };
  });

  if (deviation) {
    deviation.engineSuggestion = deviation.byUser
      ? moves[deviation.ply]?.bestSan
      : moves[deviation.ply + 1]?.bestSan;
  }

  const mine = moves.filter((m) => m.color === userColor);
  const acc = (list: MoveAnalysis[]) => {
    if (!list.length) return 0;
    const vals = list.map((m) => {
      const sign = m.color === "w" ? 1 : -1;
      const wb = winPct(sign * m.evalBefore);
      const wa = winPct(sign * m.evalAfter);
      const a = 103.1668 * Math.exp(-0.04354 * Math.max(0, wb - wa)) - 3.1669;
      return Math.max(0, Math.min(100, a));
    });
    return Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10;
  };

  const phaseStats: PhaseStat[] = (["opening", "middlegame", "endgame"] as Phase[]).map((phase) => {
    const list = mine.filter((m) => m.phase === phase);
    const timed = list.filter((m) => m.timeSpent != null);
    return {
      phase,
      moves: list.length,
      avgTime: timed.length ? timed.reduce((s, m) => s + (m.timeSpent ?? 0), 0) / timed.length : null,
      inaccuracies: list.filter((m) => m.classification === "inaccuracy").length,
      mistakes: list.filter((m) => m.classification === "mistake").length,
      blunders: list.filter((m) => m.classification === "blunder").length,
      rushed: list.filter((m) => m.rushed).length,
      accuracy: acc(list),
    };
  });

  // Top 3-5 critical & notable timing moments (rushed errors + biggest eval drops + notable fast/thoughtful good moves)
  let critical = mine
    .filter((m) => (m.loss >= RUSH_LOSS || m.rushed) && m.bestSan && !m.isBook)
    .sort((a, b) => Number(b.rushed) - Number(a.rushed) || b.loss - a.loss)
    .slice(0, 4);
  if (critical.length < 3) {
    const extra = mine
      .filter((m) => m.loss >= 80 && m.bestSan && !m.isBook && !critical.includes(m))
      .sort((a, b) => b.loss - a.loss)
      .slice(0, 3 - critical.length);
    critical = [...critical, ...extra];
  }
  // Include 1 notable timing move (fast good move <2.5s, overthinking >60s, or thoughtful good move >=12s) so the coach can evaluate time/luck discipline
  const notableTimingMove = mine.find(
    (m) =>
      !critical.includes(m) &&
      !m.isBook &&
      !m.isForcedRecapture &&
      !m.isOnlyMove &&
      m.timeSpent != null &&
      ((m.loss <= 20 && m.timeSpent < 2.5 && m.phase !== "opening") ||
        m.timeSpent > 60 ||
        (m.loss <= 15 && m.timeSpent >= 12)),
  );
  if (notableTimingMove && critical.length < 5) {
    critical.push(notableTimingMove);
  }
  critical.sort((a, b) => a.ply - b.ply);

  onProgress(100, "Hazırdır");
  return {
    gameId: game.id,
    game,
    moves,
    deviation,
    phaseStats,
    accuracy: acc(mine),
    critical,
    analyzedAt: Date.now(),
    cloudHits,
    engineHits,
    hasClock: timing.hasClock,
  };
}

export const momentId = (gameId: string, ply: number) => `${gameId}-${ply}`;

export function getPlayerElo(game: GameSummary): number {
  const raw = game.userColor === "w" ? game.whiteElo : game.blackElo;
  return raw && isFinite(raw) && raw > 100 ? raw : 1200;
}

export function buildCoachRequest(a: GameAnalysis, list: MoveAnalysis[] = a.critical): CoachRequest {
  return {
    userColor: a.game.userColor,
    playerElo: getPlayerElo(a.game),
    opening: a.game.opening,
    outcome: a.game.outcome,
    timeControl: a.game.timeControl,
    moments: list.map((m) => ({
      id: momentId(a.gameId, m.ply),
      moveNumber: m.moveNumber,
      color: m.color,
      fen: m.fenBefore,
      playedMove: m.san,
      bestMove: m.bestSan ?? m.san,
      evalBefore: m.evalBefore,
      evalAfter: m.evalAfter,
      evalDrop: m.loss,
      timeSpentSec: m.timeSpent,
      clockRemainingSec: m.clockAfter,
      phase: m.phase,
      rushed: m.rushed,
      classification: m.classification,
    })),
  };
}

export function puzzlesFromAnalysis(a: GameAnalysis): Puzzle[] {
  const opp = a.game.userColor === "w" ? a.game.black : a.game.white;
  return a.moves
    .filter(
      (m) =>
        m.color === a.game.userColor &&
        m.bestUci &&
        m.bestSan &&
        !m.isBook &&
        (m.rushed || m.classification === "mistake" || m.classification === "blunder"),
    )
    .map((m) => ({
      id: momentId(a.gameId, m.ply),
      gameId: a.gameId,
      fen: m.fenBefore,
      bestUci: m.bestUci!,
      bestSan: m.bestSan!,
      playedSan: m.san,
      loss: m.loss,
      rushed: m.rushed,
      timeSpent: m.timeSpent,
      clockAfter: m.clockAfter,
      moveNumber: m.moveNumber,
      color: m.color,
      phase: m.phase,
      opponent: opp,
      url: a.game.url,
      evalBefore: m.evalBefore,
      evalAfter: m.evalAfter,
      createdAt: Date.now(),
      status: "new" as const,
      attempts: 0,
    }));
}

/* ------------------------------------------------------------------ */
/* Opening statistics over last games                                  */
/* ------------------------------------------------------------------ */

export interface OpeningRow {
  family: string;
  color: Color;
  games: number;
  win: number;
  draw: number;
  loss: number;
  score: number; // 0-100
  lastGame: GameSummary;
}

export interface ColorStat {
  color: Color;
  games: number;
  win: number;
  draw: number;
  loss: number;
  winrate: number;
}

export function openingStats(games: GameSummary[]): { colors: ColorStat[]; rows: OpeningRow[] } {
  const last = games.slice(0, 20);
  const colors: ColorStat[] = (["w", "b"] as Color[]).map((color) => {
    const g = last.filter((x) => x.userColor === color);
    const win = g.filter((x) => x.outcome === "win").length;
    const draw = g.filter((x) => x.outcome === "draw").length;
    const loss = g.length - win - draw;
    return { color, games: g.length, win, draw, loss, winrate: g.length ? Math.round((win / g.length) * 100) : 0 };
  });
  const map = new Map<string, OpeningRow>();
  for (const g of last) {
    const k = `${g.userColor}|${g.openingFamily}`;
    let r = map.get(k);
    if (!r) {
      r = { family: g.openingFamily, color: g.userColor, games: 0, win: 0, draw: 0, loss: 0, score: 0, lastGame: g };
      map.set(k, r);
    }
    r.games++;
    r[g.outcome]++;
    if (g.endTime > r.lastGame.endTime) r.lastGame = g;
  }
  const rows = [...map.values()]
    .map((r) => ({ ...r, score: Math.round(((r.win + r.draw / 2) / r.games) * 100) }))
    .sort((a, b) => b.games - a.games || b.score - a.score);
  return { colors, rows };
}

/** Lightweight deviation check (explorer only, no engine) for the openings tab. */
export async function quickDeviation(game: GameSummary): Promise<Deviation | null> {
  const c = new Chess();
  try {
    c.loadPgn(game.pgn);
  } catch {
    return null;
  }
  const hist = c.history({ verbose: true });
  const { deviation } = await findDeviation(hist, game.userColor, game);
  if (deviation) {
    // Ask the cloud for a practical engine suggestion if available.
    const fen = deviation.byUser ? deviation.fenBefore : hist[deviation.ply]?.after;
    if (fen) {
      const ev = await cloudEval(fen);
      const mv = ev ? uciToMove(fen, ev.bestUci) : null;
      if (mv) deviation.engineSuggestion = mv.san;
    }
  }
  return deviation;
}
