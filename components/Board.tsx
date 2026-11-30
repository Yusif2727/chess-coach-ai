"use client";
import { Chess, type Square } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Sparkles, X } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Chessboard } from "react-chessboard";

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

export interface BoardFeedback {
  square: string;
  type: "correct" | "wrong" | "good_alt";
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

const EMPTY_ARROWS: BoardArrow[] = [];
const EMPTY_HIGHLIGHTS: Record<string, CSSProperties> = {};
const DARK_SQUARE_STYLE: CSSProperties = { backgroundColor: "#739552" };
const LIGHT_SQUARE_STYLE: CSSProperties = { backgroundColor: "#EBECD0" };
const DRAGGING_PIECE_STYLE: CSSProperties = {
  transform: "scale(1.06)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

function squareCoords(sq: string, orientation: "white" | "black"): { leftPct: number; topPct: number } | null {
  if (!sq || sq.length !== 2) return null;
  const file = sq.charCodeAt(0) - 97;
  const rank = parseInt(sq[1], 10) - 1;
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  const col = orientation === "white" ? file : 7 - file;
  const row = orientation === "white" ? 7 - rank : rank;
  return {
    leftPct: col * 12.5,
    topPct: row * 12.5,
  };
}

const Board = memo(function Board({
  fen,
  orientation = "white",
  arrows = EMPTY_ARROWS,
  highlights = EMPTY_HIGHLIGHTS,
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

  const tryMove = useCallback(
    (from: string, to: string): boolean => {
      if (!onMove || !game) return false;
      const legal = game.moves({ square: from as Square, verbose: true }).find((m) => m.to === to);
      if (!legal) return false;
      setSelected(null);
      return onMove(from, to, legal.promotion ? "q" : undefined);
    },
    [onMove, game],
  );

  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = { ...highlights };

    if (lastMove) {
      styles[lastMove.from] = {
        ...styles[lastMove.from],
        backgroundColor: "rgba(245, 246, 130, 0.45)",
      };
      styles[lastMove.to] = {
        ...styles[lastMove.to],
        backgroundColor: "rgba(245, 246, 130, 0.55)",
      };
    }

    if (kingInCheckSquare) {
      styles[kingInCheckSquare] = {
        ...styles[kingInCheckSquare],
        background:
          "radial-gradient(circle, rgba(235, 64, 52, 0.82) 0%, rgba(235, 64, 52, 0.40) 50%, transparent 74%)",
      };
    }

    if (selected) {
      styles[selected] = {
        ...styles[selected],
        backgroundColor: "rgba(245, 246, 130, 0.62)",
      };
    }

    for (const m of legalMovesFromSelected) {
      const isCapture = Boolean(m.captured);
      styles[m.to] = {
        ...styles[m.to],
        background: isCapture
          ? "radial-gradient(circle, transparent 57%, rgba(0, 0, 0, 0.24) 60%, rgba(0, 0, 0, 0.24) 76%, transparent 79%)"
          : "radial-gradient(circle, rgba(0, 0, 0, 0.22) 19%, transparent 21%)",
      };
    }

    if (feedback) {
      styles[feedback.square] = {
        ...styles[feedback.square],
        backgroundColor:
          feedback.type === "correct"
            ? "rgba(129, 182, 76, 0.65)"
            : feedback.type === "good_alt"
              ? "rgba(247, 183, 49, 0.58)"
              : "rgba(224, 90, 71, 0.60)",
      };
    }

    return styles;
  }, [highlights, lastMove, kingInCheckSquare, selected, legalMovesFromSelected, feedback]);

  const boardArrows = useMemo(
    () =>
      arrows.slice(0, 1).map((a) => ({
        startSquare: a.from,
        endSquare: a.to,
        color: a.color ?? "rgba(129, 182, 76, 0.88)",
      })),
    [arrows],
  );

  const edgeRankFile = orientation === "white" ? "a" : "h";
  const edgeBottomRank = orientation === "white" ? "1" : "8";

  const squareRenderer = useCallback(
    ({ square, children }: { square: string; children?: ReactNode }) => {
      const file = square[0];
      const rank = square[1];
      const fileIdx = file.charCodeAt(0) - 97;
      const rankIdx = Number(rank) - 1;
      const isLight = (fileIdx + rankIdx) % 2 !== 0;
      const showRank = file === edgeRankFile;
      const showFile = rank === edgeBottomRank;
      const coordColor = isLight ? "text-[#5B7A3E]" : "text-[#EBECD0]";

      return (
        <div className="relative w-full h-full" style={squareStyles[square]}>
          {showRank && (
            <span
              aria-hidden
              className={`pointer-events-none select-none absolute top-[1px] left-[2px] z-0 text-[8px] sm:text-[9px] font-bold leading-none opacity-75 font-mono-num ${coordColor}`}
            >
              {rank}
            </span>
          )}
          {showFile && (
            <span
              aria-hidden
              className={`pointer-events-none select-none absolute bottom-[1px] right-[2px] z-0 text-[8px] sm:text-[9px] font-bold leading-none opacity-75 font-mono-num ${coordColor}`}
            >
              {file}
            </span>
          )}
          <div className="relative z-10 w-full h-full">{children}</div>
        </div>
      );
    },
    [edgeRankFile, edgeBottomRank, squareStyles],
  );

  const badgePos = feedback ? squareCoords(feedback.square, orientation) : null;

  // IMPORTANT: Use a plain <div> (NO permanent CSS transform!) so @dnd-kit's position:fixed DragOverlay
  // stays 100% centered on the user's finger/cursor on mobile with zero offset across square borders.
  return (
    <div
      className={`relative w-full aspect-square rounded-xl overflow-hidden shadow-lg shadow-black/45 touch-none select-none ${
        feedback?.type === "wrong"
          ? "animate-board-shake"
          : feedback?.type === "correct"
            ? "animate-board-success"
            : ""
      }`}
      style={{ touchAction: "none" }}
    >
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          showNotation: false,
          allowDragging: !!onMove,
          allowDragOffBoard: false,
          dragActivationDistance: 6,
          allowDrawingArrows: false,
          animationDurationInMs: 180,
          darkSquareStyle: DARK_SQUARE_STYLE,
          lightSquareStyle: LIGHT_SQUARE_STYLE,
          draggingPieceStyle: DRAGGING_PIECE_STYLE,
          squareStyles,
          arrows: boardArrows,
          squareRenderer,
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
            className={`pointer-events-none absolute z-20 h-6 w-6 rounded-full flex items-center justify-center shadow-md ${
              feedback.type === "correct"
                ? "bg-[#81B64C] text-white ring-2 ring-[#262421]"
                : feedback.type === "good_alt"
                  ? "bg-[#F7B731] text-[#262421] ring-2 ring-[#262421]"
                  : "bg-[#E05A47] text-white ring-2 ring-[#262421]"
            }`}
          >
            {feedback.type === "correct" ? (
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            ) : feedback.type === "good_alt" ? (
              <Sparkles className="w-3.5 h-3.5 stroke-[2.5]" />
            ) : (
              <X className="w-3.5 h-3.5 stroke-[3]" />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

export default Board;
