"use client";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Cpu,
  Crosshair,
  ExternalLink,
  History,
  Info,
  Layers,
  ListTree,
  MapPin,
  MessageSquare,
  RefreshCw,
  SendHorizontal,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer,
  UserPlus,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeGame, buildCoachRequest, momentId, puzzlesFromAnalysis } from "@/lib/analyzer";
import { requestCoach, requestCoachChat } from "@/lib/coachClient";
import { fetchAllGames } from "@/lib/fetchGames";
import {
  CLASS_COLOR,
  CLASS_LABEL,
  OUTCOME_LABEL,
  PHASE_LABEL,
  fmtClock,
  fmtDate,
  fmtEval,
  fmtSec,
  moveLabel,
} from "@/lib/format";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import type { CoachChatMessage, CoachResponse, GameAnalysis, GameSummary, MoveAnalysis } from "@/lib/types";
import Board from "./Board";
import EvalChart from "./EvalChart";
import { useStore } from "./store";
import { Badge, BottomSheet, Button, Card, ColorDot, Progress, Skeleton, Spinner, Stat } from "./ui";

const QUICK_QUESTIONS = [
  "Necə fikirləşməli idim?",
  "Hara fokuslanmalı idim?",
  "Planım nə olmalı idi?",
] as const;

export default function AnalyzeTab({ onOpenAccountModal }: { onOpenAccountModal: () => void }) {
  const {
    usernames,
    setUsernames,
    games,
    setGames,
    current,
    setCurrent,
    getCached,
    addPuzzles,
    attachExplanations,
    hydrated,
  } = useStore();

  const [cc, setCc] = useState("");
  const [li, setLi] = useState("");
  const [loadingGames, setLoadingGames] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!hydrated) return;
    setCc(usernames.chesscom);
    setLi(usernames.lichess);
  }, [hydrated, usernames]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const hasNames = !!(usernames.chesscom || usernames.lichess);

  async function loadGames(names = usernames): Promise<GameSummary[]> {
    setLoadingGames(true);
    setErrors([]);
    try {
      const { games: list, errors: errs } = await fetchAllGames(names);
      setErrors(errs);
      setGames(list);
      if (!list.length && !errs.length) setErrors(["Son oyun tapılmadı"]);
      return list;
    } finally {
      setLoadingGames(false);
    }
  }

  async function runAnalysis(game: GameSummary) {
    if (busy.current) return;
    const cached = getCached(game.id);
    if (cached) {
      setCurrent(cached);
      setPickerOpen(false);
      return;
    }
    busy.current = true;
    setPickerOpen(false);
    setErrors([]);
    setProgress({ pct: 0, label: "Başlanır…" });
    try {
      const analysis = await analyzeGame(game, (pct, label) => setProgress({ pct, label }));
      setCurrent({ analysis });
      const added = addPuzzles(puzzlesFromAnalysis(analysis));
      if (added > 0) setToast(`${added} tapşırıq "Məşq" bölməsinə əlavə edildi`);
      if (analysis.critical.length) {
        requestCoach(buildCoachRequest(analysis))
          .then((coach) => {
            setCurrent({ analysis, coach });
            attachExplanations(coach);
          })
          .catch(() => setErrors(["AI məşqçi ilə əlaqə alınmadı"]));
      } else {
        setCurrent({
          analysis,
          coach: {
            source: "fallback",
            summary: "Kritik səhv tapılmadı. Əla oyun!",
            mainLesson: "Oyunun əsas dərsi: eyni diqqətlə oynamağa davam et.",
            moments: [],
          },
        });
      }
    } catch (e) {
      setErrors([(e as Error).message || "Analiz alınmadı"]);
    } finally {
      setProgress(null);
      busy.current = false;
    }
  }

  async function analyzeLatest() {
    let list = games;
    if (!list.length || Date.now() - (list[0]?.endTime ?? 0) > 0) list = await loadGames();
    if (list[0]) await runAnalysis(list[0]);
  }

  function saveOnboardingNames(e: React.FormEvent) {
    e.preventDefault();
    const n = { chesscom: cc.trim(), lichess: li.trim() };
    setUsernames(n);
    if (n.chesscom || n.lichess) loadGames(n);
  }

  function openGamePicker() {
    setPickerOpen(true);
    if (!games.length && hasNames && !loadingGames) {
      loadGames();
    }
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Animated Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-13 inset-x-3 z-50 mx-auto max-w-md rounded-xl bg-[#6B9E78] text-[#0D0E11] px-3.5 py-2.5 text-xs font-semibold shadow-xl flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact Top Action Bar */}
      {hasNames && (
        <div className="shrink-0 px-3 py-2 border-b border-white/[0.06] bg-[#111318] flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {current ? (
              <div className="flex items-center gap-2 min-w-0">
                <ColorDot color={current.analysis.game.userColor} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#ECEEF2] truncate">
                      vs{" "}
                      {current.analysis.game.userColor === "w"
                        ? current.analysis.game.black
                        : current.analysis.game.white}
                    </span>
                    <Badge
                      tone={
                        current.analysis.game.outcome === "win"
                          ? "green"
                          : current.analysis.game.outcome === "loss"
                            ? "red"
                            : "slate"
                      }
                    >
                      {OUTCOME_LABEL[current.analysis.game.outcome]}
                    </Badge>
                  </div>
                  <div className="text-[10px] text-[#7D8492] truncate">
                    {current.analysis.game.opening} · {current.analysis.game.timeControl}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#8E95A2] truncate">Təhlil üçün oyun seç və ya son oyunu yüklə</div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openGamePicker}
              disabled={!!progress}
              className="h-8 rounded-lg px-2.5 bg-[#1C1F26] border border-white/[0.08] hover:border-white/[0.15] text-xs font-medium text-[#D5D8E0] flex items-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-45"
            >
              <History className="w-3.5 h-3.5 text-[#86B893]" />
              <span>Oyun seç</span>
              {games.length > 0 && (
                <span className="text-[10px] text-[#7D8492] font-mono-num">({games.length})</span>
              )}
            </button>

            <button
              type="button"
              onClick={analyzeLatest}
              disabled={!!progress || loadingGames}
              className="h-8 rounded-lg px-2.5 bg-[#6B9E78] hover:bg-[#78AB85] text-[#0D0E11] text-xs font-semibold flex items-center gap-1 transition-all active:scale-[0.98] disabled:opacity-45"
            >
              {loadingGames || progress ? <Spinner /> : <Zap className="w-3.5 h-3.5" />}
              <span>Son oyun</span>
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errors.length > 0 && (
        <div className="shrink-0 mx-3 mt-2 rounded-lg bg-[#D95C5C]/12 border border-[#D95C5C]/25 px-3 py-2 text-xs text-[#E57373] space-y-1">
          {errors.map((e, i) => (
            <p key={i} className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{e}</span>
            </p>
          ))}
        </div>
      )}

      {/* Progress State */}
      {progress && (
        <div className="px-3 pt-3 shrink-0">
          <Card>
            <Progress value={progress.pct} label={progress.label} />
            <p className="text-[11px] text-[#7D8492] mt-2">
              Əvvəlcə Lichess Cloud Eval, sonra cihazında Stockfish WASM istifadə olunur.
            </p>
          </Card>
        </div>
      )}

      {/* First-Time Account Setup */}
      {!hasNames && hydrated && (
        <div className="flex-1 min-h-0 flex items-center justify-center p-4">
          <Card title="Şahmat Hesabını Qoş" icon={<UserPlus className="w-4 h-4" />} className="w-full">
            <form className="space-y-3" onSubmit={saveOnboardingNames}>
              <p className="text-xs text-[#8E95A2]">
                Oyunlarını gətirmək və təhlil etmək üçün Chess.com və ya Lichess istifadəçi adını daxil et.
              </p>
              <label className="block">
                <span className="text-xs text-[#A0A6B2]">Chess.com istifadəçi adı</span>
                <input
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="məs. hikaru"
                  className="mt-1 w-full rounded-lg bg-[#0D0E11] border border-white/[0.1] px-3 py-2.5 text-sm outline-none focus:border-[#6B9E78]"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#A0A6B2]">Lichess istifadəçi adı</span>
                <input
                  value={li}
                  onChange={(e) => setLi(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="məs. DrNykterstein"
                  className="mt-1 w-full rounded-lg bg-[#0D0E11] border border-white/[0.1] px-3 py-2.5 text-sm outline-none focus:border-[#6B9E78]"
                />
              </label>
              <Button type="submit" className="w-full">
                Yadda saxla və Başla
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* Empty Ready State */}
      {hasNames && !current && !progress && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-6 text-center">
          <div className="h-11 w-11 rounded-xl bg-[#15171C] border border-white/[0.08] text-[#86B893] flex items-center justify-center mb-3">
            <Zap className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-semibold text-[#ECEEF2]">Təhlilə Hazırdır</h2>
          <p className="text-xs text-[#8E95A2] max-w-xs mt-1 mb-4">
            Son oyununu bir toxunuşla analiz et və ya siyahıdan istədiyin oyunu seç.
          </p>
          <div className="flex gap-2 w-full max-w-xs">
            <Button variant="secondary" className="flex-1" onClick={openGamePicker}>
              <History className="w-4 h-4" />
              Oyun seç
            </Button>
            <Button className="flex-1" onClick={analyzeLatest} disabled={loadingGames}>
              {loadingGames ? <Spinner /> : <Zap className="w-4 h-4" />}
              Son oyun
            </Button>
          </div>
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="mt-3 text-[11px] text-[#7D8492] hover:text-[#A0A6B2] transition-colors"
          >
            Hesabları dəyiş ({usernames.chesscom || usernames.lichess})
          </button>
        </div>
      )}

      {/* Main Viewport-First Analysis View */}
      {current && !progress && <AnalysisView analysis={current.analysis} coach={current.coach} />}

      {/* Slide-Up Game Picker Bottom Sheet */}
      <BottomSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Son Oyunlar"
        icon={<History className="w-4 h-4" />}
        right={
          <button
            type="button"
            onClick={() => loadGames()}
            disabled={loadingGames}
            className="h-7 px-2 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-medium text-[#86B893] flex items-center gap-1 transition-colors disabled:opacity-50"
          >
            {loadingGames ? <Spinner /> : <RefreshCw className="w-3 h-3" />}
            <span>Yenilə</span>
          </button>
        }
      >
        {loadingGames && !games.length ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0D0E11]/60 border border-white/[0.05]"
              >
                <Skeleton className="w-1.5 h-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-2.5 w-48" />
                </div>
                <Skeleton className="h-6 w-14" />
              </div>
            ))}
          </div>
        ) : games.length === 0 ? (
          <p className="text-xs text-[#8E95A2] text-center py-6">Son oyun tapılmadı.</p>
        ) : (
          <ul className="divide-y divide-white/[0.06] -mx-1">
            {games.map((g) => {
              const isCached = !!getCached(g.id);
              const isCurrent = current?.analysis.gameId === g.id;
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => runAnalysis(g)}
                    className={`w-full text-left px-2.5 py-2.5 flex items-center gap-3 rounded-lg transition-all active:scale-[0.99] ${
                      isCurrent ? "bg-[#6B9E78]/12" : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-8 rounded-full shrink-0 ${
                        g.outcome === "win"
                          ? "bg-[#6B9E78]"
                          : g.outcome === "loss"
                            ? "bg-[#D95C5C]"
                            : "bg-[#6E7582]"
                      }`}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#ECEEF2] truncate">
                        <ColorDot color={g.userColor} />
                        <span className="truncate">vs {g.userColor === "w" ? g.black : g.white}</span>
                      </span>
                      <span className="block text-[11px] text-[#8E95A2] truncate mt-0.5">
                        {g.opening} · <span className="font-mono-num">{g.timeControl}</span>
                      </span>
                    </span>
                    <span className="text-right text-[10px] text-[#7D8492] shrink-0">
                      <span className="block font-medium text-[#A0A6B2]">
                        {g.platform === "lichess" ? "Lichess" : "Chess.com"}
                      </span>
                      <span className="font-mono-num">{fmtDate(g.endTime)}</span>
                      {isCached && (
                        <span className="inline-flex items-center text-[#86B893] ml-1" title="Keşdə var">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </BottomSheet>
    </div>
  );
}

/* ------------------------------------------------------------------ */

type SubTab = "coach" | "moves" | "summary";

function AnalysisView({ analysis, coach }: { analysis: GameAnalysis; coach?: CoachResponse }) {
  const { game, moves } = analysis;
  const [ply, setPly] = useState<number>(-1);
  const [subTab, setSubTab] = useState<SubTab>("coach");

  // Interactive position-aware Coach Chat state (clears automatically when navigating to a different move)
  const [chatMessages, setChatMessages] = useState<CoachChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    setPly(-1);
  }, [analysis.gameId]);

  useEffect(() => {
    setChatMessages([]);
    setChatInput("");
    setChatLoading(false);
  }, [ply, analysis.gameId]);

  const cur: MoveAnalysis | undefined = ply >= 0 ? moves[ply] : undefined;
  const boardFen = cur ? cur.fenAfter : moves[0]?.fenBefore;
  const next = moves[ply + 1];

  // Single clean best-move arrow only when viewing an inaccuracy/mistake/blunder (zero overlapping arrows)
  const arrows = useMemo(() => {
    if (cur && cur.loss >= 80 && cur.bestUci) {
      return [
        {
          from: cur.bestUci.slice(0, 2),
          to: cur.bestUci.slice(2, 4),
          color: "rgba(107, 158, 120, 0.85)",
        },
      ];
    }
    return [];
  }, [cur]);

  const lastMove = useMemo(() => {
    if (!cur || !cur.uci || cur.uci.length < 4) return null;
    return {
      from: cur.uci.slice(0, 2),
      to: cur.uci.slice(2, 4),
    };
  }, [cur]);

  const userMoves = moves.filter((m) => m.color === game.userColor);
  const rushed = userMoves.filter((m) => m.rushed);
  const mistakes = userMoves.filter((m) => m.classification === "mistake").length;
  const blunders = userMoves.filter((m) => m.classification === "blunder").length;
  const evalNow = cur ? cur.evalAfter : moves[0]?.evalBefore ?? 0;
  const coachById = new Map(coach?.moments.map((m) => [m.id, m]) ?? []);

  const navigatePly = (nextPly: number) => {
    const clamped = Math.max(-1, Math.min(moves.length - 1, nextPly));
    if (clamped === ply) return;
    setPly(clamped);
    if (clamped >= 0 && moves[clamped]) {
      playMoveSanSound(moves[clamped].san);
    } else {
      playChessSound("move");
    }
  };

  // Target move context for the Coach Chat (active move on board, or first critical moment, or first move)
  const activeChatMove: MoveAnalysis | undefined = cur ?? analysis.critical[0] ?? moves[0];

  async function askCoachQuestion(questionText: string) {
    const q = questionText.trim();
    if (!q || chatLoading) return;

    const nextHistory: CoachChatMessage[] = [...chatMessages, { role: "user", text: q }];
    setChatMessages(nextHistory);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await requestCoachChat({
        fen: activeChatMove ? activeChatMove.fenBefore : boardFen,
        moveNumber: activeChatMove?.moveNumber,
        color: activeChatMove?.color ?? game.userColor,
        playedMove: activeChatMove?.san,
        bestMove: activeChatMove?.bestSan,
        evalBefore: activeChatMove?.evalBefore,
        evalAfter: activeChatMove?.evalAfter,
        timeSpent: activeChatMove?.timeSpent,
        messages: nextHistory.slice(-4),
        question: q,
      });
      setChatMessages((prev) => [...prev, { role: "assistant", text: res.answer }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "• Bu mövqedə əvvəlcə rəqibin birbaşa təhdidlərini (şah, alış, hücum) yoxla.\n• Qayda: Namizəd gedişini oynamazdan əvvəl rəqibin ən güclü cavabını hesabla.",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Top Board & Compact Transport Section */}
      <div className="shrink-0 px-3 pt-2 pb-1.5">
        <div className="flex gap-2 items-stretch max-w-[265px] sm:max-w-[295px] mx-auto">
          <EvalBar cp={evalNow} flip={game.userColor === "b"} />
          <div className="flex-1">
            <Board
              fen={boardFen}
              orientation={game.userColor === "w" ? "white" : "black"}
              arrows={arrows}
              lastMove={lastMove}
              id="analysis-board"
            />
          </div>
        </div>

        {/* Single-row Compact Move Indicator + Transport Buttons */}
        <div className="mt-2 flex items-center justify-between gap-2 bg-[#15171C] border border-white/[0.08] rounded-lg px-2.5 py-1.5">
          <div className="min-w-0 flex-1 flex items-center gap-1.5 text-xs truncate">
            <span className="font-mono-num font-semibold text-[#A0A6B2] px-1.5 py-0.5 rounded bg-[#0D0E11] border border-white/[0.06]">
              {fmtEval(evalNow)}
            </span>
            {cur ? (
              <div className="truncate flex items-center gap-1.5">
                <span className="font-mono-num font-bold text-[#ECEEF2]">
                  {moveLabel(cur.moveNumber, cur.color, cur.san)}
                </span>
                <span className={`text-[11px] font-medium ${CLASS_COLOR[cur.classification]}`}>
                  {CLASS_LABEL[cur.classification]}
                </span>
                {cur.rushed && (
                  <span className="text-[10px] text-[#B399E8] inline-flex items-center gap-0.5">
                    <Timer className="w-3 h-3" />
                  </span>
                )}
                {cur.loss >= 80 && cur.bestSan && (
                  <span className="text-[11px] text-[#86B893] font-mono-num">→ {cur.bestSan}</span>
                )}
              </div>
            ) : (
              <span className="text-[#7D8492] text-xs">Başlanğıc mövqe</span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => navigatePly(-1)}
              aria-label="Əvvələ"
              className="h-7 w-7 rounded-md bg-[#1C1F26] hover:bg-[#252932] text-[#D5D8E0] flex items-center justify-center transition-all active:scale-95"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(ply - 1)}
              aria-label="Öncəki gediş"
              className="h-7 w-7 rounded-md bg-[#1C1F26] hover:bg-[#252932] text-[#D5D8E0] flex items-center justify-center transition-all active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(ply + 1)}
              disabled={!next}
              aria-label="Növbəti gediş"
              className="h-7 w-7 rounded-md bg-[#1C1F26] hover:bg-[#252932] text-[#D5D8E0] disabled:opacity-35 flex items-center justify-center transition-all active:scale-95"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(moves.length - 1)}
              aria-label="Sona"
              className="h-7 w-7 rounded-md bg-[#1C1F26] hover:bg-[#252932] text-[#D5D8E0] flex items-center justify-center transition-all active:scale-95"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Segmented Sub-Tab Bar (Məşqçi | Gedişlər | Xülasə) */}
      <div className="shrink-0 mx-3 mb-1.5 p-1 rounded-xl bg-[#15171C] border border-white/[0.08] grid grid-cols-3">
        {(
          [
            { id: "coach", label: "Məşqçi", Icon: Sparkles, count: analysis.critical.length },
            { id: "moves", label: "Gedişlər", Icon: ListTree, count: Math.ceil(moves.length / 2) },
            { id: "summary", label: "Xülasə", Icon: BarChart3, count: undefined },
          ] as const
        ).map((t) => {
          const active = subTab === t.id;
          const Icon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`relative h-7 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                active ? "text-[#ECEEF2]" : "text-[#7D8492] hover:text-[#B8BEC9]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="analyze-subtab-pill"
                  className="absolute inset-0 rounded-lg bg-[#222630] border border-white/[0.08]"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <Icon className={`w-3.5 h-3.5 relative z-10 ${active ? "text-[#86B893]" : ""}`} />
              <span className="relative z-10">{t.label}</span>
              {t.count !== undefined && t.count > 0 && (
                <span className="relative z-10 text-[10px] font-mono-num text-[#7D8492]">({t.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* In-Place Scrollable Sub-Tab Panel */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 no-scrollbar">
        <AnimatePresence mode="wait" initial={false}>
          {subTab === "coach" && (
            <motion.div
              key="coach"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="space-y-2.5"
            >
              {!coach ? (
                <Card
                  title="AI Məşqçi Təhlili"
                  icon={<Sparkles className="w-4 h-4" />}
                  right={<Spinner className="text-[#86B893]" />}
                >
                  <p className="text-xs text-[#8E95A2] mb-3">
                    Məşqçi ən kritik {analysis.critical.length} anı təhlil edir…
                  </p>
                  <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                </Card>
              ) : (
                <>
                  {/* Main Lesson Callout */}
                  <div className="rounded-xl bg-[#6B9E78]/12 border border-[#6B9E78]/30 p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#86B893] flex items-center gap-1.5">
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>Oyunun əsas dərsi</span>
                      </div>
                      <Badge tone={coach.source === "gemini" ? "green" : "slate"}>
                        {coach.source === "gemini" ? "Gemini AI" : "Lokal Analiz"}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#ECEEF2] leading-relaxed">
                      {coach.mainLesson.replace(/^Oyunun əsas dərsi:\s*/i, "")}
                    </p>
                    {coach.summary && (
                      <p className="text-[11px] text-[#A0A6B2] mt-1.5 pt-1.5 border-t border-white/[0.06]">
                        {coach.summary}
                      </p>
                    )}
                    {coach.note && (
                      <p className="text-[11px] text-[#DFC16D] mt-1.5 flex items-center gap-1">
                        <Info className="w-3 h-3 shrink-0" />
                        <span>{coach.note}</span>
                      </p>
                    )}
                  </div>

                  {/* Position-Aware Interactive AI Coach Chat */}
                  <div className="rounded-xl bg-[#15171C] border border-white/[0.08] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-[#ECEEF2] flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#86B893]" />
                        <span>Məşqçidən Soruş</span>
                      </div>
                      {activeChatMove && (
                        <Badge tone="slate" className="font-mono-num">
                          {moveLabel(activeChatMove.moveNumber, activeChatMove.color, activeChatMove.san)}
                          {activeChatMove.bestSan && activeChatMove.loss >= 80
                            ? ` → ${activeChatMove.bestSan}`
                            : ""}
                        </Badge>
                      )}
                    </div>

                    {/* 3 One-Tap Quick-Question Chips */}
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-0.5 px-0.5">
                      {QUICK_QUESTIONS.map((qText) => (
                        <button
                          key={qText}
                          type="button"
                          disabled={chatLoading}
                          onClick={() => askCoachQuestion(qText)}
                          className="whitespace-nowrap rounded-lg bg-[#1C1F26] hover:bg-[#242832] border border-white/[0.08] px-2.5 py-1.5 text-[11px] font-medium text-[#D5D8E0] transition-all active:scale-[0.98] disabled:opacity-45"
                        >
                          {qText}
                        </button>
                      ))}
                    </div>

                    {/* Chat Messages Area */}
                    {(chatMessages.length > 0 || chatLoading) && (
                      <div className="space-y-2 pt-1 max-h-44 overflow-y-auto no-scrollbar">
                        {chatMessages.map((m, idx) => (
                          <div
                            key={idx}
                            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                          >
                            <div
                              className={`max-w-[90%] rounded-xl px-2.5 py-2 text-xs leading-relaxed whitespace-pre-line ${
                                m.role === "user"
                                  ? "bg-[#6B9E78] text-[#0D0E11] font-medium"
                                  : "bg-[#0D0E11] border border-white/[0.08] text-[#D5D8E0]"
                              }`}
                            >
                              {m.text}
                            </div>
                          </div>
                        ))}
                        {chatLoading && (
                          <div className="rounded-xl bg-[#0D0E11] border border-white/[0.06] p-2.5 space-y-1.5 max-w-[85%]">
                            <Skeleton className="h-3 w-48" />
                            <Skeleton className="h-3 w-36" />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Compact Input Bar */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        askCoachQuestion(chatInput);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Məşqçidən soruş..."
                        disabled={chatLoading}
                        className="flex-1 h-8 rounded-lg bg-[#0D0E11] border border-white/[0.08] px-2.5 text-xs text-[#ECEEF2] placeholder:text-[#6E7582] outline-none focus:border-[#6B9E78] transition-colors"
                      />
                      <button
                        type="submit"
                        disabled={!chatInput.trim() || chatLoading}
                        aria-label="Göndər"
                        className="h-8 w-8 rounded-lg bg-[#6B9E78] hover:bg-[#78AB85] text-[#0D0E11] flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 shrink-0"
                      >
                        <SendHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>

                  {/* Critical Moments */}
                  {analysis.critical.map((m) => {
                    const ex = coachById.get(momentId(analysis.gameId, m.ply));
                    const isSelected = ply === m.ply;
                    return (
                      <div
                        key={m.ply}
                        className={`rounded-xl border p-3 space-y-2 transition-colors ${
                          isSelected
                            ? "bg-[#1C2028] border-[#6B9E78]/45"
                            : "bg-[#15171C] border-white/[0.08]"
                        }`}
                      >
                        <button
                          type="button"
                          className="w-full flex items-center justify-between gap-2 text-left active:scale-[0.99]"
                          onClick={() => navigatePly(m.ply)}
                        >
                          <span className="font-mono-num text-xs font-semibold flex items-center gap-1.5">
                            <span className="text-[#ECEEF2]">{moveLabel(m.moveNumber, m.color, m.san)}</span>
                            <ArrowRight className="w-3 h-3 text-[#7D8492]" />
                            <span className="text-[#86B893]">{m.bestSan}</span>
                          </span>
                          <span className="flex items-center gap-1 shrink-0 font-mono-num">
                            {m.rushed && (
                              <Badge tone="violet">
                                <Timer className="w-3 h-3" />
                                {fmtSec(m.timeSpent)}
                              </Badge>
                            )}
                            <Badge tone={m.loss >= 300 ? "red" : "orange"}>-{(m.loss / 100).toFixed(1)}</Badge>
                          </span>
                        </button>
                        {ex && (
                          <div className="text-xs space-y-1 text-[#C5C9D3] leading-relaxed">
                            <p>
                              <span className="text-[#E57373] font-medium">Niyə pis: </span>
                              {ex.whyBad}
                            </p>
                            <p>
                              <span className="text-[#86B893] font-medium">Niyə {m.bestSan}: </span>
                              {ex.whyBest}
                            </p>
                            {ex.behavior && (
                              <p>
                                <span className="text-[#B399E8] font-medium">Davranış: </span>
                                {ex.behavior}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </motion.div>
          )}

          {subTab === "moves" && (
            <motion.div
              key="moves"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="space-y-2.5"
            >
              <Card className="!p-2.5">
                <EvalChart moves={moves} current={ply} onSelect={navigatePly} />
                <div className="flex items-center justify-center gap-4 text-[10px] text-[#8E95A2] mt-1.5">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#9B7EDE]" /> Tələsik
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#D95C5C]" /> Kobud səhv
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#D4944A]" /> Səhv
                  </span>
                </div>
              </Card>

              <Card className="!p-2.5">
                <div className="grid grid-cols-[2.2rem_1fr_1fr] gap-x-1.5 gap-y-0.5 text-xs font-mono-num">
                  {Array.from({ length: Math.ceil(moves.length / 2) }).map((_, i) => (
                    <MoveRow
                      key={i}
                      n={i + 1}
                      w={moves[i * 2]}
                      b={moves[i * 2 + 1]}
                      ply={ply}
                      onSelect={navigatePly}
                    />
                  ))}
                </div>
              </Card>
            </motion.div>
          )}

          {subTab === "summary" && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-4 gap-1.5">
                <Stat label="Dəqiqlik" value={`${analysis.accuracy}%`} />
                <Stat label="Səhv" value={mistakes} />
                <Stat label="Kobud" value={blunders} />
                <Stat label="Tələsik" value={rushed.length} />
              </div>

              {/* Rushed errors */}
              <Card
                title="Düşünmədən edilən səhvlər"
                icon={<Timer className="w-4 h-4" />}
                right={<Badge tone="violet">{rushed.length}</Badge>}
              >
                {!analysis.hasClock ? (
                  <p className="text-xs text-[#8E95A2]">
                    Bu oyunda saat məlumatı ([%clk]) yoxdur — tələsik səhvlər hesablanmadı.
                  </p>
                ) : rushed.length === 0 ? (
                  <p className="text-xs text-[#86B893] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>3 saniyədən az düşünərək edilən ciddi səhv yoxdur.</span>
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {rushed.map((m) => (
                      <li key={m.ply}>
                        <button
                          type="button"
                          onClick={() => navigatePly(m.ply)}
                          className="w-full rounded-lg bg-[#8C6FD1]/10 border border-[#8C6FD1]/25 p-2.5 text-left transition-all active:scale-[0.99]"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold font-mono-num">
                              Gediş {m.moveNumber}: {m.san}
                            </span>
                            <Badge tone="red" className="font-mono-num">
                              -{(m.loss / 100).toFixed(1)}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-1.5 text-[11px] text-[#A0A6B2] font-mono-num">
                            <span className="flex items-center gap-1">
                              <Timer className="w-3 h-3 text-[#B399E8]" />
                              {fmtSec(m.timeSpent)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[#7D8492]" />
                              {fmtClock(m.clockAfter)}
                            </span>
                            <span className="flex items-center gap-1 font-sans">
                              <MapPin className="w-3 h-3 text-[#7D8492]" />
                              {PHASE_LABEL[m.phase]}
                            </span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Opening Deviation */}
              {analysis.deviation && <DeviationCard analysis={analysis} onJump={navigatePly} />}

              {/* Phase Breakdown */}
              <Card title="Mərhələlər üzrə" icon={<Layers className="w-4 h-4" />}>
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[11px] text-[#7D8492]">
                        <th className="text-left font-normal px-1 pb-1.5">Mərhələ</th>
                        <th className="font-normal pb-1.5">Dəqiq.</th>
                        <th className="font-normal pb-1.5">Orta vaxt</th>
                        <th className="font-normal pb-1.5">Səhv</th>
                        <th className="font-normal pb-1.5">Tələsik</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {analysis.phaseStats.map((p) => (
                        <tr key={p.phase} className="border-t border-white/[0.06] text-center">
                          <td className="text-left px-1 py-1.5 font-sans font-medium text-[#D5D8E0]">
                            {PHASE_LABEL[p.phase]}
                          </td>
                          <td>{p.moves ? `${p.accuracy}%` : "—"}</td>
                          <td>{fmtSec(p.avgTime)}</td>
                          <td>
                            {p.mistakes + p.blunders}
                            {p.blunders > 0 && <span className="text-[#E57373] text-[10px]"> ({p.blunders}!)</span>}
                          </td>
                          <td className={p.rushed ? "text-[#B399E8] font-semibold" : ""}>{p.rushed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Engine & Source Footer */}
              <div className="flex items-center justify-between text-[11px] text-[#7D8492] px-1 pt-1">
                <span className="flex items-center gap-3 font-mono-num">
                  <span className="inline-flex items-center gap-1">
                    <Cloud className="w-3.5 h-3.5 text-[#82B1D4]" /> Bulud: {analysis.cloudHits}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-[#86B893]" /> Stockfish: {analysis.engineHits}
                  </span>
                </span>
                <a
                  href={game.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#86B893] hover:underline inline-flex items-center gap-1 font-medium"
                >
                  <span>Oyunu aç</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function MoveRow({
  n,
  w,
  b,
  ply,
  onSelect,
}: {
  n: number;
  w?: MoveAnalysis;
  b?: MoveAnalysis;
  ply: number;
  onSelect: (p: number) => void;
}) {
  const cell = (m?: MoveAnalysis) =>
    m ? (
      <button
        type="button"
        onClick={() => onSelect(m.ply)}
        className={`text-left rounded-md px-2 py-1 flex items-center justify-between transition-colors ${
          ply === m.ply ? "bg-[#6B9E78]/25 ring-1 ring-[#6B9E78]/40" : "hover:bg-white/[0.04]"
        } ${CLASS_COLOR[m.classification]}`}
      >
        <span className="inline-flex items-center gap-1 font-medium">
          <span>
            {m.san}
            {m.classification === "blunder"
              ? "??"
              : m.classification === "mistake"
                ? "?"
                : m.classification === "inaccuracy"
                  ? "?!"
                  : ""}
          </span>
          {m.rushed && <Timer className="w-3 h-3 text-[#B399E8] shrink-0" />}
        </span>
        {m.timeSpent != null && (
          <span className="text-[10px] text-[#6E7582]">
            {m.timeSpent < 10 ? m.timeSpent.toFixed(1) : Math.round(m.timeSpent)}s
          </span>
        )}
      </button>
    ) : (
      <span />
    );
  return (
    <>
      <span className="text-[#6E7582] py-1">{n}.</span>
      {cell(w)}
      {cell(b)}
    </>
  );
}

function EvalBar({ cp, flip }: { cp: number; flip: boolean }) {
  const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
  return (
    <div
      className={`w-2.5 rounded-full overflow-hidden bg-[#232730] border border-white/[0.08] flex ${
        flip ? "flex-col" : "flex-col-reverse"
      }`}
    >
      <motion.div
        className="bg-[#E5E4DC]"
        animate={{ height: `${pct}%` }}
        transition={{ type: "spring", stiffness: 220, damping: 26 }}
      />
    </div>
  );
}

function DeviationCard({ analysis, onJump }: { analysis: GameAnalysis; onJump: (p: number) => void }) {
  const d = analysis.deviation!;
  return (
    <Card title="Nəzəriyyədən çıxdığın an" icon={<BookMarked className="w-4 h-4" />}>
      <button type="button" className="w-full text-left" onClick={() => onJump(d.ply)}>
        <p className="text-xs">
          <b className="font-mono-num">{moveLabel(d.moveNumber, d.color, d.san)}</b> —{" "}
          {d.byUser ? (
            <span className="text-[#DFC16D]">sən nəzəriyyədən çıxdın</span>
          ) : (
            <span className="text-[#82B1D4]">rəqib nəzəriyyədən çıxdı</span>
          )}
          {d.openingName && <span className="text-[#8E95A2]"> ({d.openingName})</span>}
        </p>
      </button>
      {d.alternatives.length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] text-[#8E95A2] mb-1.5">
            {d.byUser
              ? "Ustad oyunlarında oynanan praktik alternativlər:"
              : "Ustadların bu mövqedə oynadıqları:"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {d.alternatives.map((a) => (
              <Badge key={a.san} tone="green" className="font-mono-num">
                {a.san} · {a.games.toLocaleString()} · {a.scoreForMover}%
              </Badge>
            ))}
          </div>
        </div>
      )}
      {d.engineSuggestion && (
        <p className="text-xs mt-2 text-[#C5C9D3] flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-[#86B893]" />
          <span>
            Mühərrik tövsiyəsi{d.byUser ? "" : " (sənin cavabın)"}:{" "}
            <b className="text-[#86B893] font-mono-num">{d.engineSuggestion}</b>
          </span>
        </p>
      )}
      {d.source === "heuristic" && (
        <p className="text-[10px] text-[#6E7582] mt-1.5">Açılış bazası əlçatan olmadı — təxmini nəticə.</p>
      )}
    </Card>
  );
}
