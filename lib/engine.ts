"use client";
import { Chess } from "chess.js";
import type { Color, PositionEval, PvLine, Score } from "./types";

export type BotElo = 800 | 1450 | 2200 | 2900;

/* ------------------------------------------------------------------ */
/* Lichess Cloud Eval (first choice)                                   */
/* ------------------------------------------------------------------ */

let cloudCooldownUntil = 0;

export async function cloudEval(fen: string): Promise<PositionEval | null> {
  if (Date.now() < cloudCooldownUntil) return null;
  try {
    const r = await fetch(`https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}`, {
      signal: AbortSignal.timeout(2500),
    });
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
      { signal: AbortSignal.timeout(2500) },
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
/* Client-side Stockfish WASM (strict singleton lazy Web Worker)       */
/* ------------------------------------------------------------------ */

type SingleJob = {
  kind: "single";
  fen: string;
  depth: number;
  timeoutMs: number;
  resolve: (v: PositionEval) => void;
  reject: (e: Error) => void;
};

type MultiJob = {
  kind: "multi";
  fen: string;
  depth: number;
  multiPv: number;
  timeoutMs: number;
  resolve: (v: PvLine[]) => void;
  reject: (e: Error) => void;
};

type BotJob = {
  kind: "bot";
  fen: string;
  elo: BotElo;
  timeoutMs: number;
  resolve: (uci: string | null) => void;
  reject: (e: Error) => void;
};

type Job = SingleJob | MultiJob | BotJob;

const BOT_CONFIG: Record<BotElo, { skill: number; movetime: number; depth?: number; multiPv: number }> = {
  800: { skill: 0, movetime: 80, depth: 2, multiPv: 4 },
  1450: { skill: 6, movetime: 260, multiPv: 1 },
  2200: { skill: 15, movetime: 550, multiPv: 1 },
  2900: { skill: 20, movetime: 1050, multiPv: 1 },
};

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
    hardTimer: ReturnType<typeof setTimeout> | null;
    settled: boolean;
  } | null = null;
  private onLine: ((line: string) => void) | null = null;

  private terminateWorker() {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {}
      this.worker = null;
    }
    this.ready = null;
    this.onLine = null;
    this.busy = false;
  }

  private init(): Promise<void> {
    if (this.ready && this.worker) return this.ready;
    // Prevent duplicate workers if re-initializing after a failure
    if (this.worker) this.terminateWorker();

    this.ready = new Promise<void>((resolve, reject) => {
      try {
        this.worker = new Worker("/stockfish/stockfish.js");
      } catch (e) {
        reject(e as Error);
        return;
      }
      const t = setTimeout(() => {
        this.terminateWorker();
        reject(new Error("Stockfish failed to load"));
      }, 20_000);

      this.worker.onmessage = (e: MessageEvent) => {
        const line = typeof e.data === "string" ? e.data : String(e.data ?? "");
        if (this.onLine) this.onLine(line);
      };
      this.worker.onerror = () => {
        clearTimeout(t);
        const cur = this.current;
        this.current = null;
        this.terminateWorker();
        if (cur && !cur.settled) {
          cur.settled = true;
          clearTimeout(cur.timer);
          if (cur.hardTimer) clearTimeout(cur.hardTimer);
          cur.job.reject(new Error("Stockfish worker error"));
        }
        reject(new Error("Stockfish worker error"));
      };

      this.onLine = (line) => {
        if (line === "uciok") {
          this.worker?.postMessage("setoption name Hash value 32");
          this.worker?.postMessage("isready");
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

  private pickBeginnerMove(lines: PvLine[], fallbackBest: string | null): string | null {
    if (lines.length === 0) return fallbackBest;
    const pool = lines.slice(0, 4);
    const weights = [0.34, 0.28, 0.22, 0.16];
    let r = Math.random();
    let total = 0;
    for (let i = 0; i < pool.length; i++) {
      total += weights[i] ?? 0.1;
    }
    r *= total;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i] ?? 0.1;
      if (r <= 0) return pool[i].uci || fallbackBest;
    }
    return pool[0].uci || fallbackBest;
  }

  private finalizeCurrent(best: string | null) {
    const cur = this.current;
    if (!cur || cur.settled) return;
    cur.settled = true;
    clearTimeout(cur.timer);
    if (cur.hardTimer) clearTimeout(cur.hardTimer);

    const whiteToMove = cur.job.fen.split(" ")[1] === "w";
    const score = this.toWhiteScore(cur.score, whiteToMove);
    const fallbackFromLines = cur.lines.get(1)?.uci ?? null;
    const effectiveBest = best ?? fallbackFromLines;

    if (cur.job.kind === "bot") {
      this.worker?.postMessage("setoption name UCI_LimitStrength value false");
      this.worker?.postMessage("setoption name Skill Level value 20");
      this.worker?.postMessage("setoption name MultiPV value 1");
      if (cur.job.elo === 800) {
        const sorted = [...cur.lines.values()]
          .sort((a, b) => a.multipv - b.multipv)
          .map(({ exact: _exact, ...rest }) => rest);
        cur.job.resolve(this.pickBeginnerMove(sorted, effectiveBest));
      } else {
        cur.job.resolve(effectiveBest);
      }
    } else if (cur.job.kind === "multi") {
      this.worker?.postMessage("setoption name MultiPV value 1");
      const list: PvLine[] = [...cur.lines.values()]
        .sort((a, b) => a.multipv - b.multipv)
        .map(({ exact: _exact, ...rest }) => rest);
      if (list.length === 0 && effectiveBest) {
        list.push({
          multipv: 1,
          score,
          uci: effectiveBest,
          pv: [effectiveBest],
          depth: cur.depth,
        });
      }
      cur.job.resolve(list);
    } else {
      cur.job.resolve({
        score,
        bestUci: effectiveBest ?? undefined,
        depth: cur.depth,
        source: "stockfish",
      });
    }

    this.current = null;
    this.busy = false;
    this.pump();
  }

  private handleLine(line: string) {
    const cur = this.current;
    if (!cur || cur.settled) return;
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
        const shouldUpdate = !isBound || !cur.scoreExact || lineDepth > cur.scoreDepth;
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
      const bestRaw = line.split(" ")[1];
      const best = bestRaw && bestRaw !== "(none)" ? bestRaw : null;
      this.finalizeCurrent(best);
    }
  }

  private pump() {
    if (this.busy || !this.worker) return;
    const job = this.queue.shift();
    if (!job) return;
    this.busy = true;

    // Explicitly send UCI stop before starting a fresh search so stale engine state never leaks
    this.worker.postMessage("stop");

    const curState = {
      job,
      score: { cp: 0 } as Score,
      scoreDepth: 0,
      scoreExact: false,
      depth: 0,
      lines: new Map<number, PvLine & { exact: boolean }>(),
      timer: setTimeout(() => {
        this.worker?.postMessage("stop");
        // Hard safety release 350ms after stop in case mobile WASM drops bestmove
        curState.hardTimer = setTimeout(() => {
          this.finalizeCurrent(null);
        }, 350);
      }, job.timeoutMs),
      hardTimer: null as ReturnType<typeof setTimeout> | null,
      settled: false,
    };
    this.current = curState;

    if (job.kind === "bot") {
      const cfg = BOT_CONFIG[job.elo];
      this.worker.postMessage("setoption name UCI_LimitStrength value true");
      this.worker.postMessage(`setoption name UCI_Elo value ${job.elo}`);
      this.worker.postMessage(`setoption name Skill Level value ${cfg.skill}`);
      this.worker.postMessage(`setoption name MultiPV value ${cfg.multiPv}`);
      this.worker.postMessage(`position fen ${job.fen}`);
      this.worker.postMessage(
        cfg.depth ? `go depth ${cfg.depth} movetime ${cfg.movetime}` : `go movetime ${cfg.movetime}`,
      );
      return;
    }

    this.worker.postMessage("setoption name UCI_LimitStrength value false");
    this.worker.postMessage("setoption name Skill Level value 20");
    if (job.kind === "multi") {
      this.worker.postMessage(`setoption name MultiPV value ${job.multiPv}`);
    } else {
      this.worker.postMessage("setoption name MultiPV value 1");
    }
    this.worker.postMessage(`position fen ${job.fen}`);
    this.worker.postMessage(`go depth ${job.depth}`);
  }

  /** Stops any active engine search immediately and clears pending queued searches. */
  stopActive() {
    if (this.worker) {
      this.worker.postMessage("stop");
    }
    if (this.current && !this.current.settled) {
      this.finalizeCurrent(null);
    }
    while (this.queue.length > 0) {
      const pending = this.queue.shift();
      pending?.reject(new Error("Cancelled"));
    }
  }

  async evaluate(fen: string, depth: number, timeoutMs = 8_000): Promise<PositionEval> {
    await this.init();
    return new Promise<PositionEval>((resolve, reject) => {
      this.queue.push({ kind: "single", fen, depth, timeoutMs, resolve, reject });
      this.pump();
    });
  }

  async evaluateMultiPv(fen: string, depth: number, multiPv = 3, timeoutMs = 10_000): Promise<PvLine[]> {
    await this.init();
    return new Promise<PvLine[]>((resolve, reject) => {
      this.queue.push({ kind: "multi", fen, depth, multiPv, timeoutMs, resolve, reject });
      this.pump();
    });
  }

  async getBotMove(fen: string, elo: BotElo): Promise<string | null> {
    await this.init();
    return new Promise<string | null>((resolve, reject) => {
      this.queue.push({ kind: "bot", fen, elo, timeoutMs: 3_000, resolve, reject });
      this.pump();
    });
  }

  newGame() {
    this.worker?.postMessage("stop");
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
 * capped with a strict 3-second mobile safety timeout so interactive puzzles never freeze.
 */
export async function evaluateAfterPlayerMove(
  fenAfterMove: string,
  playerColor: Color,
  depth = 12,
): Promise<{ cpPlayer: number; matePlayer?: number }> {
  const c = new Chess(fenAfterMove);
  if (c.isCheckmate()) {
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
    ev = await getEngine().evaluate(fenAfterMove, targetDepth, 3_000);
  }

  const sign = playerColor === "w" ? 1 : -1;
  if (ev.score.mate != null) {
    const matePlayer = sign * ev.score.mate;
    const cpPlayer = matePlayer > 0 ? 10000 - matePlayer * 10 : -10000 - matePlayer * 10;
    return { cpPlayer, matePlayer };
  }
  return { cpPlayer: sign * (ev.score.cp ?? 0) };
}
