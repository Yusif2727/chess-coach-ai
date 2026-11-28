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
  book: "text-[#58B4EE]",
  best: "text-[#95C95F]",
  good: "text-[#B5D692]",
  inaccuracy: "text-[#F7B731]",
  mistake: "text-[#F59E0B]",
  blunder: "text-[#F26D5B]",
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
  return sec < 10 ? `${sec.toFixed(1)}s` : `${Math.round(sec)}s`;
}

export function fmtEval(cp: number): string {
  if (Math.abs(cp) >= 1000) return cp > 0 ? "+M" : "-M";
  const v = cp / 100;
  return (v > 0 ? "+" : "") + v.toFixed(1);
}

export function moveLabel(moveNumber: number, color: Color, san: string): string {
  return color === "w" ? `${moveNumber}. ${san}` : `${moveNumber}... ${san}`;
}

export function fmtTimeControl(tc: string | undefined): string {
  if (!tc || tc === "-") return "Standart";
  const parts = tc.split("+");
  const baseSec = parseInt(parts[0], 10);
  const incSec = parts[1] ? parseInt(parts[1], 10) : 0;
  if (isNaN(baseSec)) return tc;
  if (baseSec >= 60) {
    const mins = Math.round(baseSec / 60);
    return `${mins}+${incSec}`;
  }
  return `${baseSec}s+${incSec}`;
}

export function fmtDate(ms: number): string {
  try {
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 90) return "Az əvvəl";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dəq əvvəl`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} saat əvvəl`;
    if (diffSec < 172800) return "Dünən";
    return new Date(ms).toLocaleDateString("az-AZ", { day: "2-digit", month: "2-digit" });
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}
