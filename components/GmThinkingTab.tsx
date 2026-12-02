"use client";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lightbulb,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Undo2,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { requestGmSelfPlayReview } from "@/lib/coachClient";
import { getEngine } from "@/lib/engine";
import { fmtEval } from "@/lib/format";
import {
  flipFenTurn,
  INVISIBLE_MISTAKES,
  KOTOV_EXERCISES,
  PROPHYLAXIS_EXERCISES,
  SELFPLAY_SCENARIOS,
  type GmDrillMode,
} from "@/lib/gmThinkingData";
import { COLOR_LABELS, COPY } from "@/lib/i18n";
import { playChessSound } from "@/lib/sound";
import type { Score } from "@/lib/types";
import Board, { type BoardArrow, type BoardFeedback } from "./Board";
import { useStore } from "./store";
import { Badge, Button, CoachAvatar, renderFormattedMessage, Spinner } from "./ui";

const CANDIDATE_COLORS = [
  { arrow: "rgba(247, 183, 49, 0.90)", pill: "bg-[#F7B731]/20 text-[#FCD34D] border-[#F7B731]/40" },
  { arrow: "rgba(88, 180, 238, 0.90)", pill: "bg-[#58B4EE]/20 text-[#7CC7F5] border-[#58B4EE]/40" },
  { arrow: "rgba(167, 139, 250, 0.90)", pill: "bg-[#A78BFA]/20 text-[#C4B5FD] border-[#A78BFA]/40" },
];

function formatScore(s: Score): string {
  if (s.mate != null) return s.mate > 0 ? `+M${Math.abs(s.mate)}` : `-M${Math.abs(s.mate)}`;
  return fmtEval(s.cp ?? 0);
}

function playSoundForMove(mv: { san: string; captured?: string }) {
  if (mv.san.includes("+") || mv.san.includes("#")) {
    playChessSound("check");
  } else if (mv.captured) {
    playChessSound("capture");
  } else {
    playChessSound("move");
  }
}

function RevealEvalBar({ evalCp, orientation }: { evalCp: number; orientation: "white" | "black" }) {
  const clamped = Math.max(-700, Math.min(700, evalCp));
  const whitePct = Math.max(4, Math.min(96, 50 + (clamped / 700) * 46));
  return (
    <div
      aria-label={`Evaluation ${fmtEval(evalCp)}`}
      className="w-2.5 sm:w-3 rounded-full overflow-hidden bg-[#1D1B19] border border-white/[0.12] flex flex-col shrink-0 shadow-inner"
      style={{
        flexDirection: orientation === "white" ? "column-reverse" : "column",
      }}
    >
      <div
        className="w-full bg-[#F3F1EC] transition-all duration-500 ease-out"
        style={{ height: `${whitePct}%` }}
      />
    </div>
  );
}

function findMoveCoords(fen: string, san: string): { from: string; to: string } | null {
  try {
    const c = new Chess(fen);
    const m = c.move(san);
    if (!m) return null;
    return { from: m.from, to: m.to };
  } catch {
    return null;
  }
}

