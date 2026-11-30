"use client";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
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
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyzeGame, buildCoachRequest, getPlayerElo, momentId, puzzlesFromAnalysis, uciToMove } from "@/lib/analyzer";
import { Chess } from "chess.js";
import { requestCoach, requestCoachChat } from "@/lib/coachClient";
import { DEMO_GAME } from "@/lib/demoGame";
import {
  CLASS_COLOR,
  classLabel,
  fmtClock,
  fmtDate,
  fmtEval,
  fmtSec,
  fmtTimeControl,
  moveLabel,
  outcomeLabel,
  phaseLabel,
} from "@/lib/format";
import { COPY } from "@/lib/i18n";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import type { CoachChatMessage, CoachResponse, Color, GameAnalysis, GameSummary, Lang, MoveAnalysis } from "@/lib/types";
import Board from "./Board";
import EvalChart from "./EvalChart";
import { useStore } from "./store";
import {
  AnnotationBadge,
  Badge,
  BottomSheet,
  Button,
  Card,
  CoachAvatar,
  ColorDot,
  Progress,
  Skeleton,
  Spinner,
  Stat,
  renderFormattedInline,
  renderFormattedMessage,
} from "./ui";

const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export default function AnalyzeTab({ onOpenAccountModal }: { onOpenAccountModal: () => void }) {
  const {
    lang,
    coachProfile,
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
    pendingAnalyzeGame,
    queueAnalyzeGame,
    hydrated,
  } = useStore();
  const t = COPY[lang];

  const [cc, setCc] = useState("");
  const [li, setLi] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ pct: number; label: string; game?: GameSummary } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busy = useRef(false);
  const lastAutoAnalyzedVersion = useRef<number>(-1);
  const coachReqSeqRef = useRef(0);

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

  // Immediately auto-analyze the latest game right after account connect/switch finishes fetching games
  useEffect(() => {
    if (!hydrated || loadingGames || current || busy.current) return;
    if (accountVersion > 0 && games.length > 0 && lastAutoAnalyzedVersion.current !== accountVersion) {
      lastAutoAnalyzedVersion.current = accountVersion;
      runAnalysis(games[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, loadingGames, games, current, accountVersion]);

  // Consume games sent directly from Play Bot ("Analyze Game")
  useEffect(() => {
    if (!pendingAnalyzeGame || busy.current) return;
    const g = pendingAnalyzeGame;
    queueAnalyzeGame(null);
    runAnalysis(g);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAnalyzeGame]);

  // If the user switches EN <-> AZ while viewing an analyzed game, refresh AI Coach insights in the newly active language
  useEffect(() => {
    if (!hydrated || !current || busy.current) return;
    if (current.coach && current.coachLang === lang) return;
    if (!current.analysis.critical.length) {
      setCurrent({
        analysis: current.analysis,
        coach: {
          source: "fallback",
          summary: COPY[lang].cleanGameSummary,
          mainLesson: COPY[lang].cleanGameLesson,
          moments: [],
        },
        coachLang: lang,
      });
      return;
    }
    const reqId = ++coachReqSeqRef.current;
    setCurrent({ analysis: current.analysis, coach: undefined, coachLang: lang });
    requestCoach(buildCoachRequest(current.analysis, current.analysis.critical, lang))
      .then((coach) => {
        if (reqId !== coachReqSeqRef.current) return;
        setCurrent({ analysis: current.analysis, coach, coachLang: lang });
        attachExplanations(coach);
      })
      .catch(() => {
        if (reqId !== coachReqSeqRef.current) return;
        setErrors([COPY[lang].coachUnavailable]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, hydrated, current?.analysis.gameId]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const hasNames = !!(usernames.chesscom || usernames.lichess);

  async function runAnalysis(game: GameSummary) {
    if (busy.current) return;
    const cached = getCached(game.id);
    if (cached && cached.coachLang === lang) {
      setCurrent(cached);
      setPickerOpen(false);
      return;
    }
    if (cached) {
      // Reuse Stockfish analysis immediately, just refresh AI Coach in active language
      setPickerOpen(false);
      const reqId = ++coachReqSeqRef.current;
      setCurrent({ analysis: cached.analysis, coach: undefined, coachLang: lang });
      if (cached.analysis.critical.length) {
        requestCoach(buildCoachRequest(cached.analysis, cached.analysis.critical, lang))
          .then((coach) => {
            if (reqId !== coachReqSeqRef.current) return;
            setCurrent({ analysis: cached.analysis, coach, coachLang: lang });
            attachExplanations(coach);
          })
          .catch(() => setErrors([COPY[lang].coachUnavailable]));
      }
      return;
    }

    busy.current = true;
    setPickerOpen(false);
    setErrors([]);
    setProgress({ pct: 4, label: COPY[lang].analyzingLastGame, game });
    try {
      const analysis = await analyzeGame(game, (pct, label) => setProgress({ pct, label, game }), lang);
      setCurrent({ analysis, coachLang: lang });
      const added = addPuzzles(puzzlesFromAnalysis(analysis));
      if (added > 0) setToast(COPY[lang].puzzlesAddedToast(added));
      if (analysis.critical.length) {
        const reqId = ++coachReqSeqRef.current;
        requestCoach(buildCoachRequest(analysis, analysis.critical, lang))
          .then((coach) => {
            if (reqId !== coachReqSeqRef.current) return;
            setCurrent({ analysis, coach, coachLang: lang });
            attachExplanations(coach);
          })
          .catch(() => setErrors([COPY[lang].coachUnavailable]));
      } else {
        setCurrent({
          analysis,
          coach: {
            source: "fallback",
            summary: COPY[lang].cleanGameSummary,
            mainLesson: COPY[lang].cleanGameLesson,
            moments: [],
          },
          coachLang: lang,
        });
      }
    } catch (e) {
      setErrors([(e as Error).message || COPY[lang].analysisFailed]);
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
            className="fixed top-[calc(3.5rem+env(safe-area-inset-top))] inset-x-3 z-[60] mx-auto max-w-md rounded-2xl bg-[#81B64C] text-white px-4 py-3 text-xs font-bold shadow-xl flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Compact Top Game Strip */}
      {(hasNames || current) && (
        <div className="sticky top-0 shrink-0 z-20 px-3 lg:px-6 py-2 bg-[#302E2B]/95 backdrop-blur-xs border-b border-white/[0.06] flex items-center justify-between gap-2">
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
                      {outcomeLabel(current.analysis.game.outcome, lang)}
                    </Badge>
                  </div>
                  <div className="text-[10px] text-[#9E9992] truncate">
                    {current.analysis.game.opening} · {fmtTimeControl(current.analysis.game.timeControl, lang)}
                  </div>
                </div>
              </div>
            ) : loadingGames ? (
              <div className="flex items-center gap-2 text-xs text-[#B2ADA6]">
                <Spinner className="text-[#81B64C]" />
                <span>{t.loadingGames}</span>
              </div>
            ) : (
              <div className="text-xs font-medium text-[#B2ADA6] truncate">
                {games.length > 0 ? t.selectGameToAnalyze : t.accountConnected}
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
                  <span>{t.pickGame}</span>
                </button>

                <button
                  type="button"
                  onClick={analyzeLatest}
                  disabled={!!progress || loadingGames}
                  className="h-8 rounded-xl px-3 bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] active:translate-y-[1px] text-white text-xs font-bold flex items-center gap-1 transition-all disabled:opacity-45 shadow-xs"
                >
                  {loadingGames || progress ? <Spinner /> : <Zap className="w-3.5 h-3.5 fill-current" />}
                  <span>{t.latestGame}</span>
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
                <span>{t.connectAccount}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Local Error Banner */}
      {errors.length > 0 && (
        <div className="shrink-0 mx-3 lg:mx-6 mt-2 rounded-2xl bg-[#E05A47]/15 border border-[#E05A47]/30 px-3 py-2 text-xs text-[#F58273] space-y-1">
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
        <div className="flex-1 min-h-0 flex items-center justify-center px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6 overflow-y-auto">
          <div className="w-full max-w-sm lg:max-w-4xl lg:grid lg:grid-cols-[minmax(360px,420px)_1fr] lg:gap-8 lg:items-center space-y-3 lg:space-y-0">
            {/* Desktop Left Board Showcase */}
            <div className="hidden lg:block opacity-90 pointer-events-none">
              <Board fen={STARTING_FEN} orientation="white" id="onboarding-preview-board" />
            </div>

            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <CoachAvatar
                  avatar={coachProfile.avatar}
                  name={coachProfile.name.trim() || t.defaultCoachName}
                  size="lg"
                />
                <div className="flex-1 rounded-2xl rounded-tl-xs bg-[#302E2B] border border-white/[0.07] p-3.5 shadow-sm">
                  {coachProfile.name.trim() && (
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A3D96C] mb-1">
                      {coachProfile.name.trim()}
                    </div>
                  )}
                  <p className="text-xs font-bold text-[#F3F1EC] leading-snug">{t.onboardingHeadline}</p>
                  <p className="text-[11px] text-[#B2ADA6] mt-1">{t.onboardingSub}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    <Badge tone="green">Stockfish 19 WASM</Badge>
                    <Badge tone="yellow">{lang === "en" ? "Rushed-Move Detector" : "Tələsik Səhv Detektoru"}</Badge>
                    <Badge tone="sky">Gemini AI Coach</Badge>
                  </div>
                </div>
              </div>

              <Card className="w-full space-y-3">
                <form className="space-y-3" onSubmit={saveOnboardingNames}>
                  <label className="block">
                    <span className="text-xs font-bold text-[#D1CCC4]">{t.chesscomLabel}</span>
                    <input
                      value={cc}
                      onChange={(e) => setCc(e.target.value)}
                      autoCapitalize="none"
                      autoCorrect="off"
                      placeholder={t.chesscomPlaceholder}
                      className="mt-1 w-full rounded-xl bg-[#262421] border border-white/[0.1] px-3.5 py-2.5 text-sm outline-none focus:border-[#81B64C]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-[#D1CCC4]">{t.lichessLabel}</span>
                    <input
                      value={li}
                      onChange={(e) => setLi(e.target.value)}
                      autoCapitalize="none"
                      autoCorrect="off"
                      placeholder={t.lichessPlaceholder}
                      className="mt-1 w-full rounded-xl bg-[#262421] border border-white/[0.1] px-3.5 py-2.5 text-sm outline-none focus:border-[#81B64C]"
                    />
                  </label>
                  <Button type="submit" className="w-full">
                    <Zap className="w-4 h-4 fill-current" />
                    <span>{t.analyzeMyLatest}</span>
                  </Button>
                </form>

                <div className="pt-2 border-t border-white/[0.06]">
                  <Button type="button" variant="secondary" className="w-full" onClick={runDemoGame}>
                    <Play className="w-4 h-4 text-[#81B64C] fill-current" />
                    <span>{t.tryDemoGame}</span>
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* Progress State WITH Live Chessboard Preview */}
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
                  {outcomeLabel(progress.game.outcome, lang)}
                </Badge>
              </div>
            )}
            <Progress value={progress.pct} label={progress.label} />
          </Card>
        </div>
      )}

      {/* Account Loading or Ready State */}
      {hasNames && !current && !progress && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-5 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6">
          {loadingGames ? (
            <Card className="w-full max-w-sm space-y-3">
              <div className="flex items-center gap-2.5 text-sm font-bold text-[#F3F1EC]">
                <Spinner className="text-[#81B64C]" />
                <span>{t.fetchingGamesFor(usernames.chesscom || usernames.lichess)}</span>
              </div>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </Card>
          ) : (
            <div className="w-full max-w-sm rounded-3xl bg-[#302E2B] border border-white/[0.06] p-5 text-center shadow-lg">
              <div className="flex justify-center mb-3">
                <CoachAvatar
                  avatar={coachProfile.avatar}
                  name={coachProfile.name.trim() || t.defaultCoachName}
                  size="lg"
                />
              </div>
              <h2 className="text-base font-extrabold text-[#F3F1EC]">
                {games.length > 0 ? t.lastGameReady : t.welcomeUser(usernames.chesscom || usernames.lichess)}
              </h2>
              <p className="text-xs text-[#B2ADA6] mt-1 mb-4 leading-relaxed">
                {games[0]
                  ? t.lastGamePreview(
                      games[0].userColor === "w" ? games[0].black : games[0].white,
                      outcomeLabel(games[0].outcome, lang),
                    )
                  : t.tapToAnalyze}
              </p>
              <Button className="w-full" onClick={analyzeLatest} disabled={loadingGames}>
                <Zap className="w-4 h-4 fill-current" />
                <span>{t.analyzeMyLatest}</span>
              </Button>
              <button
                type="button"
                onClick={openGamePicker}
                className="mt-3 text-xs font-bold text-[#58B4EE] hover:underline block w-full py-1"
              >
                {t.pickAnotherGame(games.length)}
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
        title={t.recentGamesTitle}
        icon={<History className="w-5 h-5 text-[#58B4EE]" />}
        right={
          <button
            type="button"
            onClick={() => refreshGames(undefined, true)}
            disabled={loadingGames}
            className="h-8 px-2.5 rounded-xl bg-[#3B3834] hover:bg-[#45423D] text-xs font-bold text-[#81B64C] flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {loadingGames ? <Spinner /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{t.refresh}</span>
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
            <p className="text-xs text-[#B2ADA6]">{t.noGamesFound}</p>
            <Button variant="secondary" onClick={onOpenAccountModal}>
              {t.changeAccount}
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
                          {outcomeLabel(g.outcome, lang)}
                        </Badge>
                      </span>
                      <span className="block text-[11px] text-[#9E9992] truncate mt-1">
                        {g.opening} · <span className="font-mono-num">{fmtTimeControl(g.timeControl, lang)}</span>
                      </span>
                    </span>
                    <span className="text-right text-[10px] text-[#9E9992] shrink-0">
                      <span className="block font-bold text-[#C4BFB8]">
                        {g.platform === "lichess" ? "Lichess" : g.platform === "bot" ? "Bot" : "Chess.com"}
                      </span>
                      <span>{fmtDate(g.endTime, lang)}</span>
                      {isCached && (
                        <span className="inline-flex items-center text-[#81B64C] ml-1" title={t.analyzedTooltip}>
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

const CoachChatBox = memo(function CoachChatBox({
  lang,
  coachName,
  coachAvatar,
  gameId,
  ply,
  boardFen,
  playerElo,
  userColor,
  activeChatMove,
  activeBubbleText,
}: {
  lang: Lang;
  coachName: string;
  coachAvatar: string | null;
  gameId: string;
  ply: number;
  boardFen: string;
  playerElo: number;
  userColor: Color;
  activeChatMove?: MoveAnalysis;
  activeBubbleText: string;
}) {
  const t = COPY[lang];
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
  }, [ply, gameId]);

  async function askCoachQuestion(questionText: string, mode: "chat" | "thought_diagnosis" = "chat") {
    const q = questionText.trim();
    if (!q || chatLoading) return;

    const nextHistory: CoachChatMessage[] = [...chatMessages, { role: "user", text: q, mode }];
    setChatMessages(nextHistory);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await requestCoachChat({
        lang,
        fen: activeChatMove ? activeChatMove.fenBefore : boardFen,
        playerElo,
        moveNumber: activeChatMove?.moveNumber,
        color: activeChatMove?.color ?? userColor,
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
      setChatMessages((prev) => [...prev, { role: "assistant", text: t.coachFallbackChat, mode }]);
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

    startWithLang(lang === "en" ? ["en-US", "az-AZ", "tr-TR"] : ["az-AZ", "tr-TR", "en-US"], 0);
  }

  return (
    <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] p-3 space-y-2.5 shadow-sm">
      <div className="flex items-start gap-2.5">
        <CoachAvatar avatar={coachAvatar} name={coachName} size="md" online />
        <div className="flex-1 min-w-0 rounded-2xl rounded-tl-xs bg-[#3B3834] border border-white/[0.07] p-2.5 text-xs font-medium text-[#F3F1EC]">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#A3D96C] mb-1 truncate">
            {coachName}
          </div>
          {renderFormattedMessage(activeBubbleText)}
        </div>
      </div>

      {/* Quick-Question Chips */}
      <div className="flex flex-wrap gap-1.5">
        {t.quickQuestions.map((qText) => (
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

      {/* Chat Thread */}
      {(chatMessages.length > 0 || chatLoading) && (
        <div className="space-y-2 pt-0.5">
          {chatMessages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#81B64C] text-white font-bold rounded-br-xs"
                    : "bg-[#262421] border border-white/[0.07] text-[#F3F1EC] rounded-bl-xs"
                }`}
              >
                {m.mode === "thought_diagnosis" && m.role === "user" && (
                  <span className="block text-[10px] uppercase tracking-wider text-white/80 font-extrabold mb-0.5">
                    {t.yourThought}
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

      {/* Input Bar + Voice Mic */}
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
          aria-label={isListening ? t.voiceStop : t.voiceStart}
          title={!speechSupported ? t.voiceUnsupported : isListening ? t.voiceTapStop : t.voiceHint}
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
          placeholder={isListening ? t.chatListening : t.chatPlaceholder}
          disabled={chatLoading}
          className="flex-1 h-9 rounded-xl bg-[#262421] border border-white/[0.08] px-3 text-xs text-[#F3F1EC] placeholder:text-[#858079] outline-none focus:border-[#81B64C] transition-colors"
        />
        <button
          type="submit"
          disabled={!chatInput.trim() || chatLoading}
          aria-label={t.send}
          className="h-9 w-9 rounded-xl bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] active:translate-y-[1px] text-white flex items-center justify-center transition-all disabled:opacity-40 shrink-0"
        >
          <SendHorizontal className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
});

function AnalysisView({ analysis, coach }: { analysis: GameAnalysis; coach?: CoachResponse }) {
  const { lang, coachProfile } = useStore();
  const t = COPY[lang];
  const coachDisplayName = coachProfile.name.trim() || t.defaultCoachName;
  const { game, moves } = analysis;
  const playerElo = useMemo(() => getPlayerElo(game), [game]);
  const firstCriticalPly = analysis.critical[0]?.ply ?? -1;
  const [ply, setPly] = useState<number>(firstCriticalPly);
  const [subTab, setSubTab] = useState<SubTab>("coach");
  const [flipped, setFlipped] = useState(false);
  const [previewBest, setPreviewBest] = useState(false);

  useEffect(() => {
    setPly(analysis.critical[0]?.ply ?? -1);
    setFlipped(false);
    setPreviewBest(false);
  }, [analysis.gameId, analysis.critical]);

  useEffect(() => {
    setPreviewBest(false);
  }, [ply]);

  const cur: MoveAnalysis | undefined = ply >= 0 ? moves[ply] : undefined;
  const next = moves[ply + 1];

  const bestPreview = useMemo(() => {
    if (!previewBest || !cur || !cur.bestUci) return null;
    try {
      const mv = uciToMove(cur.fenBefore, cur.bestUci);
      if (!mv) return null;
      const c = new Chess(cur.fenBefore);
      c.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
      return { fen: c.fen(), from: mv.from, to: mv.to };
    } catch {
      return null;
    }
  }, [previewBest, cur]);

  const boardFen = bestPreview ? bestPreview.fen : cur ? cur.fenAfter : moves[0]?.fenBefore;

  const arrows = useMemo(() => {
    // Only draw the green best-move arrow when previewing the best move (never from an empty square after a blunder!)
    if (bestPreview) {
      return [
        {
          from: bestPreview.from,
          to: bestPreview.to,
          color: "rgba(129, 182, 76, 0.90)",
        },
      ];
    }
    return [];
  }, [bestPreview]);

  const lastMove = useMemo(() => {
    if (bestPreview) return { from: bestPreview.from, to: bestPreview.to };
    if (!cur || !cur.uci || cur.uci.length < 4) return null;
    return {
      from: cur.uci.slice(0, 2),
      to: cur.uci.slice(2, 4),
    };
  }, [bestPreview, cur]);

  const boardOrientation: "white" | "black" = useMemo(() => {
    const base = game.userColor === "w" ? "white" : "black";
    if (!flipped) return base;
    return base === "white" ? "black" : "white";
  }, [game.userColor, flipped]);

  const { rushed, mistakes, blunders } = useMemo(() => {
    const userMoves = moves.filter((m) => m.color === game.userColor);
    return {
      rushed: userMoves.filter((m) => m.rushed),
      mistakes: userMoves.filter((m) => m.classification === "mistake").length,
      blunders: userMoves.filter((m) => m.classification === "blunder").length,
    };
  }, [moves, game.userColor]);

  const evalNow = cur ? cur.evalAfter : moves[0]?.evalBefore ?? 0;
  const coachById = useMemo(
    () => new Map(coach?.moments.map((m) => [m.id, m]) ?? []),
    [coach],
  );

  const navigatePly = useCallback(
    (nextPly: number) => {
      const clamped = Math.max(-1, Math.min(moves.length - 1, nextPly));
      setPly((prev) => {
        if (clamped === prev) return prev;
        if (clamped >= 0 && moves[clamped]) {
          playMoveSanSound(moves[clamped].san);
        } else {
          playChessSound("move");
        }
        return clamped;
      });
    },
    [moves],
  );

  // Pro desktop keyboard navigation (ArrowLeft / ArrowRight / Home / End / F to flip board)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        navigatePly(ply - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navigatePly(ply + 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        navigatePly(-1);
      } else if (e.key === "End") {
        e.preventDefault();
        navigatePly(moves.length - 1);
      } else if (e.key === "f" || e.key === "F") {
        setFlipped((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigatePly, ply, moves.length]);

  const activeChatMove: MoveAnalysis | undefined = cur ?? analysis.critical[0] ?? moves[0];

  const activeBubbleText = useMemo(() => {
    if (cur && cur.color === game.userColor && !cur.isBook && !cur.isForcedRecapture && !cur.isOnlyMove) {
      const isGood = cur.loss <= 25;
      if (isGood && cur.timeSpent != null && cur.timeSpent < 2.5 && cur.phase !== "opening") {
        return t.bubbleFastGood(cur.san, cur.timeSpent.toFixed(1));
      }
      if (isGood && cur.timeSpent != null && cur.timeSpent >= 12) {
        return t.bubbleThoughtfulGood(cur.san, Math.round(cur.timeSpent));
      }
      if (cur.timeSpent != null && cur.timeSpent > 60) {
        return t.bubbleOverthink(cur.san, Math.round(cur.timeSpent));
      }
    }
    return coach?.mainLesson.replace(/^(Oyunun əsas dərsi|Key lesson):\s*/i, "") ?? "";
  }, [cur, game.userColor, coach, t]);

  const movePairIndices = useMemo(
    () => Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => i),
    [moves.length],
  );

  const subTabBar = (
    <div className="p-1 rounded-xl bg-[#302E2B] border border-white/[0.06] grid grid-cols-3">
      {(
        [
          { id: "coach", label: t.subCoach, Icon: Sparkles, color: "text-[#81B64C]" },
          { id: "moves", label: t.subMoves, Icon: ListTree, color: "text-[#58B4EE]" },
          { id: "summary", label: t.subSummary, Icon: BarChart3, color: "text-[#F7B731]" },
        ] as const
      ).map((item) => {
        const active = subTab === item.id;
        const Icon = item.Icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`relative h-7 lg:h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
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
            <Icon className={`w-3.5 h-3.5 relative z-10 ${active ? item.color : ""}`} />
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(420px,510px)_1fr] lg:gap-6 lg:px-6 lg:py-4 overflow-hidden">
      {/* LEFT / TOP SECTION: Chessboard + Move Transport */}
      <div className="shrink-0 px-2.5 pt-1.5 pb-1.5 lg:p-0 border-b lg:border-b-0 border-white/[0.06] bg-[#262421] flex flex-col">
        <div className="flex gap-1.5 items-stretch w-full max-w-[min(100%,36dvh)] lg:max-w-[min(470px,calc(100dvh-13.5rem))] mx-auto">
          <EvalBar cp={evalNow} flip={boardOrientation === "black"} />
          <div className="flex-1 min-w-0">
            <Board
              fen={boardFen}
              orientation={boardOrientation}
              arrows={arrows}
              lastMove={lastMove}
              feedback={bestPreview ? { square: bestPreview.to, type: "correct" } : null}
              id="analysis-board"
            />
          </div>
        </div>

        {/* Non-Clipping 2-Row Move Status & Transport Bar */}
        <div className="mt-1.5 lg:mt-3 bg-[#302E2B] border border-white/[0.06] rounded-xl px-2.5 py-2 shadow-xs space-y-2">
          {/* Row 1: Eval + Move SAN + Badge + Full Unclipped Best-Move Pill */}
          <div className="flex items-center justify-between gap-2 min-h-[24px]">
            <div className="min-w-0 flex items-center gap-1.5 text-xs flex-wrap">
              <span className="font-mono-num font-bold text-[#F3F1EC] px-1.5 py-0.5 rounded-md bg-[#262421] text-[11px] shrink-0">
                {fmtEval(evalNow)}
              </span>
              {cur ? (
                <>
                  <span className="font-mono-num font-extrabold text-[#F3F1EC] whitespace-nowrap">
                    {moveLabel(cur.moveNumber, cur.color, cur.san)}
                  </span>
                  <AnnotationBadge classification={cur.classification} />
                  {cur.rushed && <Flame className="w-3.5 h-3.5 text-[#F7B731] shrink-0 fill-current" />}
                </>
              ) : (
                <span className="text-[#9E9992] text-xs font-medium">{t.startPosition}</span>
              )}
            </div>

            {cur && (
              <div className="shrink-0">
                {cur.loss >= 80 && cur.bestSan ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewBest((v) => !v);
                      playChessSound("move");
                    }}
                    title={lang === "en" ? "Preview best move on board" : "Ən yaxşı gedişi taxtada göstər"}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-mono-num font-extrabold border whitespace-nowrap transition-colors ${
                      previewBest
                        ? "bg-[#81B64C] text-white border-[#81B64C]"
                        : "bg-[#81B64C]/18 text-[#A3D96C] border-[#81B64C]/40 hover:bg-[#81B64C]/30"
                    }`}
                  >
                    <span>{t.bestPreviewBtn(cur.bestSan)}</span>
                  </button>
                ) : (
                  <span className={`text-[11px] font-bold whitespace-nowrap ${CLASS_COLOR[cur.classification]}`}>
                    {classLabel(cur.classification, lang)}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Row 2: Full-Width Thumb-Friendly Board Controls */}
          <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr] gap-1.5">
            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              aria-label={lang === "en" ? "Flip board (F)" : "Taxtanı çevir (F)"}
              title={lang === "en" ? "Flip board (F)" : "Taxtanı çevir (F)"}
              className={`h-8 w-9 rounded-lg border-b-2 border-[#22201E] flex items-center justify-center transition-all active:translate-y-[1px] ${
                flipped ? "bg-[#81B64C]/25 text-[#A3D96C]" : "bg-[#3B3834] hover:bg-[#45423D] text-[#B2ADA6]"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(-1)}
              aria-label="Start"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(ply - 1)}
              aria-label="Previous"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(ply + 1)}
              disabled={!next}
              aria-label="Next"
              className="h-8 rounded-lg bg-[#81B64C] hover:bg-[#8CC255] border-b-2 border-[#5D8A33] text-white disabled:opacity-35 flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => navigatePly(moves.length - 1)}
              aria-label="End"
              className="h-8 rounded-lg bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Mobile Sub-Tab Switcher */}
        <div className="mt-1.5 lg:hidden">{subTabBar}</div>
      </div>

      {/* RIGHT / LOWER PANEL */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="hidden lg:block shrink-0 mb-3">{subTabBar}</div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3 lg:px-0 pt-2.5 lg:pt-0 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-6 no-scrollbar">
          {subTab === "coach" && (
            <div className="space-y-2.5 pb-24 lg:pb-4">
              {!coach ? (
                <Card>
                  <div className="flex items-center gap-3 mb-2.5">
                    <Spinner className="text-[#81B64C]" />
                    <span className="text-xs font-bold text-[#D1CCC4]">{t.coachPreparing}</span>
                  </div>
                  <div className="space-y-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                </Card>
              ) : (
                <>
                  <CoachChatBox
                    lang={lang}
                    coachName={coachDisplayName}
                    coachAvatar={coachProfile.avatar}
                    gameId={analysis.gameId}
                    ply={ply}
                    boardFen={boardFen}
                    playerElo={playerElo}
                    userColor={game.userColor}
                    activeChatMove={activeChatMove}
                    activeBubbleText={activeBubbleText}
                  />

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
                                {isFastGood ? t.luckOrPlan : isThoughtfulGood ? t.sharpCalc : t.clockDiscipline}
                              </Badge>
                            ) : (
                              <Badge tone={m.loss >= 300 ? "red" : "orange"}>
                                {classLabel(m.loss >= 300 ? "blunder" : "mistake", lang)}
                              </Badge>
                            )}
                          </span>
                        </div>
                        {ex && (
                          <div className="text-xs space-y-1 text-[#D1CCC4] leading-relaxed pt-1 border-t border-white/[0.05]">
                            {isGoodTimingMove ? (
                              <p>
                                <span className="text-[#FCD34D] font-bold">{t.coachNote} </span>
                                {renderFormattedInline(ex.behavior || ex.whyBest)}
                              </p>
                            ) : (
                              <>
                                <p>
                                  <span className="text-[#F58273] font-bold">{t.mistakeLabel} </span>
                                  {renderFormattedInline(ex.whyBad)}
                                </p>
                                <p>
                                  <span className="text-[#A3D96C] font-bold">{t.betterLabel} </span>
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
            </div>
          )}

          {subTab === "moves" && (
            <div className="space-y-2.5 pb-24 lg:pb-4">
              <Card className="!p-2.5">
                <EvalChart moves={moves} current={ply} onSelect={navigatePly} />
                <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-[#B2ADA6] mt-1.5">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F7B731]" /> {t.legendRushed}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E05A47]" /> {t.legendBlunder}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> {t.legendMistake}
                  </span>
                </div>
              </Card>

              <Card className="!p-2.5">
                <div className="grid grid-cols-[2.2rem_1fr_1fr] gap-x-1.5 gap-y-1 text-xs font-mono-num">
                  {movePairIndices.map((i) => (
                    <MoveRow
                      key={i}
                      n={i + 1}
                      w={moves[i * 2]}
                      b={moves[i * 2 + 1]}
                      activeW={ply === i * 2}
                      activeB={ply === i * 2 + 1}
                      onSelect={navigatePly}
                    />
                  ))}
                </div>
              </Card>
            </div>
          )}

          {subTab === "summary" && (
            <div className="space-y-2.5 pb-24 lg:pb-4">
              <div className="grid grid-cols-4 gap-1.5">
                <Stat label={t.statAccuracy} value={<span className="text-[#A3D96C]">{analysis.accuracy}%</span>} />
                <Stat label={t.statMistakes} value={<span className="text-[#FBBF24]">{mistakes}</span>} />
                <Stat label={t.statBlunders} value={<span className="text-[#F58273]">{blunders}</span>} />
                <Stat label={t.statRushed} value={<span className="text-[#FCD34D]">{rushed.length}</span>} />
              </div>

              <Card
                title={t.rushedMovesTitle}
                icon={<Flame className="w-4 h-4 text-[#F7B731] fill-current" />}
                right={<Badge tone="yellow">{rushed.length}</Badge>}
              >
                {!analysis.hasClock ? (
                  <p className="text-xs text-[#B2ADA6]">{t.noClockData}</p>
                ) : rushed.length === 0 ? (
                  <p className="text-xs text-[#A3D96C] font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#81B64C]" />
                    <span>{t.noRushedMoves}</span>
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
                              <span>
                                {t.moveNumPrefix} {m.moveNumber}: {m.san}
                              </span>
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
                              {t.clockPrefix} {fmtClock(m.clockAfter)}
                            </span>
                            <span className="flex items-center gap-1 font-sans">
                              <MapPin className="w-3 h-3 text-[#9E9992]" />
                              {phaseLabel(m.phase, lang)}
                            </span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {analysis.deviation && <DeviationCard analysis={analysis} onJump={navigatePly} lang={lang} />}

              <Card title={t.gamePhasesTitle} icon={<Layers className="w-4 h-4 text-[#58B4EE]" />}>
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[11px] text-[#9E9992]">
                        <th className="text-left font-medium px-1 pb-2">{t.colPhase}</th>
                        <th className="font-medium pb-2">{t.colAcc}</th>
                        <th className="font-medium pb-2">{t.colAvgTime}</th>
                        <th className="font-medium pb-2">{t.colErrors}</th>
                        <th className="font-medium pb-2">{t.colRushed}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {analysis.phaseStats.map((p) => (
                        <tr key={p.phase} className="border-t border-white/[0.06] text-center">
                          <td className="text-left px-1 py-2 font-sans font-bold text-[#F3F1EC]">
                            {phaseLabel(p.phase, lang)}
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

              {game.platform !== "bot" && (
                <div className="flex justify-end px-1">
                  <a
                    href={game.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#A3D96C] hover:underline inline-flex items-center gap-1.5 font-bold"
                  >
                    <span>{t.openOnPlatform}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const MoveRow = memo(function MoveRow({
  n,
  w,
  b,
  activeW,
  activeB,
  onSelect,
}: {
  n: number;
  w?: MoveAnalysis;
  b?: MoveAnalysis;
  activeW: boolean;
  activeB: boolean;
  onSelect: (p: number) => void;
}) {
  const cell = (m: MoveAnalysis | undefined, active: boolean) =>
    m ? (
      <button
        type="button"
        onClick={() => onSelect(m.ply)}
        className={`text-left rounded-lg px-2 py-1 flex items-center justify-between transition-colors ${
          active ? "bg-[#81B64C]/25 ring-1 ring-[#81B64C]/50" : "hover:bg-white/[0.05]"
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
      {cell(w, activeW)}
      {cell(b, activeB)}
    </>
  );
});

const EvalBar = memo(function EvalBar({ cp, flip }: { cp: number; flip: boolean }) {
  const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
  return (
    <div
      className={`eval-bar-track w-2 rounded-full overflow-hidden bg-[#1E1C1A] border border-white/[0.08] flex shrink-0 ${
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
});

function DeviationCard({
  analysis,
  onJump,
  lang,
}: {
  analysis: GameAnalysis;
  onJump: (p: number) => void;
  lang: Lang;
}) {
  const t = COPY[lang];
  const d = analysis.deviation!;
  return (
    <Card title={t.openingDeviationTitle} icon={<BookMarked className="w-4 h-4 text-[#58B4EE]" />}>
      <button type="button" className="w-full text-left" onClick={() => onJump(d.ply)}>
        <p className="text-xs">
          <b className="font-mono-num">{moveLabel(d.moveNumber, d.color, d.san)}</b> —{" "}
          {d.byUser ? (
            <span className="text-[#FCD34D] font-semibold">{t.youDeviated}</span>
          ) : (
            <span className="text-[#7CC7F5] font-semibold">{t.oppDeviated}</span>
          )}
          {d.openingName && <span className="text-[#9E9992]"> ({d.openingName})</span>}
        </p>
      </button>
      {d.alternatives.length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] text-[#B2ADA6] mb-1.5">
            {d.byUser ? t.masterContinuations : t.mainBookMoves}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {d.alternatives.map((a) => (
              <Badge key={a.san} tone="green" className="font-mono-num">
                {a.san} · {a.scoreForMover}% {t.scoreSuffix}
              </Badge>
            ))}
          </div>
        </div>
      )}
      {d.engineSuggestion && (
        <p className="text-xs mt-2 text-[#D1CCC4] flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-[#81B64C]" />
          <span>
            {t.recommendedMove} <b className="text-[#A3D96C] font-mono-num">{d.engineSuggestion}</b>
          </span>
        </p>
      )}
    </Card>
  );
}
