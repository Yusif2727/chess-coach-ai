"use client";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, ChevronDown, Cpu, ExternalLink, Lightbulb, RefreshCw, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { openingStats, quickDeviation, uciToMove, type OpeningRow } from "@/lib/analyzer";
import { fetchAllGames } from "@/lib/fetchGames";
import { COLOR_LABEL, moveLabel } from "@/lib/format";
import type { Deviation } from "@/lib/types";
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
  const { games, usernames, setGames } = useStore();
  const [loading, setLoading] = useState(false);
  const [colorFilter, setColorFilter] = useState<"all" | "w" | "b">("all");
  const stats = useMemo(() => openingStats(games), [games]);
  const hasNames = !!(usernames.chesscom || usernames.lichess);

  if (!games.length) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <Card title="Açılış Məsləhətçisi" icon={<BookOpen className="w-4 h-4" />} className="w-full">
          <p className="text-xs text-[#8E95A2] mb-3">
            Açılış repertuarı və nəzəriyyədən yayınma analizi üçün son oyunlarını yüklə.
          </p>
          {hasNames ? (
            <Button
              className="w-full"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                const r = await fetchAllGames(usernames);
                setGames(r.games);
                setLoading(false);
              }}
            >
              {loading ? <Spinner /> : <RefreshCw className="w-4 h-4" />}
              <span>Son 20 oyunu yüklə</span>
            </Button>
          ) : (
            <Button className="w-full" onClick={onOpenAccountModal ?? goAnalyze}>
              <UserPlus className="w-4 h-4" />
              <span>İstifadəçi adını daxil et</span>
            </Button>
          )}
        </Card>
      </div>
    );
  }

  const weakest = (color: "w" | "b") =>
    stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => a.score - b.score)[0];
  const best = (color: "w" | "b") =>
    stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => b.score - a.score)[0];

  const filteredRows = stats.rows.filter((r) => (colorFilter === "all" ? true : r.color === colorFilter));

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Compact Top Color Summary & Filter Strip */}
      <div className="shrink-0 px-3 pt-2.5 pb-2 border-b border-white/[0.06] bg-[#111318] space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {stats.colors.map((c) => {
            const isSelected = colorFilter === c.color;
            return (
              <button
                key={c.color}
                type="button"
                onClick={() => setColorFilter((prev) => (prev === c.color ? "all" : c.color))}
                className={`rounded-xl p-2.5 text-left border transition-all active:scale-[0.98] ${
                  isSelected
                    ? "bg-[#1C2028] border-[#6B9E78]/45"
                    : "bg-[#15171C] border-white/[0.08] hover:border-white/[0.14]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#A0A6B2] flex items-center gap-1.5 font-medium">
                    <ColorDot color={c.color} />
                    <span>{COLOR_LABEL[c.color]} ilə</span>
                  </span>
                  <span className="text-sm font-bold font-mono-num text-[#ECEEF2]">{c.winrate}%</span>
                </div>
                <div className="text-[10px] text-[#7D8492] font-mono-num mt-1 mb-1.5">
                  {c.games} oyun · {c.win}Q / {c.draw}H / {c.loss}M
                </div>
                <WDLBar win={c.win} draw={c.draw} loss={c.loss} />
              </button>
            );
          })}
        </div>

        {/* Horizontal Filter Pills */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {(
              [
                ["all", "Hamısı"],
                ["w", "Ağ ilə"],
                ["b", "Qara ilə"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setColorFilter(k)}
                className={`h-7 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  colorFilter === k
                    ? "bg-[#6B9E78] text-[#0D0E11] font-semibold"
                    : "bg-[#15171C] text-[#8E95A2] border border-white/[0.06]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-[#6E7582] font-mono-num">
            {filteredRows.length} açılış · {Math.min(20, games.length)} oyun
          </span>
        </div>
      </div>

      {/* Scrollable In-Place Openings & Recommendations List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 space-y-2.5 no-scrollbar">
        {/* Compact Recommendations Box */}
        <div className="rounded-xl bg-[#15171C] border border-white/[0.08] p-3 space-y-1.5">
          <div className="text-xs font-semibold text-[#86B893] flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Repertuar Tövsiyələri</span>
          </div>
          {(["w", "b"] as const).map((color) => {
            const w = weakest(color);
            const b = best(color);
            return (
              <p key={color} className="text-xs text-[#C5C9D3] leading-relaxed">
                <b className="text-[#ECEEF2]">{COLOR_LABEL[color]}:</b>{" "}
                {b ? (
                  <>
                    Ən uğurlu <span className="text-[#86B893] font-medium">{b.family}</span> (
                    <span className="font-mono-num">{b.score}%</span>).{" "}
                  </>
                ) : (
                  "Kifayət qədər oyun yoxdur. "
                )}
                {w && w !== b && w.score < 50 && (
                  <>
                    Zəif nəticə: <span className="text-[#E57373] font-medium">{w.family}</span> (
                    <span className="font-mono-num">{w.score}%</span>).
                  </>
                )}
              </p>
            );
          })}
        </div>

        {/* Opening Accordion Cards */}
        <ul className="space-y-2">
          {filteredRows.map((r) => (
            <OpeningItem key={`${r.color}-${r.family}`} row={r} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function OpeningItem({ row }: { row: OpeningRow }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dev, setDev] = useState<Deviation | null | undefined>(undefined);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && dev === undefined) {
      setLoading(true);
      setDev(await quickDeviation(row.lastGame));
      setLoading(false);
    }
  }

  const arrows = useMemo(() => {
    if (!dev) return [];
    const list: { from: string; to: string; color?: string }[] = [];
    const played = new Chess(dev.fenBefore);
    try {
      const m = played.move(dev.san);
      list.push({ from: m.from, to: m.to, color: "rgba(217, 92, 92, 0.85)" });
    } catch {}
    for (const a of dev.byUser ? dev.alternatives.slice(0, 2) : []) {
      try {
        const c = new Chess(dev.fenBefore);
        const m = c.move(a.san);
        list.push({ from: m.from, to: m.to, color: "rgba(107, 158, 120, 0.88)" });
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
        ? { from: m.from, to: m.to, color: "rgba(104, 151, 187, 0.85)" }
        : null;
    } catch {
      return null;
    }
  }, [dev]);

  return (
    <li className="rounded-xl bg-[#15171C] border border-white/[0.08] overflow-hidden">
      <button
        type="button"
        className="w-full p-3 text-left transition-colors hover:bg-white/[0.02] active:scale-[0.99]"
        onClick={toggle}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-xs text-[#ECEEF2] truncate flex items-center gap-1.5">
            <ColorDot color={row.color} />
            <span className="truncate">{row.family}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge
              tone={row.score >= 60 ? "green" : row.score >= 40 ? "yellow" : "red"}
              className="font-mono-num"
            >
              {row.score}%
            </Badge>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#7D8492] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </div>
        </div>
        <div className="flex items-center gap-2.5 mt-2">
          <div className="flex-1">
            <WDLBar win={row.win} draw={row.draw} loss={row.loss} />
          </div>
          <span className="text-[10px] text-[#8E95A2] font-mono-num whitespace-nowrap">
            {row.games} oyun · {row.win}/{row.draw}/{row.loss}
          </span>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden border-t border-white/[0.06]"
          >
            <div className="p-3 space-y-2.5 bg-[#111318]">
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-48 w-48 mx-auto rounded-lg" />
                </div>
              ) : dev ? (
                <>
                  <div className="text-xs">
                    <div className="text-[10px] uppercase tracking-wider text-[#DFC16D] font-semibold mb-0.5">
                      Nəzəriyyədən çıxdığın an
                    </div>
                    <b className="font-mono-num text-[#ECEEF2]">{moveLabel(dev.moveNumber, dev.color, dev.san)}</b>{" "}
                    {dev.byUser ? (
                      <span className="text-[#DFC16D]">(sən)</span>
                    ) : (
                      <span className="text-[#82B1D4]">(rəqib)</span>
                    )}
                    {dev.openingName && <div className="text-[11px] text-[#8E95A2]">{dev.openingName}</div>}
                  </div>
                  <div className="max-w-[240px] mx-auto">
                    <Board
                      fen={dev.fenBefore}
                      orientation={row.color === "w" ? "white" : "black"}
                      arrows={engineArrow ? [...arrows, engineArrow] : arrows}
                      id={`op-${row.color}-${row.family}`}
                    />
                  </div>
                  {dev.alternatives.length > 0 && (
                    <div>
                      <p className="text-[11px] text-[#8E95A2] mb-1">
                        {dev.byUser ? "Ustad oyunlarında praktik alternativlər:" : "Ustadların bu mövqedə seçimi:"}
                      </p>
                      <div className="space-y-1">
                        {dev.alternatives.map((a) => (
                          <div
                            key={a.san}
                            className="flex justify-between text-xs rounded-lg bg-[#15171C] border border-white/[0.06] px-2.5 py-1.5 font-mono-num"
                          >
                            <b className="text-[#86B893]">{a.san}</b>
                            <span className="text-[#8E95A2]">
                              {a.games.toLocaleString()} oyun · {a.scoreForMover}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {dev.engineSuggestion && (
                    <p className="text-xs text-[#C5C9D3] flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#82B1D4]" />
                      <span>
                        Mühərrik: <b className="text-[#82B1D4] font-mono-num">{dev.engineSuggestion}</b>
                        {!dev.byUser && " — rəqibin gedişinə ən yaxşı cavab"}
                      </span>
                    </p>
                  )}
                  <a
                    href={row.lastGame.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#86B893] hover:underline font-medium"
                  >
                    <span>Nümunə oyunu aç</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              ) : (
                <p className="text-xs text-[#8E95A2]">
                  Bu oyunda ilk 30 yarımgediş tam nəzəriyyə daxilindədir və ya məlumat əlçatan deyil.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
