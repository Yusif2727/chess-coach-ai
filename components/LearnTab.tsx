"use client";
import { Chess } from "chess.js";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  GraduationCap,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  SendHorizontal,
  SkipBack,
  SkipForward,
  Sparkles,
  Trophy,
  UserPlus,
  XCircle,
  Zap,
} from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openingStats } from "@/lib/analyzer";
import { requestTutorChat } from "@/lib/coachClient";
import { colorLabel, moveLabel } from "@/lib/format";
import { COPY } from "@/lib/i18n";
import { lessonsForLevel, LEVEL_META, type LearnLesson } from "@/lib/learnCurriculum";
import { buildOpeningPositions } from "@/lib/openingsCatalog";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import type { CoachChatMessage, LearnLevel, TutorUserSummary } from "@/lib/types";
import Board, { type BoardFeedback } from "./Board";
import { useStore } from "./store";
import {
  Badge,
  Button,
  Card,
  CoachAvatar,
  ColorDot,
  ConfettiBurst,
  Skeleton,
  WDLBar,
  renderFormattedMessage,
} from "./ui";

type LearnSubTab = "lessons" | "tutor";
type LessonMode = "learn" | "drill";

const LEVELS: LearnLevel[] = ["beginner", "intermediate", "advanced"];

export default function LearnTab({ onOpenAccountModal }: { onOpenAccountModal: () => void }) {
  const { lang, learnLevel, setLearnLevel, games, usernames, openingMastery, coachProfile } = useStore();
  const t = COPY[lang];

  const [subTab, setSubTab] = useState<LearnSubTab>("lessons");
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [mobileLessonOpen, setMobileLessonOpen] = useState(false);
  const [lessonMode, setLessonMode] = useState<LessonMode>("learn");

  const levelLessons = useMemo(
    () => (learnLevel ? lessonsForLevel(learnLevel) : []),
    [learnLevel],
  );

  useEffect(() => {
    if (!learnLevel) return;
    if (!selectedLessonId || !levelLessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(levelLessons[0]?.id ?? null);
    }
  }, [learnLevel, levelLessons, selectedLessonId]);

  const activeLesson = useMemo(
    () => levelLessons.find((l) => l.id === selectedLessonId) ?? levelLessons[0] ?? null,
    [levelLessons, selectedLessonId],
  );

  const stats = useMemo(() => openingStats(games), [games]);
  const hasNames = !!(usernames.chesscom || usernames.lichess);

  const userSummary = useMemo<TutorUserSummary | undefined>(() => {
    if (!games.length) return undefined;
    const whiteStat = stats.colors.find((c) => c.color === "w");
    const blackStat = stats.colors.find((c) => c.color === "b");
    const bestFor = (col: "w" | "b") =>
      stats.rows.filter((r) => r.color === col).sort((a, b) => b.score - a.score)[0];
    const weakFor = (col: "w" | "b") =>
      stats.rows.filter((r) => r.color === col).sort((a, b) => a.score - b.score)[0];
    const bw = bestFor("w");
    const ww = weakFor("w");
    const bb = bestFor("b");
    const wb = weakFor("b");
    return {
      username: usernames.chesscom || usernames.lichess || "Player",
      gamesCount: games.length,
      whiteWinrate: whiteStat?.winrate,
      blackWinrate: blackStat?.winrate,
      bestWhite: bw ? `${bw.family} (${bw.score}%)` : undefined,
      weakWhite: ww && ww !== bw && ww.score < 55 ? `${ww.family} (${ww.score}%)` : undefined,
      bestBlack: bb ? `${bb.family} (${bb.score}%)` : undefined,
      weakBlack: wb && wb !== bb && wb.score < 55 ? `${wb.family} (${wb.score}%)` : undefined,
    };
  }, [games.length, stats, usernames.chesscom, usernames.lichess]);

  // Step 1: Spacious, ultra-clean Level Picker when no level selected
  if (!learnLevel) {
    return (
      <div className="flex-1 min-h-0 lg:overflow-y-auto px-4 pt-6 pb-10 no-scrollbar">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-1.5">
            <div className="inline-flex h-12 w-12 rounded-2xl bg-[#58B4EE]/18 border border-[#58B4EE]/35 text-[#58B4EE] items-center justify-center mx-auto mb-1">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-extrabold text-[#F3F1EC] tracking-tight">{t.learnPickLevelTitle}</h2>
            <p className="text-xs sm:text-sm text-[#B2ADA6] max-w-md mx-auto leading-relaxed">
              {t.learnPickLevelSub}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {LEVELS.map((lvl) => {
              const meta = LEVEL_META[lvl];
              const count = lessonsForLevel(lvl).length;
              const tone = lvl === "beginner" ? "green" : lvl === "intermediate" ? "sky" : "yellow";
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLearnLevel(lvl);
                    setMobileLessonOpen(false);
                    setLessonMode("learn");
                  }}
                  className="text-left rounded-2xl bg-[#302E2B] border border-white/[0.06] hover:border-[#81B64C]/60 p-5 space-y-3 transition-all active:scale-[0.98] shadow-sm flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={tone} className="font-mono-num">
                        {meta.eloRange} Elo
                      </Badge>
                      <span className="text-[11px] font-mono-num text-[#9E9992]">{count}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#F3F1EC]">{meta.title[lang]}</h3>
                    <p className="text-xs text-[#B2ADA6] leading-relaxed">{meta.desc[lang]}</p>
                  </div>
                  <div className="pt-2 flex items-center justify-end text-xs font-bold text-[#81B64C] gap-1">
                    <span>{lang === "en" ? "Start" : "Başla"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const levelInfo = LEVEL_META[learnLevel];

  const handleNextLesson = () => {
    if (!levelLessons.length || !activeLesson) return;
    const idx = levelLessons.findIndex((l) => l.id === activeLesson.id);
    const nxt = levelLessons[(idx + 1) % levelLessons.length];
    if (nxt) {
      setSelectedLessonId(nxt.id);
      setLessonMode("learn");
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:overflow-hidden">
      {/* Clean Level Header + 2-Tab Switcher (Lessons & Openings | AI Tutor) */}
      <div className="shrink-0 z-20 px-4 lg:px-6 py-2.5 border-b border-white/[0.06] bg-[#302E2B]/95 backdrop-blur-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="p-1 rounded-xl bg-[#262421] border border-white/[0.06] flex items-center gap-1 w-full sm:w-auto sm:min-w-[310px]">
            <button
              type="button"
              onClick={() => setSubTab("lessons")}
              className={`flex-1 h-8 rounded-lg px-2.5 sm:px-3.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                subTab === "lessons"
                  ? "bg-[#3B3834] text-[#F3F1EC] border-b-2 border-[#22201E] shadow-xs"
                  : "text-[#9E9992] hover:text-[#F3F1EC]"
              }`}
            >
              <BookOpen className={`w-3.5 h-3.5 shrink-0 ${subTab === "lessons" ? "text-[#81B64C]" : ""}`} />
              <span>{t.learnTabLessons}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("tutor")}
              className={`flex-1 h-8 rounded-lg px-2.5 sm:px-3.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                subTab === "tutor"
                  ? "bg-[#3B3834] text-[#F3F1EC] border-b-2 border-[#22201E] shadow-xs"
                  : "text-[#9E9992] hover:text-[#F3F1EC]"
              }`}
            >
              <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${subTab === "tutor" ? "text-[#58B4EE]" : ""}`} />
              <span>{t.learnTabTutor}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLearnLevel(null)}
            className="h-8 px-3 rounded-xl bg-[#262421] border border-white/[0.08] hover:border-[#81B64C]/50 text-xs font-bold text-[#F3F1EC] flex items-center justify-center sm:justify-start gap-1.5 shrink-0 transition-colors self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#F7B731]" />
            <span>{levelInfo.title[lang]}</span>
            <span className="text-[10px] font-mono-num text-[#9E9992]">({levelInfo.eloRange})</span>
          </button>
        </div>
      </div>

      {/* ================= SUB-TAB 1: LESSONS & OPENINGS ================= */}
      {subTab === "lessons" ? (
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(400px,470px)_1fr] lg:gap-6 lg:px-6 lg:py-4 lg:overflow-hidden">
          {/* Desktop Left Interactive Mini-Board Studio */}
          <div className="hidden lg:flex flex-col min-h-0 overflow-y-auto no-scrollbar pb-6">
            {activeLesson && (
              <LessonMiniBoard
                key={activeLesson.id}
                lesson={activeLesson}
                mode={lessonMode}
                onModeChange={setLessonMode}
                onNextLesson={handleNextLesson}
                boardId={`desktop-learn-${activeLesson.id}`}
              />
            )}
          </div>

          {/* Right (Desktop: Lesson Cards) / Mobile: Clean Cards OR Focused Mini-Board */}
          <div className="flex-1 min-h-0 lg:overflow-y-auto px-4 lg:px-0 pt-4 lg:pt-0 pb-10 lg:pb-6 no-scrollbar">
            {mobileLessonOpen && activeLesson ? (
              <div className="lg:hidden space-y-3">
                <button
                  type="button"
                  onClick={() => setMobileLessonOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B2ADA6] hover:text-[#F3F1EC] py-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.learnBackToList}</span>
                </button>
                <LessonMiniBoard
                  key={`mobile-${activeLesson.id}`}
                  lesson={activeLesson}
                  mode={lessonMode}
                  onModeChange={setLessonMode}
                  onNextLesson={handleNextLesson}
                  boardId={`mobile-learn-${activeLesson.id}`}
                />
              </div>
            ) : null}

            <div className={`${mobileLessonOpen ? "hidden lg:block" : "block"} space-y-4`}>
              {/* Clean Curated Lesson Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                {levelLessons.map((item) => {
                  const isSelected = activeLesson?.id === item.id;
                  const mastered = Boolean(openingMastery[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedLessonId(item.id);
                        setLessonMode("learn");
                        setMobileLessonOpen(true);
                      }}
                      className={`w-full text-left rounded-2xl p-4 border transition-all active:scale-[0.99] shadow-xs space-y-2 ${
                        isSelected
                          ? "bg-[#383531] lg:border-[#81B64C]/70 lg:ring-1 lg:ring-[#81B64C]/35 border-white/[0.06]"
                          : "bg-[#302E2B] border-white/[0.06] hover:border-white/[0.15]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          <ColorDot color={item.color} />
                          <span className="font-extrabold text-sm text-[#F3F1EC] truncate">
                            {item.title[lang]}
                          </span>
                        </div>
                        {mastered ? (
                          <Badge tone="green" className="shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t.masteredBadge}</span>
                          </Badge>
                        ) : (
                          <Badge tone={item.kind === "concept" ? "sky" : "slate"} className="shrink-0">
                            {item.tag[lang]}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-[#B2ADA6] leading-relaxed">{item.subtitle[lang]}</p>
                      <div className="flex items-center justify-between pt-1 text-[11px] text-[#9E9992]">
                        <span className="font-bold text-[#A3D96C]">
                          {t.modeLearn} &amp; {t.modeDrill}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#81B64C]" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Optional Compact Personal Opening Snapshot when Account Linked */}
              {games.length > 0 && stats.rows.length > 0 && (
                <Card title={t.myOpeningStatsTitle} icon={<Trophy className="w-4 h-4 text-[#F7B731]" />} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {stats.colors.map((c) => (
                      <div key={c.color} className="rounded-xl bg-[#262421] border border-white/[0.06] p-2.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center gap-1.5 text-[#D1CCC4]">
                            <ColorDot color={c.color} />
                            {colorLabel(c.color, lang)}
                          </span>
                          <span className="font-mono-num text-[#F3F1EC]">{c.winrate}%</span>
                        </div>
                        <div className="mt-1.5">
                          <WDLBar win={c.win} draw={c.draw} loss={c.loss} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <ul className="space-y-1.5">
                    {stats.rows.slice(0, 4).map((r) => (
                      <li
                        key={`${r.color}-${r.family}`}
                        className="flex items-center justify-between gap-2 text-xs rounded-xl bg-[#262421] border border-white/[0.05] px-3 py-2"
                      >
                        <span className="flex items-center gap-2 min-w-0 font-bold text-[#F3F1EC]">
                          <ColorDot color={r.color} />
                          <span className="truncate">{r.family}</span>
                        </span>
                        <Badge
                          tone={r.score >= 60 ? "green" : r.score >= 40 ? "yellow" : "red"}
                          className="font-mono-num shrink-0"
                        >
                          {r.score}%
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ================= SUB-TAB 2: AI TUTOR CHAT ================= */
        <TutorChatView
          level={learnLevel}
          levelTitle={levelInfo.title[lang]}
          prompts={levelInfo.prompts[lang]}
          userSummary={userSummary}
          hasNames={hasNames}
          coachName={coachProfile.name.trim() || t.defaultCoachName}
          coachAvatar={coachProfile.avatar}
          onOpenAccountModal={onOpenAccountModal}
        />
      )}
    </div>
  );
}

/* ==================================================================
   Interactive Mini-Board Lesson Studio (Learn + Drill)
   ================================================================== */

const LessonMiniBoard = memo(function LessonMiniBoard({
  lesson,
  mode,
  onModeChange,
  onNextLesson,
  boardId,
}: {
  lesson: LearnLesson;
  mode: LessonMode;
  onModeChange: (m: LessonMode) => void;
  onNextLesson: () => void;
  boardId: string;
}) {
  const { lang, openingMastery, recordOpeningMastery } = useStore();
  const t = COPY[lang];
  const positions = useMemo(() => buildOpeningPositions(lesson), [lesson]);
  const total = lesson.moves.length;
  const isMastered = Boolean(openingMastery[lesson.id]);

  const [step, setStep] = useState<number>(total);
  const [drillPly, setDrillPly] = useState<number>(0);
  const [drillFen, setDrillFen] = useState<string>(positions.fens[0]);
  const [drillLastMove, setDrillLastMove] = useState<{ from: string; to: string } | null>(null);
  const [drillFeedback, setDrillFeedback] = useState<BoardFeedback | null>(null);
  const [drillHint, setDrillHint] = useState(false);
  const [drillStreak, setDrillStreak] = useState(0);
  const [drillMsg, setDrillMsg] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const [drillCompleted, setDrillCompleted] = useState(false);
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const resetDrill = useCallback(() => {
    clearTimers();
    setDrillPly(0);
    setDrillFen(positions.fens[0]);
    setDrillLastMove(null);
    setDrillFeedback(null);
    setDrillHint(false);
    setDrillStreak(0);
    setDrillMsg(null);
    setDrillCompleted(false);
    setEarnedXp(null);
  }, [positions.fens]);

  useEffect(() => {
    setStep(total);
    resetDrill();
  }, [lesson.id, total, resetDrill]);

  useEffect(() => {
    if (mode === "drill") resetDrill();
    else clearTimers();
  }, [mode, resetDrill]);

  const userMovePlies = useMemo(
    () =>
      lesson.moves
        .map((_, idx) => idx)
        .filter((idx) => (idx % 2 === 0 ? "w" : "b") === lesson.color),
    [lesson.moves, lesson.color],
  );
  const userMovesDone = userMovePlies.filter((idx) => idx < drillPly).length;
  const drillPct = userMovePlies.length ? Math.round((userMovesDone / userMovePlies.length) * 100) : 0;

  const isUsersTurn =
    mode === "drill" &&
    !drillCompleted &&
    drillPly < total &&
    (drillPly % 2 === 0 ? "w" : "b") === lesson.color;

  useEffect(() => {
    if (mode !== "drill" || drillCompleted || drillPly >= total) return;
    const turnColor = drillPly % 2 === 0 ? "w" : "b";
    if (turnColor !== lesson.color) {
      clearTimers();
      timerRef.current = setTimeout(() => {
        const nextPly = drillPly + 1;
        setDrillFen(positions.fens[nextPly]);
        setDrillLastMove(positions.lastMoves[nextPly]);
        setDrillFeedback(null);
        setDrillHint(false);
        playMoveSanSound(lesson.moves[drillPly]);
        setDrillPly(nextPly);
        if (nextPly >= total) {
          const xp = recordOpeningMastery(lesson.id, drillStreak);
          setEarnedXp(xp);
          setDrillCompleted(true);
          setBurstKey((k) => k + 1);
          playChessSound("celebrate");
        }
      }, 340);
    }
    return clearTimers;
  }, [
    mode,
    drillCompleted,
    drillPly,
    total,
    lesson.color,
    lesson.id,
    lesson.moves,
    positions.fens,
    positions.lastMoves,
    recordOpeningMastery,
    drillStreak,
  ]);

  const handleDrillMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (!isUsersTurn || drillFeedback?.type === "wrong") return false;
      const baseFen = positions.fens[drillPly];
      const expectedSan = lesson.moves[drillPly];
      const expectedUci = positions.ucis[drillPly];

      const c = new Chess(baseFen);
      let moved;
      try {
        moved = c.move({ from, to, promotion });
      } catch {
        return false;
      }

      const playedUci = moved.from + moved.to + (moved.promotion ?? "");
      if (moved.san === expectedSan || playedUci === expectedUci) {
        const nextPly = drillPly + 1;
        const nextStreak = drillStreak + 1;
        setDrillFen(c.fen());
        setDrillLastMove({ from, to });
        setDrillFeedback({ square: to, type: "correct" });
        setDrillHint(false);
        setDrillStreak(nextStreak);

        const note = lesson.stepNotes[nextPly]?.[lang];
        setDrillMsg({
          text: note ? `${t.drillCorrectMove(moved.san)} ${note}` : t.drillCorrectMove(moved.san),
          tone: "ok",
        });

        const remaining = userMovePlies.some((idx) => idx >= nextPly);
        setDrillPly(nextPly);

        if (!remaining || nextPly >= total) {
          const xp = recordOpeningMastery(lesson.id, nextStreak);
          setEarnedXp(xp);
          setDrillCompleted(true);
          setBurstKey((k) => k + 1);
          playChessSound("celebrate");
        } else {
          playChessSound("correct");
        }
        return true;
      }

      setDrillStreak(0);
      playChessSound("wrong");
      setDrillFen(c.fen());
      setDrillLastMove({ from, to });
      setDrillFeedback({ square: to, type: "wrong" });
      setDrillMsg({ text: t.drillWrongMove, tone: "error" });

      clearTimers();
      timerRef.current = setTimeout(() => {
        setDrillFen(baseFen);
        setDrillLastMove(positions.lastMoves[drillPly]);
        setDrillFeedback(null);
      }, 400);
      return true;
    },
    [
      isUsersTurn,
      drillFeedback?.type,
      positions.fens,
      positions.ucis,
      positions.lastMoves,
      drillPly,
      lesson.moves,
      lesson.stepNotes,
      lesson.id,
      drillStreak,
      lang,
      t,
      userMovePlies,
      total,
      recordOpeningMastery,
    ],
  );

  const hintArrows = useMemo(() => {
    if (mode !== "drill" || !drillHint || !isUsersTurn) return [];
    const uci = positions.ucis[drillPly];
    if (!uci || uci.length < 4) return [];
    return [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: "rgba(129, 182, 76, 0.92)" }];
  }, [mode, drillHint, isUsersTurn, positions.ucis, drillPly]);

  const goStep = (next: number) => {
    const clamped = Math.max(0, Math.min(total, next));
    if (clamped === step) return;
    setStep(clamped);
    if (clamped > 0) playMoveSanSound(lesson.moves[clamped - 1]);
    else playChessSound("move");
  };

  const activeNote =
    step === 0 ? t.tapMoveToLearn : lesson.stepNotes[step]?.[lang] ?? lesson.idea[lang];

  return (
    <Card className="space-y-3 relative">
      <ConfettiBurst burstKey={burstKey} />

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <ColorDot color={lesson.color} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#F3F1EC] truncate">{lesson.title[lang]}</h3>
              <p className="text-[11px] text-[#9E9992] truncate">{lesson.subtitle[lang]}</p>
            </div>
          </div>
          {isMastered && (
            <Badge tone="green" className="shrink-0">
              <CheckCircle2 className="w-3 h-3" />
              <span>{t.masteredBadge}</span>
            </Badge>
          )}
        </div>

        <div className="p-1 rounded-xl bg-[#262421] border border-white/[0.06] grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onModeChange("learn")}
            className={`h-8 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              mode === "learn"
                ? "bg-[#3B3834] text-[#F3F1EC] border-b-2 border-[#22201E] shadow-xs"
                : "text-[#9E9992] hover:text-[#F3F1EC]"
            }`}
          >
            <GraduationCap className={`w-3.5 h-3.5 ${mode === "learn" ? "text-[#58B4EE]" : ""}`} />
            <span>{t.modeLearn}</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange("drill")}
            className={`h-8 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              mode === "drill"
                ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33] shadow-xs"
                : "text-[#9E9992] hover:text-[#F3F1EC]"
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>{t.modeDrill}</span>
          </button>
        </div>
      </div>

      <div className="w-full max-w-[min(100%,44dvh)] lg:max-w-[360px] mx-auto">
        <Board
          fen={mode === "learn" ? positions.fens[step] : drillFen}
          orientation={lesson.color === "w" ? "white" : "black"}
          lastMove={mode === "learn" ? positions.lastMoves[step] : drillLastMove}
          arrows={hintArrows}
          feedback={mode === "drill" ? drillFeedback : null}
          onMove={mode === "drill" && isUsersTurn ? handleDrillMove : undefined}
          id={boardId}
        />
      </div>

      {mode === "learn" ? (
        <div className="space-y-2.5">
          <div className="rounded-xl bg-[#262421] border border-white/[0.06] p-3 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-extrabold text-[#F7B731] flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-[#F7B731]" />
                <span>{t.legendMainIdea}</span>
              </span>
              {step > 0 ? (
                <span className="font-mono-num font-extrabold text-[#A3D96C]">
                  {moveLabel(Math.ceil(step / 2), step % 2 === 1 ? "w" : "b", lesson.moves[step - 1])}
                </span>
              ) : (
                <span className="text-[#9E9992]">{t.startPosition}</span>
              )}
            </div>
            <p className="text-xs text-[#D1CCC4] leading-relaxed">{activeNote}</p>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => goStep(0)}
              disabled={step === 0}
              aria-label="Start"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] disabled:opacity-35 flex items-center justify-center"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => goStep(step - 1)}
              disabled={step === 0}
              aria-label="Previous"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] disabled:opacity-35 flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => goStep(step + 1)}
              disabled={step >= total}
              aria-label="Next"
              className="h-8 rounded-lg bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] text-white disabled:opacity-35 flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => goStep(total)}
              disabled={step >= total}
              aria-label="End"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] disabled:opacity-35 flex items-center justify-center"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {lesson.moves.map((san, idx) => {
              const plyNum = idx + 1;
              const active = step === plyNum;
              const prefix = idx % 2 === 0 ? `${idx / 2 + 1}.` : "";
              return (
                <button
                  key={`${lesson.id}-${idx}`}
                  type="button"
                  onClick={() => goStep(plyNum)}
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono-num font-bold transition-colors ${
                    active
                      ? "bg-[#81B64C] text-white"
                      : "bg-[#262421] text-[#C4BFB8] hover:text-[#F3F1EC] border border-white/[0.06]"
                  }`}
                >
                  {prefix}
                  {san}
                </button>
              );
            })}
          </div>

          <Button className="w-full" onClick={() => onModeChange("drill")}>
            <Dumbbell className="w-4 h-4" />
            <span>{t.startDrillCta}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono-num font-bold text-[#B2ADA6]">
                {t.movesStepBadge(userMovesDone, userMovePlies.length)}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono-num font-extrabold text-xs ${
                  drillStreak > 0 ? "text-[#FCD34D]" : "text-[#858079]"
                }`}
              >
                <Flame
                  className={`w-3.5 h-3.5 ${drillStreak > 0 ? "text-[#F7B731] fill-current" : "text-[#858079]"}`}
                />
                <span>{t.streakLabel(drillStreak)}</span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#1E1C1A] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#81B64C] transition-all duration-300"
                style={{ width: `${Math.max(drillPct > 0 ? 8 : 0, drillPct)}%` }}
              />
            </div>
          </div>

          {drillCompleted ? (
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/45 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#A3D96C] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#F7B731]" />
                  <span>{t.drillMasteredTitle}</span>
                </span>
                {earnedXp && (
                  <Badge tone="green" className="font-mono-num">
                    <Zap className="w-3 h-3 fill-current" />
                    {t.xpEarned(earnedXp)}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-[#D1CCC4]">{t.drillMasteredDesc(earnedXp ?? 35)}</p>
            </motion.div>
          ) : drillMsg ? (
            <div
              className={`rounded-xl px-3 py-2 text-xs font-bold flex items-start gap-2 ${
                drillMsg.tone === "ok"
                  ? "bg-[#81B64C]/18 border border-[#81B64C]/35 text-[#A3D96C]"
                  : "bg-[#E05A47]/18 border border-[#E05A47]/30 text-[#F58273]"
              }`}
            >
              {drillMsg.tone === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C] mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{drillMsg.text}</span>
            </div>
          ) : (
            <div className="rounded-xl bg-[#262421] border border-white/[0.06] px-3 py-2 text-xs font-bold text-[#F3F1EC] flex items-center justify-center gap-2">
              <ColorDot color={lesson.color} />
              <span>{isUsersTurn ? t.drillPlayMove(colorLabel(lesson.color, lang)) : t.drillOppThinking}</span>
            </div>
          )}

          {drillCompleted ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={resetDrill}>
                <RotateCcw className="w-4 h-4" />
                <span>{t.drillAgainBtn}</span>
              </Button>
              <Button onClick={onNextLesson}>
                <span>{t.nextOpeningBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setDrillHint(true)} disabled={!isUsersTurn || drillHint}>
                <Lightbulb className="w-4 h-4 text-[#F7B731]" />
                <span>{t.hintBtn}</span>
              </Button>
              <Button variant="ghost" onClick={resetDrill}>
                <RotateCcw className="w-4 h-4" />
                <span>{t.restartBtn}</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
});

/* ==================================================================
   Personalized AI Tutor Chat View
   ================================================================== */

function TutorChatView({
  level,
  levelTitle,
  prompts,
  userSummary,
  hasNames,
  coachName,
  coachAvatar,
  onOpenAccountModal,
}: {
  level: LearnLevel;
  levelTitle: string;
  prompts: readonly string[];
  userSummary?: TutorUserSummary;
  hasNames: boolean;
  coachName: string;
  coachAvatar: string | null;
  onOpenAccountModal: () => void;
}) {
  const { lang } = useStore();
  const t = COPY[lang];
  const [messages, setMessages] = useState<CoachChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMessages([]);
  }, [level]);

  async function askTutor(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const next: CoachChatMessage[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await requestTutorChat({
        lang,
        level,
        question: q,
        messages: next.slice(-4),
        userSummary,
      });
      setMessages((prev) => [...prev, { role: "assistant", text: res.answer }]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: t.coachFallbackChat }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex-1 min-h-0 lg:overflow-y-auto px-4 lg:px-6 pt-4 pb-10 no-scrollbar">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Account Personalization Banner */}
        {userSummary ? (
          <div className="rounded-2xl bg-[#81B64C]/15 border border-[#81B64C]/35 px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-[#A3D96C]">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
            <span>
              {t.tutorPersonalizedBanner(
                userSummary.username,
                userSummary.gamesCount,
                userSummary.whiteWinrate ?? 0,
                userSummary.blackWinrate ?? 0,
              )}
            </span>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3.5 py-3 flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs text-[#B2ADA6] leading-relaxed flex-1 min-w-[200px]">{t.tutorLinkPrompt}</p>
            {!hasNames && (
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="h-8 px-3 rounded-xl bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t.connectAccount}</span>
              </button>
            )}
          </div>
        )}

        {/* Tutor Chat Card */}
        <Card className="space-y-3.5">
          <div className="flex items-start gap-3">
            <CoachAvatar avatar={coachAvatar} name={coachName} size="md" online />
            <div className="flex-1 min-w-0 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-3 text-xs text-[#F3F1EC] leading-relaxed">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A3D96C] mb-1">
                {coachName} · {levelTitle}
              </div>
              {t.tutorWelcome(levelTitle)}
            </div>
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex flex-wrap gap-1.5">
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={loading}
                onClick={() => askTutor(p)}
                className="rounded-xl bg-[#262421] hover:bg-[#383531] border border-white/[0.08] px-3 py-1.5 text-xs font-bold text-[#F3F1EC] text-left transition-colors disabled:opacity-45"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Conversation Thread */}
          {(messages.length > 0 || loading) && (
            <div className="space-y-2.5 pt-1">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-[#81B64C] text-white font-bold rounded-br-xs"
                        : "bg-[#262421] border border-white/[0.07] text-[#F3F1EC] rounded-bl-xs"
                    }`}
                  >
                    {m.role === "assistant" ? renderFormattedMessage(m.text) : m.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3 space-y-2 max-w-[85%]">
                  <Skeleton className="h-3 w-48" />
                  <Skeleton className="h-3 w-36" />
                </div>
              )}
            </div>
          )}

          {/* Clean Chat Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askTutor(input);
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.tutorInputPlaceholder}
              disabled={loading}
              className="flex-1 h-10 rounded-xl bg-[#262421] border border-white/[0.08] px-3.5 text-xs text-[#F3F1EC] placeholder:text-[#858079] outline-none focus:border-[#81B64C] transition-colors"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label={t.send}
              className="h-10 w-10 rounded-xl bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] active:translate-y-[1px] text-white flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              <SendHorizontal className="w-4 h-4" />
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
