"use client";
import { Chess } from "chess.js";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Flame,
  GraduationCap,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { requestCoach } from "@/lib/coachClient";
import { COLOR_LABEL, moveLabel } from "@/lib/format";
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

  // Keep the currently active puzzle mounted even right after its status becomes "solved" so the user sees the celebration & coach explanation!
  useEffect(() => {
    if (!activeId && list[0]) {
      setActiveId(list[0].id);
    } else if (activeId && !puzzles.some((p) => p.id === activeId)) {
      setActiveId(list[0]?.id ?? null);
    }
  }, [puzzles, list, activeId]);

  const active = puzzles.find((p) => p.id === activeId) ?? list[0];
  const solved = puzzles.filter((p) => p.status === "solved").length;

  if (!puzzles.length) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-5">
        <div className="w-full max-w-sm rounded-3xl bg-[#302E2B] border border-white/[0.06] p-6 text-center shadow-lg">
          <div className="h-14 w-14 rounded-2xl bg-[#F7B731]/20 border border-[#F7B731]/35 text-[#F7B731] flex items-center justify-center mx-auto mb-3.5">
            <Flame className="w-7 h-7 fill-current" />
          </div>
          <h2 className="text-base font-extrabold text-[#F3F1EC]">Səhvlərindən Öyrən</h2>
          <p className="text-xs text-[#B2ADA6] mt-1.5 mb-5 leading-relaxed">
            Oyununu analiz etdikdə etdiyin səhvlər və tələsik gedişlər burada interaktiv məşqə çevriləcək.
          </p>
          <Button className="w-full" onClick={goAnalyze}>
            Məşqə başla
          </Button>
        </div>
      </div>
    );
  }

  const nextPuzzle = () => {
    if (!list.length) {
      setActiveId(null);
      return;
    }
    const idx = list.findIndex((p) => p.id === active?.id);
    const nxt = idx >= 0 ? list[(idx + 1) % list.length] : list[0];
    setActiveId(nxt?.id ?? null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Compact Header Strip: Pill Filters + Solved Counter */}
      <div className="shrink-0 px-3 py-2 border-b border-white/[0.06] bg-[#302E2B]/60 flex items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ["new", "Yeni"],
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
              className={`h-7 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold flex items-center gap-1 transition-all ${
                filter === k
                  ? "bg-[#81B64C] text-white border-b-2 border-[#5D8A33]"
                  : "bg-[#302E2B] text-[#B2ADA6] border border-white/[0.06]"
              }`}
            >
              {k === "rushed" && <Flame className="w-3 h-3 text-[#F7B731] fill-current" />}
              {k === "blunder" && <AlertTriangle className="w-3 h-3 text-[#E05A47]" />}
              <span>{l}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-xs font-extrabold font-mono-num shrink-0 bg-[#302E2B] border border-white/[0.06] rounded-xl px-2.5 py-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#81B64C]" />
          <span className="text-[#A3D96C]">{solved}</span>
          <span className="text-[#858079]">/ {puzzles.length}</span>
        </div>
      </div>

      {/* Scrollable In-Place Puzzle Workspace with safe bottom padding */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 pb-6 no-scrollbar">
        {active ? (
          <PuzzleView
            key={active.id}
            puzzle={active}
            onUpdate={(patch) => updatePuzzle(active.id, patch)}
            onNext={nextPuzzle}
            onRemove={() => removePuzzle(active.id)}
            index={Math.max(1, list.findIndex((p) => p.id === active.id) + 1)}
            total={Math.max(1, list.length)}
          />
        ) : (
          <div className="p-4">
            <Card>
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#81B64C]" />
                <div>
                  <p className="text-sm font-bold text-[#F3F1EC]">Bütün tapşırıqları həll etdin!</p>
                  <p className="text-xs text-[#B2ADA6] mt-1">
                    Daha çox məşq üçün yeni oyun təhlil et və ya bütün tapşırıqlara bax.
                  </p>
                </div>
                <div className="flex gap-2 w-full pt-1">
                  <Button variant="secondary" className="flex-1" onClick={() => setFilter("all")}>
                    Hamısına bax
                  </Button>
                  <Button className="flex-1" onClick={goAnalyze}>
                    Yeni oyun təhlil et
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

    playChessSound("wrong");
    setFen(c.fen());
    setLastMove({ from, to });
    setFeedback({ square: to, type: "wrong" });

    const w = wrongs + 1;
    setWrongs(w);
    onUpdate({ attempts: puzzle.attempts + 1 });
    if (m.san === puzzle.playedSan) {
      setMsg(`${m.san} — bu, oyunda etdiyin səhvdir! Başqa gediş axtar.`);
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
    state === "revealed" && best ? [{ from: best.from, to: best.to, color: "rgba(129, 182, 76, 0.88)" }] : [];

  return (
    <div className="space-y-2.5">
      {/* Clean Puzzle Prompt Banner */}
      <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <ColorDot color={puzzle.color} />
          <div className="truncate">
            <div className="text-xs font-extrabold text-[#F3F1EC] truncate">
              {COLOR_LABEL[puzzle.color]} oynayır — ən güclü gedişi tap
            </div>
            <div className="text-[11px] text-[#9E9992] truncate">
              Tapşırıq {index}/{total} · vs {puzzle.opponent}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {puzzle.rushed && (
            <Badge tone="yellow">
              <Flame className="w-3 h-3 text-[#F7B731] fill-current" />
              <span>Tələsik</span>
            </Badge>
          )}
          <Badge tone={puzzle.loss >= 300 ? "red" : "orange"}>
            {puzzle.loss >= 300 ? "Kobud səhv" : "Səhv"}
          </Badge>
        </div>
      </div>

      {/* Viewport-Constrained Interactive Board so action buttons below are NEVER covered by bottom nav! */}
      <div className="w-full max-w-[min(100%,42dvh)] mx-auto">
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

      {/* Status Messages & Action Buttons */}
      <div className="space-y-2.5">
        {msg && (
          <div className="rounded-2xl bg-[#E05A47]/18 border border-[#E05A47]/30 px-3 py-2 text-xs font-bold text-[#F58273] flex items-center justify-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
        )}
        {state === "solved" && (
          <div className="rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/40 px-3 py-2 text-xs text-[#A3D96C] font-extrabold flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
            <span>
              Əla tapdın! <span className="font-mono-num">{puzzle.bestSan}</span> ən güclü gediş idi.
            </span>
          </div>
        )}
        {state === "revealed" && (
          <div className="rounded-2xl bg-[#F7B731]/18 border border-[#F7B731]/30 px-3 py-2 text-xs text-[#FCD34D] font-extrabold text-center">
            Düzgün gediş: <span className="font-mono-num">{puzzle.bestSan}</span> (oyunda{" "}
            <span className="font-mono-num text-[#F58273]">{puzzle.playedSan}</span> oynamışdın)
          </div>
        )}

        {state === "playing" ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={giveUp}>
              <Eye className="w-4 h-4 text-[#58B4EE]" />
              <span>Cavabı göstər</span>
            </Button>
            <Button variant="ghost" onClick={onNext}>
              <span>Keç</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <Button variant="secondary" onClick={retry}>
                <RotateCcw className="w-4 h-4" />
                <span>Təkrar</span>
              </Button>
              <Button variant="danger" onClick={onRemove}>
                <Trash2 className="w-4 h-4" />
                <span>Sil</span>
              </Button>
              <Button onClick={onNext}>
                <span>Növbəti</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>

            {/* Coach Speech Bubble Explanation */}
            <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3.5 flex items-start gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#81B64C] border-b-2 border-[#5D8A33] text-white flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex-1 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-2.5">
                {puzzle.explanation ? (
                  <div className="text-xs space-y-1.5 text-[#F3F1EC] leading-relaxed">
                    <p>
                      <span className="text-[#F58273] font-bold">
                        Niyə <span className="font-mono-num">{puzzle.playedSan}</span> səhv idi:{" "}
                      </span>
                      {puzzle.explanation.whyBad}
                    </p>
                    <p>
                      <span className="text-[#A3D96C] font-bold">
                        Niyə <span className="font-mono-num">{puzzle.bestSan}</span>:{" "}
                      </span>
                      {puzzle.explanation.whyBest}
                    </p>
                  </div>
                ) : loadingEx ? (
                  <div className="space-y-2">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3.5 w-full" />
                  </div>
                ) : (
                  <p className="text-xs text-[#B2ADA6]">{exError ? "İzah yüklənmədi." : "İzah yoxdur."}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
