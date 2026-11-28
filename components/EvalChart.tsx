"use client";
import type { MoveAnalysis } from "@/lib/types";

interface Props {
  moves: MoveAnalysis[];
  current: number; // ply index (-1 = start)
  onSelect: (ply: number) => void;
}

/** Compact SVG evaluation graph (White POV), tap to jump to a move. */
export default function EvalChart({ moves, current, onSelect }: Props) {
  const W = 320;
  const H = 64;
  const n = moves.length;
  if (!n) return null;
  const cap = 800;
  const y = (cp: number) => H / 2 - (Math.max(-cap, Math.min(cap, cp)) / cap) * (H / 2 - 3);
  const x = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const pts = moves.map((m, i) => `${x(i).toFixed(1)},${y(m.evalAfter).toFixed(1)}`).join(" ");
  const area = `0,${H / 2} ${pts} ${W},${H / 2}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-16 rounded-xl bg-[#262421] border border-white/[0.06] cursor-pointer shrink-0"
      preserveAspectRatio="none"
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const ratio = (e.clientX - r.left) / r.width;
        onSelect(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
      }}
    >
      <rect x="0" y="0" width={W} height={H / 2} fill="#1E1C1A" />
      <polygon points={area} fill="#EBECD0" opacity="0.88" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="rgba(255,255,255,0.16)" strokeWidth="0.6" />
      {moves.map((m, i) =>
        m.rushed || m.classification === "blunder" || m.classification === "mistake" ? (
          <circle
            key={i}
            cx={x(i)}
            cy={y(m.evalAfter)}
            r={2.8}
            fill={m.rushed ? "#F7B731" : m.classification === "blunder" ? "#E05A47" : "#F59E0B"}
          />
        ) : null,
      )}
      {current >= 0 && <line x1={x(current)} x2={x(current)} y1="0" y2={H} stroke="#81B64C" strokeWidth="1.6" />}
    </svg>
  );
}
