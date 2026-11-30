"use client";
import { memo, useMemo } from "react";
import type { MoveAnalysis } from "@/lib/types";

interface Props {
  moves: MoveAnalysis[];
  current: number; // ply index (-1 = start)
  onSelect: (ply: number) => void;
}

const W = 320;
const H = 64;
const CAP = 800;

/** Compact memoized SVG evaluation graph (White POV), tap to jump to a move. */
const EvalChart = memo(function EvalChart({ moves, current, onSelect }: Props) {
  const n = moves.length;

  const { area, markers } = useMemo(() => {
    if (!n) return { area: "", markers: [] as { i: number; cx: number; cy: number; fill: string }[] };
    const y = (cp: number) => H / 2 - (Math.max(-CAP, Math.min(CAP, cp)) / CAP) * (H / 2 - 3);
    const x = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
    const pts = moves.map((m, i) => `${x(i).toFixed(1)},${y(m.evalAfter).toFixed(1)}`).join(" ");
    const mks: { i: number; cx: number; cy: number; fill: string }[] = [];
    for (let i = 0; i < n; i++) {
      const m = moves[i];
      if (m.rushed || m.classification === "blunder" || m.classification === "mistake") {
        mks.push({
          i,
          cx: x(i),
          cy: y(m.evalAfter),
          fill: m.rushed ? "#F7B731" : m.classification === "blunder" ? "#E05A47" : "#F59E0B",
        });
      }
    }
    return { area: `0,${H / 2} ${pts} ${W},${H / 2}`, markers: mks };
  }, [moves, n]);

  if (!n) return null;
  const curX = n === 1 ? W / 2 : (current / (n - 1)) * W;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-16 rounded-xl border border-white/[0.06] cursor-pointer shrink-0"
      style={{ backgroundColor: "var(--eval-svg-bg)" }}
      preserveAspectRatio="none"
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const ratio = (e.clientX - r.left) / r.width;
        onSelect(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
      }}
    >
      <rect x="0" y="0" width={W} height={H / 2} fill="var(--eval-top-bg)" />
      <polygon
        points={area}
        fill="var(--eval-poly-fill)"
        stroke="var(--eval-poly-stroke)"
        strokeWidth="0.6"
        opacity="0.92"
      />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--eval-midline)" strokeWidth="0.7" />
      {markers.map((mk) => (
        <circle key={mk.i} cx={mk.cx} cy={mk.cy} r={2.8} fill={mk.fill} />
      ))}
      {current >= 0 && <line x1={curX} x2={curX} y1="0" y2={H} stroke="#81B64C" strokeWidth="1.6" />}
    </svg>
  );
});

export default EvalChart;
