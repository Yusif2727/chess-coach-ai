"use client";
import type { PositionEval, Score } from "./types";

/* ------------------------------------------------------------------ */
/* Lichess Cloud Eval (first choice)                                   */
/* ------------------------------------------------------------------ */

let cloudCooldownUntil = 0;

export async function cloudEval(fen: string): Promise<PositionEval | null> {
  if (Date.now() < cloudCooldownUntil) return null;
  try {
    const r = await fetch(`https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}`);
    if (r.status === 429) {
      cloudCooldownUntil = Date.now() + 60_000; // respect rate limit for a minute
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

/* ------------------------------------------------------------------ */
/* Client-side Stockfish WASM (fallback)                               */
/* ------------------------------------------------------------------ */

type Job = {
  fen: string;
  depth: number;
  resolve: (v: PositionEval) => void;
  reject: (e: Error) => void;
};

class StockfishEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private queue: Job[] = [];
  private busy = false;
  private current: { job: Job; score: Score; depth: number; timer: ReturnType<typeof setTimeout> } | null = null;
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

  private handleLine(line: string) {
    const cur = this.current;
    if (!cur) return;
    if (line.startsWith("info") && line.includes(" score ")) {
      if (/ multipv (\d+)/.exec(line)?.[1] && !line.includes(" multipv 1 ")) return;
      const d = /\bdepth (\d+)/.exec(line);
      const cp = /score cp (-?\d+)/.exec(line);
      const mate = /score mate (-?\d+)/.exec(line);
      if (d) cur.depth = Number(d[1]);
      if (cp) cur.score = { cp: Number(cp[1]) };
      else if (mate) cur.score = { mate: Number(mate[1]) };
    } else if (line.startsWith("bestmove")) {
      clearTimeout(cur.timer);
      const best = line.split(" ")[1];
      const whiteToMove = cur.job.fen.split(" ")[1] === "w";
      // UCI scores are from side-to-move POV – convert to White POV.
      const s = cur.score;
      const score: Score = whiteToMove
        ? s
        : s.mate != null
          ? { mate: -s.mate }
          : { cp: -(s.cp ?? 0) };
      cur.job.resolve({
        score,
        bestUci: best && best !== "(none)" ? best : undefined,
        depth: cur.depth,
        source: "stockfish",
      });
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
    this.current = { job, score: { cp: 0 }, depth: 0, timer };
    this.worker.postMessage(`position fen ${job.fen}`);
    this.worker.postMessage(`go depth ${job.depth}`);
  }

  async evaluate(fen: string, depth: number): Promise<PositionEval> {
    await this.init();
    return new Promise<PositionEval>((resolve, reject) => {
      this.queue.push({ fen, depth, resolve, reject });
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
