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
  Cpu,
  ExternalLink,
  Flame,
  GraduationCap,
  History,
  Layers,
  ListTree,
  MapPin,
  Mic,
  Play,
  RefreshCw,
  SendHorizontal,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  UserPlus,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeGame, buildCoachRequest, getPlayerElo, momentId, puzzlesFromAnalysis } from "@/lib/analyzer";
import { requestCoach, requestCoachChat } from "@/lib/coachClient";
import { DEMO_GAME } from "@/lib/demoGame";
import {
  CLASS_COLOR,
  CLASS_LABEL,
  OUTCOME_LABEL,
  PHASE_LABEL,
  fmtClock,
  fmtDate,
  fmtEval,
  fmtSec,
  fmtTimeControl,
  moveLabel,
} from "@/lib/format";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import type { CoachChatMessage, CoachResponse, GameAnalysis, GameSummary, MoveAnalysis } from "@/lib/types";
import Board from "./Board";
import EvalChart from "./EvalChart";
import { useStore } from "./store";
import {
  AnnotationBadge,
  Badge,
  BottomSheet,
  Button,
  Card,
  ColorDot,
  Progress,
  Skeleton,
  Spinner,
  Stat,
  renderFormattedInline,
  renderFormattedMessage,
} from "./ui";

const QUICK_QUESTIONS = [
  "Necə fikirləşməli idim?",
  "Hara fokuslanmalı idim?",
  "Planım nə olmalı idi?",
] as const;