function stripCheck(san: string): string {
  return san.replace(/[+#!?]+$/g, "");
}

function scoreToCp(s: Score): number {
  if (s.mate != null) return s.mate > 0 ? 1000 : -1000;
  return s.cp ?? 0;
}

function verdictFromScore(s: Score): "white" | "equal" | "black" {
  if (s.mate != null) return s.mate > 0 ? "white" : "black";
  const cp = s.cp ?? 0;
  if (cp >= 85) return "white";
  if (cp <= -85) return "black";
  return "equal";
}

// ============================================================================
// 1. KOTOV'S CANDIDATE MOVES
// ============================================================================
function KotovDrill() {
  const { lang, recordPuzzleSolve } = useStore();
  const t = COPY[lang];
  const [idx, setIdx] = useState(0);
  const [tick, setTick] = useState(0);
  const ex = KOTOV_EXERCISES[idx];

  const [phase, setPhase] = useState<"pick" | "execute" | "done">("pick");
  const [candidates, setCandidates] = useState<{ from: string; to: string; san: string }[]>([]);
  const [fen, setFen] = useState(ex.fen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [playedSan, setPlayedSan] = useState<string | null>(null);

  const loadIdx = (nextIdx: number) => {
    const wrapped = (nextIdx + KOTOV_EXERCISES.length) % KOTOV_EXERCISES.length;
    const next = KOTOV_EXERCISES[wrapped];
    setIdx(wrapped);
    setTick((v) => v + 1);
    setPhase("pick");
    setCandidates([]);
    setFen(next.fen);
    setLastMove(null);
    setFeedback(null);
    setNotice(null);
    setShowHint(false);
    setPlayedSan(null);
  };

  const bestCoords = useMemo(() => findMoveCoords(ex.fen, ex.bestMoves[0]), [ex]);

  const arrows = useMemo<BoardArrow[]>(() => {
    if (phase === "done") {
      if (bestCoords) {
        return [{ from: bestCoords.from, to: bestCoords.to, color: "rgba(129, 182, 76, 0.92)" }];
      }
      return [];
    }
    return candidates.map((c, i) => ({
      from: c.from,
      to: c.to,
      color: CANDIDATE_COLORS[i % CANDIDATE_COLORS.length].arrow,
    }));
  }, [phase, candidates, bestCoords]);

  const highlights = useMemo<Record<string, CSSProperties>>(() => {
    const h: Record<string, CSSProperties> = {};
    if (showHint && phase !== "done" && bestCoords) {
      h[bestCoords.from] = {
        backgroundColor: "rgba(247, 183, 49, 0.45)",
        boxShadow: "inset 0 0 0 3px rgba(247, 183, 49, 0.9)",
      };
    }
    return h;
  }, [showHint, phase, bestCoords]);

  const handleBoardMove = (from: string, to: string, promotion?: string): boolean => {
    if (phase === "done") return false;
    const chess = new Chess(ex.fen);
    const move = chess.move({ from, to, promotion: promotion || "q" });
    if (!move) return false;

    if (phase === "pick") {
      setNotice(null);
      if (candidates.some((c) => c.from === from && c.to === to)) {
        setNotice(t.kotovDuplicate);
        return false;
      }
      if (candidates.length >= 3) {
        setNotice(t.kotovMaxThree);
        return false;
      }
      playChessSound("move");
      setCandidates((prev) => [...prev, { from, to, san: move.san }]);
      return false; // Board stays locked for execution during candidate picking!
    }

    // phase === "execute"
    setFen(chess.fen());
    setLastMove({ from, to });
    setPlayedSan(move.san);
    setPhase("done");
    setNotice(null);

    const bestNormalized = ex.bestMoves.map(stripCheck);
    const playedBest = bestNormalized.includes(stripCheck(move.san));
    const inCandidates = candidates.some((c) => bestNormalized.includes(stripCheck(c.san)));

    if (playedBest) {
      playChessSound("correct");
      setFeedback({ square: to, type: "correct" });
      recordPuzzleSolve(`gm-${ex.id}`);
    } else if (inCandidates) {
      playSoundForMove(move);
      setFeedback({ square: to, type: "good_alt" });
      recordPuzzleSolve(`gm-${ex.id}`);
    } else {
      playChessSound("wrong");
      setFeedback({ square: to, type: "wrong" });
    }
    return true;
  };

  const bestNormalized = ex.bestMoves.map(stripCheck);
  const bestInCandidates = candidates.some((c) => bestNormalized.includes(stripCheck(c.san)));
  const playedBest = playedSan ? bestNormalized.includes(stripCheck(playedSan)) : false;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(380px,490px)_1fr] lg:gap-6 lg:px-6 lg:py-4 lg:overflow-hidden">
      {/* Left: Board Column */}
      <div className="px-3.5 sm:px-4 pt-3 lg:p-0 flex flex-col gap-3 shrink-0">
        {/* Compact Position Nav */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Badge tone="violet" className="font-mono-num shrink-0">
              {t.gmPositionCounter(idx + 1, KOTOV_EXERCISES.length)}
            </Badge>
            <span className="text-xs font-bold text-[#B2ADA6] truncate">
              {COLOR_LABELS[lang][ex.color]}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => loadIdx(idx - 1)}
              aria-label="Previous"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx)}
              aria-label={t.gmResetPosition}
              className="h-7 px-2 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[11px] font-bold text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx + 1)}
              aria-label="Next"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full max-w-[440px] mx-auto">
          <Board
            key={`${ex.id}-${tick}`}
            id={`kotov-${ex.id}-${tick}`}
            fen={fen}
            orientation={ex.color === "w" ? "white" : "black"}
            arrows={arrows}
            highlights={highlights}
            lastMove={lastMove}
            feedback={feedback}
            onMove={phase !== "done" ? handleBoardMove : undefined}
          />
        </div>
      </div>

      {/* Right: Kotov Candidate Workflow Panel */}
      <div className="px-3.5 sm:px-4 pt-3 pb-8 lg:p-0 lg:overflow-y-auto no-scrollbar space-y-3">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                {phase === "pick" ? (
                  <Badge tone="yellow">
                    <Lock className="w-3 h-3" />
                    {t.kotovStep1Tag}
                  </Badge>
                ) : phase === "execute" ? (
                  <Badge tone="green">
                    <Target className="w-3 h-3" />
                    {t.kotovStep2Tag}
                  </Badge>
                ) : (
                  <Badge tone={playedBest ? "green" : bestInCandidates ? "yellow" : "red"}>
                    {playedBest ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                    {ex.bestMoves[0]}
                  </Badge>
                )}
              </div>
              <h2 className="text-base font-extrabold text-[#F3F1EC] pt-1">{ex.title[lang]}</h2>
              <p className="text-xs text-[#B2ADA6] leading-relaxed">
                {phase === "pick"
                  ? t.kotovStep1Prompt
                  : phase === "execute"
                    ? t.kotovStep2Prompt
                    : ex.subtitle[lang]}
              </p>
            </div>
          </div>

          {/* Candidate Chips */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9E9992]">
                {t.kotovCandidatesLabel(candidates.length)}
              </span>
              {phase === "pick" && candidates.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCandidates([]);
                    setNotice(null);
                  }}
                  className="text-[11px] font-bold text-[#9E9992] hover:text-[#F3F1EC]"
                >
                  {t.kotovClearBtn}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2 min-h-[34px]">
              {candidates.length === 0 ? (
                <span className="text-xs text-[#858079] italic">{t.kotovNeedMore}</span>
              ) : (
                candidates.map((c, i) => (
                  <button
                    key={`${c.from}${c.to}`}
                    type="button"
                    disabled={phase !== "pick"}
                    onClick={() => setCandidates((prev) => prev.filter((_, j) => j !== i))}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-mono-num font-extrabold transition-all ${
                      CANDIDATE_COLORS[i % CANDIDATE_COLORS.length].pill
                    } ${phase === "pick" ? "hover:opacity-80 cursor-pointer" : "cursor-default"}`}
                  >
                    <span>
                      {i + 1}. {c.san}
                    </span>
                    {phase === "pick" && <X className="w-3 h-3 opacity-80" />}
                  </button>
                ))
              )}
            </div>

            {notice && <p className="text-xs font-semibold text-[#FCD34D]">{notice}</p>}
          </div>

          {/* Step 1 Controls */}
          {phase === "pick" && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
              <Button
                variant="primary"
               
                disabled={candidates.length < 2}
                onClick={() => {
                  setPhase("execute");
                  setNotice(null);
                  playChessSound("move");
                }}
                className="flex-1"
              >
                <span>{t.kotovLockBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                variant="secondary"
               
                onClick={() => setShowHint((v) => !v)}
              >
                <Lightbulb className="w-4 h-4 text-[#F7B731]" />
                <span>{t.hintBtn}</span>
              </Button>
            </div>
          )}

          {/* Step 2 Hint */}
          {phase === "execute" && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
              <Button variant="ghost" onClick={() => setPhase("pick")}>
                <Undo2 className="w-3.5 h-3.5" />
                <span>{t.undoBtn}</span>
              </Button>
              <Button variant="secondary" onClick={() => setShowHint(true)}>
                <Lightbulb className="w-3.5 h-3.5 text-[#F7B731]" />
                <span>{t.hintBtn}</span>
              </Button>
            </div>
          )}

          {showHint && phase !== "done" && (
            <div className="rounded-xl bg-[#F7B731]/12 border border-[#F7B731]/30 px-3 py-2 text-xs text-[#FCD34D] leading-relaxed">
              {ex.hint[lang]}
            </div>
          )}

          {/* Step 3 Result & Audit */}
          <AnimatePresence>
            {phase === "done" && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 pt-2 border-t border-white/[0.06]"
              >
                {/* Candidate list check */}
                <div
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold flex items-center gap-2 ${
                    bestInCandidates
                      ? "bg-[#81B64C]/16 border-[#81B64C]/35 text-[#A3D96C]"
                      : "bg-[#E05A47]/16 border-[#E05A47]/35 text-[#F58273]"
                  }`}
                >
                  {bestInCandidates ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{bestInCandidates ? t.kotovInCandidatesYes : t.kotovInCandidatesNo}</span>
                </div>

                {/* Move verdict */}
                <p className="text-xs font-bold text-[#F3F1EC]">
                  {playedBest
                    ? t.kotovPlayedBest(ex.bestMoves[0])
                    : bestInCandidates
                      ? t.kotovPlayedWrongButInList(playedSan || "", ex.bestMoves[0])
                      : t.kotovPlayedWrongMissed(playedSan || "", ex.bestMoves[0])}
                </p>

                {/* GM explanation */}
                <p className="text-xs text-[#D1CCC4] leading-relaxed">{ex.explanation[lang]}</p>

                {/* GM candidate checklist */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#9E9992] mr-1">
                    {t.kotovKeyCandidatesLabel}
                  </span>
                  {ex.keyCandidates.map((san) => {
                    const isBest = bestNormalized.includes(stripCheck(san));
                    return (
                      <Badge key={san} tone={isBest ? "green" : "slate"} className="font-mono-num">
                        {san}
                        {isBest ? " !" : ""}
                      </Badge>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button variant="primary" className="flex-1" onClick={() => loadIdx(idx + 1)}>
                    <span>{t.gmNextPosition}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <Button variant="secondary" onClick={() => loadIdx(idx)}>
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.gmResetPosition}</span>
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. PETROSIAN'S PROPHYLAXIS ("What does the opponent want?")
// ============================================================================
function ProphylaxisDrill() {
  const { lang, recordPuzzleSolve } = useStore();
  const t = COPY[lang];
  const [idx, setIdx] = useState(0);
  const [tick, setTick] = useState(0);
  const ex = PROPHYLAXIS_EXERCISES[idx];

  const oppFen = useMemo(() => flipFenTurn(ex.fen), [ex.fen]);
  const [phase, setPhase] = useState<"spot_threat" | "defend" | "done">("spot_threat");
  const [boardFen, setBoardFen] = useState(oppFen);
  const [threatArrow, setThreatArrow] = useState<{ from: string; to: string; san: string } | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [solvedSan, setSolvedSan] = useState<string | null>(null);

  const loadIdx = (nextIdx: number) => {
    const wrapped = (nextIdx + PROPHYLAXIS_EXERCISES.length) % PROPHYLAXIS_EXERCISES.length;
    const next = PROPHYLAXIS_EXERCISES[wrapped];
    setIdx(wrapped);
    setTick((v) => v + 1);
    setPhase("spot_threat");
    setBoardFen(flipFenTurn(next.fen));
    setThreatArrow(null);
    setLastMove(null);
    setFeedback(null);
    setErrorMsg(null);
    setShowHint(false);
    setSolvedSan(null);
  };

  const threatCoords = useMemo(() => findMoveCoords(oppFen, ex.threatSan), [oppFen, ex.threatSan]);
  const firstDefenseCoords = useMemo(
    () => findMoveCoords(ex.fen, ex.prophylacticMoves[0]),
    [ex.fen, ex.prophylacticMoves],
  );

  const arrows = useMemo<BoardArrow[]>(() => {
    if (threatArrow && phase !== "spot_threat") {
      return [{ from: threatArrow.from, to: threatArrow.to, color: "rgba(224, 90, 71, 0.88)" }];
    }
    return [];
  }, [threatArrow, phase]);

  const highlights = useMemo<Record<string, CSSProperties>>(() => {
    const h: Record<string, CSSProperties> = {};
    if (showHint && phase === "spot_threat" && threatCoords) {
      h[threatCoords.from] = {
        backgroundColor: "rgba(224, 90, 71, 0.45)",
        boxShadow: "inset 0 0 0 3px rgba(224, 90, 71, 0.9)",
      };
    } else if (showHint && phase === "defend" && firstDefenseCoords) {
      h[firstDefenseCoords.from] = {
        backgroundColor: "rgba(129, 182, 76, 0.45)",
        boxShadow: "inset 0 0 0 3px rgba(129, 182, 76, 0.9)",
      };
    }
    return h;
  }, [showHint, phase, threatCoords, firstDefenseCoords]);

  const handleBoardMove = (from: string, to: string, promotion?: string): boolean => {
    if (phase === "done") return false;

    if (phase === "spot_threat") {
      const chess = new Chess(oppFen);
      const move = chess.move({ from, to, promotion: promotion || "q" });
      if (!move) return false;
      const validThreats = [ex.threatSan, ...(ex.altThreatSans ?? [])].map(stripCheck);
      if (validThreats.includes(stripCheck(move.san))) {
        playChessSound("correct");
        setThreatArrow({ from, to, san: move.san });
        setPhase("defend");
        setBoardFen(ex.fen);
        setFeedback({ square: to, type: "correct" });
        setErrorMsg(null);
        setShowHint(false);
        setTimeout(() => setFeedback(null), 650);
        return false; // Board transitions cleanly to real user FEN with red threat arrow
      }
      playChessSound("wrong");
      setFeedback({ square: to, type: "wrong" });
      setErrorMsg(t.prophWrongThreat);
      setTimeout(() => setFeedback(null), 550);
      return false;
    }

    // phase === "defend"
    const chess = new Chess(ex.fen);
    const move = chess.move({ from, to, promotion: promotion || "q" });
    if (!move) return false;
    const validDefenses = ex.prophylacticMoves.map(stripCheck);
    if (validDefenses.includes(stripCheck(move.san))) {
      playChessSound("correct");
      setBoardFen(chess.fen());
      setLastMove({ from, to });
      setSolvedSan(move.san);
      setPhase("done");
      setFeedback({ square: to, type: "correct" });
      setErrorMsg(null);
      setShowHint(false);
      recordPuzzleSolve(`gm-${ex.id}`);
      return true;
    }

    playChessSound("wrong");
    setFeedback({ square: to, type: "wrong" });
    setErrorMsg(t.prophWrongDefense);
    setTimeout(() => setFeedback(null), 550);
    return false;
  };

  const oppColorLabel = COLOR_LABELS[lang][ex.color === "w" ? "b" : "w"];

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(380px,490px)_1fr] lg:gap-6 lg:px-6 lg:py-4 lg:overflow-hidden">
      {/* Left: Board */}
      <div className="px-3.5 sm:px-4 pt-3 lg:p-0 flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Badge tone="violet" className="font-mono-num shrink-0">
              {t.gmPositionCounter(idx + 1, PROPHYLAXIS_EXERCISES.length)}
            </Badge>
            <Badge tone={phase === "spot_threat" ? "red" : "green"} className="truncate">
              {phase === "spot_threat" ? `${oppColorLabel} ?` : COLOR_LABELS[lang][ex.color]}
            </Badge>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => loadIdx(idx - 1)}
              aria-label="Previous"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx)}
              aria-label={t.gmResetPosition}
              className="h-7 px-2 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[11px] font-bold text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx + 1)}
              aria-label="Next"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full max-w-[440px] mx-auto">
          <Board
            key={`${ex.id}-${phase}-${tick}`}
            id={`proph-${ex.id}-${tick}`}
            fen={boardFen}
            orientation={ex.color === "w" ? "white" : "black"}
            arrows={arrows}
            highlights={highlights}
            lastMove={lastMove}
            feedback={feedback}
            onMove={phase !== "done" ? handleBoardMove : undefined}
          />
        </div>
      </div>

      {/* Right: Prophylaxis Workflow */}
      <div className="px-3.5 sm:px-4 pt-3 pb-8 lg:p-0 lg:overflow-y-auto no-scrollbar space-y-3">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.07] p-4 space-y-3">
          <div className="space-y-1">
            {phase === "spot_threat" ? (
              <Badge tone="red">
                <ShieldAlert className="w-3 h-3" />
                {t.prophStep1Tag}
              </Badge>
            ) : phase === "defend" ? (
              <Badge tone="sky">
                <Target className="w-3 h-3" />
                {t.prophStep2Tag}
              </Badge>
            ) : (
              <Badge tone="green">
                <Check className="w-3 h-3" />
                {solvedSan}
              </Badge>
            )}
            <h2 className="text-base font-extrabold text-[#F3F1EC] pt-1">{ex.title[lang]}</h2>
            <p className="text-xs text-[#B2ADA6] leading-relaxed">
              {phase === "spot_threat"
                ? t.prophStep1Prompt(oppColorLabel)
                : phase === "defend"
                  ? t.prophStep2Prompt(threatArrow?.san || ex.threatSan)
                  : ex.subtitle[lang]}
            </p>
          </div>

          {threatArrow && phase !== "spot_threat" && (
            <div className="rounded-xl bg-[#E05A47]/14 border border-[#E05A47]/30 px-3 py-2.5 text-xs text-[#F58273] leading-relaxed">
              <div className="font-extrabold mb-0.5">{t.prophThreatFound(threatArrow.san)}</div>
              <div className="text-[#D1CCC4]">{ex.threatExplanation[lang]}</div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-[#E05A47]/15 border border-[#E05A47]/35 px-3 py-2 text-xs font-semibold text-[#F58273]">
              {errorMsg}
            </div>
          )}

          {showHint && phase !== "done" && (
            <div className="rounded-xl bg-[#F7B731]/12 border border-[#F7B731]/30 px-3 py-2 text-xs text-[#FCD34D] leading-relaxed">
              {phase === "spot_threat" ? ex.threatHint[lang] : ex.defenseHint[lang]}
            </div>
          )}

          {phase !== "done" && (
            <div className="flex items-center justify-end pt-1">
              <Button variant="secondary" onClick={() => setShowHint(true)}>
                <Lightbulb className="w-3.5 h-3.5 text-[#F7B731]" />
                <span>{t.hintBtn}</span>
              </Button>
            </div>
          )}

          <AnimatePresence>
            {phase === "done" && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 pt-2 border-t border-white/[0.06]"
              >
                <div className="rounded-xl bg-[#81B64C]/16 border border-[#81B64C]/35 px-3 py-2.5 text-xs font-bold text-[#A3D96C] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.prophSolved(solvedSan || ex.prophylacticMoves[0])}</span>
                </div>
                <p className="text-xs text-[#D1CCC4] leading-relaxed">{ex.defenseExplanation[lang]}</p>
                <div className="flex items-center gap-2 pt-1">
                  <Button variant="primary" className="flex-1" onClick={() => loadIdx(idx + 1)}>
                    <span>{t.gmNextPosition}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <Button variant="secondary" onClick={() => loadIdx(idx)}>
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.gmResetPosition}</span>
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. MAGNUS'S NO-ENGINE SELF-PLAY (4 moves per side = 8 plies, blind eval)
// ============================================================================
const SELFPLAY_TARGET_PLIES = 8;

function MagnusSelfPlayDrill() {
  const { lang, coachProfile, recordPuzzleSolve } = useStore();
  const t = COPY[lang];
  const [idx, setIdx] = useState(0);
  const [tick, setTick] = useState(0);
  const sc = SELFPLAY_SCENARIOS[idx];

  const [history, setHistory] = useState<{ san: string; from: string; to: string; fenAfter: string }[]>([]);
  const [phase, setPhase] = useState<"play" | "judge" | "evaluating" | "revealed">("play");
  const [userVerdict, setUserVerdict] = useState<"white" | "equal" | "black" | null>(null);
  const [evalScore, setEvalScore] = useState<Score | null>(null);
  const [bestUci, setBestUci] = useState<string | null>(null);
  const [bestSan, setBestSan] = useState<string | null>(null);
  const [critique, setCritique] = useState<string | null>(null);
  const [critiqueLoading, setCritiqueLoading] = useState(false);
  const evalReqIdRef = useRef(0);

  useEffect(() => {
    return () => {
      getEngine().stopActive();
    };
  }, []);

  const currentFen = history.length > 0 ? history[history.length - 1].fenAfter : sc.fen;
  const lastMove = history.length > 0 ? { from: history[history.length - 1].from, to: history[history.length - 1].to } : null;
  const activeTurn = currentFen.split(" ")[1] === "b" ? "b" : "w";

  const loadIdx = (nextIdx: number) => {
    evalReqIdRef.current += 1;
    getEngine().stopActive();
    const wrapped = (nextIdx + SELFPLAY_SCENARIOS.length) % SELFPLAY_SCENARIOS.length;
    setIdx(wrapped);
    setTick((v) => v + 1);
    setHistory([]);
    setPhase("play");
    setUserVerdict(null);
    setEvalScore(null);
    setBestUci(null);
    setBestSan(null);
    setCritique(null);
    setCritiqueLoading(false);
  };

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (phase !== "play") return false;
    const chess = new Chess(currentFen);
    const mv = chess.move({ from, to, promotion: promotion || "q" });
    if (!mv) return false;
    playSoundForMove(mv);
    const nextHistory = [...history, { san: mv.san, from, to, fenAfter: chess.fen() }];
    setHistory(nextHistory);
    if (nextHistory.length >= SELFPLAY_TARGET_PLIES || chess.isGameOver()) {
      setPhase("judge");
    }
    return true;
  };

  const handleUndo = () => {
    if (phase === "evaluating" || phase === "revealed" || history.length === 0) return;
    setHistory((prev) => prev.slice(0, -1));
    setPhase("play");
  };

  const handleSubmitVerdict = async (verdict: "white" | "equal" | "black") => {
    const reqId = ++evalReqIdRef.current;
    setUserVerdict(verdict);
    setPhase("evaluating");
    setCritique(null);
    setCritiqueLoading(true);
    playChessSound("move");

    const finalFen = currentFen;
    let score: Score = { cp: 0 };
    let topUci: string | null = null;
    let topSan: string | null = null;

    try {
      const c = new Chess(finalFen);
      if (c.isCheckmate()) {
        score = { mate: c.turn() === "w" ? -1 : 1 };
      } else if (c.isDraw()) {
        score = { cp: 0 };
      } else {
        const res = await getEngine().evaluate(finalFen, 13, 3_000);
        if (evalReqIdRef.current !== reqId) return;
        score = res.score;
        topUci = res.bestUci ?? null;
        if (topUci && topUci.length >= 4) {
          const clone = new Chess(finalFen);
          const m = clone.move({
            from: topUci.slice(0, 2),
            to: topUci.slice(2, 4),
            promotion: topUci[4],
          });
          topSan = m?.san ?? topUci;
        }
      }
    } catch {
      score = { cp: 0 };
    }

    if (evalReqIdRef.current !== reqId) return;
    setEvalScore(score);
    setBestUci(topUci);
    setBestSan(topSan);
    setPhase("revealed");
    recordPuzzleSolve(`gm-${sc.id}`);

    try {
      const rev = await requestGmSelfPlayReview({
        lang,
        scenarioTitle: sc.title[lang],
        startFen: sc.fen,
        finalFen,
        movesSan: history.map((h) => h.san),
        userVerdict: verdict,
        engineEvalCp: scoreToCp(score),
        engineMate: score.mate ?? null,
        bestSan: topSan ?? undefined,
      });
      if (evalReqIdRef.current !== reqId) return;
      setCritique(rev.critique);
    } catch {
      if (evalReqIdRef.current !== reqId) return;
      setCritique(null);
    } finally {
      if (evalReqIdRef.current === reqId) setCritiqueLoading(false);
    }
  };

  const revealArrows = useMemo<BoardArrow[]>(() => {
    if (phase === "revealed" && bestUci && bestUci.length >= 4) {
      return [{ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), color: "rgba(129, 182, 76, 0.90)" }];
    }
    return [];
  }, [phase, bestUci]);

  const verdictLabels: Record<"white" | "equal" | "black", string> = {
    white: t.magnusVerdictWhite,
    equal: t.magnusVerdictEqual,
    black: t.magnusVerdictBlack,
  };

  const trueVerdict = evalScore ? verdictFromScore(evalScore) : null;
  const matchedVerdict = trueVerdict != null && userVerdict === trueVerdict;
  const coachDisplayName = coachProfile.name.trim() || t.defaultCoachName;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(380px,510px)_1fr] lg:gap-6 lg:px-6 lg:py-4 lg:overflow-hidden">
      {/* Left: Board (Eval bar completely hidden until revealed!) */}
      <div className="px-3.5 sm:px-4 pt-3 lg:p-0 flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Badge tone="violet" className="font-mono-num shrink-0">
              {t.gmPositionCounter(idx + 1, SELFPLAY_SCENARIOS.length)}
            </Badge>
            <Badge tone={phase === "revealed" ? "green" : "slate"} className="truncate">
              {phase === "revealed" ? (
                <>
                  <Eye className="w-3 h-3" />
                  <span>{evalScore ? formatScore(evalScore) : "0.0"}</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  <span>{t.magnusBlindBadge}</span>
                </>
              )}
            </Badge>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => loadIdx(idx - 1)}
              aria-label="Previous"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx)}
              aria-label={t.gmResetPosition}
              className="h-7 px-2 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[11px] font-bold text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx + 1)}
              aria-label="Next"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full max-w-[460px] mx-auto flex items-stretch gap-2">
          {/* Eval bar ONLY mounts after the user locks in their blind intuition */}
          {phase === "revealed" && evalScore && (
            <RevealEvalBar
              evalCp={scoreToCp(evalScore)}
              orientation={sc.orientation === "w" ? "white" : "black"}
            />
          )}
          <div className="flex-1 min-w-0">
            <Board
              key={`${sc.id}-${tick}`}
              id={`magnus-${sc.id}-${tick}`}
              fen={currentFen}
              orientation={sc.orientation === "w" ? "white" : "black"}
              arrows={revealArrows}
              lastMove={lastMove}
              onMove={phase === "play" ? handleMove : undefined}
            />
          </div>
        </div>
      </div>

      {/* Right: Self-Play Progress, Intuition Call & Engine+AI Reveal */}
      <div className="px-3.5 sm:px-4 pt-3 pb-8 lg:p-0 lg:overflow-y-auto no-scrollbar space-y-3">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.07] p-4 space-y-3.5">
          <div className="space-y-1">
            <Badge tone="sky">{sc.theme[lang]}</Badge>
            <h2 className="text-base font-extrabold text-[#F3F1EC] pt-0.5">{sc.title[lang]}</h2>
            <p className="text-xs text-[#B2ADA6] leading-relaxed">{sc.planPrompt[lang]}</p>
          </div>

          {/* 8-Ply Progress Dots + Active Side */}
          <div className="rounded-xl bg-[#262421] border border-white/[0.06] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#F3F1EC]">
                {phase === "play"
                  ? t.magnusTurnProgress(
                      Math.min(history.length + 1, SELFPLAY_TARGET_PLIES),
                      SELFPLAY_TARGET_PLIES,
                      COLOR_LABELS[lang][activeTurn],
                    )
                  : `${history.length}/${SELFPLAY_TARGET_PLIES}`}
              </span>
              {phase === "play" && history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="text-xs font-bold text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center gap-1"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{t.undoBtn}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-8 gap-1">
              {Array.from({ length: SELFPLAY_TARGET_PLIES }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-colors ${
                    i < history.length
                      ? i % 2 === 0
                        ? "bg-[#81B64C]"
                        : "bg-[#58B4EE]"
                      : i === history.length && phase === "play"
                        ? "bg-[#F7B731]"
                        : "bg-white/[0.1]"
                  }`}
                />
              ))}
            </div>

            {/* Played Moves Strip */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {history.length === 0 ? (
                <span className="text-[11px] text-[#858079]">{t.magnusNoMovesYet}</span>
              ) : (
                history.map((m, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center rounded-lg bg-[#302E2B] border border-white/[0.07] px-2 py-0.5 text-[11px] font-mono-num font-bold text-[#F3F1EC]"
                  >
                    {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ""}
                    {m.san}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Phase 2: Blind Positional Call */}
          {phase === "judge" && (
            <div className="space-y-2.5 pt-1">
              <div className="text-xs font-extrabold text-[#F3F1EC]">{t.magnusChooseVerdictTitle}</div>
              <div className="grid grid-cols-3 gap-2">
                {(["white", "equal", "black"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => handleSubmitVerdict(v)}
                    className="rounded-xl bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] px-2.5 py-3 text-xs font-extrabold text-[#F3F1EC] transition-all active:translate-y-[1px] text-center"
                  >
                    {verdictLabels[v]}
                  </button>
                ))}
              </div>
              <div className="flex justify-end">
                <Button variant="ghost" onClick={handleUndo}>
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{t.undoBtn}</span>
                </Button>
              </div>
            </div>
          )}

          {/* Phase 3a: Evaluating */}
          {phase === "evaluating" && (
            <div className="rounded-xl bg-[#262421] border border-white/[0.06] p-4 flex items-center gap-2.5 text-xs font-bold text-[#B2ADA6]">
              <Spinner className="text-[#81B64C]" />
              <span>{t.magnusEvaluating}</span>
            </div>
          )}

          {/* Phase 3b: Stockfish + AI Coach Critique Reveal */}
          <AnimatePresence>
            {phase === "revealed" && evalScore && userVerdict && trueVerdict && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 pt-1"
              >
                <div
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold flex items-center gap-2 ${
                    matchedVerdict
                      ? "bg-[#81B64C]/16 border-[#81B64C]/35 text-[#A3D96C]"
                      : "bg-[#F7B731]/14 border-[#F7B731]/35 text-[#FCD34D]"
                  }`}
                >
                  {matchedVerdict ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  )}
                  <span>{matchedVerdict ? t.magnusIntuitionHit : t.magnusIntuitionClose}</span>
                </div>

                {/* Comparison Chips */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[#262421] border border-white/[0.06] p-2.5 space-y-0.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9E9992]">
                      {t.magnusYourCall}
                    </div>
                    <div className="text-xs font-extrabold text-[#F3F1EC]">{verdictLabels[userVerdict]}</div>
                  </div>
                  <div className="rounded-xl bg-[#262421] border border-white/[0.06] p-2.5 space-y-0.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9E9992]">
                      {t.magnusEngineCall}
                    </div>
                    <div className="text-xs font-extrabold font-mono-num text-[#A3D96C]">
                      {formatScore(evalScore)} · {verdictLabels[trueVerdict]}
                    </div>
                  </div>
                </div>

                {bestSan && (
                  <div className="text-xs font-bold text-[#A3D96C] font-mono-num">
                    {t.magnusBestNext(bestSan)}
                  </div>
                )}

                {/* AI Coach Plan Critique */}
                <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="sm" />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B2ADA6]">
                      {t.magnusCoachCritique}
                    </span>
                  </div>
                  {critiqueLoading ? (
                    <div className="flex items-center gap-2 text-xs text-[#9E9992] py-1">
                      <Spinner className="text-[#81B64C]" />
                      <span>{t.coachPreparing}</span>
                    </div>
                  ) : critique ? (
                    <div className="text-xs text-[#D1CCC4]">{renderFormattedMessage(critique)}</div>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button variant="primary" className="flex-1" onClick={() => loadIdx(idx + 1)}>
                    <span>{t.gmNextPosition}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <Button variant="secondary" onClick={() => loadIdx(idx)}>
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.gmResetPosition}</span>
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. INVISIBLE MISTAKES — Structure & Poisoned Pieces
// ============================================================================
function InvisibleMistakesDrill() {
  const { lang, recordPuzzleSolve } = useStore();
  const t = COPY[lang];
  const [idx, setIdx] = useState(0);
  const [tick, setTick] = useState(0);
  const ex = INVISIBLE_MISTAKES[idx];

  const [boardFen, setBoardFen] = useState(ex.fen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [outcome, setOutcome] = useState<"idle" | "trapped" | "resisted">("idle");
  const [playedSan, setPlayedSan] = useState<string | null>(null);
  const [refutationArrow, setRefutationArrow] = useState<BoardArrow | null>(null);
  const [nudgeMsg, setNudgeMsg] = useState<string | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);

  const loadIdx = (nextIdx: number) => {
    const wrapped = (nextIdx + INVISIBLE_MISTAKES.length) % INVISIBLE_MISTAKES.length;
    const next = INVISIBLE_MISTAKES[wrapped];
    setIdx(wrapped);
    setTick((v) => v + 1);
    setBoardFen(next.fen);
    setLastMove(null);
    setFeedback(null);
    setOutcome("idle");
    setPlayedSan(null);
    setRefutationArrow(null);
    setNudgeMsg(null);
    setSelectedOpt(null);
    setShowHint(false);
  };

  const goodHintCoords = useMemo(() => findMoveCoords(ex.fen, ex.goodMoves[0]), [ex]);

  const highlights = useMemo<Record<string, CSSProperties>>(() => {
    const h: Record<string, CSSProperties> = {};
    if (showHint && outcome === "idle" && goodHintCoords) {
      h[goodHintCoords.from] = {
        backgroundColor: "rgba(129, 182, 76, 0.45)",
        boxShadow: "inset 0 0 0 3px rgba(129, 182, 76, 0.9)",
      };
    }
    return h;
  }, [showHint, outcome, goodHintCoords]);

  const handleBoardMove = (from: string, to: string, promotion?: string): boolean => {
    if (outcome !== "idle") return false;
    const chess = new Chess(ex.fen);
    const mv = chess.move({ from, to, promotion: promotion || "q" });
    if (!mv) return false;

    const clean = stripCheck(mv.san);
    if (clean === stripCheck(ex.trapSan)) {
      playChessSound("wrong");
      const afterTrapFen = chess.fen();
      const refCoords = findMoveCoords(afterTrapFen, ex.refutationSan);
      setBoardFen(afterTrapFen);
      setLastMove({ from, to });
      setPlayedSan(mv.san);
      setOutcome("trapped");
      setFeedback({ square: to, type: "wrong" });
      setRefutationArrow(
        refCoords ? { from: refCoords.from, to: refCoords.to, color: "rgba(224, 90, 71, 0.92)" } : null,
      );
      setNudgeMsg(null);
      return true;
    }

    const soundList = ex.goodMoves.map(stripCheck);
    if (soundList.includes(clean)) {
      playChessSound("correct");
      setBoardFen(chess.fen());
      setLastMove({ from, to });
      setPlayedSan(mv.san);
      setOutcome("resisted");
      setFeedback({ square: to, type: "correct" });
      setRefutationArrow(null);
      setNudgeMsg(null);
      return true;
    }

    // Legal move that is neither the trap nor one of the listed main sound moves
    playSoundForMove(mv);
    setNudgeMsg(t.invOtherMovePrompt);
    return false;
  };

  const handleAnswerOption = (optIndex: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(optIndex);
    if (optIndex === ex.correctOptionIndex) {
      playChessSound("correct");
      recordPuzzleSolve(`gm-${ex.id}`);
    } else {
      playChessSound("wrong");
    }
  };

  const arrows = useMemo<BoardArrow[]>(() => (refutationArrow ? [refutationArrow] : []), [refutationArrow]);

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(380px,490px)_1fr] lg:gap-6 lg:px-6 lg:py-4 lg:overflow-hidden">
      {/* Left: Board */}
      <div className="px-3.5 sm:px-4 pt-3 lg:p-0 flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Badge tone="violet" className="font-mono-num shrink-0">
              {t.gmPositionCounter(idx + 1, INVISIBLE_MISTAKES.length)}
            </Badge>
            <span className="text-xs font-bold text-[#B2ADA6] truncate">
              {COLOR_LABELS[lang][ex.color]}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => loadIdx(idx - 1)}
              aria-label="Previous"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx)}
              aria-label={t.gmResetPosition}
              className="h-7 px-2 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[11px] font-bold text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => loadIdx(idx + 1)}
              aria-label="Next"
              className="h-7 w-7 rounded-lg bg-[#302E2B] border border-white/[0.08] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full max-w-[440px] mx-auto">
          <Board
            key={`${ex.id}-${tick}`}
            id={`inv-${ex.id}-${tick}`}
            fen={boardFen}
            orientation={ex.color === "w" ? "white" : "black"}
            arrows={arrows}
            highlights={highlights}
            lastMove={lastMove}
            feedback={feedback}
            onMove={outcome === "idle" ? handleBoardMove : undefined}
          />
        </div>
      </div>

      {/* Right: Trap Decision + 1-Question Positional Check */}
      <div className="px-3.5 sm:px-4 pt-3 pb-8 lg:p-0 lg:overflow-y-auto no-scrollbar space-y-3">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.07] p-4 space-y-3">
          <div className="space-y-1">
            <Badge tone={outcome === "trapped" ? "red" : outcome === "resisted" ? "green" : "orange"}>
              <AlertTriangle className="w-3 h-3" />
              {t.invStep1Tag}
            </Badge>
            <h2 className="text-base font-extrabold text-[#F3F1EC] pt-1">{ex.title[lang]}</h2>
            <p className="text-xs text-[#B2ADA6] leading-relaxed">{ex.prompt[lang]}</p>
          </div>

          {nudgeMsg && outcome === "idle" && (
            <div className="rounded-xl bg-[#F7B731]/14 border border-[#F7B731]/30 px-3 py-2 text-xs font-semibold text-[#FCD34D]">
              {nudgeMsg}
            </div>
          )}

          {outcome === "idle" && (
            <div className="flex items-center justify-end">
              <Button variant="secondary" onClick={() => setShowHint(true)}>
                <Lightbulb className="w-3.5 h-3.5 text-[#F7B731]" />
                <span>{t.hintBtn}</span>
              </Button>
            </div>
          )}

          {outcome === "trapped" && (
            <div className="rounded-xl bg-[#E05A47]/16 border border-[#E05A47]/35 px-3 py-2.5 space-y-1.5">
              <div className="text-xs font-extrabold text-[#F58273] flex items-center gap-1.5">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{t.invTrapSprungTitle(ex.trapSan, ex.refutationSan)}</span>
              </div>
              <p className="text-xs text-[#D1CCC4] leading-relaxed">{ex.trapWarning[lang]}</p>
              {selectedOpt === null && (
                <button
                  type="button"
                  onClick={() => loadIdx(idx)}
                  className="text-[11px] font-bold text-[#FCD34D] hover:underline flex items-center gap-1 pt-0.5"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>{t.invTrySoundMove}</span>
                </button>
              )}
            </div>
          )}

          {outcome === "resisted" && (
            <div className="rounded-xl bg-[#81B64C]/16 border border-[#81B64C]/35 px-3 py-2.5 text-xs font-bold text-[#A3D96C] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.invResistedTitle(playedSan || ex.goodMoves[0])}</span>
            </div>
          )}

          {/* Quick 1-Question Positional Check */}
          <AnimatePresence>
            {outcome !== "idle" && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-2.5 pt-2 border-t border-white/[0.06]"
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#C4B5FD]">
                  {t.invCheckQuestionTitle}
                </div>
                <p className="text-xs font-bold text-[#F3F1EC] leading-relaxed">{ex.question[lang]}</p>

                <div className="space-y-2">
                  {ex.options[lang].map((optText, i) => {
                    const answered = selectedOpt !== null;
                    const isCorrect = i === ex.correctOptionIndex;
                    const isPicked = i === selectedOpt;
                    const style = !answered
                      ? "bg-[#262421] border-white/[0.08] hover:border-[#A78BFA]/60 text-[#F3F1EC]"
                      : isCorrect
                        ? "bg-[#81B64C]/18 border-[#81B64C]/50 text-[#A3D96C]"
                        : isPicked
                          ? "bg-[#E05A47]/18 border-[#E05A47]/50 text-[#F58273]"
                          : "bg-[#262421]/60 border-white/[0.05] text-[#858079]";
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={answered}
                        onClick={() => handleAnswerOption(i)}
                        className={`w-full text-left rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all flex items-start gap-2 ${style}`}
                      >
                        <span className="font-mono-num font-extrabold shrink-0">
                          {String.fromCharCode(65 + i)}.
                        </span>
                        <span className="leading-relaxed">{optText}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedOpt !== null && (
                  <div className="space-y-3 pt-1">
                    <div
                      className={`text-xs font-bold ${
                        selectedOpt === ex.correctOptionIndex ? "text-[#A3D96C]" : "text-[#FCD34D]"
                      }`}
                    >
                      {selectedOpt === ex.correctOptionIndex ? t.invCheckCorrect : t.invCheckWrong}
                    </div>
                    <p className="text-xs text-[#D1CCC4] leading-relaxed">{ex.explanation[lang]}</p>
                    <div className="flex items-center gap-2 pt-1">
                      <Button variant="primary" className="flex-1" onClick={() => loadIdx(idx + 1)}>
                        <span>{t.gmNextPosition}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                      <Button variant="secondary" onClick={() => loadIdx(idx)}>
                        <RotateCcw className="w-4 h-4" />
                        <span>{t.gmResetPosition}</span>
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN GM THINKING TRAINING ROOM
// ============================================================================
export default function GmThinkingTab() {
  const { lang } = useStore();
  const t = COPY[lang];
  const [mode, setMode] = useState<GmDrillMode>("kotov");

  const modes: {
    id: GmDrillMode;
    label: string;
    sub: string;
    Icon: typeof Brain;
    activeAccent: string;
  }[] = [
    {
      id: "kotov",
      label: t.gmModes.kotov,
      sub: t.gmModes.kotovSub,
      Icon: Target,
      activeAccent: "text-[#F7B731]",
    },
    {
      id: "prophylaxis",
      label: t.gmModes.prophylaxis,
      sub: t.gmModes.prophylaxisSub,
      Icon: ShieldAlert,
      activeAccent: "text-[#F58273]",
    },
    {
      id: "selfplay",
      label: t.gmModes.selfplay,
      sub: t.gmModes.selfplaySub,
      Icon: Brain,
      activeAccent: "text-[#58B4EE]",
    },
    {
      id: "invisible",
      label: t.gmModes.invisible,
      sub: t.gmModes.invisibleSub,
      Icon: AlertTriangle,
      activeAccent: "text-[#A78BFA]",
    },
  ];

  const handleSelectMode = (next: GmDrillMode) => {
    if (next === mode) return;
    getEngine().stopActive();
    setMode(next);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:overflow-hidden">
      {/* Clean 4-Mode Selector Bar */}
      <div className="shrink-0 z-20 px-3.5 sm:px-4 lg:px-6 py-2.5 border-b border-white/[0.06] bg-[#302E2B]/95 backdrop-blur-xs">
        <div
          role="tablist"
          aria-label="GM Thinking drills"
          className="grid grid-cols-4 gap-1.5 max-w-2xl mx-auto lg:mx-0"
        >
          {modes.map((m) => {
            const active = mode === m.id;
            const Icon = m.Icon;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectMode(m.id)}
                className={`rounded-xl px-2 py-2 text-center sm:text-left flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 transition-all border ${
                  active
                    ? "bg-[#3B3834] text-[#F3F1EC] border-[#A78BFA]/45 shadow-xs"
                    : "bg-[#262421] text-[#9E9992] border-white/[0.06] hover:text-[#F3F1EC]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? m.activeAccent : ""}`} />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] sm:text-xs font-extrabold truncate">{m.label}</div>
                  <div className="hidden sm:block text-[10px] text-[#9E9992] truncate">{m.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Drill Workspace */}
      {mode === "kotov" && <KotovDrill />}
      {mode === "prophylaxis" && <ProphylaxisDrill />}
      {mode === "selfplay" && <MagnusSelfPlayDrill />}
      {mode === "invisible" && <InvisibleMistakesDrill />}
    </div>
  );
}
