"use client";
import { Chess, type Square } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Chessboard } from "react-chessboard";

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

export interface BoardFeedback {
  square: string;
  type: "correct" | "wrong";
}

interface Props {
  fen: string;
  orientation?: "white" | "black";
  arrows?: BoardArrow[];
  highlights?: Record<string, CSSProperties>;
  lastMove?: { from: string; to: string } | null;
  feedback?: BoardFeedback | null;
  /** If provided, the board is interactive. Return true to accept the move. */
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  id?: string;
}

function squareCoords(sq: string, orientation: "white" | "black"): { leftPct: number; topPct: number } | null {
  if (!sq || sq.length !== 2) return null;
  const file = sq.charCodeAt(0) - 97; // a=0..h=7
  const rank = parseInt(sq[1], 10) - 1; // 1=0..8=7
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  const col = orientation === "white" ? file : 7 - file;
  const row = orientation === "white" ? 7 - rank : rank;
  return {
    leftPct: col * 12.5,
    topPct: row * 12.5,
  };
}

export default function Board({
  fen,
  orientation = "white",
  arrows = [],
  highlights = {},
  lastMove = null,
  feedback = null,
  onMove,
  id = "board",
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [fen]);

  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);

  const legalMovesFromSelected = useMemo(() => {
    if (!selected || !game) return [];
    try {
      return game.moves({ square: selected as Square, verbose: true });
    } catch {
      return [];
    }
  }, [selected, game]);

  const targets = useMemo<string[]>(() => legalMovesFromSelected.map((m) => m.to), [legalMovesFromSelected]);

  const kingInCheckSquare = useMemo(() => {
    if (!game || !game.inCheck()) return null;
    const turn = game.turn();
    const b = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.type === "k" && p.color === turn) {
          return p.square;
        }
      }
    }
    return null;
  }, [game]);

  const tryMove = (from: string, to: string): boolean => {
    if (!onMove || !game) return false;
    const legal = game.moves({ square: from as Square, verbose: true }).find((m) => m.to === to);
    if (!legal) return false;
    setSelected(null);
    return onMove(from, to, legal.promotion ? "q" : undefined);
  };

  const squareStyles: Record<string, CSSProperties> = { ...highlights };

  // 1. Soft translucent last-move highlight
  if (lastMove) {
    squareStyles[lastMove.from] = {
      ...squareStyles[lastMove.from],
      backgroundColor: "rgba(107, 158, 120, 0.28)",
    };
    squareStyles[lastMove.to] = {
      ...squareStyles[lastMove.to],
      backgroundColor: "rgba(107, 158, 120, 0.34)",
    };
  }

  // 2. Subtle radial red glow behind King when in check
  if (kingInCheckSquare) {
    squareStyles[kingInCheckSquare] = {
      ...squareStyles[kingInCheckSquare],
      background:
        "radial-gradient(circle, rgba(229, 72, 77, 0.78) 0%, rgba(229, 72, 77, 0.38) 50%, transparent 74%)",
    };
  }

  // 3. Selected piece highlight
  if (selected) {
    squareStyles[selected] = {
      ...squareStyles[selected],
      backgroundColor: "rgba(107, 158, 120, 0.46)",
    };
  }

  // 4. Legal move dots (empty squares) and subtle capture rings (enemy squares)
  for (const m of legalMovesFromSelected) {
    const isCapture = Boolean(m.captured);
    squareStyles[m.to] = {
      ...squareStyles[m.to],
      background: isCapture
        ? "radial-gradient(circle, transparent 57%, rgba(15, 18, 22, 0.32) 60%, rgba(15, 18, 22, 0.32) 76%, transparent 79%)"
        : "radial-gradient(circle, rgba(15, 18, 22, 0.28) 19%, transparent 21%)",
    };
  }

  // 5. Puzzle square highlight
  if (feedback) {
    squareStyles[feedback.square] = {
      ...squareStyles[feedback.square],
      backgroundColor:
        feedback.type === "correct" ? "rgba(107, 158, 120, 0.52)" : "rgba(217, 92, 92, 0.50)",
    };
  }

  const badgePos = feedback ? squareCoords(feedback.square, orientation) : null;

  return (
    <motion.div
      animate={feedback?.type === "wrong" ? { x: [0, -7, 7, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.32, ease: "easeInOut" }}
      className="relative w-full aspect-square rounded-lg overflow-hidden ring-1 ring-white/[0.08] shadow-md shadow-black/40 touch-none select-none"
      style={{ touchAction: "none" }}
    >
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          allowDragging: !!onMove,
          allowDrawingArrows: false,
          animationDurationInMs: 230,
          darkSquareStyle: { backgroundColor: "#586D5E" },
          lightSquareStyle: { backgroundColor: "#DFDDD2" },
          squareStyles,
          arrows: arrows.slice(0, 1).map((a) => ({
            startSquare: a.from,
            endSquare: a.to,
            color: a.color ?? "rgba(107, 158, 120, 0.85)",
          })),
          canDragPiece: ({ piece }) => {
            if (!onMove || !game) return false;
            return piece.pieceType[0] === game.turn();
          },
          onPieceClick: ({ square, piece }) => {
            if (!onMove || !game || !square) return;
            if (selected && selected !== square && targets.includes(square)) {
              tryMove(selected, square);
              return;
            }
            if (piece.pieceType[0] === game.turn()) {
              setSelected(square === selected ? null : square);
            }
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

      {/* Puzzle Target Square Feedback Badge */}
      <AnimatePresence>
        {feedback && badgePos && (
          <motion.div
            key={`${feedback.square}-${feedback.type}`}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            style={{
              left: `${badgePos.leftPct + 8.5}%`,
              top: `${Math.max(1, badgePos.topPct - 1.5)}%`,
            }}
            className={`pointer-events-none absolute z-20 h-5 w-5 rounded-full flex items-center justify-center shadow-md ${
              feedback.type === "correct"
                ? "bg-[#6B9E78] text-[#0D0E11] ring-2 ring-[#0D0E11]"
                : "bg-[#D95C5C] text-white ring-2 ring-[#0D0E11]"
            }`}
          >
            {feedback.type === "correct" ? (
              <Check className="w-3 h-3 stroke-[3]" />
            ) : (
              <X className="w-3 h-3 stroke-[3]" />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
