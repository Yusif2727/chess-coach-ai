"use client";
import { Chess } from "chess.js";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  Flame,
  Lightbulb,
  Puzzle as PuzzleIcon,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
type PuzzleSource = "pack" | "mine";
type MineFilter = "all" | "rushed" | "blunder" | "new";
type PackFilter = "all" | TacticsCategory;

export default function TrainTab({ goAnalyze }: { goAnalyze: () => void }) {
  const { lang, puzzles, updatePuzzle, removePuzzle, puzzleProgress, hydrated } = useStore();
  const t = COPY[lang];

  const [mode, setMode] = useState<TrainMode>("puzzles");
  const [source, setSource] = useState<PuzzleSource>("pack");
  const [sourceInitialized, setSourceInitialized] = useState(false);

  // My Mistakes state
  const [mineFilter, setMineFilter] = useState<MineFilter>("all");
  const [activeMineId, setActiveMineId] = useState<string | null>(null);

  // Tactics Pack state
  const [packFilter, setPackFilter] = useState<PackFilter>("all");
  const [activePackId, setActivePackId] = useState<string>(TACTICS_PACK[0].id);

  // Default smartly once hydrated: if user has unsolved personal puzzles, still offer Pack right beside it
  useEffect(() => {
    if (!hydrated || sourceInitialized) return;
    setSourceInitialized(true);
    const hasUnsolvedMine = puzzles.some((p) => p.status !== "solved");
    setSource(hasUnsolvedMine ? "mine" : "pack");
  }, [hydrated, sourceInitialized, puzzles]);

  const mineList = useMemo(() => {
    return puzzles.filter((p) =>
      mineFilter === "rushed"
        ? p.rushed
        : mineFilter === "blunder"
          ? p.loss >= 300
          : mineFilter === "new"
            ? p.status !== "solved"
            : true,
    );
  }, [puzzles, mineFilter]);

  useEffect(() => {
    if (!activeMineId && mineList[0]) {
      setActiveMineId(mineList[0].id);
    } else if (activeMineId && !puzzles.some((p) => p.id === activeMineId)) {
      setActiveMineId(mineList[0]?.id ?? null);
    }
  }, [puzzles, mineList, activeMineId]);

  const activeMine = puzzles.find((p) => p.id === activeMineId) ?? mineList[0];

  const packList = useMemo(() => {
    return packFilter === "all" ? TACTICS_PACK : TACTICS_PACK.filter((p) => p.category === packFilter);
  }, [packFilter]);

  useEffect(() => {
    if (!packList.some((p) => p.id === activePackId)) {
      const firstUnsolved = packList.find((p) => !puzzleProgress.solvedPackIds.includes(p.id));
      setActivePackId((firstUnsolved ?? packList[0])?.id ?? TACTICS_PACK[0].id);
    }
  }, [packList, activePackId, puzzleProgress.solvedPackIds]);

  const activePack = packList.find((p) => p.id === activePackId) ?? packList[0];

  const nextMinePuzzle = () => {
    if (!mineList.length) {
      setActiveMineId(null);
      return;
    }
    const idx = mineList.findIndex((p) => p.id === activeMine?.id);
    const nxt = idx >= 0 ? mineList[(idx + 1) % mineList.length] : mineList[0];
    setActiveMineId(nxt?.id ?? null);
  };

  const nextPackPuzzle = () => {
    if (!packList.length) return;
    const idx = packList.findIndex((p) => p.id === activePack?.id);
    // Prefer jumping to the next unsolved puzzle in the active category; wrap cleanly
    for (let offset = 1; offset <= packList.length; offset++) {
      const candidate = packList[(Math.max(0, idx) + offset) % packList.length];
      if (!puzzleProgress.solvedPackIds.includes(candidate.id)) {
        setActivePackId(candidate.id);
        return;
      }
    }
    setActivePackId(packList[(Math.max(0, idx) + 1) % packList.length].id);
  };

  const packSolvedCount = puzzleProgress.solvedPackIds.filter((id) =>
    TACTICS_PACK.some((p) => p.id === id),
  ).length;
  const packPct = Math.round((packSolvedCount / TACTICS_PACK.length) * 100);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sticky Top Switcher: Puzzles | Play Bot + Source + Streak/XP */}
      <div className="sticky top-0 z-20 shrink-0 px-3 lg:px-6 py-2 border-b border-white/[0.06] bg-[#302E2B]/95 backdrop-blur-xs space-y-2">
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

          {/* Live Dopamine Streak & XP Counters */}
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

              <div className="h-8 rounded-xl px-2.5 bg-[#262421] border border-white/[0.06] text-xs font-extrabold font-mono-num flex items-center gap-1 text-[#A3D96C]">
                <Zap className="w-3.5 h-3.5 text-[#81B64C] fill-current shrink-0" />
                <span>{puzzleProgress.xp} XP</span>
              </div>
            </div>
          )}
        </div>

        {/* Source Switcher (Tactics Pack | My Mistakes) + Category Pills */}
        {mode === "puzzles" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#262421] border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setSource("pack")}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    source === "pack"
                      ? "bg-[#81B64C] text-white shadow-xs"
                      : "text-[#9E9992] hover:text-[#F3F1EC]"
                  }`}
                >
                  <Swords className="w-3 h-3" />
                  <span>{t.puzzleSourcePack}</span>
                  <span
                    className={`font-mono-num text-[10px] px-1 rounded ${
                      source === "pack" ? "bg-black/20 text-white" : "bg-white/[0.06] text-[#B2ADA6]"
                    }`}
                  >
                    {TACTICS_PACK.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSource("mine")}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    source === "mine"
                      ? "bg-[#81B64C] text-white shadow-xs"
                      : "text-[#9E9992] hover:text-[#F3F1EC]"
                  }`}
                >
                  <Target className="w-3 h-3" />
                  <span>{t.puzzleSourceMine}</span>
                  <span
                    className={`font-mono-num text-[10px] px-1 rounded ${
                      source === "mine" ? "bg-black/20 text-white" : "bg-white/[0.06] text-[#B2ADA6]"
                    }`}
                  >
                    {puzzles.length}
                  </span>
                </button>
              </div>

              {/* Compact Solved Progress Bar */}
              {source === "pack" && (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="hidden sm:block w-20 h-2 rounded-full bg-[#1E1C1A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#81B64C] transition-all duration-300"
                      style={{ width: `${Math.max(packSolvedCount > 0 ? 6 : 0, packPct)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num font-bold text-[#B2ADA6] whitespace-nowrap">
                    {t.packProgress(packSolvedCount, TACTICS_PACK.length)}
                  </span>
                </div>
              )}
            </div>

            {/* Horizontally Scrollable Category / Filter Pills */}
            {source === "pack" ? (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    ["all", t.catAll],
                    ["mate", t.catMate],
                    ["forks_pins", t.catForksPins],
                    ["sacrifices", t.catSacrifices],
                    ["endgame", t.catEndgame],
                  ] as [PackFilter, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPackFilter(k)}
                    className={`h-7 shrink-0 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition-all ${
                      packFilter === k
                        ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33]"
                        : "bg-[#262421] text-[#B2ADA6] border border-white/[0.06] hover:text-[#F3F1EC]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              puzzles.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(
                    [
                      ["all", t.filterAll],
                      ["new", t.filterNew],
                      ["rushed", t.filterRushed],
                      ["blunder", t.filterBlunders],
                    ] as [MineFilter, string][]
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setMineFilter(k);
                        setActiveMineId(null);
                      }}
                      className={`h-7 shrink-0 whitespace-nowrap rounded-xl px-3 text-xs font-bold flex items-center gap-1 transition-all ${
                        mineFilter === k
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
              )
            )}
          </div>
        )}
      </div>

      {/* Main Scrollable Content Area with Generous iOS Fixed-Nav Clearance */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 lg:px-6 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6 no-scrollbar">
        {mode === "bot" ? (
          <PlayBotPanel goAnalyze={goAnalyze} />
        ) : source === "pack" && activePack ? (
          <TacticsPackView
            key={activePack.id}
            puzzle={activePack}
            isAlreadySolved={puzzleProgress.solvedPackIds.includes(activePack.id)}
            index={Math.max(1, packList.findIndex((p) => p.id === activePack.id) + 1)}
            total={packList.length}
            onNext={nextPackPuzzle}
          />
        ) : !puzzles.length ? (
          <div className="h-full flex items-center justify-center p-2">
            <div className="w-full max-w-sm rounded-3xl bg-[#302E2B] border border-white/[0.06] p-6 text-center shadow-lg">
              <div className="h-14 w-14 rounded-2xl bg-[#F7B731]/20 border border-[#F7B731]/35 text-[#F7B731] flex items-center justify-center mx-auto mb-3.5">
                <Flame className="w-7 h-7 fill-current" />
              </div>
              <h2 className="text-base font-extrabold text-[#F3F1EC]">{t.emptyPuzzlesTitle}</h2>
              <p className="text-xs text-[#B2ADA6] mt-1.5 mb-5 leading-relaxed">{t.emptyPuzzlesDesc}</p>
              <div className="space-y-2">
                <Button className="w-full" onClick={() => setSource("pack")}>
                  <Swords className="w-4 h-4" />
                  <span>
                    {t.puzzleSourcePack} ({TACTICS_PACK.length})
                  </span>
                </Button>
                <Button variant="secondary" className="w-full" onClick={goAnalyze}>
                  {t.startTrainingBtn}
                </Button>
              </div>
            </div>
          </div>
        ) : activeMine ? (
          <PuzzleView
            key={activeMine.id}
            puzzle={activeMine}
            onUpdate={(patch) => updatePuzzle(activeMine.id, patch)}
            onNext={nextMinePuzzle}
            onRemove={() => removePuzzle(activeMine.id)}
            index={Math.max(1, mineList.findIndex((p) => p.id === activeMine.id) + 1)}
            total={Math.max(1, mineList.length)}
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
                  <Button variant="secondary" className="flex-1" onClick={() => setSource("pack")}>
                    {t.puzzleSourcePack}
                  </Button>
                  <Button className="flex-1" onClick={() => setMineFilter("all")}>
                    {t.viewAll}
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

/* ==================================================================
   Built-In Curated Tactics Pack View (1-Move & 2-Move Verified Combos)
   ================================================================== */

function TacticsPackView({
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
  const [stepIdx, setStepIdx] = useState(0); // index into puzzle.line (0, 2, ...)
  const [state, setState] = useState<"playing" | "opp_reply" | "solved" | "revealed">("playing");
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [wrongs, setWrongs] = useState(0);
  const [msg, setMsg] = useState<{ text: string; tone: "error" | "keep_going" } | null>(null);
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
          : t.catEndgame;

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
        setHintShown(false);

        const nextOppIdx = stepIdx + 1;
        if (nextOppIdx < puzzle.line.length) {
          // Multi-move combo: show positive encouragement & play opponent's forced reply
          playMoveSanSound(m.san);
          setState("opp_reply");
          setMsg({ text: t.keepGoingPrompt, tone: "keep_going" });

          timerRef.current = setTimeout(() => {
            const cOpp = new Chess(afterPlayerFen);
            try {
              const oppSan = puzzle.line[nextOppIdx];
              const oppMove = cOpp.move(oppSan);
              setFen(cOpp.fen());
              setLastMove({ from: oppMove.from, to: oppMove.to });
              setFeedback(null);
              setStepIdx(nextOppIdx + 1);
              setState("playing");
              playMoveSanSound(oppMove.san);
            } catch {
              // Fallback: if opponent had no matching move, mark solved
              const { xpGained } = recordPuzzleSolve(puzzle.id);
              setEarnedXp(xpGained);
              setBurstKey((k) => k + 1);
              setState("solved");
              playChessSound("celebrate");
            }
          }, 380);
        } else {
          // Solved!
          const { xpGained } = recordPuzzleSolve(puzzle.id);
          setEarnedXp(xpGained);
          setBurstKey((k) => k + 1);
          setMsg(null);
          setState("solved");
          playChessSound("celebrate");
        }
        return true;
      }

      // Wrong move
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
      }, 420);

      return true;
    },
    [expectedMove, fen, puzzle.color, puzzle.id, puzzle.line, recordPuzzleSolve, resetPuzzleStreak, state, stepIdx, t, wrongs],
  );

  const retry = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setFen(puzzle.fen);
    setStepIdx(0);
    setState("playing");
    setLastMove(null);
    setFeedback(null);
    setHintShown(false);
    setWrongs(0);
    setMsg(null);
    setEarnedXp(null);
  };

  const revealAnswer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    resetPuzzleStreak();
    setState("revealed");
    setHintShown(true);
    setMsg(null);
  };

  const arrows = useMemo(() => {
    if ((hintShown || state === "revealed") && expectedMove) {
      return [{ from: expectedMove.from, to: expectedMove.to, color: "rgba(129, 182, 76, 0.90)" }];
    }
    return [];
  }, [hintShown, state, expectedMove]);

  return (
    <div className="space-y-2.5 lg:grid lg:grid-cols-[minmax(420px,500px)_1fr] lg:gap-6 lg:space-y-0 lg:items-start">
      {/* LEFT: Clean Header + Board */}
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2">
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
          <div className="flex items-center gap-1 shrink-0">
            <Badge tone={diffBadge.tone}>{diffBadge.label}</Badge>
            <Badge tone="sky" className="hidden sm:inline-flex">
              {catLabel}
            </Badge>
          </div>
        </div>

        <div className="w-full max-w-[min(100%,45dvh)] lg:max-w-[min(460px,calc(100dvh-16rem))] mx-auto">
          <Board
            fen={fen}
            orientation={puzzle.color === "w" ? "white" : "black"}
            onMove={state === "playing" && !feedback ? onMove : undefined}
            arrows={arrows}
            lastMove={lastMove}
            feedback={feedback}
            id={`pack-${puzzle.id}`}
          />
        </div>
      </div>

      {/* RIGHT: Prompts, Dopamine Solved Card, Controls & Coach Explanation */}
      <div className="space-y-2.5 relative">
        <ConfettiBurst burstKey={burstKey} />

        {state === "playing" && !msg && (
          <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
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
                : "bg-[#E05A47]/18 border border-[#E05A47]/30 text-[#F58273]"
            }`}
          >
            {msg.tone === "keep_going" ? (
              <Sparkles className="w-4 h-4 shrink-0 text-[#81B64C]" />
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
            className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/45 px-3.5 py-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#A3D96C] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
                <span>{t.packSolvedBanner(puzzle.line[puzzle.line.length - 1])}</span>
              </span>
              {earnedXp && (
                <Badge tone="green" className="font-mono-num shrink-0">
                  <Zap className="w-3 h-3 fill-current" />
                  {t.xpEarned(earnedXp)}
                </Badge>
              )}
            </div>
          </motion.div>
        )}

        {state === "revealed" && (
          <div className="rounded-2xl bg-[#F7B731]/18 border border-[#F7B731]/35 px-3.5 py-2.5 text-xs text-[#FCD34D] font-extrabold text-center font-mono-num">
            {t.packRevealedBanner(puzzle.line.join(" → "))}
          </div>
        )}

        {state === "playing" || state === "opp_reply" ? (
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" onClick={() => setHintShown(true)} disabled={hintShown || state === "opp_reply"}>
              <Lightbulb className="w-4 h-4 text-[#F7B731]" />
              <span>{t.hintBtn}</span>
            </Button>
            <Button variant="secondary" onClick={revealAnswer} disabled={state === "opp_reply"}>
              <Eye className="w-4 h-4 text-[#58B4EE]" />
              <span>{t.showAnswer}</span>
            </Button>
            <Button variant="ghost" onClick={onNext} disabled={state === "opp_reply"}>
              <span>{t.skip}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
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

            {/* Coach Tactical Explanation */}
            <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3.5 flex items-start gap-2.5">
              <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="md" online />
              <div className="flex-1 min-w-0 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-2.5 space-y-1.5">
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
   My Mistakes Puzzle View (Extracted From User's Analyzed Games)
   ================================================================== */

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
  const { lang, coachProfile, recordPuzzleSolve, resetPuzzleStreak } = useStore();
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
  const [burstKey, setBurstKey] = useState(0);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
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
    resetPuzzleStreak();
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
    setEarnedXp(null);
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

        <div className="w-full max-w-[min(100%,45dvh)] lg:max-w-[min(460px,calc(100dvh-16rem))] mx-auto">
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
      <div className="space-y-2.5 relative">
        <ConfettiBurst burstKey={burstKey} />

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
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/40 px-3.5 py-2.5 text-xs text-[#A3D96C] font-extrabold flex items-center justify-between gap-2"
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