const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function AnalyzeTab({ onOpenAccountModal }: { onOpenAccountModal: () => void }) {
  const {
    usernames,
    switchAccount,
    refreshGames,
    loadingGames,
    accountVersion,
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
  const [errors, setErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ pct: number; label: string; game?: GameSummary } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busy = useRef(false);
  const lastAutoAnalyzedVersion = useRef<number>(-1);

  useEffect(() => {
    if (!hydrated) return;
    setCc(usernames.chesscom);
    setLi(usernames.lichess);
  }, [hydrated, usernames]);

  useEffect(() => {
    setErrors([]);
    setProgress(null);
    busy.current = false;
  }, [accountVersion]);

  // Immediately auto-analyze the latest game right after account connect/switch finishes fetching games!
  useEffect(() => {
    if (!hydrated || loadingGames || current || busy.current) return;
    if (accountVersion > 0 && games.length > 0 && lastAutoAnalyzedVersion.current !== accountVersion) {
      lastAutoAnalyzedVersion.current = accountVersion;
      runAnalysis(games[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, loadingGames, games, current, accountVersion]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const hasNames = !!(usernames.chesscom || usernames.lichess);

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
    setProgress({ pct: 4, label: "Son oyunun təhlil edilir…", game });
    try {
      const analysis = await analyzeGame(game, (pct, label) => setProgress({ pct, label, game }));
      setCurrent({ analysis });
      const added = addPuzzles(puzzlesFromAnalysis(analysis));
      if (added > 0) setToast(`${added} yoxlanılmış taktiki tapşırıq "Məşq" bölməsinə əlavə olundu`);
      if (analysis.critical.length) {
        requestCoach(buildCoachRequest(analysis))
          .then((coach) => {
            setCurrent({ analysis, coach });
            attachExplanations(coach);
          })
          .catch(() => setErrors(["Məşqçi ilə əlaqə alınmadı"]));
      } else {
        setCurrent({
          analysis,
          coach: {
            source: "fallback",
            summary: "Kritik səhv tapılmadı. Əla oyun!",
            mainLesson: "Təmiz oyun! Eyni diqqət və sakitliklə oynamağa davam et.",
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
    if (!list.length) {
      list = await refreshGames();
    }
    if (list[0]) await runAnalysis(list[0]);
  }

  async function runDemoGame() {
    if (games.length === 0) {
      setGames([DEMO_GAME]);
    }
    await runAnalysis(DEMO_GAME);
  }

  async function saveOnboardingNames(e: React.FormEvent) {
    e.preventDefault();
    const list = await switchAccount({ chesscom: cc, lichess: li });
    if (list[0]) {
      lastAutoAnalyzedVersion.current = accountVersion + 1;
      await runAnalysis(list[0]);
    }
  }

  function openGamePicker() {
    setPickerOpen(true);
    if (!games.length && hasNames && !loadingGames) {
      refreshGames();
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
            className="fixed top-14 inset-x-3 z-50 mx-auto max-w-md rounded-2xl bg-[#81B64C] text-white px-4 py-3 text-xs font-bold shadow-xl flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Compact Top Game Strip */}
      {(hasNames || current) && (
        <div className="sticky top-0 shrink-0 z-20 px-3 md:px-5 py-2 bg-[#302E2B]/95 backdrop-blur-xs border-b border-white/[0.06] flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {current ? (
              <div className="flex items-center gap-2 min-w-0">
                <ColorDot color={current.analysis.game.userColor} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#F3F1EC] truncate">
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
                  <div className="text-[10px] text-[#9E9992] truncate">
                    {current.analysis.game.opening} · {fmtTimeControl(current.analysis.game.timeControl)}
                  </div>
                </div>
              </div>
            ) : loadingGames ? (
              <div className="flex items-center gap-2 text-xs text-[#B2ADA6]">
                <Spinner className="text-[#81B64C]" />
                <span>Oyunlar yüklənir…</span>
              </div>
            ) : (
              <div className="text-xs font-medium text-[#B2ADA6] truncate">
                {games.length > 0 ? "Təhlil üçün oyun seç" : "Hesab bağlıdır"}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasNames ? (
              <>
                <button
                  type="button"
                  onClick={openGamePicker}
                  disabled={!!progress}
                  className="h-8 rounded-xl px-2.5 bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] active:translate-y-[1px] text-xs font-bold text-[#F3F1EC] flex items-center gap-1.5 transition-all disabled:opacity-45"
                >
                  <History className="w-3.5 h-3.5 text-[#58B4EE]" />
                  <span>Oyun seç</span>
                </button>

                <button
                  type="button"
                  onClick={analyzeLatest}
                  disabled={!!progress || loadingGames}
                  className="h-8 rounded-xl px-3 bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] active:translate-y-[1px] text-white text-xs font-bold flex items-center gap-1 transition-all disabled:opacity-45 shadow-xs"
                >
                  {loadingGames || progress ? <Spinner /> : <Zap className="w-3.5 h-3.5 fill-current" />}
                  <span>Son oyun</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAccountModal}
                disabled={!!progress}
                className="h-8 rounded-xl px-3 bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] active:translate-y-[1px] text-white text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-45 shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Öz hesabını qoş</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Local Error Banner */}
      {errors.length > 0 && (
        <div className="shrink-0 mx-3 mt-2 rounded-2xl bg-[#E05A47]/15 border border-[#E05A47]/30 px-3 py-2 text-xs text-[#F58273] space-y-1">
          {errors.map((e, i) => (
            <p key={i} className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#E05A47]" />
              <span>{e}</span>
            </p>
          ))}
        </div>
      )}

      {/* First-Time Account Setup (With Empathetic Coach Hook & 1-Click Demo Game) */}
      {!hasNames && !current && !progress && hydrated && (
        <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-sm space-y-3">
            {/* Coach Welcome Speech Bubble */}
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#81B64C] border-b-3 border-[#5D8A33] text-white flex items-center justify-center shrink-0 shadow-sm">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="flex-1 rounded-2xl rounded-tl-xs bg-[#302E2B] border border-white/[0.07] p-3.5 shadow-sm">
                <p className="text-xs font-bold text-[#F3F1EC] leading-snug">
                  Son oyunda harada üstünlüyü əldən verdiyini 10 saniyədə birlikdə tapaq.
                </p>
                <p className="text-[11px] text-[#B2ADA6] mt-1">
                  İstifadəçi adını yaz — son oyunun dərhal taxtada açılacaq.
                </p>
              </div>
            </div>

            <Card className="w-full space-y-3">
              <form className="space-y-3" onSubmit={saveOnboardingNames}>
                <label className="block">
                  <span className="text-xs font-bold text-[#D1CCC4]">Chess.com istifadəçi adı</span>
                  <input
                    value={cc}
                    onChange={(e) => setCc(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    placeholder="məs. hikaru"
                    className="mt-1 w-full rounded-xl bg-[#262421] border border-white/[0.1] px-3.5 py-2.5 text-sm outline-none focus:border-[#81B64C]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[#D1CCC4]">Lichess istifadəçi adı</span>
                  <input
                    value={li}
                    onChange={(e) => setLi(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    placeholder="məs. DrNykterstein"
                    className="mt-1 w-full rounded-xl bg-[#262421] border border-white/[0.1] px-3.5 py-2.5 text-sm outline-none focus:border-[#81B64C]"
                  />
                </label>
                <Button type="submit" className="w-full">
                  <Zap className="w-4 h-4 fill-current" />
                  <span>Son Oyunumu Təhlil Et</span>
                </Button>
              </form>

              <div className="pt-2 border-t border-white/[0.06]">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={runDemoGame}
                >
                  <Play className="w-4 h-4 text-[#81B64C] fill-current" />
                  <span>Nümunə Oyunu Yoxla (1 kliklə)</span>
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Progress State WITH Live Chessboard Preview (Never a blank dark void!) */}
      {progress && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 space-y-3">
          <div className="w-full max-w-[300px] opacity-85 pointer-events-none">
            <Board
              fen={STARTING_FEN}
              orientation={progress.game?.userColor === "b" ? "black" : "white"}
              id="loading-preview-board"
            />
          </div>
          <Card className="w-full max-w-sm">
            {progress.game && (
              <div className="flex items-center justify-between text-xs font-bold text-[#F3F1EC] mb-2">
                <span className="flex items-center gap-1.5 truncate">
                  <ColorDot color={progress.game.userColor} />
                  <span className="truncate">
                    vs {progress.game.userColor === "w" ? progress.game.black : progress.game.white}
                  </span>
                </span>
                <Badge
                  tone={
                    progress.game.outcome === "win"
                      ? "green"
                      : progress.game.outcome === "loss"
                        ? "red"
                        : "slate"
                  }
                >
                  {OUTCOME_LABEL[progress.game.outcome]}
                </Badge>
              </div>
            )}
            <Progress value={progress.pct} label={progress.label} />
          </Card>
        </div>
      )}

      {/* Account Loading or Ready State (When no analysis is open yet) */}
      {hasNames && !current && !progress && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-5">
          {loadingGames ? (
            <Card className="w-full max-w-sm space-y-3">
              <div className="flex items-center gap-2.5 text-sm font-bold text-[#F3F1EC]">
                <Spinner className="text-[#81B64C]" />
                <span>{usernames.chesscom || usernames.lichess} üçün oyunlar gətirilir…</span>
              </div>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </Card>
          ) : (
            <div className="w-full max-w-sm rounded-3xl bg-[#302E2B] border border-white/[0.06] p-5 text-center shadow-lg">
              <div className="h-12 w-12 rounded-2xl bg-[#81B64C]/20 border border-[#81B64C]/35 text-[#81B64C] flex items-center justify-center mx-auto mb-3">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h2 className="text-base font-extrabold text-[#F3F1EC]">
                {games.length > 0 ? "Son Oyunun Hazırdır" : `Xoş gəldin, ${usernames.chesscom || usernames.lichess}`}
              </h2>
              <p className="text-xs text-[#B2ADA6] mt-1 mb-4 leading-relaxed">
                {games[0]
                  ? `Son oyunun: vs ${games[0].userColor === "w" ? games[0].black : games[0].white} (${OUTCOME_LABEL[games[0].outcome]}).`
                  : "Təhlilə başlamaq üçün aşağıdakı düyməyə toxun."}
              </p>
              <Button className="w-full" onClick={analyzeLatest} disabled={loadingGames}>
                <Zap className="w-4 h-4 fill-current" />
                <span>Son Oyunumu Təhlil Et</span>
              </Button>
              <button
                type="button"
                onClick={openGamePicker}
                className="mt-3 text-xs font-bold text-[#58B4EE] hover:underline block w-full py-1"
              >
                Başqa oyun seç ({games.length})
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Split-View / Desktop 2-Column Analysis View */}
      {current && !progress && <AnalysisView analysis={current.analysis} coach={current.coach} />}

      {/* Slide-Up Game Picker Bottom Sheet */}
      <BottomSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Son Oyunlar"
        icon={<History className="w-5 h-5 text-[#58B4EE]" />}
        right={
          <button
            type="button"
            onClick={() => refreshGames()}
            disabled={loadingGames}
            className="h-8 px-2.5 rounded-xl bg-[#3B3834] hover:bg-[#45423D] text-xs font-bold text-[#81B64C] flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {loadingGames ? <Spinner /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>Yenilə</span>
          </button>
        }
      >
        {loadingGames ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 p-3 rounded-2xl bg-[#262421] border border-white/[0.05]"
              >
                <Skeleton className="w-2 h-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
                <Skeleton className="h-6 w-14" />
              </div>
            ))}
          </div>
        ) : games.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <p className="text-xs text-[#B2ADA6]">Bu hesabda son oyun tapılmadı.</p>
            <Button variant="secondary" onClick={onOpenAccountModal}>
              Hesabı dəyiş
            </Button>
          </div>
        ) : (
          <ul className="space-y-2">
            {games.map((g) => {
              const isCached = !!getCached(g.id);
              const isCurrent = current?.analysis.gameId === g.id;
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => runAnalysis(g)}
                    className={`w-full text-left p-3 flex items-center gap-3 rounded-2xl border transition-all active:scale-[0.99] ${
                      isCurrent
                        ? "bg-[#81B64C]/18 border-[#81B64C]/40"
                        : "bg-[#262421] border-white/[0.05] hover:bg-[#2C2A27]"
                    }`}
                  >
                    <span
                      className={`w-2 h-10 rounded-full shrink-0 ${
                        g.outcome === "win"
                          ? "bg-[#81B64C]"
                          : g.outcome === "loss"
                            ? "bg-[#E05A47]"
                            : "bg-[#858079]"
                      }`}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2 text-xs font-bold text-[#F3F1EC] truncate">
                        <ColorDot color={g.userColor} />
                        <span className="truncate">vs {g.userColor === "w" ? g.black : g.white}</span>
                        <Badge
                          tone={g.outcome === "win" ? "green" : g.outcome === "loss" ? "red" : "slate"}
                          className="shrink-0"
                        >
                          {OUTCOME_LABEL[g.outcome]}
                        </Badge>
                      </span>
                      <span className="block text-[11px] text-[#9E9992] truncate mt-1">
                        {g.opening} · <span className="font-mono-num">{fmtTimeControl(g.timeControl)}</span>
                      </span>
                    </span>
                    <span className="text-right text-[10px] text-[#9E9992] shrink-0">
                      <span className="block font-bold text-[#C4BFB8]">
                        {g.platform === "lichess" ? "Lichess" : "Chess.com"}
                      </span>
                      <span>{fmtDate(g.endTime)}</span>
                      {isCached && (
                        <span className="inline-flex items-center text-[#81B64C] ml-1" title="Təhlil olunub">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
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

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function AnalysisView({ analysis, coach }: { analysis: GameAnalysis; coach?: CoachResponse }) {
  const { game, moves } = analysis;
  const playerElo = useMemo(() => getPlayerElo(game), [game]);
  const firstCriticalPly = analysis.critical[0]?.ply ?? -1;
  const [ply, setPly] = useState<number>(firstCriticalPly);
  const [subTab, setSubTab] = useState<SubTab>("coach");

  const [chatMessages, setChatMessages] = useState<CoachChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const recognitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptBufferRef = useRef("");

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      if (recognitionTimeoutRef.current) clearTimeout(recognitionTimeoutRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {}
    };
  }, []);

  useEffect(() => {
    setPly(analysis.critical[0]?.ply ?? -1);
  }, [analysis.gameId, analysis.critical]);

  useEffect(() => {
    setChatMessages([]);
    setChatInput("");
    setChatLoading(false);
    if (isListening) {
      try {
        recognitionRef.current?.abort();
      } catch {}
      setIsListening(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, analysis.gameId]);

  const cur: MoveAnalysis | undefined = ply >= 0 ? moves[ply] : undefined;
  const boardFen = cur ? cur.fenAfter : moves[0]?.fenBefore;
  const next = moves[ply + 1];

  const arrows = useMemo(() => {
    if (cur && cur.loss >= 80 && cur.bestUci) {
      return [
        {
          from: cur.bestUci.slice(0, 2),
          to: cur.bestUci.slice(2, 4),
          color: "rgba(129, 182, 76, 0.88)",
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

  const activeChatMove: MoveAnalysis | undefined = cur ?? analysis.critical[0] ?? moves[0];

  const activeBubbleText = useMemo(() => {
    if (cur && cur.color === game.userColor && !cur.isBook && !cur.isForcedRecapture && !cur.isOnlyMove) {
      const isGood = cur.loss <= 25;
      if (isGood && cur.timeSpent != null && cur.timeSpent < 2.5 && cur.phase !== "opening") {
        return `Gediş güclüdür (\`${cur.san}\`), amma cəmi **${cur.timeSpent.toFixed(1)} saniyəyə** oynadın — rəqibin cavabını həqiqətən hesabladın, yoxsa təsadüf oldu? Mikrofona toxun və nə düşündüyünü de.`;
      }
      if (isGood && cur.timeSpent != null && cur.timeSpent >= 12) {
        return `Vaxt ayırdın (**${Math.round(cur.timeSpent)}s**), dəqiq hesabladın (\`${cur.san}\`). Kritik mövqedə tələsmədən ən güclü qərarı tapdın.`;
      }
      if (cur.timeSpent != null && cur.timeSpent > 60) {
        return `Bu gedişə (\`${cur.san}\`) **${Math.round(cur.timeSpent)} saniyə** sərf etdin — saat intizamını qoru ki, sonluqda vaxt qıtlığına düşməyəsən.`;
      }
    }
    return coach?.mainLesson.replace(/^Oyunun əsas dərsi:\s*/i, "") ?? "";
  }, [cur, game.userColor, coach]);

  async function askCoachQuestion(questionText: string, mode: "chat" | "thought_diagnosis" = "chat") {
    const q = questionText.trim();
    if (!q || chatLoading) return;

    const nextHistory: CoachChatMessage[] = [...chatMessages, { role: "user", text: q, mode }];
    setChatMessages(nextHistory);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await requestCoachChat({
        fen: activeChatMove ? activeChatMove.fenBefore : boardFen,
        playerElo,
        moveNumber: activeChatMove?.moveNumber,
        color: activeChatMove?.color ?? game.userColor,
        playedMove: activeChatMove?.san,
        bestMove: activeChatMove?.bestSan,
        classification: activeChatMove?.classification,
        evalBefore: activeChatMove?.evalBefore,
        evalAfter: activeChatMove?.evalAfter,
        timeSpent: activeChatMove?.timeSpent,
        clockRemaining: activeChatMove?.clockAfter,
        mode,
        messages: nextHistory.slice(-4),
        question: q,
      });
      setChatMessages((prev) => [...prev, { role: "assistant", text: res.answer, mode }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "• Bu mövqedə əvvəlcə rəqibin birbaşa təhdidlərini (şah, alış, hücum) yoxla.\n• Qayda: Namizəd gedişini oynamazdan əvvəl rəqibin ən güclü cavabını hesabla.",
          mode,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  function toggleVoiceRecording() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || chatLoading) return;

    if (isListening) {
      if (recognitionTimeoutRef.current) clearTimeout(recognitionTimeoutRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    const startWithLang = (langs: string[], idx: number) => {
      try {
        const rec = new Ctor();
        recognitionRef.current = rec;
        rec.lang = langs[idx];
        rec.continuous = false;
        rec.interimResults = true;
        transcriptBufferRef.current = "";
        let retried = false;

        rec.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0]?.transcript ?? "";
          }
          transcriptBufferRef.current = combined.trim();
          setChatInput(combined.trim());
        };

        rec.onerror = (event) => {
          if (
            (event.error === "language-not-supported" || event.error === "service-not-allowed") &&
            idx + 1 < langs.length
          ) {
            retried = true;
            startWithLang(langs, idx + 1);
            return;
          }
          setIsListening(false);
        };

        rec.onend = () => {
          if (retried) return;
          if (recognitionTimeoutRef.current) clearTimeout(recognitionTimeoutRef.current);
          setIsListening(false);
          const finalThought = transcriptBufferRef.current.trim();
          if (finalThought) {
            transcriptBufferRef.current = "";
            askCoachQuestion(finalThought, "thought_diagnosis");
          }
        };

        setIsListening(true);
        rec.start();

        if (recognitionTimeoutRef.current) clearTimeout(recognitionTimeoutRef.current);
        recognitionTimeoutRef.current = setTimeout(() => {
          try {
            rec.stop();
          } catch {}
        }, 10_000);
      } catch {
        setIsListening(false);
      }
    };

    startWithLang(["az-AZ", "tr-TR", "en-US"], 0);
  }

  const subTabBar = (
    <div className="p-1 rounded-xl bg-[#302E2B] border border-white/[0.06] grid grid-cols-3">
      {(
        [
          { id: "coach", label: "Məşqçi", Icon: Sparkles, color: "text-[#81B64C]" },
          { id: "moves", label: "Gedişlər", Icon: ListTree, color: "text-[#58B4EE]" },
          { id: "summary", label: "Xülasə", Icon: BarChart3, color: "text-[#F7B731]" },
        ] as const
      ).map((t) => {
        const active = subTab === t.id;
        const Icon = t.Icon;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`relative h-7 md:h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              active ? "text-[#F3F1EC]" : "text-[#9E9992] hover:text-[#D1CCC4]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="analyze-subtab-pill"
                className="absolute inset-0 rounded-lg bg-[#3D3A36] border-b-2 border-[#22201E]"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            <Icon className={`w-3.5 h-3.5 relative z-10 ${active ? t.color : ""}`} />
            <span className="relative z-10">{t.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[minmax(330px,440px)_1fr] md:gap-4 md:px-4 md:py-3 overflow-hidden">
      {/* LEFT / TOP SECTION: Chessboard + Move Transport (+ Mobile Sub-Tab Switcher) */}
      <div className="shrink-0 px-2.5 pt-1.5 pb-1.5 md:p-0 border-b md:border-b-0 border-white/[0.06] bg-[#262421] flex flex-col">
        {/* Responsive Board Container: compact on mobile vertical split, generous on desktop 2-column layout */}
        <div className="flex gap-1.5 items-stretch w-full max-w-[min(100%,35dvh)] md:max-w-[430px] mx-auto">
          <EvalBar cp={evalNow} flip={game.userColor === "b"} />
          <div className="flex-1 min-w-0">
            <Board
              fen={boardFen}
              orientation={game.userColor === "w" ? "white" : "black"}
              arrows={arrows}
              lastMove={lastMove}
              id="analysis-board"
            />
          </div>
        </div>

        {/* Tactile Move Transport Bar */}
        <div className="mt-1.5 md:mt-2.5 flex items-center justify-between gap-2 bg-[#302E2B] border border-white/[0.06] rounded-xl px-2.5 py-1.5 shadow-xs">
          <div className="min-w-0 flex-1 flex items-center gap-1.5 text-xs truncate">
            <span className="font-mono-num font-bold text-[#F3F1EC] px-1.5 py-0.5 rounded-md bg-[#262421] text-[11px]">
              {fmtEval(evalNow)}
            </span>
            {cur ? (
              <div className="truncate flex items-center gap-1.5">
                <span className="font-mono-num font-extrabold text-[#F3F1EC]">
                  {moveLabel(cur.moveNumber, cur.color, cur.san)}
                </span>
                <AnnotationBadge classification={cur.classification} />
                <span className={`text-[11px] font-bold ${CLASS_COLOR[cur.classification]}`}>
                  {CLASS_LABEL[cur.classification]}
                </span>
                {cur.loss >= 80 && cur.bestSan && (
                  <span className="text-[11px] font-mono-num font-bold text-[#A3D96C]">
                    → {cur.bestSan}
                  </span>
                )}
                {cur.rushed && <Flame className="w-3.5 h-3.5 text-[#F7B731] shrink-0 fill-current" />}
              </div>
            ) : (
              <span className="text-[#9E9992] text-xs font-medium">Başlanğıc mövqe</span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => navigatePly(-1)}
              aria-label="Əvvələ"
              className="h-7 w-7 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(ply - 1)}
              aria-label="Öncəki gediş"
              className="h-7 w-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(ply + 1)}
              disabled={!next}
              aria-label="Növbəti gediş"
              className="h-7 w-8 rounded-lg bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] text-white disabled:opacity-35 flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(moves.length - 1)}
              aria-label="Sona"
              className="h-7 w-7 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Mobile Sub-Tab Switcher */}
        <div className="mt-1.5 md:hidden">{subTabBar}</div>
      </div>

      {/* RIGHT / LOWER PANEL: Desktop Sub-Tab Switcher + Scrollable Coach, Moves, or Summary */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="hidden md:block shrink-0 mb-2.5">{subTabBar}</div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3 md:px-0 py-2.5 md:py-0 no-scrollbar">
          <AnimatePresence mode="wait" initial={false}>
            {subTab === "coach" && (
              <motion.div
                key="coach"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="space-y-2.5 pb-4"
              >
                {!coach ? (
                  <Card>
                    <div className="flex items-center gap-3 mb-2.5">
                      <Spinner className="text-[#81B64C]" />
                      <span className="text-xs font-bold text-[#D1CCC4]">Məşqçi əsas səhvlərini hazırlayır…</span>
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-14 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  </Card>
                ) : (
                  <>
                    {/* Friendly Coach Speech Bubble + Quick Chat */}
                    <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3 space-y-2.5 shadow-sm">
                      <div className="flex items-start gap-2.5">
                        <div className="relative h-9 w-9 rounded-xl bg-[#81B64C] border-b-2 border-[#5D8A33] text-white flex items-center justify-center shrink-0 shadow-xs">
                          <GraduationCap className="w-5 h-5" />
                          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#A3D96C] ring-2 ring-[#302E2B]" />
                        </div>
                        <div className="flex-1 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-2.5 text-xs font-medium text-[#F3F1EC]">
                          {renderFormattedMessage(activeBubbleText)}
                        </div>
                      </div>

                      {/* Wrapped Quick-Question Chips */}
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_QUESTIONS.map((qText) => (
                          <button
                            key={qText}
                            type="button"
                            disabled={chatLoading}
                            onClick={() => askCoachQuestion(qText, "chat")}
                            className="rounded-xl bg-[#3B3834] hover:bg-[#47433F] border-b-2 border-[#22201E] active:translate-y-[1px] px-2.5 py-1.5 text-[11px] font-bold text-[#F3F1EC] transition-all disabled:opacity-45"
                          >
                            {qText}
                          </button>
                        ))}
                      </div>

                      {/* In-Place Chat Thread */}
                      {(chatMessages.length > 0 || chatLoading) && (
                        <div className="space-y-2 pt-0.5">
                          {chatMessages.map((m, idx) => (
                            <div
                              key={idx}
                              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                            >
                              <div
                                className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                                  m.role === "user"
                                    ? "bg-[#81B64C] text-white font-bold rounded-br-xs"
                                    : "bg-[#262421] border border-white/[0.07] text-[#F3F1EC] rounded-bl-xs"
                                }`}
                              >
                                {m.mode === "thought_diagnosis" && m.role === "user" && (
                                  <span className="block text-[10px] uppercase tracking-wider text-white/80 font-extrabold mb-0.5">
                                    Sənin düşüncən:
                                  </span>
                                )}
                                {m.role === "assistant" ? renderFormattedMessage(m.text) : m.text}
                              </div>
                            </div>
                          ))}
                          {chatLoading && (
                            <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-2.5 space-y-1.5 max-w-[85%]">
                              <Skeleton className="h-3 w-44" />
                              <Skeleton className="h-3 w-32" />
                            </div>
                          )}
                        </div>
                      )}

                      {/* 1-Tap Coach Chat Input Bar + Voice Thought-Process Diagnosis Mic */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          askCoachQuestion(chatInput, "chat");
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={toggleVoiceRecording}
                          disabled={!speechSupported || chatLoading}
                          aria-label={isListening ? "Səsi dayandır" : "Niyə bunu oynadın? (Səslə izah et)"}
                          title={
                            !speechSupported
                              ? "Səsli daxiletmə bu brauzerdə dəstəklənmir — fikrini mətnlə yaz"
                              : isListening
                                ? "Dayandırmaq və göndərmək üçün toxun"
                                : "Niyə bunu oynadın? (5-10 san səslə izah et)"
                          }
                          className={`h-9 w-9 rounded-xl flex items-center justify-center transition-all shrink-0 ${
                            isListening
                              ? "bg-[#E05A47] text-white border-b-2 border-[#B33F2E] animate-pulse"
                              : "bg-[#3B3834] hover:bg-[#47433F] text-[#F7B731] border-b-2 border-[#22201E] active:translate-y-[1px] disabled:opacity-35 disabled:pointer-events-none"
                          }`}
                        >
                          {isListening ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
                        </button>

                        <input
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder={
                            isListening ? "Dinlənilir: Niyə bunu oynadın?..." : "Niyə bunu oynadın? və ya sual ver..."
                          }
                          disabled={chatLoading}
                          className="flex-1 h-9 rounded-xl bg-[#262421] border border-white/[0.08] px-3 text-xs text-[#F3F1EC] placeholder:text-[#858079] outline-none focus:border-[#81B64C] transition-colors"
                        />
                        <button
                          type="submit"
                          disabled={!chatInput.trim() || chatLoading}
                          aria-label="Göndər"
                          className="h-9 w-9 rounded-xl bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] active:translate-y-[1px] text-white flex items-center justify-center transition-all disabled:opacity-40 shrink-0"
                        >
                          <SendHorizontal className="w-4 h-4" />
                        </button>
                      </form>
                    </div>

                    {/* Critical & Timing Moment Cards */}
                    {analysis.critical.map((m) => {
                      const ex = coachById.get(momentId(analysis.gameId, m.ply));
                      const isSelected = ply === m.ply;
                      const isGoodTimingMove = m.loss <= 25;
                      const isFastGood = isGoodTimingMove && m.timeSpent != null && m.timeSpent < 2.5;
                      const isThoughtfulGood = isGoodTimingMove && m.timeSpent != null && m.timeSpent >= 12;
                      return (
                        <div
                          key={m.ply}
                          onClick={() => navigatePly(m.ply)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") navigatePly(m.ply);
                          }}
                          className={`cursor-pointer rounded-2xl border p-3.5 space-y-2 transition-all active:scale-[0.99] ${
                            isSelected
                              ? "bg-[#383531] border-[#81B64C]/65 ring-1 ring-[#81B64C]/35 shadow-sm"
                              : "bg-[#302E2B] border-white/[0.06]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-xs font-extrabold flex items-center gap-1.5">
                              {isGoodTimingMove ? (
                                <>
                                  <span className="text-[#A3D96C]">{moveLabel(m.moveNumber, m.color, m.san)}</span>
                                  <AnnotationBadge classification={m.classification} />
                                </>
                              ) : (
                                <>
                                  <span className="text-[#F58273]">{moveLabel(m.moveNumber, m.color, m.san)}</span>
                                  <AnnotationBadge classification={m.classification} />
                                  <ArrowRight className="w-3.5 h-3.5 text-[#9E9992]" />
                                  <span className="text-[#A3D96C]">{m.bestSan}</span>
                                </>
                              )}
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0 font-mono-num">
                              {m.timeSpent != null && (m.rushed || isGoodTimingMove || m.timeSpent > 60) && (
                                <Badge tone="yellow">
                                  <Flame className="w-3 h-3 text-[#F7B731] fill-current" />
                                  {fmtSec(m.timeSpent)}
                                </Badge>
                              )}
                              {isGoodTimingMove ? (
                                <Badge tone={isFastGood ? "yellow" : isThoughtfulGood ? "green" : "orange"}>
                                  {isFastGood ? "Təsadüf, yoxsa plan?" : isThoughtfulGood ? "Dəqiq hesablama" : "Saat intizamı"}
                                </Badge>
                              ) : (
                                <Badge tone={m.loss >= 300 ? "red" : "orange"}>
                                  {m.loss >= 300 ? "Kobud səhv" : "Səhv"}
                                </Badge>
                              )}
                            </span>
                          </div>
                          {ex && (
                            <div className="text-xs space-y-1 text-[#D1CCC4] leading-relaxed pt-1 border-t border-white/[0.05]">
                              {isGoodTimingMove ? (
                                <p>
                                  <span className="text-[#FCD34D] font-bold">Məşqçi rəyi: </span>
                                  {renderFormattedInline(ex.behavior || ex.whyBest)}
                                </p>
                              ) : (
                                <>
                                  <p>
                                    <span className="text-[#F58273] font-bold">Səhv: </span>
                                    {renderFormattedInline(ex.whyBad)}
                                  </p>
                                  <p>
                                    <span className="text-[#A3D96C] font-bold">Daha yaxşı: </span>
                                    {renderFormattedInline(ex.whyBest)}
                                  </p>
                                </>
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
                className="space-y-2.5 pb-4"
              >
                <Card className="!p-2.5">
                  <EvalChart moves={moves} current={ply} onSelect={navigatePly} />
                  <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-[#B2ADA6] mt-1.5">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F7B731]" /> Tələsik
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#E05A47]" /> Kobud səhv
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> Səhv
                    </span>
                  </div>
                </Card>

                <Card className="!p-2.5">
                  <div className="grid grid-cols-[2.2rem_1fr_1fr] gap-x-1.5 gap-y-1 text-xs font-mono-num">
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
                className="space-y-2.5 pb-4"
              >
                <div className="grid grid-cols-4 gap-1.5">
                  <Stat label="Dəqiqlik" value={<span className="text-[#A3D96C]">{analysis.accuracy}%</span>} />
                  <Stat label="Səhv" value={<span className="text-[#FBBF24]">{mistakes}</span>} />
                  <Stat label="Kobud" value={<span className="text-[#F58273]">{blunders}</span>} />
                  <Stat label="Tələsik" value={<span className="text-[#FCD34D]">{rushed.length}</span>} />
                </div>

                {/* Rushed errors */}
                <Card
                  title="Tələsik Gedişlər"
                  icon={<Flame className="w-4 h-4 text-[#F7B731] fill-current" />}
                  right={<Badge tone="yellow">{rushed.length}</Badge>}
                >
                  {!analysis.hasClock ? (
                    <p className="text-xs text-[#B2ADA6]">Bu oyunda saat məlumatı yoxdur.</p>
                  ) : rushed.length === 0 ? (
                    <p className="text-xs text-[#A3D96C] font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
                      <span>Əla! 3 saniyədən az düşünərək edilən ciddi səhv yoxdur.</span>
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {rushed.map((m) => (
                        <li key={m.ply}>
                          <button
                            type="button"
                            onClick={() => navigatePly(m.ply)}
                            className="w-full rounded-xl bg-[#262421] border border-[#F7B731]/25 p-2.5 text-left transition-all active:scale-[0.99]"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold font-mono-num text-[#F3F1EC] flex items-center gap-1.5">
                                <span>Gediş {m.moveNumber}: {m.san}</span>
                                <AnnotationBadge classification={m.classification} />
                              </span>
                              <Badge tone="yellow" className="font-mono-num">
                                <Flame className="w-3 h-3 text-[#F7B731] fill-current" />
                                {fmtSec(m.timeSpent)}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 mt-1 text-[11px] text-[#B2ADA6] font-mono-num">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-[#9E9992]" />
                                Saat: {fmtClock(m.clockAfter)}
                              </span>
                              <span className="flex items-center gap-1 font-sans">
                                <MapPin className="w-3 h-3 text-[#9E9992]" />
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
                <Card title="Oyun Mərhələləri" icon={<Layers className="w-4 h-4 text-[#58B4EE]" />}>
                  <div className="overflow-x-auto -mx-1">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[11px] text-[#9E9992]">
                          <th className="text-left font-medium px-1 pb-2">Mərhələ</th>
                          <th className="font-medium pb-2">Dəqiqlik</th>
                          <th className="font-medium pb-2">Orta vaxt</th>
                          <th className="font-medium pb-2">Səhv</th>
                          <th className="font-medium pb-2">Tələsik</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num">
                        {analysis.phaseStats.map((p) => (
                          <tr key={p.phase} className="border-t border-white/[0.06] text-center">
                            <td className="text-left px-1 py-2 font-sans font-bold text-[#F3F1EC]">
                              {PHASE_LABEL[p.phase]}
                            </td>
                            <td>{p.moves ? `${p.accuracy}%` : "—"}</td>
                            <td>{fmtSec(p.avgTime)}</td>
                            <td>{p.mistakes + p.blunders}</td>
                            <td className={p.rushed ? "text-[#FCD34D] font-bold" : ""}>{p.rushed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <div className="flex justify-end px-1">
                  <a
                    href={game.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#A3D96C] hover:underline inline-flex items-center gap-1.5 font-bold"
                  >
                    <span>Oyunu platformada aç</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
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
        className={`text-left rounded-lg px-2 py-1 flex items-center justify-between transition-colors ${
          ply === m.ply ? "bg-[#81B64C]/25 ring-1 ring-[#81B64C]/50" : "hover:bg-white/[0.05]"
        } ${CLASS_COLOR[m.classification]}`}
      >
        <span className="inline-flex items-center gap-1 font-bold">
          <span>{m.san}</span>
          {(m.classification === "blunder" ||
            m.classification === "mistake" ||
            m.classification === "inaccuracy") && <AnnotationBadge classification={m.classification} />}
          {m.rushed && <Flame className="w-3 h-3 text-[#F7B731] fill-current shrink-0" />}
        </span>
        {m.timeSpent != null && (
          <span className="text-[10px] text-[#9E9992]">
            {m.timeSpent < 10 ? m.timeSpent.toFixed(1) : Math.round(m.timeSpent)}s
          </span>
        )}
      </button>
    ) : (
      <span />
    );
  return (
    <>
      <span className="text-[#858079] py-1 font-semibold">{n}.</span>
      {cell(w)}
      {cell(b)}
    </>
  );
}

function EvalBar({ cp, flip }: { cp: number; flip: boolean }) {
  const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
  return (
    <div
      className={`w-2 rounded-full overflow-hidden bg-[#1E1C1A] border border-white/[0.08] flex shrink-0 ${
        flip ? "flex-col" : "flex-col-reverse"
      }`}
    >
      <motion.div
        className="bg-[#EBECD0]"
        animate={{ height: `${pct}%` }}
        transition={{ type: "spring", stiffness: 220, damping: 26 }}
      />
    </div>
  );
}

function DeviationCard({ analysis, onJump }: { analysis: GameAnalysis; onJump: (p: number) => void }) {
  const d = analysis.deviation!;
  return (
    <Card title="Nəzəriyyədən Çıxış" icon={<BookMarked className="w-4 h-4 text-[#58B4EE]" />}>
      <button type="button" className="w-full text-left" onClick={() => onJump(d.ply)}>
        <p className="text-xs">
          <b className="font-mono-num">{moveLabel(d.moveNumber, d.color, d.san)}</b> —{" "}
          {d.byUser ? (
            <span className="text-[#FCD34D] font-semibold">sən nəzəriyyədən çıxdın</span>
          ) : (
            <span className="text-[#7CC7F5] font-semibold">rəqib nəzəriyyədən çıxdı</span>
          )}
          {d.openingName && <span className="text-[#9E9992]"> ({d.openingName})</span>}
        </p>
      </button>
      {d.alternatives.length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] text-[#B2ADA6] mb-1.5">
            {d.byUser ? "Ustadların seçdiyi davamlar (uğur faizi):" : "Bu mövqedə əsas gedişlər:"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {d.alternatives.map((a) => (
              <Badge key={a.san} tone="green" className="font-mono-num">
                {a.san} · {a.scoreForMover}% uğur
              </Badge>
            ))}
          </div>
        </div>
      )}
      {d.engineSuggestion && (
        <p className="text-xs mt-2 text-[#D1CCC4] flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-[#81B64C]" />
          <span>
            Tövsiyə olunan gediş: <b className="text-[#A3D96C] font-mono-num">{d.engineSuggestion}</b>
          </span>
        </p>
      )}
    </Card>
  );
}
