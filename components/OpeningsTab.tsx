"use client";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, ChevronDown, Cpu, ExternalLink, Lightbulb, RefreshCw, UserPlus } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import { openingStats, quickDeviation, uciToMove, type OpeningRow } from "@/lib/analyzer";
import { colorLabel, moveLabel } from "@/lib/format";
import { COPY } from "@/lib/i18n";
import type { Deviation, Lang } from "@/lib/types";
import Board from "./Board";
import { useStore } from "./store";
import { Badge, Button, Card, ColorDot, Skeleton, Spinner, WDLBar } from "./ui";

export default function OpeningsTab({
  goAnalyze,
  onOpenAccountModal,
}: {
  goAnalyze: () => void;
  onOpenAccountModal?: () => void;
}) {
  const { lang, games, usernames, refreshGames, loadingGames } = useStore();
  const t = COPY[lang];
  const [colorFilter, setColorFilter] = useState<"all" | "w" | "b">("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [desktopDev, setDesktopDev] = useState<Deviation | null | undefined>(undefined);
  const [desktopDevLoading, setDesktopDevLoading] = useState(false);

  const stats = useMemo(() => openingStats(games), [games]);
  const hasNames = !!(usernames.chesscom || usernames.lichess);

  const filteredRows = useMemo(
    () => stats.rows.filter((r) => (colorFilter === "all" ? true : r.color === colorFilter)),
    [stats.rows, colorFilter],
  );

  const selectedRow = useMemo(() => {
    if (!filteredRows.length) return null;
    return filteredRows.find((r) => `${r.color}-${r.family}` === selectedKey) ?? filteredRows[0];
  }, [filteredRows, selectedKey]);

  // Load deviation preview automatically for the selected opening on desktop 2-column layout
  useEffect(() => {
    if (!selectedRow) return;
    let cancelled = false;
    setDesktopDevLoading(true);
    quickDeviation(selectedRow.lastGame)
      .then((res) => {
        if (!cancelled) setDesktopDev(res);
      })
      .finally(() => {
        if (!cancelled) setDesktopDevLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRow]);

  if (!games.length) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <Card
          title={t.openingAdvisorTitle}
          icon={<BookOpen className="w-5 h-5 text-[#58B4EE]" />}
          className="w-full max-w-md"
        >
          <p className="text-xs text-[#B2ADA6] mb-4 leading-relaxed">{t.openingEmptyDesc}</p>
          {hasNames ? (
            <Button
              className="w-full"
              disabled={loadingGames}
              onClick={() => refreshGames(undefined, true)}
            >
              {loadingGames ? <Spinner /> : <RefreshCw className="w-4 h-4" />}
              <span>{t.loadRecentGames}</span>
            </Button>
          ) : (
            <Button className="w-full" onClick={onOpenAccountModal ?? goAnalyze}>
              <UserPlus className="w-4 h-4" />
              <span>{t.enterUsername}</span>
            </Button>
          )}
        </Card>
      </div>
    );
  }

  const weakest = (color: "w" | "b") => {
    const multi = stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => a.score - b.score)[0];
    return multi ?? stats.rows.filter((r) => r.color === color).sort((a, b) => a.score - b.score)[0];
  };
  const best = (color: "w" | "b") => {
    const multi = stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => b.score - a.score)[0];
    return multi ?? stats.rows.filter((r) => r.color === color).sort((a, b) => b.score - a.score)[0];
  };

  const colorCards = (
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

  const coachTipBox = (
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
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(360px,430px)_1fr] lg:gap-6 lg:px-6 lg:py-4 overflow-hidden">
      {/* MOBILE TOP STICKY COLOR SUMMARY (< lg) */}
      <div className="lg:hidden sticky top-0 z-20 shrink-0 px-3 pt-2.5 pb-2 border-b border-white/[0.06] bg-[#302E2B]/90 backdrop-blur-xs">
        {colorCards}
      </div>

      {/* DESKTOP LEFT COLUMN (lg+): Selected Opening Deviation Board + Color Filters */}
      <div className="hidden lg:flex flex-col gap-3 min-h-0 overflow-y-auto no-scrollbar pb-4">
        {colorCards}
        {selectedRow ? (
          <Card
            title={selectedRow.family}
            icon={<ColorDot color={selectedRow.color} />}
            right={
              <Badge
                tone={selectedRow.score >= 60 ? "green" : selectedRow.score >= 40 ? "yellow" : "red"}
                className="font-mono-num"
              >
                {selectedRow.score}%
              </Badge>
            }
          >
            <DeviationDetail
              row={selectedRow}
              dev={desktopDev}
              loading={desktopDevLoading}
              lang={lang}
              boardId="desktop-opening-board"
            />
          </Card>
        ) : (
          <Card>
            <p className="text-xs text-[#9E9992]">{t.selectOpeningHint}</p>
          </Card>
        )}
      </div>

      {/* RIGHT COLUMN (lg+) / SCROLLABLE BODY (< lg): Coach Tip + Openings List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 lg:px-0 py-2.5 lg:py-0 space-y-2.5 pb-6 no-scrollbar">
        {coachTipBox}

        <ul className="space-y-2">
          {filteredRows.map((r) => {
            const key = `${r.color}-${r.family}`;
            return (
              <OpeningItem
                key={key}
                row={r}
                lang={lang}
                selectedDesktop={selectedRow ? `${selectedRow.color}-${selectedRow.family}` === key : false}
                onSelectDesktop={() => setSelectedKey(key)}
              />
            );
          })}
        </ul>
      </div>
    </div>
  );
}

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
