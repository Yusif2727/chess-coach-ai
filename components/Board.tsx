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

export default function Board({ fen, orientation = "white", arrows = [], highlights = {}, onMove, id = "board" }: Props) {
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
  if (selected) squareStyles[selected] = { ...squareStyles[selected], background: "rgba(250, 204, 21, 0.55)" };
  for (const t of targets) {
    squareStyles[t] = {
      ...squareStyles[t],
      background: "radial-gradient(circle, rgba(16,185,129,.55) 22%, transparent 24%)",
    };
  }

  return (
    <div className="w-full aspect-square rounded-xl overflow-hidden shadow-lg shadow-black/40 touch-none select-none">
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          allowDragging: !!onMove,
          allowDrawingArrows: false,
          animationDurationInMs: 200,
          darkSquareStyle: { backgroundColor: "#4b7399" },
          lightSquareStyle: { backgroundColor: "#eae9d2" },
          squareStyles,
          arrows: arrows.map((a) => ({ startSquare: a.from, endSquare: a.to, color: a.color ?? "rgba(16,185,129,0.85)" })),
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
            if (piece && piece.pieceType[0] === game.turn()) setSelected(square === selected ? null : square);
            else setSelected(null);
          },
        }}
      />
    </div>
  );
}
