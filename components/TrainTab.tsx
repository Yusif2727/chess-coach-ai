"use client";
import { Chess } from "chess.js";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  Flame,
  Lightbulb,
  Puzzle as PuzzleIcon,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getLocalizedPuzzleNotes, uciToMove } from "@/lib/analyzer";
import { requestCoach } from "@/lib/coachClient";
import { colorLabel } from "@/lib/format";
import { COPY, getThemeLabel } from "@/lib/i18n";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import { TACTICS_PACK, type TacticsCategory, type TacticsPuzzle } from "@/lib/tacticsPack";
import type { Puzzle } from "@/lib/types";
import Board, { type BoardFeedback } from "./Board";
import PlayBotPanel from "./PlayBotPanel";
import { useStore } from "./store";
import {
  Badge,
  Button,
  Card,
  CoachAvatar,
  ColorDot,
  ConfettiBurst,
  Skeleton,
  Spinner,
  renderFormattedInline,
} from "./ui";

type TrainMode = "puzzles" | "bot";
type UnifiedCategory = "all" | TacticsCategory | "mine";

export default function TrainTab({ goAnalyze }: { goAnalyze: () => void }) {
  const { lang, puzzles, updatePuzzle, removePuzzle, puzzleProgress } = useStore();
  const t = COPY[lang];

  const [mode, setMode] = useState<TrainMode>("puzzles");
  const [category, setCategory] = useState<UnifiedCategory>("all");
  const [activePackId, setActivePackId] = useState<string>(TACTICS_PACK[0].id);
  const [activeMineId, setActiveMineId] = useState<string | null>(null);
  const [instanceTick, setInstanceTick] = useState(0);

  const packList = useMemo(() => {
    if (category === "mine") return [];
    return category === "all" ? TACTICS_PACK : TACTICS_PACK.filter((p) => p.category === category);
  }, [category]);

  useEffect(() => {
    if (category === "mine") return;
    if (!packList.some((p) => p.id === activePackId)) {
      const firstUnsolved = packList.find((p) => !puzzleProgress.solvedPackIds.includes(p.id));
      setActivePackId((firstUnsolved ?? packList[0])?.id ?? TACTICS_PACK[0].id);
    }
  }, [category, packList, activePackId, puzzleProgress.solvedPackIds]);

  useEffect(() => {
    if (!activeMineId && puzzles[0]) {
      setActiveMineId(puzzles[0].id);
    } else if (activeMineId && !puzzles.some((p) => p.id === activeMineId)) {
      setActiveMineId(puzzles[0]?.id ?? null);
    }
  }, [puzzles, activeMineId]);

  // Cancel any active Stockfish search when switching tabs/modes so mobile never freezes
  const stopEngineSafely = useCallback(() => {
    import("@/lib/engine")
      .then((m) => m.getEngine().stopActive())
      .catch(() => {});
  }, []);

  const activePack = packList.find((p) => p.id === activePackId) ?? packList[0];
  const activeMine = puzzles.find((p) => p.id === activeMineId) ?? puzzles[0];

  const nextPackPuzzle = useCallback(() => {
    if (!packList.length) return;
    const idx = packList.findIndex((p) => p.id === activePack?.id);
    setInstanceTick((n) => n + 1);
    for (let offset = 1; offset <= packList.length; offset++) {
      const candidate = packList[(Math.max(0, idx) + offset) % packList.length];
      if (!puzzleProgress.solvedPackIds.includes(candidate.id)) {
        setActivePackId(candidate.id);
        return;
      }
    }
    setActivePackId(packList[(Math.max(0, idx) + 1) % packList.length].id);
  }, [packList, activePack?.id, puzzleProgress.solvedPackIds]);

  const nextMinePuzzle = useCallback(() => {
    stopEngineSafely();
    setInstanceTick((n) => n + 1);
    if (!puzzles.length) {
      setActiveMineId(null);
      return;
    }
    const idx = puzzles.findIndex((p) => p.id === activeMine?.id);
    const nxt = idx >= 0 ? puzzles[(idx + 1) % puzzles.length] : puzzles[0];
    setActiveMineId(nxt?.id ?? null);
  }, [puzzles, activeMine?.id, stopEngineSafely]);

  const packSolvedCount = puzzleProgress.solvedPackIds.filter((id) =>
    TACTICS_PACK.some((p) => p.id === id),
  ).length;

  const categoryPills: { id: UnifiedCategory; label: string; count: number }[] = [
    { id: "all", label: t.catAll, count: TACTICS_PACK.length },
    { id: "mate", label: t.catMate, count: TACTICS_PACK.filter((p) => p.category === "mate").length },
    {
      id: "forks_pins",
      label: t.catForksPins,
      count: TACTICS_PACK.filter((p) => p.category === "forks_pins").length,
    },
    {
      id: "sacrifices",
      label: t.catSacrifices,
      count: TACTICS_PACK.filter((p) => p.category === "sacrifices").length,
    },
    { id: "endgame", label: t.catEndgames, count: TACTICS_PACK.filter((p) => p.category === "endgame").length },
    { id: "mine", label: t.puzzleSourceMine, count: puzzles.length },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:overflow-hidden">
      {/* Clean Top Bar: Puzzles | Play Bot + Streak/XP + Single Category Pill Row */}
      <div className="shrink-0 z-20 px-4 lg:px-6 py-2.5 border-b border-white/[0.06] bg-[#302E2B]/95 backdrop-blur-xs space-y-2.5">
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
                  onClick={() => {
                    if (item.id !== mode) stopEngineSafely();
                    setMode(item.id);
                  }}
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

          {mode === "puzzles" && (
            <div className="flex items-center gap-1.5 shrink-0">
              <motion.div
                key={puzzleProgress.streak}
                initial={{ scale: 0.85 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 460, damping: 18 }}
                className={`h-8 rounded-xl px-2.5 border text-xs font-extrabold font-mono-num flex items-center gap-1 ${
                  puzzleProgress.streak > 0
                    ? "bg-[#F7B731]/18 border-[#F7B731]/35 text-[#FCD34D]"
                    : "bg-[#262421] border-white/[0.06] text-[#9E9992]"
                }`}
              >
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${
                    puzzleProgress.streak > 0 ? "text-[#F7B731] fill-current" : "text-[#858079]"
                  }`}
                />
                <span>{t.streakLabel(puzzleProgress.streak)}</span>
              </motion.div>

              <div className="hidden sm:flex h-8 rounded-xl px-2.5 bg-[#262421] border border-white/[0.06] text-xs font-extrabold font-mono-num items-center gap-1 text-[#A3D96C]">
                <Zap className="w-3.5 h-3.5 text-[#81B64C] fill-current shrink-0" />
                <span>{puzzleProgress.xp} XP</span>
              </div>
            </div>
          )}
        </div>

        {/* Clean Single Horizontally Scrollable Category Pill Row */}
        {mode === "puzzles" && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categoryPills.map((pill) => {
                const active = category === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      if (category === "mine" && pill.id !== "mine") stopEngineSafely();
                      setCategory(pill.id);
                    }}
                    className={`h-7 shrink-0 whitespace-nowrap rounded-xl px-3 text-xs font-bold flex items-center gap-1.5 transition-all ${
                      active
                        ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33]"
                        : "bg-[#262421] text-[#B2ADA6] border border-white/[0.06] hover:text-[#F3F1EC]"
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`font-mono-num text-[10px] px-1 rounded ${
                        active ? "bg-black/20 text-white" : "bg-white/[0.06] text-[#9E9992]"
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {category !== "mine" && (
              <span className="hidden md:inline-block text-[11px] font-mono-num font-bold text-[#9E9992] shrink-0">
                {t.packProgress(packSolvedCount, TACTICS_PACK.length)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 lg:overflow-y-auto px-4 lg:px-6 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] lg:pb-6 no-scrollbar">
        {mode === "bot" ? (
          <PlayBotPanel goAnalyze={goAnalyze} />
        ) : category !== "mine" && activePack ? (
          <ClassicPuzzleView
            key={`${activePack.id}-${instanceTick}`}
            puzzle={activePack}
            isAlreadySolved={puzzleProgress.solvedPackIds.includes(activePack.id)}
            index={Math.max(1, packList.findIndex((p) => p.id === activePack.id) + 1)}
            total={packList.length}
            onNext={nextPackPuzzle}
          />
        ) : !puzzles.length ? (
          <div className="h-full flex items-center justify-center py-8">
            <div className="w-full max-w-sm rounded-3xl bg-[#302E2B] border border-white/[0.06] p-6 text-center shadow-lg">
              <div className="h-14 w-14 rounded-2xl bg-[#F7B731]/20 border border-[#F7B731]/35 text-[#F7B731] flex items-center justify-center mx-auto mb-3.5">
                <Target className="w-7 h-7" />
              </div>
              <h2 className="text-base font-extrabold text-[#F3F1EC]">{t.emptyPuzzlesTitle}</h2>
              <p className="text-xs text-[#B2ADA6] mt-1.5 mb-5 leading-relaxed">{t.emptyPuzzlesDesc}</p>
              <div className="space-y-2">
                <Button className="w-full" onClick={() => setCategory("all")}>
                  <span>
                    {t.catAll} ({TACTICS_PACK.length})
                  </span>
                </Button>
                <Button variant="secondary" className="w-full" onClick={goAnalyze}>
                  {t.startTrainingBtn}
                </Button>
              </div>
            </div>
          </div>
        ) : activeMine ? (
          <MyMistakePuzzleView
            key={`${activeMine.id}-${instanceTick}`}
            puzzle={activeMine}
            onUpdate={(patch) => updatePuzzle(activeMine.id, patch)}
            onNext={nextMinePuzzle}
            onRemove={() => {
              stopEngineSafely();
              removePuzzle(activeMine.id);
            }}
            index={Math.max(1, puzzles.findIndex((p) => p.id === activeMine.id) + 1)}
            total={Math.max(1, puzzles.length)}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ==================================================================
   Zero-Lag 64 Classic Puzzle View (100% Instant chess.js Validation + 2-Step Smart Hint)
   ================================================================== */

function ClassicPuzzleView({
  puzzle,
  isAlreadySolved,
  index,
  total,
  onNext,
}: {
  puzzle: TacticsPuzzle;
  isAlreadySolved: boolean;
  index: number;
  total: number;
  onNext: () => void;
}) {
  const { lang, coachProfile, recordPuzzleSolve, resetPuzzleStreak } = useStore();
  const t = COPY[lang];
  const coachDisplayName = coachProfile.name.trim() || t.defaultCoachName;

  const [fen, setFen] = useState(puzzle.fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [state, setState] = useState<"playing" | "opp_reply" | "solved" | "revealed">("playing");
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0); // 1 = highlight piece, 2 = show target arrow
  const [wrongs, setWrongs] = useState(0);
  const [msg, setMsg] = useState<{ text: string; tone: "error" | "keep_going" | "hint" } | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const expectedMove = useMemo(() => {
    const san = puzzle.line[stepIdx];
    if (!san) return null;
    try {
      const c = new Chess(fen);
      const m = c.move(san);
      return { from: m.from, to: m.to, san: m.san, promotion: m.promotion };
    } catch {
      return null;
    }
  }, [fen, puzzle.line, stepIdx]);

  const diffBadge =
    puzzle.difficulty === 1
      ? { label: t.diffEasy, tone: "green" as const }
      : puzzle.difficulty === 2
        ? { label: t.diffMedium, tone: "yellow" as const }
        : { label: t.diffSharp, tone: "red" as const };

  const catLabel =
    puzzle.category === "mate"
      ? t.catMate
      : puzzle.category === "forks_pins"
        ? t.catForksPins
        : puzzle.category === "sacrifices"
          ? t.catSacrifices
          : t.catEndgames;

  const onMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (state !== "playing") return false;
      const baseFen = fen;
      const c = new Chess(baseFen);
      if (c.turn() !== puzzle.color) return false;
      let m;
      try {
        m = c.move({ from, to, promotion });
      } catch {
        return false;
      }

      const expectedSan = puzzle.line[stepIdx];
      const matchesExpected =
        m.san === expectedSan ||
        (expectedMove && m.from === expectedMove.from && m.to === expectedMove.to) ||
        (stepIdx === puzzle.line.length - 1 && c.isCheckmate());

      if (matchesExpected) {
        const afterPlayerFen = c.fen();
        setFen(afterPlayerFen);
        setLastMove({ from, to });
        setFeedback({ square: to, type: "correct" });
        setHintLevel(0);

        const nextOppIdx = stepIdx + 1;
        if (nextOppIdx < puzzle.line.length) {
          playMoveSanSound(m.san);
          setState("opp_reply");
          setMsg({ text: t.keepGoingPrompt, tone: "keep_going" });

          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            const cOpp = new Chess(afterPlayerFen);
            try {
              const oppMove = cOpp.move(puzzle.line[nextOppIdx]);
              setFen(cOpp.fen());
              setLastMove({ from: oppMove.from, to: oppMove.to });
              setFeedback(null);
              setStepIdx(nextOppIdx + 1);
              setState("playing");
              playMoveSanSound(oppMove.san);
            } catch {
              const { xpGained } = recordPuzzleSolve(puzzle.id);
              setEarnedXp(xpGained);
              setBurstKey((k) => k + 1);
              setState("solved");
              playChessSound("celebrate");
            }
          }, 340);
        } else {
          const { xpGained } = recordPuzzleSolve(puzzle.id);
          setEarnedXp(xpGained);
          setBurstKey((k) => k + 1);
          setMsg(null);
          setState("solved");
          playChessSound("celebrate");
        }
        return true;
      }

      // Wrong move -> instant chess.js rejection, 0ms engine lag
      resetPuzzleStreak();
      playChessSound("wrong");
      setFen(c.fen());
      setLastMove({ from, to });
      setFeedback({ square: to, type: "wrong" });
      const nextWrongs = wrongs + 1;
      setWrongs(nextWrongs);
      setMsg({ text: t.wrongGeneric(m.san, nextWrongs >= 3), tone: "error" });

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setFen(baseFen);
        setLastMove(null);
        setFeedback(null);
        if (nextWrongs >= 3) {
          setState("revealed");
        }
      }, 380);

      return true;
    },
    [expectedMove, fen, puzzle.color, puzzle.id, puzzle.line, recordPuzzleSolve, resetPuzzleStreak, state, stepIdx, t, wrongs],
  );

  const handleSmartHint = () => {
    if (!expectedMove || state !== "playing") return;
    if (hintLevel === 0) {
      setHintLevel(1);
      setMsg({ text: t.hintPieceMsg(expectedMove.from), tone: "hint" });
    } else if (hintLevel === 1) {
      setHintLevel(2);
    }
  };

  const retry = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setFen(puzzle.fen);
    setStepIdx(0);
    setState("playing");
    setLastMove(null);
    setFeedback(null);
    setHintLevel(0);
    setWrongs(0);
    setMsg(null);
    setEarnedXp(null);
  };

  const revealAnswer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    resetPuzzleStreak();
    setState("revealed");
    setHintLevel(2);
    setMsg(null);
  };

  const highlights = useMemo<Record<string, CSSProperties>>(() => {
    if (hintLevel >= 1 && state === "playing" && expectedMove) {
      const h: Record<string, CSSProperties> = {
        [expectedMove.from]: {
          backgroundColor: "rgba(247, 183, 49, 0.50)",
          boxShadow: "inset 0 0 0 3px #F7B731",
        },
      };
      if (hintLevel === 2) {
        h[expectedMove.to] = {
          backgroundColor: "rgba(129, 182, 76, 0.45)",
          boxShadow: "inset 0 0 0 3px #81B64C",
        };
      }
      return h;
    }
    return {};
  }, [hintLevel, state, expectedMove]);

  const arrows = useMemo(() => {
    if ((hintLevel === 2 || state === "revealed") && expectedMove) {
      return [{ from: expectedMove.from, to: expectedMove.to, color: "rgba(129, 182, 76, 0.92)" }];
    }
    return [];
  }, [hintLevel, state, expectedMove]);

  return (
    <div className="space-y-3 lg:grid lg:grid-cols-[minmax(420px,500px)_1fr] lg:gap-6 lg:space-y-0 lg:items-start max-w-5xl mx-auto">
      {/* LEFT: Title + Board */}
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ColorDot color={puzzle.color} />
            <span className="text-xs font-extrabold text-[#F3F1EC] truncate flex items-center gap-1.5">
              <span className="truncate">{puzzle.title[lang]}</span>
              <span className="font-mono-num text-[#9E9992] shrink-0">
                {index}/{total}
              </span>
              {(isAlreadySolved || state === "solved") && (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
              )}
            </span>
          </div>
          <Badge tone={diffBadge.tone} className="shrink-0">
            {diffBadge.label}
          </Badge>
        </div>

        <div className="w-full max-w-[min(100%,46dvh)] lg:max-w-[min(460px,calc(100dvh-15rem))] mx-auto">
          <Board
            fen={fen}
            orientation={puzzle.color === "w" ? "white" : "black"}
            onMove={state === "playing" && !feedback ? onMove : undefined}
            highlights={highlights}
            arrows={arrows}
            lastMove={lastMove}
            feedback={feedback}
            id={`pack-${puzzle.id}`}
          />
        </div>
      </div>

      {/* RIGHT: Status, 2-Step Smart Hint, Next Button & Coach Idea */}
      <div className="space-y-3 relative">
        <ConfettiBurst burstKey={burstKey} />

        {state === "playing" && !msg && (
          <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-4 py-3 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#F3F1EC] flex items-center gap-2">
              <ColorDot color={puzzle.color} />
              <span>{t.toMove(colorLabel(puzzle.color, lang))}</span>
            </span>
            <Badge tone="slate">{catLabel}</Badge>
          </div>
        )}

        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-center gap-2 ${
              msg.tone === "keep_going"
                ? "bg-[#81B64C]/20 border border-[#81B64C]/40 text-[#A3D96C]"
                : msg.tone === "hint"
                  ? "bg-[#F7B731]/18 border border-[#F7B731]/35 text-[#FCD34D]"
                  : "bg-[#E05A47]/18 border border-[#E05A47]/30 text-[#F58273]"
            }`}
          >
            {msg.tone === "keep_going" ? (
              <Sparkles className="w-4 h-4 shrink-0 text-[#81B64C]" />
            ) : msg.tone === "hint" ? (
              <Lightbulb className="w-4 h-4 shrink-0 text-[#F7B731]" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </motion.div>
        )}

        {state === "solved" && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/45 px-4 py-3 flex items-center justify-between gap-2"
          >
            <span className="text-xs font-extrabold text-[#A3D96C] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
              <span>{t.packSolvedBanner(puzzle.line[puzzle.line.length - 1])}</span>
            </span>
            {earnedXp && (
              <Badge tone="green" className="font-mono-num shrink-0">
                <Zap className="w-3 h-3 fill-current" />
                {t.xpEarned(earnedXp)}
              </Badge>
            )}
          </motion.div>
        )}

        {state === "revealed" && (
          <div className="rounded-2xl bg-[#F7B731]/18 border border-[#F7B731]/35 px-4 py-3 text-xs text-[#FCD34D] font-extrabold text-center font-mono-num">
            {t.packRevealedBanner(puzzle.line.join(" → "))}
          </div>
        )}

        {state === "playing" || state === "opp_reply" ? (
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="secondary"
              onClick={handleSmartHint}
              disabled={hintLevel >= 2 || state === "opp_reply"}
            >
              <Lightbulb className="w-4 h-4 text-[#F7B731]" />
              <span>{hintLevel === 1 ? t.hintTargetBtn : t.hintBtn}</span>
            </Button>
            <Button variant="secondary" onClick={revealAnswer} disabled={state === "opp_reply"}>
              <Eye className="w-4 h-4 text-[#58B4EE]" />
              <span>{t.showAnswer}</span>
            </Button>
            <Button variant="ghost" onClick={onNext} disabled={state === "opp_reply"}>
              <span>{t.nextBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <Button variant="secondary" onClick={retry}>
                <RotateCcw className="w-4 h-4" />
                <span>{t.retry}</span>
              </Button>
              <Button onClick={onNext}>
                <span>{t.nextPuzzleBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>

            <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3.5 flex items-start gap-2.5">
              <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="md" online />
              <div className="flex-1 min-w-0 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#A3D96C]">
                    {coachDisplayName} · {catLabel}
                  </span>
                  <span className="text-[10px] font-mono-num font-bold text-[#9E9992] bg-[#262421] px-2 py-0.5 rounded-md">
                    {puzzle.line.join(" → ")}
                  </span>
                </div>
                <p className="text-xs text-[#F3F1EC] leading-relaxed">{puzzle.idea[lang]}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================================================================
   My Mistakes Puzzle View (With 2-Step Hint & Clean Stockfish Stop)
   ================================================================== */

function MyMistakePuzzleView({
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
  const { lang, coachProfile, recordPuzzleSolve, resetPuzzleStreak } = useStore();
  const t = COPY[lang];
  const coachDisplayName = coachProfile.name.trim() || t.defaultCoachName;

  const [fen, setFen] = useState(puzzle.fen);
  const [state, setState] = useState<"playing" | "solved" | "revealed">("playing");
  const [checking, setChecking] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [msg, setMsg] = useState<{ text: string; tone: "error" | "good_alt" | "hint" } | null>(null);
  const [wrongs, setWrongs] = useState(0);
  const [loadingEx, setLoadingEx] = useState(false);
  const [exError, setExError] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const revertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveTokenRef = useRef(0);
  const bestEvalCacheRef = useRef<{ cpPlayer: number; matePlayer?: number } | null>(null);

  useEffect(() => {
    return () => {
      moveTokenRef.current++;
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
      import("@/lib/engine")
        .then((m) => m.getEngine().stopActive())
        .catch(() => {});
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
      setHintLevel(0);
      setState("solved");
      const { xpGained } = recordPuzzleSolve();
      setEarnedXp(xpGained);
      setBurstKey((k) => k + 1);
      setMsg(
        moveSan && moveSan !== puzzle.bestSan
          ? { text: t.solvedAltMate(moveSan, puzzle.bestSan), tone: "good_alt" }
          : null,
      );
      playChessSound("celebrate");
      onUpdate({ status: puzzle.status === "failed" ? "failed" : "solved", attempts: puzzle.attempts + 1 });
    },
    [onUpdate, puzzle.attempts, puzzle.bestSan, puzzle.status, recordPuzzleSolve, t],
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
      resetPuzzleStreak();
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
    [onUpdate, puzzle.attempts, puzzle.fen, puzzle.playedSan, resetPuzzleStreak, t, wrongs],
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
          const { evaluateAfterPlayerMove, getEngine } = await import("@/lib/engine");
          getEngine().stopActive();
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

  const handleSmartHint = () => {
    if (!best || state !== "playing" || checking) return;
    if (hintLevel === 0) {
      setHintLevel(1);
      setMsg({ text: t.hintPieceMsg(best.from), tone: "hint" });
    } else if (hintLevel === 1) {
      setHintLevel(2);
    }
  };

  const giveUp = () => {
    moveTokenRef.current++;
    if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    resetPuzzleStreak();
    setChecking(false);
    setFen(puzzle.fen);
    setFeedback(null);
    setHintLevel(2);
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
    setHintLevel(0);
    setState("playing");
    setWrongs(0);
    setMsg(null);
    setEarnedXp(null);
  };

  const highlights = useMemo<Record<string, CSSProperties>>(() => {
    if (hintLevel >= 1 && state === "playing" && best) {
      const h: Record<string, CSSProperties> = {
        [best.from]: {
          backgroundColor: "rgba(247, 183, 49, 0.50)",
          boxShadow: "inset 0 0 0 3px #F7B731",
        },
      };
      if (hintLevel === 2) {
        h[best.to] = {
          backgroundColor: "rgba(129, 182, 76, 0.45)",
          boxShadow: "inset 0 0 0 3px #81B64C",
        };
      }
      return h;
    }
    return {};
  }, [hintLevel, state, best]);

  const arrows = useMemo(
    () =>
      (hintLevel === 2 || state === "revealed") && best
        ? [{ from: best.from, to: best.to, color: "rgba(129, 182, 76, 0.90)" }]
        : [],
    [hintLevel, state, best],
  );

  const themeTag = getThemeLabel(puzzle.theme, lang);
  const localizedNotes = useMemo(() => getLocalizedPuzzleNotes(puzzle, lang), [puzzle, lang]);

  return (
    <div className="space-y-3 lg:grid lg:grid-cols-[minmax(420px,500px)_1fr] lg:gap-6 lg:space-y-0 lg:items-start max-w-5xl mx-auto">
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2">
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

        <div className="w-full max-w-[min(100%,46dvh)] lg:max-w-[min(460px,calc(100dvh-15rem))] mx-auto">
          <Board
            fen={fen}
            orientation={puzzle.color === "w" ? "white" : "black"}
            onMove={state === "playing" && !feedback && !checking ? onMove : undefined}
            highlights={highlights}
            arrows={arrows}
            lastMove={lastMove}
            feedback={feedback}
            id={`pz-${puzzle.id}`}
          />
        </div>
      </div>

      <div className="space-y-3 relative">
        <ConfettiBurst burstKey={burstKey} />

        {checking && (
          <div className="rounded-2xl bg-[#302E2B] border border-white/[0.08] px-3 py-2.5 text-xs font-bold text-[#D1CCC4] flex items-center justify-center gap-2">
            <Spinner className="text-[#81B64C]" />
            <span>{t.checkingMove}</span>
          </div>
        )}
        {msg && !checking && (
          <div
            className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-center gap-2 ${
              msg.tone === "good_alt" || msg.tone === "hint"
                ? "bg-[#F7B731]/18 border border-[#F7B731]/35 text-[#FCD34D]"
                : "bg-[#E05A47]/18 border border-[#E05A47]/30 text-[#F58273]"
            }`}
          >
            {msg.tone === "good_alt" ? (
              <Sparkles className="w-4 h-4 shrink-0 text-[#F7B731]" />
            ) : msg.tone === "hint" ? (
              <Lightbulb className="w-4 h-4 shrink-0 text-[#F7B731]" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}
        {state === "solved" && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/40 px-4 py-3 text-xs text-[#A3D96C] font-extrabold flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
              <span>{t.solvedMsg(puzzle.bestSan)}</span>
            </span>
            {earnedXp && (
              <Badge tone="green" className="font-mono-num shrink-0">
                <Zap className="w-3 h-3 fill-current" />
                {t.xpEarned(earnedXp)}
              </Badge>
            )}
          </motion.div>
        )}
        {state === "revealed" && (
          <div className="rounded-2xl bg-[#F7B731]/18 border border-[#F7B731]/30 px-4 py-3 text-xs text-[#FCD34D] font-extrabold text-center">
            {t.revealedMsg(puzzle.bestSan, puzzle.playedSan)}
          </div>
        )}

        {state === "playing" ? (
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" onClick={handleSmartHint} disabled={hintLevel >= 2 || checking}>
              <Lightbulb className="w-4 h-4 text-[#F7B731]" />
              <span>{hintLevel === 1 ? t.hintTargetBtn : t.hintBtn}</span>
            </Button>
            <Button variant="secondary" onClick={giveUp} disabled={checking}>
              <Eye className="w-4 h-4 text-[#58B4EE]" />
              <span>{t.showAnswer}</span>
            </Button>
            <Button variant="ghost" onClick={onNext} disabled={checking}>
              <span>{t.nextBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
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

            <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3.5 flex items-start gap-2.5">
              <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="md" online />
              <div className="flex-1 min-w-0 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-3 space-y-2">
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
