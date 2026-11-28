"use client";
import { useMemo, useState } from "react";
import { useStore } from "./store";
import Board from "./Board";
import { Badge, Button, Card, Spinner, WDLBar } from "./ui";
import { openingStats, quickDeviation, uciToMove, type OpeningRow } from "@/lib/analyzer";
import { fetchAllGames } from "@/lib/fetchGames";
import type { Deviation } from "@/lib/types";
import { COLOR_LABEL, moveLabel } from "@/lib/format";
import { Chess } from "chess.js";

export default function OpeningsTab({ goAnalyze }: { goAnalyze: () => void }) {
  const { games, usernames, setGames } = useStore();
  const [loading, setLoading] = useState(false);
  const stats = useMemo(() => openingStats(games), [games]);
  const hasNames = !!(usernames.chesscom || usernames.lichess);

  if (!games.length) {
    return (
      <Card title="Açılış Məsləhətçisi" icon="📖">
        <p className="text-sm text-slate-400 mb-3">Açılış statistikası üçün əvvəlcə oyunlarını yüklə.</p>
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
            {loading && <Spinner />} Son 20 oyunu yüklə
          </Button>
        ) : (
          <Button className="w-full" onClick={goAnalyze}>
            İstifadəçi adını daxil et
          </Button>
        )}
      </Card>
    );
  }

  const weakest = (color: "w" | "b") =>
    stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => a.score - b.score)[0];
  const best = (color: "w" | "b") =>
    stats.rows.filter((r) => r.color === color && r.games >= 2).sort((a, b) => b.score - a.score)[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {stats.colors.map((c) => (
          <Card key={c.color} className="!p-3">
            <div className="text-sm text-slate-400">{c.color === "w" ? "⚪" : "⚫"} {COLOR_LABEL[c.color]} ilə</div>
            <div className="text-2xl font-bold mt-1">{c.winrate}%</div>
            <div className="text-[11px] text-slate-500 mb-2">
              {c.games} oyun · {c.win}Q / {c.draw}H / {c.loss}M
            </div>
            <WDLBar win={c.win} draw={c.draw} loss={c.loss} />
          </Card>
        ))}
      </div>

      <Card title="Tövsiyələr" icon="💡">
        <ul className="space-y-2 text-sm text-slate-300">
          {(["w", "b"] as const).map((color) => {
            const w = weakest(color);
            const b = best(color);
            return (
              <li key={color} className="rounded-xl bg-slate-800/60 p-3">
                <b>{COLOR_LABEL[color]} ilə:</b>{" "}
                {b ? (
                  <>
                    Ən uğurlu açılışın <span className="text-emerald-400">{b.family}</span> ({b.score}%).{" "}
                  </>
                ) : (
                  "Kifayət qədər oyun yoxdur. "
                )}
                {w && w !== b && w.score < 50 && (
                  <>
                    <span className="text-red-400">{w.family}</span> ilə nəticən zəifdir ({w.score}%) — aşağıda nəzəriyyədən harada çıxdığına bax və ya repertuarını {b?.family ?? "daha sadə sistemlər"} ətrafında qur.
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {(["w", "b"] as const).map((color) => (
        <Card key={color} title={`${COLOR_LABEL[color]} ilə açılışlar`} icon={color === "w" ? "⚪" : "⚫"}>
          <ul className="space-y-2">
            {stats.rows
              .filter((r) => r.color === color)
              .map((r) => (
                <OpeningItem key={r.family} row={r} />
              ))}
          </ul>
        </Card>
      ))}
      <p className="text-[11px] text-slate-500 text-center">Mənbə: son {Math.min(20, games.length)} oyun · Lichess Masters Opening Explorer</p>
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
      list.push({ from: m.from, to: m.to, color: "rgba(239,68,68,.8)" });
    } catch {}
    for (const a of dev.byUser ? dev.alternatives.slice(0, 2) : []) {
      try {
        const c = new Chess(dev.fenBefore);
        const m = c.move(a.san);
        list.push({ from: m.from, to: m.to, color: "rgba(16,185,129,.85)" });
      } catch {}
    }
    return list;
  }, [dev]);

  const engineArrow = useMemo(() => {
    if (!dev?.engineSuggestion || !dev.byUser) return null;
    try {
      const c = new Chess(dev.fenBefore);
      const m = c.move(dev.engineSuggestion);
      return uciToMove(dev.fenBefore, m.from + m.to + (m.promotion ?? "")) ? { from: m.from, to: m.to, color: "rgba(59,130,246,.8)" } : null;
    } catch {
      return null;
    }
  }, [dev]);

  return (
    <li className="rounded-xl bg-slate-800/60">
      <button className="w-full p-3 text-left" onClick={toggle}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-sm truncate">{row.family}</span>
          <Badge tone={row.score >= 60 ? "green" : row.score >= 40 ? "yellow" : "red"}>{row.score}%</Badge>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1">
            <WDLBar win={row.win} draw={row.draw} loss={row.loss} />
          </div>
          <span className="text-[11px] text-slate-400 whitespace-nowrap">
            {row.games} oyun · {row.win}/{row.draw}/{row.loss}
          </span>
        </div>
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-3">
          {loading ? (
            <p className="text-sm text-slate-400 flex items-center gap-2">
              <Spinner /> Nəzəriyyə yoxlanılır…
            </p>
          ) : dev ? (
            <>
              <div className="text-sm">
                <div className="text-xs uppercase tracking-wide text-amber-300 font-semibold mb-1">Nəzəriyyədən çıxdığın an</div>
                <b>{moveLabel(dev.moveNumber, dev.color, dev.san)}</b>{" "}
                {dev.byUser ? <span className="text-amber-300">(sən)</span> : <span className="text-sky-300">(rəqib)</span>}
                {dev.openingName && <div className="text-xs text-slate-400">{dev.openingName}</div>}
              </div>
              <Board fen={dev.fenBefore} orientation={row.color === "w" ? "white" : "black"} arrows={engineArrow ? [...arrows, engineArrow] : arrows} id={`op-${row.color}-${row.family}`} />
              {dev.alternatives.length > 0 && (
                <div>
                  <p className="text-xs text-slate-400 mb-1">{dev.byUser ? "Praktik alternativlər (ustad oyunları):" : "Ustadların bu mövqedə seçimi:"}</p>
                  <div className="space-y-1">
                    {dev.alternatives.map((a) => (
                      <div key={a.san} className="flex justify-between text-sm rounded-lg bg-slate-900/70 px-3 py-2">
                        <b className="text-emerald-400">{a.san}</b>
                        <span className="text-slate-400 text-xs">
                          {a.games.toLocaleString()} oyun · {a.scoreForMover}% xal
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {dev.engineSuggestion && (
                <p className="text-sm text-slate-300">
                  🐟 Mühərrik: <b className="text-sky-400">{dev.engineSuggestion}</b>
                  {!dev.byUser && " — rəqibin nəzəriyyədən kənar gedişinə ən yaxşı cavab"}
                </p>
              )}
              <a href={row.lastGame.url} target="_blank" rel="noreferrer" className="text-xs text-emerald-400">
                Nümunə oyunu aç ↗
              </a>
            </>
          ) : (
            <p className="text-sm text-slate-400">Bu oyunda ilk 30 yarımgediş tam nəzəriyyə daxilindədir və ya məlumat əlçatan deyil.</p>
          )}
        </div>
      )}
    </li>
  );
}
