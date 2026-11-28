"use client";
import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { useStore } from "./store";
import Board from "./Board";
import { Badge, Button, Card, Spinner, Stat } from "./ui";
import { requestCoach } from "@/lib/coachClient";
import type { Puzzle } from "@/lib/types";
import { COLOR_LABEL, PHASE_LABEL, fmtClock, fmtSec, moveLabel } from "@/lib/format";

type Filter = "all" | "rushed" | "blunder" | "new";

export default function TrainTab({ goAnalyze }: { goAnalyze: () => void }) {
  const { puzzles, updatePuzzle, removePuzzle } = useStore();
  const [filter, setFilter] = useState<Filter>("new");
  const [activeId, setActiveId] = useState<string | null>(null);

  const list = useMemo(() => {
    const f = puzzles.filter((p) =>
      filter === "rushed" ? p.rushed : filter === "blunder" ? p.loss >= 300 : filter === "new" ? p.status !== "solved" : true,
    );
    return f;
  }, [puzzles, filter]);

  const active = puzzles.find((p) => p.id === activeId) ?? list[0];

  useEffect(() => {
    if (activeId && !puzzles.some((p) => p.id === activeId)) setActiveId(null);
  }, [puzzles, activeId]);

  const solved = puzzles.filter((p) => p.status === "solved").length;
  const failed = puzzles.filter((p) => p.status === "failed").length;

  if (!puzzles.length) {
    return (
      <Card title="Səhvini Özün Tap" icon="🧩">
        <p className="text-sm text-slate-400 mb-3">
          Hələ tapşırıq yoxdur. Oyununu analiz etdikdə kobud səhvlərin və tələsik gedişlərin avtomatik olaraq burada interaktiv tapşırığa çevriləcək.
        </p>
        <Button className="w-full" onClick={goAnalyze}>
          Oyunu analiz et
        </Button>
      </Card>
    );
  }

  const nextPuzzle = () => {
    const idx = list.findIndex((p) => p.id === active?.id);
    const nxt = list[(idx + 1) % list.length];
    setActiveId(nxt && nxt.id !== active?.id ? nxt.id : null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Cəmi" value={puzzles.length} />
        <Stat label="Həll edildi" value={<span className="text-emerald-400">{solved}</span>} />
        <Stat label="Uğursuz" value={<span className="text-red-400">{failed}</span>} />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
        {(
          [
            ["new", "Həll olunmamış"],
            ["all", "Hamısı"],
            ["rushed", "⏱ Tələsik"],
            ["blunder", "Kobud səhvlər"],
          ] as [Filter, string][]
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => {
              setFilter(k);
              setActiveId(null);
            }}
            className={`whitespace-nowrap rounded-full px-3 py-2 text-sm ${filter === k ? "bg-emerald-500 text-slate-950 font-semibold" : "bg-slate-800 text-slate-300"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {active ? (
        <PuzzleView
          key={active.id}
          puzzle={active}
          onUpdate={(patch) => updatePuzzle(active.id, patch)}
          onNext={nextPuzzle}
          onRemove={() => removePuzzle(active.id)}
          index={Math.max(0, list.findIndex((p) => p.id === active.id)) + 1}
          total={list.length}
        />
      ) : (
        <Card>
          <p className="text-sm text-slate-400 text-center py-4">🎉 Bu filtrdə tapşırıq qalmayıb!</p>
        </Card>
      )}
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
  const [fen, setFen] = useState(puzzle.fen);
  const [state, setState] = useState<"playing" | "solved" | "revealed">("playing");
  const [msg, setMsg] = useState<string | null>(null);
  const [wrongs, setWrongs] = useState(0);
  const [loadingEx, setLoadingEx] = useState(false);
  const [exError, setExError] = useState(false);

  const best = useMemo(() => {
    const c = new Chess(puzzle.fen);
    try {
      return c.move({ from: puzzle.bestUci.slice(0, 2), to: puzzle.bestUci.slice(2, 4), promotion: puzzle.bestUci[4] });
    } catch {
      return null;
    }
  }, [puzzle]);

  const reveal = state !== "playing";

  // Fetch explanation lazily once the user solved / revealed the puzzle.
  useEffect(() => {
    if (!reveal || puzzle.explanation || loadingEx) return;
    setLoadingEx(true);
    requestCoach({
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

  const onMove = (from: string, to: string, promotion?: string) => {
    if (state !== "playing") return false;
    const c = new Chess(puzzle.fen);
    let m;
    try {
      m = c.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (best && m.san === best.san) {
      setFen(c.fen());
      setState("solved");
      setMsg(null);
      onUpdate({ status: puzzle.status === "failed" ? "failed" : "solved", attempts: puzzle.attempts + 1 });
      return true;
    }
    const w = wrongs + 1;
    setWrongs(w);
    onUpdate({ attempts: puzzle.attempts + 1 });
    if (m.san === puzzle.playedSan) setMsg(`❌ ${m.san} — bu, oyunda etdiyin səhvdir! Yenidən düşün.`);
    else setMsg(`❌ ${m.san} ən yaxşı gediş deyil. ${w >= 3 ? "" : "Yenidən cəhd et."}`);
    if (w >= 3) {
      setState("revealed");
      onUpdate({ status: "failed", attempts: puzzle.attempts + 1 });
    }
    return false;
  };

  const giveUp = () => {
    setState("revealed");
    onUpdate({ status: "failed" });
  };

  const retry = () => {
    setFen(puzzle.fen);
    setState("playing");
    setWrongs(0);
    setMsg(null);
  };

  const arrows = reveal && best ? [{ from: best.from, to: best.to, color: "rgba(16,185,129,.9)" }] : [];

  return (
    <div className="space-y-3">
      <Card className="!p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-slate-400">
              Tapşırıq {index}/{total} · vs {puzzle.opponent}
            </div>
            <div className="font-semibold">
              {COLOR_LABEL[puzzle.color]} oynayır — ən yaxşı gedişi tap!
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            {puzzle.rushed && <Badge tone="violet">⏱ Tələsik</Badge>}
            <Badge tone={puzzle.loss >= 300 ? "red" : "orange"}>{puzzle.loss >= 300 ? "Kobud səhv" : "Səhv"}</Badge>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-2 text-xs text-slate-300">
          <span>📍 {PHASE_LABEL[puzzle.phase]}</span>
          <span>⏱ {fmtSec(puzzle.timeSpent)}</span>
          <span>⌛ {fmtClock(puzzle.clockAfter)}</span>
        </div>
        <p className="text-xs text-slate-400 mt-2">
          Oyunda burada <b className="text-red-400">{moveLabel(puzzle.moveNumber, puzzle.color, reveal ? puzzle.playedSan : "???")}</b>
          {reveal ? " oynadın" : " oynadın — səhvini özün tap"} (-{(puzzle.loss / 100).toFixed(1)}).
        </p>
      </Card>

      <Board fen={fen} orientation={puzzle.color === "w" ? "white" : "black"} onMove={state === "playing" ? onMove : undefined} arrows={arrows} id={`pz-${puzzle.id}`} />

      {msg && <p className="text-sm text-red-300 text-center">{msg}</p>}
      {state === "solved" && <p className="text-center text-emerald-400 font-semibold">✅ Əla! {puzzle.bestSan} ən yaxşı gediş idi.</p>}
      {state === "revealed" && <p className="text-center text-amber-300 font-semibold">Düzgün cavab: {puzzle.bestSan}</p>}

      {state === "playing" ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={giveUp}>
            Cavabı göstər
          </Button>
          <Button variant="ghost" onClick={onNext}>
            Keç →
          </Button>
        </div>
      ) : (
        <>
          <Card title="Məşqçinin izahı" icon="🤖">
            {puzzle.explanation ? (
              <div className="text-sm space-y-2 text-slate-300">
                <p><span className="text-red-400 font-medium">Niyə {puzzle.playedSan} pis idi: </span>{puzzle.explanation.whyBad}</p>
                <p><span className="text-emerald-400 font-medium">Niyə {puzzle.bestSan}: </span>{puzzle.explanation.whyBest}</p>
                {puzzle.explanation.behavior && (
                  <p><span className="text-violet-300 font-medium">Davranış: </span>{puzzle.explanation.behavior}</p>
                )}
              </div>
            ) : loadingEx ? (
              <p className="text-sm text-slate-400 flex items-center gap-2">
                <Spinner /> İzah hazırlanır…
              </p>
            ) : (
              <p className="text-sm text-slate-400">{exError ? "İzah yüklənmədi." : "İzah yoxdur."}</p>
            )}
          </Card>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" onClick={retry}>
              ↺ Təkrar
            </Button>
            <Button variant="danger" onClick={onRemove}>
              Sil
            </Button>
            <Button onClick={onNext}>Növbəti →</Button>
          </div>
        </>
      )}
    </div>
  );
}
