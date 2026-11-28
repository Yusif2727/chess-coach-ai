"use client";
import { Chess } from "chess.js";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { requestCoach } from "@/lib/coachClient";
import { COLOR_LABEL, PHASE_LABEL, fmtClock, fmtSec, moveLabel } from "@/lib/format";
import { playChessSound } from "@/lib/sound";
import type { Puzzle } from "@/lib/types";
import Board, { type BoardFeedback } from "./Board";
import { useStore } from "./store";
import { Badge, Button, Card, ColorDot, Skeleton } from "./ui";

type Filter = "all" | "rushed" | "blunder" | "new";

export default function TrainTab({ goAnalyze }: { goAnalyze: () => void }) {
  const { puzzles, updatePuzzle, removePuzzle } = useStore();
  const [filter, setFilter] = useState<Filter>("new");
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

  const active = puzzles.find((p) => p.id === activeId) ?? list[0];

  useEffect(() => {
    if (activeId && !puzzles.some((p) => p.id === activeId)) setActiveId(null);
  }, [puzzles, activeId]);

  const solved = puzzles.filter((p) => p.status === "solved").length;
  const failed = puzzles.filter((p) => p.status === "failed").length;

  if (!puzzles.length) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <Card title="Səhvini Özün Tap" icon={<Target className="w-4 h-4" />} className="w-full">
          <p className="text-xs text-[#8E95A2] mb-3 leading-relaxed">
            Hələ tapşırıq yoxdur. Oyununu analiz etdikdə kobud səhvlərin və tələsik gedişlərin avtomatik olaraq burada
            interaktiv tapşırığa çevriləcək.
          </p>
          <Button className="w-full" onClick={goAnalyze}>
            Oyunu analiz et
          </Button>
        </Card>
      </div>
    );
  }

  const nextPuzzle = () => {
    const idx = list.findIndex((p) => p.id === active?.id);
    const nxt = list[(idx + 1) % list.length];
    setActiveId(nxt && nxt.id !== active?.id ? nxt.id : null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Compact Header Strip: Stats + Pill Filters */}
      <div className="shrink-0 px-3 pt-2 pb-2 border-b border-white/[0.06] bg-[#111318] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ["new", "Həll olunmamış"],
                ["all", "Hamısı"],
                ["rushed", "Tələsik"],
                ["blunder", "Kobud səhv"],
              ] as [Filter, string][]
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setFilter(k);
                  setActiveId(null);
                }}
                className={`h-7 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium flex items-center gap-1 transition-all active:scale-[0.98] ${
                  filter === k
                    ? "bg-[#6B9E78] text-[#0D0E11] font-semibold"
                    : "bg-[#15171C] text-[#8E95A2] border border-white/[0.06]"
                }`}
              >
                {k === "rushed" && <Timer className="w-3 h-3" />}
                {k === "blunder" && <AlertTriangle className="w-3 h-3" />}
                <span>{l}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono-num shrink-0 bg-[#15171C] border border-white/[0.06] rounded-lg px-2 py-1">
            <span className="text-[#A0A6B2]" title="Cəmi">
              {puzzles.length}
            </span>
            <span className="text-white/[0.15]">/</span>
            <span className="text-[#86B893]" title="Həll edildi">
              {solved}
            </span>
            <span className="text-white/[0.15]">/</span>
            <span className="text-[#E57373]" title="Uğursuz">
              {failed}
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable In-Place Puzzle Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 no-scrollbar">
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
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <CheckCircle2 className="w-6 h-6 text-[#86B893] mb-2" />
              <p className="text-xs text-[#A0A6B2]">Bu filtrdə tapşırıq qalmayıb!</p>
            </div>
          </Card>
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
  const [fen, setFen] = useState(puzzle.fen);
  const [state, setState] = useState<"playing" | "solved" | "revealed">("playing");
  const [msg, setMsg] = useState<string | null>(null);
  const [wrongs, setWrongs] = useState(0);
  const [loadingEx, setLoadingEx] = useState(false);
  const [exError, setExError] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<BoardFeedback | null>(null);
  const revertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    };
  }, []);

  const best = useMemo(() => {
    const c = new Chess(puzzle.fen);
    try {
      return c.move({ from: puzzle.bestUci.slice(0, 2), to: puzzle.bestUci.slice(2, 4), promotion: puzzle.bestUci[4] });
    } catch {
      return null;
    }
  }, [puzzle]);

  const reveal = state !== "playing";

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
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
      setFen(c.fen());
      setLastMove({ from, to });
      setFeedback({ square: to, type: "correct" });
      setState("solved");
      setMsg(null);
      playChessSound("correct");
      onUpdate({ status: puzzle.status === "failed" ? "failed" : "solved", attempts: puzzle.attempts + 1 });
      return true;
    }

    // Wrong move: glide to target square, shake with red badge, then smoothly glide back
    playChessSound("wrong");
    setFen(c.fen());
    setLastMove({ from, to });
    setFeedback({ square: to, type: "wrong" });

    const w = wrongs + 1;
    setWrongs(w);
    onUpdate({ attempts: puzzle.attempts + 1 });
    if (m.san === puzzle.playedSan) {
      setMsg(`${m.san} — bu, oyunda etdiyin səhvdir! Yenidən düşün.`);
    } else {
      setMsg(`${m.san} ən yaxşı gediş deyil. ${w >= 3 ? "" : "Yenidən cəhd et."}`);
    }

    if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    revertTimerRef.current = setTimeout(() => {
      setFen(puzzle.fen);
      setLastMove(null);
      setFeedback(null);
      if (w >= 3) {
        setState("revealed");
        onUpdate({ status: "failed", attempts: puzzle.attempts + 1 });
      }
    }, 360);

    return true;
  };

  const giveUp = () => {
    if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    setFen(puzzle.fen);
    setFeedback(null);
    setState("revealed");
    onUpdate({ status: "failed" });
  };

  const retry = () => {
    if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    setFen(puzzle.fen);
    setLastMove(null);
    setFeedback(null);
    setState("playing");
    setWrongs(0);
    setMsg(null);
  };

  const arrows =
    state === "revealed" && best ? [{ from: best.from, to: best.to, color: "rgba(107, 158, 120, 0.88)" }] : [];

  return (
    <div className="space-y-2.5">
      {/* Compact Puzzle Header */}
      <Card className="!p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[#7D8492] font-mono-num">
              Tapşırıq {index}/{total} · <span className="font-sans">vs {puzzle.opponent}</span>
            </div>
            <div className="text-xs font-semibold text-[#ECEEF2] flex items-center gap-1.5 mt-0.5">
              <ColorDot color={puzzle.color} />
              <span>{COLOR_LABEL[puzzle.color]} oynayır — ən yaxşı gedişi tap</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {puzzle.rushed && (
              <Badge tone="violet">
                <Timer className="w-3 h-3" />
                <span>Tələsik</span>
              </Badge>
            )}
            <Badge tone={puzzle.loss >= 300 ? "red" : "orange"}>
              {puzzle.loss >= 300 ? "Kobud səhv" : "Səhv"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-white/[0.06] text-[11px] text-[#8E95A2]">
          <span className="truncate">
            Oyunda:{" "}
            <b className="text-[#E57373] font-mono-num">
              {moveLabel(puzzle.moveNumber, puzzle.color, reveal ? puzzle.playedSan : "???")}
            </b>{" "}
            <span className="font-mono-num">(-{(puzzle.loss / 100).toFixed(1)})</span>
          </span>
          <span className="flex items-center gap-2.5 shrink-0 font-mono-num">
            <span className="inline-flex items-center gap-1 font-sans">
              <MapPin className="w-3 h-3 text-[#7D8492]" />
              {PHASE_LABEL[puzzle.phase]}
            </span>
            <span className="inline-flex items-center gap-1">
              <Timer className="w-3 h-3 text-[#7D8492]" />
              {fmtSec(puzzle.timeSpent)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#7D8492]" />
              {fmtClock(puzzle.clockAfter)}
            </span>
          </span>
        </div>
      </Card>

      {/* Constrained Interactive Board */}
      <div className="max-w-[270px] sm:max-w-[300px] mx-auto">
        <Board
          fen={fen}
          orientation={puzzle.color === "w" ? "white" : "black"}
          onMove={state === "playing" && !feedback ? onMove : undefined}
          arrows={arrows}
          lastMove={lastMove}
          feedback={feedback}
          id={`pz-${puzzle.id}`}
        />
      </div>

      {/* Status Messages */}
      {msg && (
        <div className="rounded-lg bg-[#D95C5C]/12 border border-[#D95C5C]/25 px-3 py-2 text-xs text-[#E57373] flex items-center justify-center gap-1.5">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {state === "solved" && (
        <div className="rounded-lg bg-[#6B9E78]/15 border border-[#6B9E78]/30 px-3 py-2 text-xs text-[#86B893] font-semibold flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Əla! <span className="font-mono-num">{puzzle.bestSan}</span> ən yaxşı gediş idi.
          </span>
        </div>
      )}
      {state === "revealed" && (
        <div className="rounded-lg bg-[#C9A84C]/12 border border-[#C9A84C]/25 px-3 py-2 text-xs text-[#DFC16D] font-semibold text-center">
          Düzgün cavab: <span className="font-mono-num">{puzzle.bestSan}</span>
        </div>
      )}

      {/* Action Buttons & Coach Explanation */}
      {state === "playing" ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={giveUp}>
            <Eye className="w-3.5 h-3.5" />
            <span>Cavabı göstər</span>
          </Button>
          <Button variant="ghost" onClick={onNext}>
            <span>Keç</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" onClick={retry}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Təkrar</span>
            </Button>
            <Button variant="danger" onClick={onRemove}>
              <Trash2 className="w-3.5 h-3.5" />
              <span>Sil</span>
            </Button>
            <Button onClick={onNext}>
              <span>Növbəti</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <Card title="Məşqçinin izahı" icon={<Sparkles className="w-4 h-4" />}>
            {puzzle.explanation ? (
              <div className="text-xs space-y-1.5 text-[#C5C9D3] leading-relaxed">
                <p>
                  <span className="text-[#E57373] font-medium">
                    Niyə <span className="font-mono-num">{puzzle.playedSan}</span> pis idi:{" "}
                  </span>
                  {puzzle.explanation.whyBad}
                </p>
                <p>
                  <span className="text-[#86B893] font-medium">
                    Niyə <span className="font-mono-num">{puzzle.bestSan}</span>:{" "}
                  </span>
                  {puzzle.explanation.whyBest}
                </p>
                {puzzle.explanation.behavior && (
                  <p>
                    <span className="text-[#B399E8] font-medium">Davranış: </span>
                    {puzzle.explanation.behavior}
                  </p>
                )}
              </div>
            ) : loadingEx ? (
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            ) : (
              <p className="text-xs text-[#8E95A2]">{exError ? "İzah yüklənmədi." : "İzah yoxdur."}</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
