"use client";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crown,
  Dumbbell,
  ExternalLink,
  Flame,
  GraduationCap,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  Swords,
  Trophy,
  UserPlus,
  XCircle,
  Zap,
} from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openingStats, quickDeviation, uciToMove, type OpeningRow } from "@/lib/analyzer";
import { colorLabel, moveLabel } from "@/lib/format";
import { COPY } from "@/lib/i18n";
import {
  buildOpeningPositions,
  OPENINGS_CATALOG,
  type CatalogOpening,
  type OpeningCategory,
} from "@/lib/openingsCatalog";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import type { Deviation, Lang } from "@/lib/types";
import Board, { type BoardFeedback } from "./Board";
import { useStore } from "./store";
import { Badge, Button, Card, ColorDot, ConfettiBurst, Skeleton, Spinner, WDLBar } from "./ui";

type TabCategory = "my_games" | OpeningCategory;
type StudioMode = "learn" | "drill";

export default function OpeningsTab({
  goAnalyze,
  onOpenAccountModal,
}: {
  goAnalyze: () => void;
  onOpenAccountModal?: () => void;
}) {
  const { lang, games, usernames, refreshGames, loadingGames, openingMastery, hydrated } = useStore();
  const t = COPY[lang];

  const [category, setCategory] = useState<TabCategory>("white_attacks");
  const [catInitialized, setCatInitialized] = useState(false);

  // My Games state
  const [colorFilter, setColorFilter] = useState<"all" | "w" | "b">("all");
  const [selectedMyKey, setSelectedMyKey] = useState<string | null>(null);
  const [desktopDev, setDesktopDev] = useState<Deviation | null | undefined>(undefined);
  const [desktopDevLoading, setDesktopDevLoading] = useState(false);

  // Catalog Learn/Drill state
  const [selectedOpeningId, setSelectedOpeningId] = useState<string>(OPENINGS_CATALOG[0].id);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [studioMode, setStudioMode] = useState<StudioMode>("learn");

  // Default smartly on first load: My Games if user has games, otherwise White Attacks
  useEffect(() => {
    if (!hydrated || catInitialized) return;
    setCatInitialized(true);
    setCategory(games.length > 0 ? "my_games" : "white_attacks");
  }, [hydrated, catInitialized, games.length]);

  const stats = useMemo(() => openingStats(games), [games]);
  const hasNames = !!(usernames.chesscom || usernames.lichess);

  const filteredMyRows = useMemo(
    () => stats.rows.filter((r) => (colorFilter === "all" ? true : r.color === colorFilter)),
    [stats.rows, colorFilter],
  );

  const activeMyRow = useMemo(() => {
    if (!filteredMyRows.length) return null;
    return filteredMyRows.find((r) => `${r.color}-${r.family}` === selectedMyKey) ?? filteredMyRows[0];
  }, [filteredMyRows, selectedMyKey]);

  useEffect(() => {
    if (category !== "my_games" || !activeMyRow) return;
    let cancelled = false;
    setDesktopDevLoading(true);
    quickDeviation(activeMyRow.lastGame)
      .then((res) => {
        if (!cancelled) setDesktopDev(res);
      })
      .finally(() => {
        if (!cancelled) setDesktopDevLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, activeMyRow]);

  const catalogInCategory = useMemo(() => {
    if (category === "my_games") return [];
    return OPENINGS_CATALOG.filter((o) => o.category === category);
  }, [category]);

  // Keep desktop selection aligned when switching catalog categories
  useEffect(() => {
    if (category === "my_games") return;
    if (!catalogInCategory.some((o) => o.id === selectedOpeningId) && catalogInCategory[0]) {
      setSelectedOpeningId(catalogInCategory[0].id);
    }
  }, [category, catalogInCategory, selectedOpeningId]);

  const activeCatalogOpening = useMemo(() => {
    if (category === "my_games") return null;
    return catalogInCategory.find((o) => o.id === selectedOpeningId) ?? catalogInCategory[0] ?? null;
  }, [category, catalogInCategory, selectedOpeningId]);

  const selectCategory = (next: TabCategory) => {
    setCategory(next);
    setMobileDetailOpen(false);
    setStudioMode("learn");
  };

  const openCatalogCard = (opening: CatalogOpening) => {
    setSelectedOpeningId(opening.id);
    setMobileDetailOpen(true);
  };

  const goNextOpening = () => {
    if (!catalogInCategory.length || !activeCatalogOpening) return;
    const idx = catalogInCategory.findIndex((o) => o.id === activeCatalogOpening.id);
    const nxt = catalogInCategory[(idx + 1) % catalogInCategory.length];
    if (nxt) {
      setSelectedOpeningId(nxt.id);
      setStudioMode("learn");
    }
  };

  const categoryTabs: {
    id: TabCategory;
    label: string;
    Icon: typeof BookOpen;
    color: string;
    count?: number;
  }[] = [
    {
      id: "my_games",
      label: t.openCatMyGames,
      Icon: BookOpen,
      color: "text-[#58B4EE]",
      count: stats.rows.length > 0 ? stats.rows.length : undefined,
    },
    { id: "white_attacks", label: t.openCatWhite, Icon: Swords, color: "text-[#81B64C]", count: 4 },
    { id: "black_defenses", label: t.openCatBlack, Icon: Shield, color: "text-[#58B4EE]", count: 4 },
    { id: "legends_traps", label: t.openCatLegends, Icon: Crown, color: "text-[#F7B731]", count: 5 },
  ];

  const masteredTotal = OPENINGS_CATALOG.filter((o) => openingMastery[o.id]).length;

  const weakest = (color: "w" | "b") => {
    const multi = stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => a.score - b.score)[0];
    return multi ?? stats.rows.filter((r) => r.color === color).sort((a, b) => a.score - b.score)[0];
  };
  const best = (color: "w" | "b") => {
    const multi = stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => b.score - a.score)[0];
    return multi ?? stats.rows.filter((r) => r.color === color).sort((a, b) => b.score - a.score)[0];
  };

  const colorCards = games.length > 0 && (
    <div className="grid grid-cols-2 gap-2">
      {stats.colors.map((c) => {
        const isSelected = colorFilter === c.color;
        return (
          <button
            key={c.color}
            type="button"
            onClick={() => setColorFilter((prev) => (prev === c.color ? "all" : c.color))}
            className={`rounded-2xl p-2.5 text-left border transition-all active:scale-[0.98] ${
              isSelected
                ? "bg-[#383531] border-[#81B64C]/65 ring-1 ring-[#81B64C]/35"
                : "bg-[#302E2B] border-white/[0.06] hover:border-white/[0.14]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#D1CCC4] flex items-center gap-1.5 font-bold">
                <ColorDot color={c.color} />
                <span>{t.asColor(colorLabel(c.color, lang))}</span>
              </span>
              <span className="text-sm font-extrabold font-mono-num text-[#F3F1EC]">{c.winrate}%</span>
            </div>
            <div className="text-[10px] text-[#9E9992] font-mono-num mt-1 mb-1.5">
              {t.wdlShort(c.win, c.draw, c.loss)}
            </div>
            <WDLBar win={c.win} draw={c.draw} loss={c.loss} />
          </button>
        );
      })}
    </div>
  );

  const coachTipBox = games.length > 0 && (
    <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3 space-y-1.5">
      <div className="text-xs font-extrabold text-[#F7B731] flex items-center gap-1.5">
        <Lightbulb className="w-4 h-4 text-[#F7B731]" />
        <span>{t.coachTipTitle}</span>
      </div>
      {(["w", "b"] as const).map((color) => {
        const w = weakest(color);
        const b = best(color);
        return (
          <p key={color} className="text-xs text-[#D1CCC4] leading-relaxed">
            <b className="text-[#F3F1EC]">{colorLabel(color, lang)}:</b>{" "}
            {b ? (
              <>
                {t.bestOpening} <span className="text-[#A3D96C] font-bold">{b.family}</span> (
                <span className="font-mono-num">{b.score}%</span>).{" "}
              </>
            ) : (
              `${t.notEnoughGames} `
            )}
            {w && w !== b && w.score < 50 && (
              <>
                {t.weakOpening} <span className="text-[#F58273] font-bold">{w.family}</span> (
                <span className="font-mono-num">{w.score}%</span>).
              </>
            )}
          </p>
        );
      })}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Sticky Clean 4-Category Pill Switcher */}
      <div className="sticky top-0 z-20 shrink-0 px-3 lg:px-6 py-2 border-b border-white/[0.06] bg-[#302E2B]/95 backdrop-blur-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {categoryTabs.map((item) => {
              const active = category === item.id;
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectCategory(item.id)}
                  className={`h-8 shrink-0 whitespace-nowrap rounded-xl px-3 text-xs font-bold flex items-center gap-1.5 transition-all ${
                    active
                      ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33] shadow-xs"
                      : "bg-[#262421] text-[#B2ADA6] border border-white/[0.06] hover:text-[#F3F1EC]"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? "text-white" : item.color}`} />
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono-num text-[10px] px-1 rounded ${
                        active ? "bg-black/20 text-white" : "bg-white/[0.06] text-[#9E9992]"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {masteredTotal > 0 && (
            <div className="hidden sm:flex items-center gap-1 shrink-0 rounded-xl bg-[#262421] border border-white/[0.06] px-2.5 py-1.5 text-[11px] font-extrabold font-mono-num text-[#A3D96C]">
              <Trophy className="w-3.5 h-3.5 text-[#F7B731]" />
              <span>
                {masteredTotal}/{OPENINGS_CATALOG.length}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ================= MY GAMES CATEGORY ================= */}
      {category === "my_games" ? (
        !games.length ? (
          <div className="flex-1 min-h-0 overflow-y-auto flex items-center justify-center px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6">
            <Card
              title={t.openingAdvisorTitle}
              icon={<BookOpen className="w-5 h-5 text-[#58B4EE]" />}
              className="w-full max-w-md space-y-3"
            >
              <p className="text-xs text-[#B2ADA6] leading-relaxed">{t.openingEmptyDesc}</p>
              <div className="space-y-2">
                {hasNames ? (
                  <Button className="w-full" disabled={loadingGames} onClick={() => refreshGames(undefined, true)}>
                    {loadingGames ? <Spinner /> : <RefreshCw className="w-4 h-4" />}
                    <span>{t.loadRecentGames}</span>
                  </Button>
                ) : (
                  <Button className="w-full" onClick={onOpenAccountModal ?? goAnalyze}>
                    <UserPlus className="w-4 h-4" />
                    <span>{t.enterUsername}</span>
                  </Button>
                )}
                <Button variant="secondary" className="w-full" onClick={() => selectCategory("white_attacks")}>
                  <Swords className="w-4 h-4 text-[#81B64C]" />
                  <span>{t.openCatWhite}</span>
                </Button>
              </div>
            </Card>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(360px,440px)_1fr] lg:gap-6 lg:px-6 lg:py-4 overflow-hidden">
            {/* Desktop Left: Color Summary + Selected Personal Opening Deviation Board */}
            <div className="hidden lg:flex flex-col gap-3 min-h-0 overflow-y-auto no-scrollbar pb-4">
              {colorCards}
              {activeMyRow && (
                <Card
                  title={activeMyRow.family}
                  icon={<ColorDot color={activeMyRow.color} />}
                  right={
                    <Badge
                      tone={activeMyRow.score >= 60 ? "green" : activeMyRow.score >= 40 ? "yellow" : "red"}
                      className="font-mono-num"
                    >
                      {activeMyRow.score}%
                    </Badge>
                  }
                >
                  <DeviationDetail
                    row={activeMyRow}
                    dev={desktopDev}
                    loading={desktopDevLoading}
                    lang={lang}
                    boardId="desktop-opening-board"
                  />
                </Card>
              )}
            </div>

            {/* Right / Mobile Scrollable List */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 lg:px-0 pt-2.5 lg:pt-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6 space-y-2.5 no-scrollbar">
              <div className="lg:hidden">{colorCards}</div>
              {coachTipBox}
              <ul className="space-y-2">
                {filteredMyRows.map((r) => {
                  const key = `${r.color}-${r.family}`;
                  const isDesktopSelected = activeMyRow
                    ? `${activeMyRow.color}-${activeMyRow.family}` === key
                    : false;
                  return (
                    <OpeningItem
                      key={key}
                      row={r}
                      lang={lang}
                      selectedDesktop={isDesktopSelected}
                      onSelectDesktop={() => setSelectedMyKey(key)}
                    />
                  );
                })}
              </ul>
            </div>
          </div>
        )
      ) : (
        /* ================= CATALOG CATEGORIES (White Attacks / Black Defenses / Legends & Traps) ================= */
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(400px,470px)_1fr] lg:gap-6 lg:px-6 lg:py-4 overflow-hidden">
          {/* DESKTOP LEFT: Focused Learn & Drill Studio */}
          <div className="hidden lg:flex flex-col min-h-0 overflow-y-auto no-scrollbar pb-4">
            {activeCatalogOpening && (
              <OpeningStudio
                key={activeCatalogOpening.id}
                opening={activeCatalogOpening}
                mode={studioMode}
                onModeChange={setStudioMode}
                onNextOpening={goNextOpening}
                boardId={`desktop-studio-${activeCatalogOpening.id}`}
              />
            )}
          </div>

          {/* RIGHT (Desktop: Card List) / MOBILE: Either Clean Card Grid OR Focused Mobile Studio */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 lg:px-0 pt-3 lg:pt-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6 no-scrollbar">
            {/* Mobile Focused Studio View */}
            {mobileDetailOpen && activeCatalogOpening ? (
              <div className="lg:hidden space-y-2.5">
                <button
                  type="button"
                  onClick={() => setMobileDetailOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B2ADA6] hover:text-[#F3F1EC] py-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.backToOpenings}</span>
                </button>
                <OpeningStudio
                  key={`mobile-${activeCatalogOpening.id}`}
                  opening={activeCatalogOpening}
                  mode={studioMode}
                  onModeChange={setStudioMode}
                  onNextOpening={goNextOpening}
                  boardId={`mobile-studio-${activeCatalogOpening.id}`}
                />
              </div>
            ) : null}

            {/* Clean Opening Cards (Always visible on Desktop; visible on Mobile when not in Studio) */}
            <div className={`${mobileDetailOpen ? "hidden lg:block" : "block"} space-y-2.5`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                {catalogInCategory.map((item) => {
                  const isSelected = activeCatalogOpening?.id === item.id;
                  const mastery = openingMastery[item.id];
                  const userMovesCount = item.moves.filter(
                    (_, idx) => (idx % 2 === 0 ? "w" : "b") === item.color,
                  ).length;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openCatalogCard(item)}
                      className={`w-full text-left rounded-2xl p-3.5 border transition-all active:scale-[0.99] shadow-xs space-y-2 ${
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
                        <div className="flex items-center gap-1.5 shrink-0">
                          {mastery ? (
                            <Badge tone="green">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{t.masteredBadge}</span>
                            </Badge>
                          ) : (
                            <Badge tone={item.category === "legends_traps" ? "yellow" : "slate"}>
                              {item.tag[lang]}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-[#B2ADA6] leading-snug">{item.subtitle[lang]}</p>

                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono-num text-[#9E9992]">
                        <span className="flex items-center gap-2">
                          <span>{t.movesCount(userMovesCount)}</span>
                          <span>·</span>
                          <span className="font-sans text-[#A3D96C] font-bold">
                            {t.modeLearn} &amp; {t.modeDrill}
                          </span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#81B64C]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================================================================
   Focused Opening Studio: Learn (Step-Through) + Drill (Play Book Moves)
   ================================================================== */

const OpeningStudio = memo(function OpeningStudio({
  opening,
  mode,
  onModeChange,
  onNextOpening,
  boardId,
}: {
  opening: CatalogOpening;
  mode: StudioMode;
  onModeChange: (m: StudioMode) => void;
  onNextOpening: () => void;
  boardId: string;
}) {
  const { lang, openingMastery, recordOpeningMastery } = useStore();
  const t = COPY[lang];
  const positions = useMemo(() => buildOpeningPositions(opening), [opening]);
  const total = opening.moves.length;
  const isMastered = Boolean(openingMastery[opening.id]);

  // LEARN STATE
  const [learnStep, setLearnStep] = useState<number>(total);

  // DRILL STATE
  const [drillPly, setDrillPly] = useState<number>(0);
  const [drillFen, setDrillFen] = useState<string>(positions.fens[0]);
  const [drillLastMove, setDrillLastMove] = useState<{ from: string; to: string } | null>(null);
  const [drillFeedback, setDrillFeedback] = useState<BoardFeedback | null>(null);
  const [drillHint, setDrillHint] = useState(false);
  const [drillStreak, setDrillStreak] = useState(0);
  const [drillMsg, setDrillMsg] = useState<{ text: string; tone: "ok" | "error" | "info" } | null>(null);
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

  useEffect(() => {
    return clearTimers;
  }, []);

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
    setLearnStep(total);
    resetDrill();
  }, [opening.id, total, resetDrill]);

  useEffect(() => {
    if (mode === "drill") {
      resetDrill();
    } else {
      clearTimers();
    }
  }, [mode, resetDrill]);

  // Count how many user-side moves exist in this line
  const userMovePlies = useMemo(
    () =>
      opening.moves
        .map((_, idx) => idx)
        .filter((idx) => (idx % 2 === 0 ? "w" : "b") === opening.color),
    [opening.moves, opening.color],
  );
  const userMovesDone = userMovePlies.filter((idx) => idx < drillPly).length;
  const drillPct = userMovePlies.length ? Math.round((userMovesDone / userMovePlies.length) * 100) : 0;

  const isUsersTurnInDrill =
    mode === "drill" &&
    !drillCompleted &&
    drillPly < total &&
    (drillPly % 2 === 0 ? "w" : "b") === opening.color;

  // Auto-play opponent replies during Drill mode
  useEffect(() => {
    if (mode !== "drill" || drillCompleted) return;
    if (drillPly >= total) {
      return;
    }
    const turnColor = drillPly % 2 === 0 ? "w" : "b";
    if (turnColor !== opening.color) {
      clearTimers();
      timerRef.current = setTimeout(() => {
        const nextPly = drillPly + 1;
        setDrillFen(positions.fens[nextPly]);
        setDrillLastMove(positions.lastMoves[nextPly]);
        setDrillFeedback(null);
        setDrillHint(false);
        playMoveSanSound(opening.moves[drillPly]);
        setDrillPly(nextPly);

        if (nextPly >= total) {
          const xp = recordOpeningMastery(opening.id, drillStreak);
          setEarnedXp(xp);
          setDrillCompleted(true);
          setBurstKey((k) => k + 1);
          playChessSound("celebrate");
        }
      }, 380);
    }
    return clearTimers;
  }, [
    mode,
    drillCompleted,
    drillPly,
    total,
    opening.color,
    opening.id,
    opening.moves,
    positions.fens,
    positions.lastMoves,
    recordOpeningMastery,
    drillStreak,
  ]);

  const handleDrillMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (!isUsersTurnInDrill || drillFeedback?.type === "wrong") return false;
      const baseFen = positions.fens[drillPly];
      const expectedSan = opening.moves[drillPly];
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

        const noteForStep = opening.stepNotes[nextPly]?.[lang];
        setDrillMsg({
          text: noteForStep ? `${t.drillCorrectMove(moved.san)} ${noteForStep}` : t.drillCorrectMove(moved.san),
          tone: "ok",
        });

        // Check if this was the final user move (or final move in line)
        const remainingUserMoves = userMovePlies.some((idx) => idx >= nextPly);
        setDrillPly(nextPly);

        if (!remainingUserMoves || nextPly >= total) {
          const xp = recordOpeningMastery(opening.id, nextStreak);
          setEarnedXp(xp);
          setDrillCompleted(true);
          setBurstKey((k) => k + 1);
          playChessSound("celebrate");
        } else {
          playChessSound("correct");
        }
        return true;
      }

      // Wrong move -> brief shake and snap back cleanly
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
      }, 420);
      return true;
    },
    [
      isUsersTurnInDrill,
      drillFeedback?.type,
      positions.fens,
      positions.ucis,
      positions.lastMoves,
      drillPly,
      opening.moves,
      opening.stepNotes,
      opening.id,
      drillStreak,
      lang,
      t,
      userMovePlies,
      total,
      recordOpeningMastery,
    ],
  );

  const drillHintArrows = useMemo(() => {
    if (mode !== "drill" || !drillHint || !isUsersTurnInDrill) return [];
    const uci = positions.ucis[drillPly];
    if (!uci || uci.length < 4) return [];
    return [{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: "rgba(129, 182, 76, 0.92)" }];
  }, [mode, drillHint, isUsersTurnInDrill, positions.ucis, drillPly]);

  const goLearnStep = (next: number) => {
    const clamped = Math.max(0, Math.min(total, next));
    if (clamped === learnStep) return;
    setLearnStep(clamped);
    if (clamped > 0) {
      playMoveSanSound(opening.moves[clamped - 1]);
    } else {
      playChessSound("move");
    }
  };

  const activeLearnNote =
    learnStep === 0 ? t.tapMoveToLearn : opening.stepNotes[learnStep]?.[lang] ?? opening.idea[lang];

  return (
    <Card className="space-y-3 relative">
      <ConfettiBurst burstKey={burstKey} />

      {/* Studio Header: Title + Mastery Badge + Learn | Drill Switcher */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <ColorDot color={opening.color} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#F3F1EC] truncate">{opening.title[lang]}</h3>
              <p className="text-[11px] text-[#9E9992] truncate">{opening.subtitle[lang]}</p>
            </div>
          </div>
          {isMastered ? (
            <Badge tone="green" className="shrink-0">
              <CheckCircle2 className="w-3 h-3" />
              <span>{t.masteredBadge}</span>
            </Badge>
          ) : (
            <Badge tone={opening.category === "legends_traps" ? "yellow" : "slate"} className="shrink-0">
              {opening.tag[lang]}
            </Badge>
          )}
        </div>

        {/* Clean 2-Mode Switcher: Learn | Drill */}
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

      {/* Interactive Chessboard */}
      <div className="w-full max-w-[min(100%,42dvh)] lg:max-w-[360px] mx-auto">
        <Board
          fen={mode === "learn" ? positions.fens[learnStep] : drillFen}
          orientation={opening.color === "w" ? "white" : "black"}
          lastMove={mode === "learn" ? positions.lastMoves[learnStep] : drillLastMove}
          arrows={drillHintArrows}
          feedback={mode === "drill" ? drillFeedback : null}
          onMove={mode === "drill" && isUsersTurnInDrill ? handleDrillMove : undefined}
          id={boardId}
        />
      </div>

      {/* ================= LEARN CONTROLS ================= */}
      {mode === "learn" ? (
        <div className="space-y-2.5">
          {/* 1-Sentence Coaching Idea Box */}
          <div className="rounded-xl bg-[#262421] border border-white/[0.06] p-3 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-extrabold text-[#F7B731] flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-[#F7B731]" />
                <span>{t.legendMainIdea}</span>
              </span>
              {learnStep > 0 ? (
                <span className="font-mono-num font-extrabold text-[#A3D96C]">
                  {moveLabel(Math.ceil(learnStep / 2), learnStep % 2 === 1 ? "w" : "b", opening.moves[learnStep - 1])}
                </span>
              ) : (
                <span className="text-[#9E9992]">{t.startPosition}</span>
              )}
            </div>
            <p className="text-xs text-[#D1CCC4] leading-relaxed">{activeLearnNote}</p>
          </div>

          {/* Step Buttons */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => goLearnStep(0)}
              disabled={learnStep === 0}
              aria-label="Start"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] disabled:opacity-35 flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => goLearnStep(learnStep - 1)}
              disabled={learnStep === 0}
              aria-label="Previous"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] disabled:opacity-35 flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => goLearnStep(learnStep + 1)}
              disabled={learnStep >= total}
              aria-label="Next"
              className="h-8 rounded-lg bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] text-white disabled:opacity-35 flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => goLearnStep(total)}
              disabled={learnStep >= total}
              aria-label="End"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] disabled:opacity-35 flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Clickable Move Chips */}
          <div className="flex flex-wrap gap-1">
            {opening.moves.map((san, idx) => {
              const plyNum = idx + 1;
              const active = learnStep === plyNum;
              const prefix = idx % 2 === 0 ? `${idx / 2 + 1}.` : "";
              return (
                <button
                  key={`${opening.id}-${idx}`}
                  type="button"
                  onClick={() => goLearnStep(plyNum)}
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
        /* ================= DRILL MODE CONTROLS ================= */
        <div className="space-y-2.5">
          {/* Progress Bar + Live Drill Streak */}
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

          {/* Drill Status / Mastery Banner */}
          {drillCompleted ? (
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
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
              <p className="text-[11px] text-[#D1CCC4] leading-relaxed">
                {t.drillMasteredDesc(earnedXp ?? 35)}
              </p>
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
              <span className="leading-snug">{drillMsg.text}</span>
            </div>
          ) : (
            <div className="rounded-xl bg-[#262421] border border-white/[0.06] px-3 py-2 text-xs font-bold text-[#F3F1EC] flex items-center justify-center gap-2">
              <ColorDot color={opening.color} />
              <span>
                {isUsersTurnInDrill ? t.drillPlayMove(colorLabel(opening.color, lang)) : t.drillOppThinking}
              </span>
            </div>
          )}

          {/* Action Buttons */}
          {drillCompleted ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={resetDrill}>
                <RotateCcw className="w-4 h-4" />
                <span>{t.drillAgainBtn}</span>
              </Button>
              <Button onClick={onNextOpening}>
                <span>{t.nextOpeningBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setDrillHint(true)} disabled={!isUsersTurnInDrill || drillHint}>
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
   Personal Game Deviation Viewer (My Games)
   ================================================================== */

function DeviationDetail({
  row,
  dev,
  loading,
  lang,
  boardId,
}: {
  row: OpeningRow;
  dev: Deviation | null | undefined;
  loading: boolean;
  lang: Lang;
  boardId: string;
}) {
  const t = COPY[lang];

  const arrows = useMemo(() => {
    if (!dev) return [];
    const list: { from: string; to: string; color?: string }[] = [];
    for (const a of dev.byUser ? dev.alternatives.slice(0, 1) : []) {
      try {
        const c = new Chess(dev.fenBefore);
        const m = c.move(a.san);
        list.push({ from: m.from, to: m.to, color: "rgba(129, 182, 76, 0.88)" });
      } catch {}
    }
    return list;
  }, [dev]);

  const engineArrow = useMemo(() => {
    if (!dev?.engineSuggestion || !dev.byUser) return null;
    try {
      const c = new Chess(dev.fenBefore);
      const m = c.move(dev.engineSuggestion);
      return uciToMove(dev.fenBefore, m.from + m.to + (m.promotion ?? ""))
        ? { from: m.from, to: m.to, color: "rgba(129, 182, 76, 0.88)" }
        : null;
    } catch {
      return null;
    }
  }, [dev]);

  if (loading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-56 w-56 mx-auto rounded-xl" />
      </div>
    );
  }
  if (!dev) {
    return <p className="text-xs text-[#B2ADA6]">{t.allBookOpening}</p>;
  }

  return (
    <div className="space-y-2.5">
      <div className="text-xs">
        <div className="text-[10px] uppercase tracking-wider text-[#F7B731] font-extrabold mb-0.5">
          {t.firstDeviationLabel}
        </div>
        <b className="font-mono-num text-[#F3F1EC]">{moveLabel(dev.moveNumber, dev.color, dev.san)}</b>{" "}
        {dev.byUser ? (
          <span className="text-[#FCD34D] font-semibold">{t.youTag}</span>
        ) : (
          <span className="text-[#7CC7F5] font-semibold">{t.oppTag}</span>
        )}
      </div>
      <div className="w-full max-w-[260px] lg:max-w-[320px] mx-auto">
        <Board
          fen={dev.fenBefore}
          orientation={row.color === "w" ? "white" : "black"}
          arrows={engineArrow ? [engineArrow] : arrows}
          id={boardId}
        />
      </div>
      {dev.alternatives.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold text-[#B2ADA6] mb-1">
            {dev.byUser ? t.masterBestLines : t.masterChoicesHere}
          </p>
          <div className="space-y-1">
            {dev.alternatives.map((a) => (
              <div
                key={a.san}
                className="flex justify-between text-xs rounded-xl bg-[#262421] border border-white/[0.06] px-3 py-1.5 font-mono-num"
              >
                <b className="text-[#A3D96C]">{a.san}</b>
                <span className="text-[#B2ADA6]">
                  {a.scoreForMover}% {t.scoreSuffix}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {dev.engineSuggestion && (
        <p className="text-xs text-[#D1CCC4] flex items-center gap-1.5">
          <Cpu className="w-4 h-4 text-[#81B64C]" />
          <span>
            {t.suggestionPrefix} <b className="text-[#A3D96C] font-mono-num">{dev.engineSuggestion}</b>
          </span>
        </p>
      )}
      {row.lastGame.platform !== "bot" && (
        <a
          href={row.lastGame.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-[#A3D96C] hover:underline font-bold"
        >
          <span>{t.openSampleGame}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}

const OpeningItem = memo(function OpeningItem({
  row,
  lang,
  selectedDesktop,
  onSelectDesktop,
}: {
  row: OpeningRow;
  lang: Lang;
  selectedDesktop: boolean;
  onSelectDesktop: () => void;
}) {
  const t = COPY[lang];
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dev, setDev] = useState<Deviation | null | undefined>(undefined);

  async function handleClick() {
    onSelectDesktop();
    const next = !open;
    setOpen(next);
    if (next && dev === undefined) {
      setLoading(true);
      setDev(await quickDeviation(row.lastGame));
      setLoading(false);
    }
  }

  return (
    <li
      className={`rounded-2xl border overflow-hidden shadow-xs transition-colors ${
        selectedDesktop
          ? "bg-[#383531] lg:border-[#81B64C]/65 lg:ring-1 lg:ring-[#81B64C]/30 border-white/[0.06]"
          : "bg-[#302E2B] border-white/[0.06]"
      }`}
    >
      <button
        type="button"
        className="w-full p-3 text-left transition-colors hover:bg-white/[0.02] active:scale-[0.99]"
        onClick={handleClick}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-xs text-[#F3F1EC] truncate flex items-center gap-2">
            <ColorDot color={row.color} />
            <span className="truncate">{row.family}</span>
            <span className="text-[10px] font-normal text-[#9E9992] shrink-0">
              ({colorLabel(row.color, lang)})
            </span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge
              tone={row.score >= 60 ? "green" : row.score >= 40 ? "yellow" : "red"}
              className="font-mono-num"
            >
              {row.score}%
            </Badge>
            <ChevronDown
              className={`lg:hidden w-4 h-4 text-[#9E9992] transition-transform duration-200 ${
                open ? "rotate-180" : ""
              }`}
            />
          </div>
        </div>
        <div className="flex items-center gap-3 mt-2">
          <div className="flex-1">
            <WDLBar win={row.win} draw={row.draw} loss={row.loss} />
          </div>
          <span className="text-[11px] text-[#9E9992] font-mono-num whitespace-nowrap">
            {t.wdlShort(row.win, row.draw, row.loss)}
          </span>
        </div>
      </button>

      {/* Mobile-only inline accordion (Desktop uses the left dedicated preview panel) */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="lg:hidden border-t border-white/[0.06]"
          >
            <div className="p-3 bg-[#262421]">
              <DeviationDetail
                row={row}
                dev={dev}
                loading={loading}
                lang={lang}
                boardId={`op-${row.color}-${row.family}`}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
});
