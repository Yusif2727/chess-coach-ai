"use client";
import { useMemo, useState, type CSSProperties } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

interface Props {
  fen: string;
  orientation?: "white" | "black";
  arrows?: BoardArrow[];
  highlights?: Record<string, CSSProperties>;
  /** If provided, the board is interactive. Return true to accept the move. */
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  id?: string;
}

export default function Board({
  fen,
  orientation = "white",
  arrows = [],
  highlights = {},
  onMove,
  id = "board",
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);

  const targets = useMemo(() => {
    if (!selected || !game) return [] as string[];
    return game.moves({ square: selected as Square, verbose: true }).map((m) => m.to);
  }, [selected, game]);

  const tryMove = (from: string, to: string): boolean => {
    if (!onMove || !game) return false;
    const legal = game.moves({ square: from as Square, verbose: true }).find((m) => m.to === to);
    if (!legal) return false;
    setSelected(null);
    return onMove(from, to, legal.promotion ? "q" : undefined);
  };

  const squareStyles: Record<string, CSSProperties> = { ...highlights };
  if (selected) {
    squareStyles[selected] = {
      ...squareStyles[selected],
      background: "rgba(107, 158, 120, 0.45)",
    };
  }
  for (const t of targets) {
    squareStyles[t] = {
      ...squareStyles[t],
      background: "radial-gradient(circle, rgba(107, 158, 120, 0.65) 21%, transparent 23%)",
    };
  }

  return (
    <div className="w-full aspect-square rounded-lg overflow-hidden ring-1 ring-white/[0.1] shadow-md shadow-black/50 touch-none select-none">
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          allowDragging: !!onMove,
          allowDrawingArrows: false,
          animationDurationInMs: 180,
          darkSquareStyle: { backgroundColor: "#586D5E" },
          lightSquareStyle: { backgroundColor: "#DFDDD2" },
          squareStyles,
          arrows: arrows.map((a) => ({
            startSquare: a.from,
            endSquare: a.to,
            color: a.color ?? "rgba(107, 158, 120, 0.88)",
          })),
          canDragPiece: ({ piece }) => {
            if (!onMove || !game) return false;
            return piece.pieceType[0] === game.turn();
          },
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (!targetSquare) return false;
            return tryMove(sourceSquare, targetSquare);
          },
          onSquareClick: ({ square, piece }) => {
            if (!onMove || !game) return;
            if (selected && selected !== square && targets.includes(square)) {
              tryMove(selected, square);
              return;
            }
            if (piece && piece.pieceType[0] === game.turn()) {
              setSelected(square === selected ? null : square);
            } else {
              setSelected(null);
            }
          },
        }}
      />
    </div>
  );
}
