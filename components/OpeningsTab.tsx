"use client";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, ChevronDown, Cpu, ExternalLink, Lightbulb, RefreshCw, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { openingStats, quickDeviation, uciToMove, type OpeningRow } from "@/lib/analyzer";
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
  const { games, usernames, refreshGames, loadingGames } = useStore();
  const [colorFilter, setColorFilter] = useState<"all" | "w" | "b">("all");
  const stats = useMemo(() => openingStats(games), [games]);
  const hasNames = !!(usernames.chesscom || usernames.lichess);

  if (!games.length) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <Card title="Açılış Məsləhətçisi" icon={<BookOpen className="w-5 h-5 text-[#58B4EE]" />} className="w-full">
          <p className="text-xs text-[#B2ADA6] mb-4 leading-relaxed">
            Açılış repertuarı və nəzəriyyədən yayınma analizi üçün son oyunlarını yüklə.
          </p>
          {hasNames ? (
            <Button
              className="w-full"
              disabled={loadingGames}
              onClick={() => {
                refreshGames();
              }}
            >
              {loadingGames ? <Spinner /> : <RefreshCw className="w-4 h-4" />}
              <span>Son oyunları yüklə</span>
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
      {/* Top Color Summary & Filter Strip */}
      <div className="shrink-0 px-3.5 pt-3 pb-2.5 border-b border-white/[0.06] bg-[#302E2B]/60 space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          {stats.colors.map((c) => {
            const isSelected = colorFilter === c.color;
            return (
              <button
                key={c.color}
                type="button"
                onClick={() => setColorFilter((prev) => (prev === c.color ? "all" : c.color))}
                className={`rounded-2xl p-3 text-left border transition-all active:scale-[0.98] ${
                  isSelected
                    ? "bg-[#383531] border-[#81B64C]/55 shadow-sm"
                    : "bg-[#302E2B] border-white/[0.06] hover:border-white/[0.14]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#D1CCC4] flex items-center gap-1.5 font-bold">
                    <ColorDot color={c.color} />
                    <span>{COLOR_LABEL[c.color]} ilə</span>
                  </span>
                  <span className="text-base font-extrabold font-mono-num text-[#F3F1EC]">{c.winrate}%</span>
                </div>
                <div className="text-[11px] text-[#9E9992] font-mono-num mt-1 mb-2">
                  {c.win}Q / {c.draw}H / {c.loss}M
                </div>
                <WDLBar win={c.win} draw={c.draw} loss={c.loss} />
              </button>
            );
          })}
        </div>

        {/* Horizontal Filter Pills */}
        <div className="flex gap-2">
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
              className={`h-8 rounded-xl px-3.5 text-xs font-bold transition-all ${
                colorFilter === k
                  ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33]"
                  : "bg-[#302E2B] text-[#B2ADA6] border border-white/[0.06]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable In-Place Openings List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-3 no-scrollbar">
        {/* Coach Opening Tip Box */}
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3.5 space-y-1.5">
          <div className="text-xs font-extrabold text-[#F7B731] flex items-center gap-1.5">
            <Lightbulb className="w-4 h-4 text-[#F7B731]" />
            <span>Məşqçi Tövsiyəsi</span>
          </div>
          {(["w", "b"] as const).map((color) => {
            const w = weakest(color);
            const b = best(color);
            return (
              <p key={color} className="text-xs text-[#D1CCC4] leading-relaxed">
                <b className="text-[#F3F1EC]">{COLOR_LABEL[color]}:</b>{" "}
                {b ? (
                  <>
                    Ən uğurlu <span className="text-[#A3D96C] font-bold">{b.family}</span> (
                    <span className="font-mono-num">{b.score}%</span>).{" "}
                  </>
                ) : (
                  "Hələ kifayət qədər oyun yoxdur. "
                )}
                {w && w !== b && w.score < 50 && (
                  <>
                    Zəif nəticə: <span className="text-[#F58273] font-bold">{w.family}</span> (
                    <span className="font-mono-num">{w.score}%</span>).
                  </>
                )}
              </p>
            );
          })}
        </div>

        {/* Opening Accordion Cards */}
        <ul className="space-y-2.5">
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

  return (
    <li className="rounded-2xl bg-[#302E2B] border border-white/[0.06] overflow-hidden shadow-xs">
      <button
        type="button"
        className="w-full p-3.5 text-left transition-colors hover:bg-white/[0.02] active:scale-[0.99]"
        onClick={toggle}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-xs text-[#F3F1EC] truncate flex items-center gap-2">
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
              className={`w-4 h-4 text-[#9E9992] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </div>
        </div>
        <div className="flex items-center gap-3 mt-2.5">
          <div className="flex-1">
            <WDLBar win={row.win} draw={row.draw} loss={row.loss} />
          </div>
          <span className="text-[11px] text-[#9E9992] font-mono-num whitespace-nowrap">
            {row.win}Q / {row.draw}H / {row.loss}M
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
            <div className="p-3.5 space-y-3 bg-[#262421]">
              {loading ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-56 w-full rounded-xl" />
                </div>
              ) : dev ? (
                <>
                  <div className="text-xs">
                    <div className="text-[10px] uppercase tracking-wider text-[#F7B731] font-extrabold mb-0.5">
                      Nəzəriyyədən çıxdığın an
                    </div>
                    <b className="font-mono-num text-[#F3F1EC]">{moveLabel(dev.moveNumber, dev.color, dev.san)}</b>{" "}
                    {dev.byUser ? (
                      <span className="text-[#FCD34D] font-semibold">(sən)</span>
                    ) : (
                      <span className="text-[#7CC7F5] font-semibold">(rəqib)</span>
                    )}
                    {dev.openingName && <div className="text-[11px] text-[#9E9992] mt-0.5">{dev.openingName}</div>}
                  </div>
                  <Board
                    fen={dev.fenBefore}
                    orientation={row.color === "w" ? "white" : "black"}
                    arrows={engineArrow ? [engineArrow] : arrows}
                    id={`op-${row.color}-${row.family}`}
                  />
                  {dev.alternatives.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#B2ADA6] mb-1.5">
                        {dev.byUser ? "Ustad oyunlarında ən yaxşı davamlar:" : "Ustadların bu mövqedə seçimi:"}
                      </p>
                      <div className="space-y-1.5">
                        {dev.alternatives.map((a) => (
                          <div
                            key={a.san}
                            className="flex justify-between text-xs rounded-xl bg-[#302E2B] border border-white/[0.06] px-3 py-2 font-mono-num"
                          >
                            <b className="text-[#A3D96C]">{a.san}</b>
                            <span className="text-[#B2ADA6]">{a.scoreForMover}% uğur</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {dev.engineSuggestion && (
                    <p className="text-xs text-[#D1CCC4] flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-[#81B64C]" />
                      <span>
                        Tövsiyə: <b className="text-[#A3D96C] font-mono-num">{dev.engineSuggestion}</b>
                      </span>
                    </p>
                  )}
                  <a
                    href={row.lastGame.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#A3D96C] hover:underline font-bold"
                  >
                    <span>Nümunə oyunu aç</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              ) : (
                <p className="text-xs text-[#B2ADA6]">
                  Bu oyunda ilk gedişlər tam nəzəriyyə daxilində oynanılıb.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
