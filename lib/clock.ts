export interface PgnTiming {
  base: number | null;
  inc: number;
  clocks: (number | null)[]; // remaining time after each ply (seconds)
  spent: (number | null)[]; // seconds spent on each ply
  hasClock: boolean;
}

export function parseTimeControl(tc: string | undefined): { base: number | null; inc: number } {
  if (!tc || tc === "-" || tc.includes("/")) return { base: null, inc: 0 }; // daily / correspondence
  const [b, i] = tc.split("+");
  const base = Number(b);
  const inc = Number(i ?? 0);
  return { base: isFinite(base) ? base : null, inc: isFinite(inc) ? inc : 0 };
}

const CLK_RE = /\[%clk\s+(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)\]/g;

/** Parse [%clk h:mm:ss] annotations and compute exact seconds spent per half-move. */
export function parsePgnTiming(pgn: string, plyCount: number): PgnTiming {
  const tc = /\[TimeControl\s+"([^"]+)"\]/.exec(pgn)?.[1];
  const { base, inc } = parseTimeControl(tc);
  const raw: number[] = [];
  for (const m of pgn.matchAll(CLK_RE)) {
    raw.push(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  }
  const clocks: (number | null)[] = [];
  const spent: (number | null)[] = [];
  const hasClock = raw.length >= Math.min(plyCount, 2) && raw.length > 0 && base !== null;
  for (let i = 0; i < plyCount; i++) {
    const clk = hasClock && i < raw.length ? raw[i] : null;
    clocks.push(clk);
    if (clk === null) {
      spent.push(null);
      continue;
    }
    const prev = i >= 2 ? clocks[i - 2] : base;
    if (prev == null) {
      spent.push(null);
      continue;
    }
    // On the very first move of each side most servers don't add increment.
    const s = prev - clk + (i >= 2 ? inc : 0);
    spent.push(Math.max(0, Math.round(s * 10) / 10));
  }
  return { base, inc, clocks, spent, hasClock };
}
