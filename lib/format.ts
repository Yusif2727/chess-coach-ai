import type { Classification, Color, Outcome, Phase } from "./types";

export const PHASE_LABEL: Record<Phase, string> = {
  opening: "Debüt",
  middlegame: "Oyun ortası",
  endgame: "Sonluq",
};

export const CLASS_LABEL: Record<Classification, string> = {
  book: "Nəzəriyyə",
  best: "Ən yaxşı",
  good: "Yaxşı",
  inaccuracy: "Qeyri-dəqiq",
  mistake: "Səhv",
  blunder: "Kobud səhv",
};

export const CLASS_COLOR: Record<Classification, string> = {
  book: "text-sky-300",
  best: "text-emerald-400",
  good: "text-emerald-200",
  inaccuracy: "text-yellow-300",
  mistake: "text-orange-400",
  blunder: "text-red-500",
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  win: "Qələbə",
  loss: "Məğlubiyyət",
  draw: "Heç-heçə",
};

export const COLOR_LABEL: Record<Color, string> = { w: "Ağ", b: "Qara" };

export function fmtClock(sec: number | null | undefined): string {
  if (sec == null || !isFinite(sec)) return "—";
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const rs = r < 10 && s < 60 ? r.toFixed(1) : Math.floor(r).toString().padStart(2, "0");
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${rs.padStart(2, "0")}`;
  return `${m}:${rs.padStart(2, "0")}`;
}

export function fmtSec(sec: number | null | undefined): string {
  if (sec == null || !isFinite(sec)) return "—";
  return sec < 10 ? `${sec.toFixed(1)} san` : `${Math.round(sec)} san`;
}

export function fmtEval(cp: number): string {
  if (Math.abs(cp) >= 1000) return cp > 0 ? "+M" : "-M";
  const v = cp / 100;
  return (v > 0 ? "+" : "") + v.toFixed(1);
}

export function moveLabel(moveNumber: number, color: Color, san: string): string {
  return color === "w" ? `${moveNumber}. ${san}` : `${moveNumber}... ${san}`;
}

export function fmtDate(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString("az-AZ", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}
