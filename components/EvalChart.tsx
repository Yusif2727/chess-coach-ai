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
      className="w-full h-14 rounded-lg bg-[#0D0E11] border border-white/[0.08] cursor-pointer shrink-0"
      preserveAspectRatio="none"
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const ratio = (e.clientX - r.left) / r.width;
        onSelect(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
      }}
    >
      <rect x="0" y="0" width={W} height={H / 2} fill="#181B22" />
      <polygon points={area} fill="#D5D8E0" opacity="0.82" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="rgba(255,255,255,0.14)" strokeWidth="0.6" />
      {moves.map((m, i) =>
        m.rushed || m.classification === "blunder" || m.classification === "mistake" ? (
          <circle
            key={i}
            cx={x(i)}
            cy={y(m.evalAfter)}
            r={2.5}
            fill={m.rushed ? "#9B7EDE" : m.classification === "blunder" ? "#D95C5C" : "#D4944A"}
          />
        ) : null,
      )}
      {current >= 0 && <line x1={x(current)} x2={x(current)} y1="0" y2={H} stroke="#6B9E78" strokeWidth="1.4" />}
    </svg>
  );
}
