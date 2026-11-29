"use client";
import { Chess } from "chess.js";
import type { Color, PositionEval, PvLine, Score } from "./types";

/* ------------------------------------------------------------------ */
/* Lichess Cloud Eval (first choice)                                   */
/* ------------------------------------------------------------------ */

let cloudCooldownUntil = 0;

export async function cloudEval(fen: string): Promise<PositionEval | null> {
  if (Date.now() < cloudCooldownUntil) return null;
  try {
    const r = await fetch(`https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}`);
    if (r.status === 429) {
      cloudCooldownUntil = Date.now() + 60_000;
      return null;
    }
    if (!r.ok) return null;
    const j = (await r.json()) as { depth: number; pvs?: { moves: string; cp?: number; mate?: number }[] };
    const pv = j.pvs?.[0];
    if (!pv) return null;
    const score: Score = pv.mate != null ? { mate: pv.mate } : { cp: pv.cp ?? 0 };
    return { score, bestUci: pv.moves?.split(" ")[0], depth: j.depth, source: "cloud" };
  } catch {
    return null;
  }
}

export async function cloudEvalMultiPv(fen: string, multiPv = 3): Promise<PvLine[] | null> {
  if (Date.now() < cloudCooldownUntil) return null;
  try {
    const r = await fetch(
      `https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=${multiPv}`,
    );
    if (r.status === 429) {
      cloudCooldownUntil = Date.now() + 60_000;
      return null;
    }
    if (!r.ok) return null;
    const j = (await r.json()) as { depth: number; pvs?: { moves: string; cp?: number; mate?: number }[] };
    if (!j.pvs || j.pvs.length < 2) return null;
    return j.pvs.map((pv, idx) => {
      const moves = pv.moves?.trim().split(/\s+/).filter(Boolean) ?? [];
      const score: Score = pv.mate != null ? { mate: pv.mate } : { cp: pv.cp ?? 0 };
      return {
        multipv: idx + 1,
        score,
        uci: moves[0] ?? "",
        pv: moves,
        depth: j.depth,
      };
    });
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Client-side Stockfish WASM (lazy Web Worker, loaded only on demand) */
/* ------------------------------------------------------------------ */

type SingleJob = {
  kind: "single";
  fen: string;
  depth: number;
  resolve: (v: PositionEval) => void;
  reject: (e: Error) => void;
};

type MultiJob = {
  kind: "multi";
  fen: string;
  depth: number;
  multiPv: number;
  resolve: (v: PvLine[]) => void;
  reject: (e: Error) => void;
};

type Job = SingleJob | MultiJob;

class StockfishEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private queue: Job[] = [];
  private busy = false;
  private current: {
    job: Job;
    score: Score;
    scoreDepth: number;
    scoreExact: boolean;
    depth: number;
    lines: Map<number, PvLine & { exact: boolean }>;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private onLine: ((line: string) => void) | null = null;

  private init(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = new Promise<void>((resolve, reject) => {
      try {
        this.worker = new Worker("/stockfish/stockfish.js");
      } catch (e) {
        reject(e as Error);
        return;
      }
      const t = setTimeout(() => reject(new Error("Stockfish yüklənmədi")), 30_000);
      this.worker.onmessage = (e: MessageEvent) => {
        const line = typeof e.data === "string" ? e.data : String(e.data ?? "");
        if (this.onLine) this.onLine(line);
      };
      this.worker.onerror = () => reject(new Error("Stockfish xətası"));
      this.onLine = (line) => {
        if (line === "uciok") {
          this.worker!.postMessage("setoption name Hash value 32");
          this.worker!.postMessage("isready");
        } else if (line === "readyok") {
          clearTimeout(t);
          this.onLine = (l) => this.handleLine(l);
          resolve();
        }
      };
      this.worker.postMessage("uci");
    });
    this.ready.catch(() => {
      this.ready = null;
    });
    return this.ready;
  }

  private toWhiteScore(s: Score, whiteToMove: boolean): Score {
    if (whiteToMove) return s;
    if (s.mate != null) return { mate: -s.mate };
    return { cp: -(s.cp ?? 0) };
  }

  private handleLine(line: string) {
    const cur = this.current;
    if (!cur) return;
    if (line.startsWith("info") && line.includes(" score ")) {
      const isBound = line.includes(" upperbound") || line.includes(" lowerbound");
      const mpvMatch = /\bmultipv (\d+)/.exec(line);
      const mpv = mpvMatch ? Number(mpvMatch[1]) : 1;
      const d = /\bdepth (\d+)/.exec(line);
      const lineDepth = d ? Number(d[1]) : cur.depth;
      const cp = /score cp (-?\d+)/.exec(line);
      const mate = /score mate (-?\d+)/.exec(line);
      const pvMatch = /\bpv ([a-h][1-8][a-h][1-8][qrbn]?(?:\s+[a-h][1-8][a-h][1-8][qrbn]?)*)/.exec(line);
      const rawScore: Score | null = cp
        ? { cp: Number(cp[1]) }
        : mate
          ? { mate: Number(mate[1]) }
          : null;

      if (mpv === 1 && rawScore) {
        const shouldUpdate =
          !isBound || !cur.scoreExact || lineDepth > cur.scoreDepth;
        if (shouldUpdate) {
          cur.depth = Math.max(cur.depth, lineDepth);
          cur.score = rawScore;
          cur.scoreDepth = lineDepth;
          cur.scoreExact = !isBound;
        }
      }

      if (rawScore && pvMatch) {
        const prevLine = cur.lines.get(mpv);
        const shouldUpdatePv =
          !prevLine ||
          lineDepth > prevLine.depth ||
          (lineDepth === prevLine.depth && (!isBound || !prevLine.exact));
        if (shouldUpdatePv) {
          const whiteToMove = cur.job.fen.split(" ")[1] === "w";
          const moves = pvMatch[1].trim().split(/\s+/).filter(Boolean);
          if (moves[0]) {
            cur.lines.set(mpv, {
              multipv: mpv,
              score: this.toWhiteScore(rawScore, whiteToMove),
              uci: moves[0],
              pv: moves,
              depth: lineDepth,
              exact: !isBound,
            });
          }
        }
      }
    } else if (line.startsWith("bestmove")) {
      clearTimeout(cur.timer);
      const best = line.split(" ")[1];
      const whiteToMove = cur.job.fen.split(" ")[1] === "w";
      const score = this.toWhiteScore(cur.score, whiteToMove);

      if (cur.job.kind === "multi") {
        this.worker?.postMessage("setoption name MultiPV value 1");
        const list: PvLine[] = [...cur.lines.values()]
          .sort((a, b) => a.multipv - b.multipv)
          .map(({ exact: _exact, ...rest }) => rest);
        if (list.length === 0 && best && best !== "(none)") {
          list.push({
            multipv: 1,
            score,
            uci: best,
            pv: [best],
            depth: cur.depth,
          });
        }
        cur.job.resolve(list);
      } else {
        cur.job.resolve({
          score,
          bestUci: best && best !== "(none)" ? best : undefined,
          depth: cur.depth,
          source: "stockfish",
        });
      }
      this.current = null;
      this.busy = false;
      this.pump();
    }
  }

  private pump() {
    if (this.busy || !this.worker) return;
    const job = this.queue.shift();
    if (!job) return;
    this.busy = true;
    const timer = setTimeout(() => this.worker?.postMessage("stop"), 25_000);
    this.current = {
      job,
      score: { cp: 0 },
      scoreDepth: 0,
      scoreExact: false,
      depth: 0,
      lines: new Map(),
      timer,
    };
    if (job.kind === "multi") {
      this.worker.postMessage(`setoption name MultiPV value ${job.multiPv}`);
    }
    this.worker.postMessage(`position fen ${job.fen}`);
    this.worker.postMessage(`go depth ${job.depth}`);
  }

  async evaluate(fen: string, depth: number): Promise<PositionEval> {
    await this.init();
    return new Promise<PositionEval>((resolve, reject) => {
      this.queue.push({ kind: "single", fen, depth, resolve, reject });
      this.pump();
    });
  }

  async evaluateMultiPv(fen: string, depth: number, multiPv = 3): Promise<PvLine[]> {
    await this.init();
    return new Promise<PvLine[]>((resolve, reject) => {
      this.queue.push({ kind: "multi", fen, depth, multiPv, resolve, reject });
      this.pump();
    });
  }

  newGame() {
    this.worker?.postMessage("ucinewgame");
  }
}

let engine: StockfishEngine | null = null;
export function getEngine(): StockfishEngine {
  if (!engine) engine = new StockfishEngine();
  return engine;
}

export function defaultDepth(): number {
  if (typeof navigator === "undefined") return 13;
  const cores = navigator.hardwareConcurrency ?? 4;
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (mobile && cores <= 4) return 12;
  if (mobile) return 13;
  return 14;
}

/**
 * Evaluates a position AFTER the player's move (opponent to move) at depth >= 12,
 * returning the score strictly from `playerColor`'s perspective.
 */
export async function evaluateAfterPlayerMove(
  fenAfterMove: string,
  playerColor: Color,
  depth = 12,
): Promise<{ cpPlayer: number; matePlayer?: number }> {
  const c = new Chess(fenAfterMove);
  if (c.isCheckmate()) {
    // The side currently to move is checkmated.
    const playerDeliveredMate = c.turn() !== playerColor;
    return playerDeliveredMate
      ? { cpPlayer: 10000, matePlayer: 0 }
      : { cpPlayer: -10000, matePlayer: -1 };
  }
  if (c.isDraw() || c.isStalemate()) {
    return { cpPlayer: 0 };
  }

  const targetDepth = Math.max(12, depth);
  let ev = await cloudEval(fenAfterMove);
  if (!ev || ev.depth < targetDepth) {
    ev = await getEngine().evaluate(fenAfterMove, targetDepth);
  }

  // `ev.score` is normalized to White POV (already negated when Black is to move in `fenAfterMove`).
  // Multiply by +1 for White or -1 for Black to convert strictly to `playerColor`'s POV.
  const sign = playerColor === "w" ? 1 : -1;
  if (ev.score.mate != null) {
    const matePlayer = sign * ev.score.mate;
    const cpPlayer = matePlayer > 0 ? 10000 - matePlayer * 10 : -10000 - matePlayer * 10;
    return { cpPlayer, matePlayer };
  }
  return { cpPlayer: sign * (ev.score.cp ?? 0) };
}
