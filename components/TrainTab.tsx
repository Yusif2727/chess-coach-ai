"use client";
import { Chess } from "chess.js";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  Flame,
  Puzzle as PuzzleIcon,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLocalizedPuzzleNotes, uciToMove } from "@/lib/analyzer";
import { requestCoach } from "@/lib/coachClient";
import { colorLabel } from "@/lib/format";
import { COPY, getThemeLabel } from "@/lib/i18n";
import { playChessSound } from "@/lib/sound";
import type { Puzzle } from "@/lib/types";
import Board, { type BoardFeedback } from "./Board";
import PlayBotPanel from "./PlayBotPanel";
import { useStore } from "./store";
import { Badge, Button, Card, CoachAvatar, ColorDot, Skeleton, Spinner, renderFormattedInline } from "./ui";

type TrainMode = "puzzles" | "bot";
type Filter = "all" | "rushed" | "blunder" | "new";

export default function TrainTab({ goAnalyze }: { goAnalyze: () => void }) {
  const { lang, puzzles, updatePuzzle, removePuzzle } = useStore();
  const t = COPY[lang];

  const [mode, setMode] = useState<TrainMode>("puzzles");
  const [filter, setFilter] = useState<Filter>("all");
  const [activeId, setActiveId] = useState<string | null>(null);

  const list = useMemo(() => {
    return puzzles.filter((p) =>
      filter === "rushed"
        ? p.rushed
        : filter === "blunder"
          ? p.loss >= 300
          : filter === "new"
            ? p.status !== "solved"
            : true,
    );
  }, [puzzles, filter]);

  useEffect(() => {
    if (!activeId && list[0]) {
      setActiveId(list[0].id);
    } else if (activeId && !puzzles.some((p) => p.id === activeId)) {
      setActiveId(list[0]?.id ?? null);
    }
  }, [puzzles, list, activeId]);

  const active = puzzles.find((p) => p.id === activeId) ?? list[0];
  const solved = puzzles.filter((p) => p.status === "solved").length;

  const nextPuzzle = () => {
    if (!list.length) {
      setActiveId(null);
      return;
    }
    const idx = list.findIndex((p) => p.id === active?.id);
    const nxt = idx >= 0 ? list[(idx + 1) % list.length] : list[0];
    setActiveId(nxt?.id ?? null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sticky Top Switcher: Puzzles | Play Bot */}
      <div className="sticky top-0 z-20 shrink-0 px-3 lg:px-6 py-2 border-b border-white/[0.06] bg-[#302E2B]/90 backdrop-blur-xs space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 max-w-xs p-1 rounded-xl bg-[#262421] border border-white/[0.06] grid grid-cols-2">
            {(
              [
                { id: "puzzles", label: t.trainPuzzles, Icon: PuzzleIcon, color: "text-[#F7B731]" },
                { id: "bot", label: t.trainPlayBot, Icon: Bot, color: "text-[#81B64C]" },
              ] as const
            ).map((item) => {
              const isSelected = mode === item.id;
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    isSelected
                      ? "bg-[#3B3834] text-[#F3F1EC] border-b-2 border-[#22201E] shadow-xs"
                      : "text-[#9E9992] hover:text-[#F3F1EC]"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? item.color : ""}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {mode === "puzzles" && puzzles.length > 0 && (
            <div className="flex items-center gap-1 text-xs font-extrabold font-mono-num shrink-0 bg-[#262421] border border-white/[0.06] rounded-xl px-2.5 py-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#81B64C]" />
              <span className="text-[#A3D96C]">{solved}</span>
              <span className="text-[#858079]">/ {puzzles.length}</span>
            </div>
          )}
        </div>

        {/* Clean Horizontally Scrollable Filter Pill Row (Never clips or truncates!) */}
        {mode === "puzzles" && puzzles.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                ["all", t.filterAll],
                ["new", t.filterNew],
                ["rushed", t.filterRushed],
                ["blunder", t.filterBlunders],
              ] as [Filter, string][]
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setFilter(k);
                  setActiveId(null);
                }}
                className={`h-7 shrink-0 whitespace-nowrap rounded-xl px-3 text-xs font-bold flex items-center gap-1 transition-all ${
                  filter === k
                    ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33]"
                    : "bg-[#262421] text-[#B2ADA6] border border-white/[0.06] hover:text-[#F3F1EC]"
                }`}
              >
                {k === "rushed" && <Flame className="w-3 h-3 text-[#F7B731] fill-current shrink-0" />}
                {k === "blunder" && <AlertTriangle className="w-3 h-3 text-[#E05A47] shrink-0" />}
                <span>{l}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 lg:px-6 py-3 pb-6 no-scrollbar">
        {mode === "bot" ? (
          <PlayBotPanel goAnalyze={goAnalyze} />
        ) : !puzzles.length ? (
          <div className="h-full flex items-center justify-center p-2">
            <div className="w-full max-w-sm rounded-3xl bg-[#302E2B] border border-white/[0.06] p-6 text-center shadow-lg">
              <div className="h-14 w-14 rounded-2xl bg-[#F7B731]/20 border border-[#F7B731]/35 text-[#F7B731] flex items-center justify-center mx-auto mb-3.5">
                <Flame className="w-7 h-7 fill-current" />
              </div>
              <h2 className="text-base font-extrabold text-[#F3F1EC]">{t.emptyPuzzlesTitle}</h2>
              <p className="text-xs text-[#B2ADA6] mt-1.5 mb-5 leading-relaxed">{t.emptyPuzzlesDesc}</p>
              <div className="space-y-2">
                <Button className="w-full" onClick={goAnalyze}>
                  {t.startTrainingBtn}
                </Button>
                <Button variant="secondary" className="w-full" onClick={() => setMode("bot")}>
                  <Bot className="w-4 h-4 text-[#81B64C]" />
                  <span>{t.trainPlayBot}</span>
                </Button>
              </div>
            </div>
          </div>
        ) : active ? (
          <PuzzleView
            key={active.id}
            puzzle={active}
            onUpdate={(patch) => updatePuzzle(active.id, patch)}
            onNext={nextPuzzle}
            onRemove={() => removePuzzle(active.id)}
            index={Math.max(1, list.findIndex((p) => p.id === active.id) + 1)}
            total={Math.max(1, list.length)}
          />
        ) : (
          <div className="p-4 max-w-md mx-auto">
            <Card>
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#81B64C]" />
                <div>
                  <p className="text-sm font-bold text-[#F3F1EC]">{t.allSolvedTitle}</p>
                  <p className="text-xs text-[#B2ADA6] mt-1">{t.allSolvedDesc}</p>
                </div>
                <div className="flex gap-2 w-full pt-1">
                  <Button variant="secondary" className="flex-1" onClick={() => setFilter("all")}>
                    {t.viewAll}
                  </Button>
                  <Button className="flex-1" onClick={goAnalyze}>
                    {t.analyzeNewGame}
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function PuzzleView({
  puzzle,
  onUpdate,
  onNext,
  onRemove,
  index,
  total,
}: {
  puzzle: Puzzle;
  onUpdate: (p: Partial<Puzzle>) => void;
  onNext: () => void;
  onRemove: () => void;
  index: number;
  total: number;
}) {
  const { lang, coachProfile } = useStore();
  const t = COPY[lang];
  const coachDisplayName = coachProfile.name.trim() || t.defaultCoachName;

  const [fen, setFen] = useState(puzzle.fen);
  const [state, setState] = useState<"playing" | "solved" | "revealed">("playing");
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: "error" | "good_alt" } | null>(null);
  const [wrongs, setWrongs] = useState(0);
  const [loadingEx, setLoadingEx] = useState(false);
  const [exError, setExError] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const revertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveTokenRef = useRef(0);
  const bestEvalCacheRef = useRef<{ cpPlayer: number; matePlayer?: number } | null>(null);

  useEffect(() => {
    return () => {
      moveTokenRef.current++;
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    };
  }, []);

  const best = useMemo(() => uciToMove(puzzle.fen, puzzle.bestUci), [puzzle.fen, puzzle.bestUci]);
  const reveal = state !== "playing";

  useEffect(() => {
    if (!reveal || puzzle.explanation || loadingEx) return;
    setLoadingEx(true);
    requestCoach({
      lang,
      userColor: puzzle.color,
      moments: [
        {
          id: puzzle.id,
          moveNumber: puzzle.moveNumber,
          color: puzzle.color,
          fen: puzzle.fen,
          playedMove: puzzle.playedSan,
          bestMove: puzzle.bestSan,
          evalBefore: puzzle.evalBefore,
          evalAfter: puzzle.evalAfter,
          evalDrop: puzzle.loss,
          timeSpentSec: puzzle.timeSpent,
          clockRemainingSec: puzzle.clockAfter,
          phase: puzzle.phase,
          rushed: puzzle.rushed,
        },
      ],
    })
      .then((r) => {
        const ex = r.moments[0];
        if (ex) onUpdate({ explanation: ex });
      })
      .catch(() => setExError(true))
      .finally(() => setLoadingEx(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);

  const acceptSolution = useCallback(
    (nextFen: string, from: string, to: string, moveSan?: string) => {
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
      setChecking(false);
      setFen(nextFen);
      setLastMove({ from, to });
      setFeedback({ square: to, type: "correct" });
      setState("solved");
      setMsg(
        moveSan && moveSan !== puzzle.bestSan
          ? { text: t.solvedAltMate(moveSan, puzzle.bestSan), tone: "good_alt" }
          : null,
      );
      playChessSound("correct");
      onUpdate({ status: puzzle.status === "failed" ? "failed" : "solved", attempts: puzzle.attempts + 1 });
    },
    [onUpdate, puzzle.attempts, puzzle.bestSan, puzzle.status, t],
  );

  const praiseAlternativeMove = useCallback(
    (nextFen: string, from: string, to: string, moveSan: string, cpPlayer: number, isMate?: boolean) => {
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
      setChecking(false);
      setFen(nextFen);
      setLastMove({ from, to });
      setFeedback({ square: to, type: "good_alt" });
      setMsg({
        text: isMate ? t.goodAltMate(moveSan) : t.goodAltWin(moveSan, `+${(cpPlayer / 100).toFixed(1)}`),
        tone: "good_alt",
      });
      playChessSound("move");
      revertTimerRef.current = setTimeout(() => {
        setFen(puzzle.fen);
        setLastMove(null);
        setFeedback(null);
      }, 750);
    },
    [puzzle.fen, t],
  );

  const markWrongAttempt = useCallback(
    (nextFen: string, from: string, to: string, moveSan: string) => {
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
      setChecking(false);
      playChessSound("wrong");
      setFen(nextFen);
      setLastMove({ from, to });
      setFeedback({ square: to, type: "wrong" });

      const nextWrongs = wrongs + 1;
      setWrongs(nextWrongs);
      onUpdate({ attempts: puzzle.attempts + 1 });

      if (moveSan === puzzle.playedSan) {
        setMsg({ text: t.wrongPlayedBlunder(moveSan), tone: "error" });
      } else {
        setMsg({ text: t.wrongGeneric(moveSan, nextWrongs >= 3), tone: "error" });
      }

      revertTimerRef.current = setTimeout(() => {
        setFen(puzzle.fen);
        setLastMove(null);
        setFeedback(null);
        if (nextWrongs >= 3) {
          setState("revealed");
          onUpdate({ status: "failed", attempts: puzzle.attempts + 1 });
        }
      }, 400);
    },
    [onUpdate, puzzle.attempts, puzzle.fen, puzzle.playedSan, t, wrongs],
  );

  const judgePostMoveScore = useCallback(
    (
      nextFen: string,
      from: string,
      to: string,
      moveSan: string,
      userEval: { cpPlayer: number; matePlayer?: number },
      bestEval: { cpPlayer: number; matePlayer?: number },
    ) => {
      const userHasMate = userEval.matePlayer != null && userEval.matePlayer >= 0;
      const bestHasMate = bestEval.matePlayer != null && bestEval.matePlayer >= 0;

      if (userHasMate) {
        if (!bestHasMate || userEval.matePlayer! <= bestEval.matePlayer!) {
          acceptSolution(nextFen, from, to, moveSan);
        } else {
          praiseAlternativeMove(nextFen, from, to, moveSan, userEval.cpPlayer, true);
        }
        return;
      }

      if (bestHasMate) {
        markWrongAttempt(nextFen, from, to, moveSan);
        return;
      }

      const dropCp = bestEval.cpPlayer - userEval.cpPlayer;
      if (dropCp > 150) {
        markWrongAttempt(nextFen, from, to, moveSan);
        return;
      }
      if (dropCp <= 120 && userEval.cpPlayer >= 200) {
        praiseAlternativeMove(nextFen, from, to, moveSan, userEval.cpPlayer, false);
        return;
      }

      markWrongAttempt(nextFen, from, to, moveSan);
    },
    [acceptSolution, markWrongAttempt, praiseAlternativeMove],
  );

  const onMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (state !== "playing" || checking) return false;
      const c = new Chess(puzzle.fen);
      if (c.turn() !== puzzle.color) return false;
      let m;
      try {
        m = c.move({ from, to, promotion });
      } catch {
        return false;
      }

      const candidateFen = c.fen();

      if ((best && m.san === best.san) || m.san === puzzle.bestSan || c.isCheckmate()) {
        acceptSolution(candidateFen, from, to, m.san);
        return true;
      }

      if (m.san === puzzle.playedSan) {
        markWrongAttempt(candidateFen, from, to, m.san);
        return true;
      }

      const alt = puzzle.altMoves?.find((a) => a.san === m.san || a.uci === `${from}${to}${promotion ?? ""}`);
      if (alt && puzzle.bestCpMover !== undefined) {
        judgePostMoveScore(
          candidateFen,
          from,
          to,
          m.san,
          { cpPlayer: alt.cpMover, matePlayer: alt.mateMover },
          { cpPlayer: puzzle.bestCpMover, matePlayer: puzzle.bestMateMover },
        );
        return true;
      }

      const token = ++moveTokenRef.current;
      setChecking(true);
      setFen(candidateFen);
      setLastMove({ from, to });
      setMsg(null);

      (async () => {
        try {
          const { evaluateAfterPlayerMove } = await import("@/lib/engine");
          const userEval = await evaluateAfterPlayerMove(candidateFen, puzzle.color, 12);
          if (token !== moveTokenRef.current) return;

          let bestEval: { cpPlayer: number; matePlayer?: number };
          if (puzzle.bestCpMover !== undefined) {
            bestEval = { cpPlayer: puzzle.bestCpMover, matePlayer: puzzle.bestMateMover };
          } else if (bestEvalCacheRef.current) {
            bestEval = bestEvalCacheRef.current;
          } else {
            const cBest = new Chess(puzzle.fen);
            if (best) {
              cBest.move({ from: best.from, to: best.to, promotion: best.promotion });
              bestEval = await evaluateAfterPlayerMove(cBest.fen(), puzzle.color, 12);
              bestEvalCacheRef.current = bestEval;
            } else {
              const sign = puzzle.color === "w" ? 1 : -1;
              bestEval = { cpPlayer: sign * puzzle.evalBefore };
            }
          }

          if (token !== moveTokenRef.current) return;
          judgePostMoveScore(candidateFen, from, to, m.san, userEval, bestEval);
        } catch {
          if (token !== moveTokenRef.current) return;
          markWrongAttempt(candidateFen, from, to, m.san);
        }
      })();

      return true;
    },
    [
      acceptSolution,
      best,
      checking,
      judgePostMoveScore,
      markWrongAttempt,
      puzzle.altMoves,
      puzzle.bestCpMover,
      puzzle.bestMateMover,
      puzzle.bestSan,
      puzzle.color,
      puzzle.evalBefore,
      puzzle.fen,
      puzzle.playedSan,
      state,
    ],
  );

  const giveUp = () => {
    moveTokenRef.current++;
    if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    setChecking(false);
    setFen(puzzle.fen);
    setFeedback(null);
    setState("revealed");
    onUpdate({ status: "failed" });
  };

  const retry = () => {
    moveTokenRef.current++;
    if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    setChecking(false);
    setFen(puzzle.fen);
    setLastMove(null);
    setFeedback(null);
    setState("playing");
    setWrongs(0);
    setMsg(null);
  };

  const arrows = useMemo(
    () =>
      state === "revealed" && best ? [{ from: best.from, to: best.to, color: "rgba(129, 182, 76, 0.88)" }] : [],
    [state, best],
  );

  const themeTag = getThemeLabel(puzzle.theme, lang);
  const localizedNotes = useMemo(() => getLocalizedPuzzleNotes(puzzle, lang), [puzzle, lang]);

  return (
    <div className="space-y-2.5 lg:grid lg:grid-cols-[minmax(420px,500px)_1fr] lg:gap-6 lg:space-y-0 lg:items-start">
      {/* LEFT: Single-Line Clean Header + Properly Sized Board */}
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ColorDot color={puzzle.color} />
            <span className="text-xs font-extrabold text-[#F3F1EC] whitespace-nowrap flex items-center gap-1.5">
              <span>
                {t.toMove(colorLabel(puzzle.color, lang))} ·{" "}
                <span className="font-mono-num text-[#B2ADA6]">
                  {index}/{total}
                </span>
              </span>
              {puzzle.status === "solved" && <CheckCircle2 className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />}
            </span>
          </div>
          <Badge tone="sky" className="shrink-0 whitespace-nowrap">
            <Target className="w-3 h-3 text-[#58B4EE]" />
            <span>{themeTag}</span>
          </Badge>
        </div>

        <div className="w-full max-w-[min(100%,46dvh)] lg:max-w-[min(460px,calc(100dvh-14.5rem))] mx-auto">
          <Board
            fen={fen}
            orientation={puzzle.color === "w" ? "white" : "black"}
            onMove={state === "playing" && !feedback && !checking ? onMove : undefined}
            arrows={arrows}
            lastMove={lastMove}
            feedback={feedback}
            id={`pz-${puzzle.id}`}
          />
        </div>
      </div>

      {/* RIGHT: Status Messages, Actions & Tactical Explanation */}
      <div className="space-y-2.5">
        {checking && (
          <div className="rounded-2xl bg-[#302E2B] border border-white/[0.08] px-3 py-2 text-xs font-bold text-[#D1CCC4] flex items-center justify-center gap-2">
            <Spinner className="text-[#81B64C]" />
            <span>{t.checkingMove}</span>
          </div>
        )}
        {msg && !checking && (
          <div
            className={`rounded-2xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-2 ${
              msg.tone === "good_alt"
                ? "bg-[#F7B731]/18 border border-[#F7B731]/35 text-[#FCD34D]"
                : "bg-[#E05A47]/18 border border-[#E05A47]/30 text-[#F58273]"
            }`}
          >
            {msg.tone === "good_alt" ? (
              <Sparkles className="w-4 h-4 shrink-0 text-[#F7B731]" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}
        {state === "solved" && (
          <div className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/40 px-3 py-2 text-xs text-[#A3D96C] font-extrabold flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
            <span>{t.solvedMsg(puzzle.bestSan)}</span>
          </div>
        )}
        {state === "revealed" && (
          <div className="rounded-2xl bg-[#F7B731]/18 border border-[#F7B731]/30 px-3 py-2 text-xs text-[#FCD34D] font-extrabold text-center">
            {t.revealedMsg(puzzle.bestSan, puzzle.playedSan)}
          </div>
        )}

        {state === "playing" ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={giveUp} disabled={checking}>
              <Eye className="w-4 h-4 text-[#58B4EE]" />
              <span>{t.showAnswer}</span>
            </Button>
            <Button variant="ghost" onClick={onNext} disabled={checking}>
              <span>{t.skip}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <Button variant="secondary" onClick={retry}>
                <RotateCcw className="w-4 h-4" />
                <span>{t.retry}</span>
              </Button>
              <Button variant="danger" onClick={onRemove}>
                <Trash2 className="w-4 h-4" />
                <span>{t.deleteBtn}</span>
              </Button>
              <Button onClick={onNext}>
                <span>{t.nextBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>

            {/* Concise 1-2 Sentence Tactical Explanation */}
            <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3.5 flex items-start gap-2.5">
              <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="md" online />
              <div className="flex-1 min-w-0 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#A3D96C]">
                    {coachProfile.name.trim() ? coachProfile.name.trim() : t.tacticalIdea} · {themeTag}
                  </span>
                  {puzzle.pvSan && puzzle.pvSan.length > 1 && (
                    <span className="text-[10px] font-mono-num font-bold text-[#9E9992] bg-[#262421] px-2 py-0.5 rounded-md">
                      {puzzle.pvSan.slice(0, 3).join(" → ")}
                    </span>
                  )}
                </div>

                {loadingEx && !localizedNotes ? (
                  <div className="space-y-2">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3.5 w-full" />
                  </div>
                ) : exError && !localizedNotes ? (
                  <p className="text-xs text-[#B2ADA6]">{t.explanationLoadFailed}</p>
                ) : (
                  <div className="text-xs space-y-1.5 text-[#F3F1EC] leading-relaxed">
                    <p>
                      <span className="text-[#F58273] font-bold">{t.whyBadPrefix(puzzle.playedSan)}</span>
                      {renderFormattedInline(localizedNotes.whyBad)}
                    </p>
                    <p>
                      <span className="text-[#A3D96C] font-bold">{t.whyBestPrefix(puzzle.bestSan)}</span>
                      {renderFormattedInline(localizedNotes.whyBest)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
