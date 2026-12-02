"use client";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Brain,
  ChevronDown,
  Crown,
  Flame,
  GraduationCap,
  HelpCircle,
  Moon,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Swords,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ComponentType } from "react";
import { classLabel } from "@/lib/format";
import { COPY } from "@/lib/i18n";
import { isSoundMuted, playChessSound, setSoundMuted } from "@/lib/sound";
import { StoreProvider, useStore } from "./store";
import { AnnotationBadge, Badge, BottomSheet, Button, CoachAvatar, Skeleton, Spinner } from "./ui";

function ModeSkeleton() {
  return (
    <div className="flex-1 min-h-0 p-6 space-y-4 max-w-2xl mx-auto w-full">
      <Skeleton className="h-12 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full max-w-[360px] mx-auto rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-2xl" />
    </div>
  );
}

const AnalyzeTab = dynamic(() => import("./AnalyzeTab"), {
  ssr: false,
  loading: () => <ModeSkeleton />,
});
const LearnTab = dynamic(() => import("./LearnTab"), {
  ssr: false,
  loading: () => <ModeSkeleton />,
});
const TrainTab = dynamic(() => import("./TrainTab"), {
  ssr: false,
  loading: () => <ModeSkeleton />,
});
const GmThinkingTab = dynamic(() => import("./GmThinkingTab"), {
  ssr: false,
  loading: () => <ModeSkeleton />,
});

type View = "home" | "analyze" | "learn" | "train" | "gm";

/** Center-crops and compresses any uploaded image to a crisp 160x160 JPEG data URL (~8–12 KB). */
function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function Shell() {
  const [view, setView] = useState<View>("home");
  const [visited, setVisited] = useState<Record<Exclude<View, "home">, boolean>>({
    analyze: false,
    learn: false,
    train: false,
    gm: false,
  });
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    lang,
    setLang,
    theme,
    setTheme,
    coachProfile,
    setCoachProfile,
    resetCoachProfile,
    puzzleProgress,
    puzzles,
    usernames,
    switchAccount,
    loadingGames,
    accountErrors,
    clearAccountErrors,
    hydrated,
  } = useStore();
  const t = COPY[lang];
  const [cc, setCc] = useState("");
  const [li, setLi] = useState("");
  const pendingCount = puzzles.filter((p) => p.status !== "solved").length;

  useEffect(() => {
    setMuted(isSoundMuted());
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setCc(usernames.chesscom);
    setLi(usernames.lichess);
  }, [hydrated, usernames]);

  useEffect(() => {
    if (accountErrors.length === 0) return;
    const timer = setTimeout(() => {
      clearAccountErrors();
    }, 5500);
    return () => clearTimeout(timer);
  }, [accountErrors, clearAccountErrors]);

  const openView = useCallback((next: View) => {
    setView(next);
    if (next !== "home") {
      setVisited((prev) => (prev[next] ? prev : { ...prev, [next]: true }));
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, []);

  const goAnalyze = useCallback(() => openView("analyze"), [openView]);

  const openAccountModal = useCallback(() => {
    setCc(usernames.chesscom);
    setLi(usernames.lichess);
    setAccountModalOpen(true);
  }, [usernames.chesscom, usernames.lichess]);

  const hasNames = !!(usernames.chesscom || usernames.lichess);
  const activeAccountLabel =
    usernames.chesscom && usernames.lichess
      ? `${usernames.chesscom} · ${usernames.lichess}`
      : usernames.chesscom || usernames.lichess || "";

  const modeNav: {
    id: Exclude<View, "home">;
    label: string;
    Icon: ComponentType<{ className?: string }>;
    activeColor: string;
    badge?: number;
  }[] = [
    { id: "analyze", label: t.tabs.analyze, Icon: Sparkles, activeColor: "text-[#81B64C]" },
    { id: "learn", label: t.tabs.learn, Icon: GraduationCap, activeColor: "text-[#58B4EE]" },
    {
      id: "train",
      label: t.tabs.train,
      Icon: Swords,
      activeColor: "text-[#F7B731]",
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: "gm", label: t.tabs.gm, Icon: Brain, activeColor: "text-[#A78BFA]" },
  ];

  async function handleSaveAccounts(e: React.FormEvent) {
    e.preventDefault();
    setAccountModalOpen(false);
    await switchAccount({ chesscom: cc, lichess: li });
  }

  function handleSetSound(nextMuted: boolean) {
    setMuted(nextMuted);
    setSoundMuted(nextMuted);
    if (!nextMuted) {
      playChessSound("move");
    }
  }

  async function handleAvatarUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setCoachProfile({ avatar: dataUrl });
    } catch {
      // Ignore unreadable file
    }
  }

  const hasCustomCoach = Boolean(coachProfile.avatar || coachProfile.name.trim());
  const coachDisplayName = coachProfile.name.trim() || t.defaultCoachName;

  return (
    <>
      <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden w-full max-w-lg md:max-w-3xl lg:max-w-6xl mx-auto flex flex-col bg-[#262421] text-[#F3F1EC] lg:border-x lg:border-white/[0.05]">
        {/* Global Account Error Toast */}
        <AnimatePresence>
          {accountErrors.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="fixed top-[calc(3.5rem+env(safe-area-inset-top))] inset-x-3 z-[60] mx-auto max-w-md rounded-2xl bg-[#E05A47] text-white px-4 py-3 text-xs font-bold shadow-2xl flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">{accountErrors[0]}</span>
              </div>
              <button
                type="button"
                onClick={clearAccountErrors}
                aria-label={t.close}
                className="h-6 w-6 rounded-lg bg-black/20 flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Minimal Sticky Top Header (No Bottom Nav Bar!) */}
        <header className="sticky top-0 shrink-0 z-30 bg-[#302E2B]/95 backdrop-blur-xs border-b border-white/[0.06] pt-[env(safe-area-inset-top)]">
          <div className="h-13 lg:h-14 px-3.5 lg:px-6 flex items-center justify-between gap-2">
            {/* Left: Clickable Logo (+ subtle ← Home button when inside a mode) */}
            <div className="flex items-center gap-2 min-w-0">
              {view !== "home" && (
                <button
                  type="button"
                  onClick={() => openView("home")}
                  aria-label={t.backHome}
                  className="h-8 px-2.5 rounded-xl bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-xs font-bold text-[#F3F1EC] flex items-center gap-1 shrink-0 transition-all active:translate-y-[1px]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.backHome}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openView("home")}
                className="flex items-center gap-2 min-w-0 text-left group"
              >
                <span className="h-8 w-8 rounded-xl bg-[#81B64C] border-b-2 border-[#5D8A33] text-white flex items-center justify-center shrink-0 shadow-xs group-active:scale-95 transition-transform">
                  <Crown className="w-4 h-4" />
                </span>
                <span
                  className={`text-sm lg:text-base font-extrabold tracking-tight text-[#F3F1EC] truncate ${
                    view !== "home" ? "hidden sm:inline" : "inline"
                  }`}
                >
                  {t.appName}
                </span>
              </button>
            </div>

            {/* Subtle Desktop Mode Switcher when inside a mode (>= 1024px) */}
            {view !== "home" && (
              <nav
                aria-label="Desktop mode switcher"
                className="hidden lg:flex items-center gap-1 bg-[#262421] p-1 rounded-xl border border-white/[0.06]"
              >
                {modeNav.map((item) => {
                  const active = view === item.id;
                  const Icon = item.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openView(item.id)}
                      className={`relative h-8 px-4 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
                        active
                          ? "bg-[#3B3834] text-[#F3F1EC] border-b-2 border-[#22201E] shadow-xs"
                          : "text-[#9E9992] hover:text-[#F3F1EC] hover:bg-white/[0.04]"
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${active ? item.activeColor : ""}`} />
                      <span>{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="min-w-4 h-4 rounded-full bg-[#F7B731] text-[#262421] text-[10px] font-extrabold font-mono-num flex items-center justify-center px-1">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* Right: ? Quick Guide + ⚙️ Settings + Optional Account Pill */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                aria-label={t.guideTooltip}
                title={t.guideTooltip}
                className="h-8 w-8 rounded-xl bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.settingsTooltip}
                title={t.settingsTooltip}
                className="h-8 w-8 rounded-xl bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] text-[#B2ADA6] hover:text-[#F3F1EC] flex items-center justify-center transition-all active:translate-y-[1px]"
              >
                <Settings className="w-4 h-4" />
              </button>

              {hasNames && (
                <button
                  type="button"
                  onClick={openAccountModal}
                  className="h-8 rounded-xl px-2.5 text-xs font-bold flex items-center gap-1.5 bg-[#3B3834] border-b-2 border-[#22201E] text-[#F3F1EC] hover:bg-[#45423D] transition-all active:translate-y-[1px]"
                >
                  {loadingGames ? (
                    <Spinner className="text-[#81B64C]" />
                  ) : (
                    <UserCheck className="w-3.5 h-3.5 text-[#81B64C]" />
                  )}
                  <span className="max-w-[84px] sm:max-w-[130px] lg:max-w-[170px] truncate">{activeAccountLabel}</span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Area: Spacious 3-Card Home Hub OR Focused Mode */}
        <main className="flex-1 min-h-0 lg:overflow-hidden relative flex flex-col">
          {/* HOME HUB */}
          <div
            className={`flex-1 min-h-0 lg:overflow-y-auto no-scrollbar ${
              view === "home" ? "flex flex-col" : "hidden"
            }`}
          >
            <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 py-8 lg:py-12 max-w-4xl mx-auto w-full space-y-7 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
              {/* Top Greeting + Daily Streak Badge */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="lg" online />
                  <div className="space-y-0.5">
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#F3F1EC]">
                      {t.homeGreeting}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#B2ADA6]">{t.homeSub}</p>
                  </div>
                </div>

                {/* Subtle Daily Streak & XP Pill */}
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <div
                    className={`h-9 rounded-xl px-3 border text-xs font-extrabold font-mono-num flex items-center gap-1.5 ${
                      puzzleProgress.streak > 0
                        ? "bg-[#F7B731]/18 border-[#F7B731]/35 text-[#FCD34D]"
                        : "bg-[#302E2B] border-white/[0.07] text-[#B2ADA6]"
                    }`}
                  >
                    <Flame
                      className={`w-4 h-4 ${
                        puzzleProgress.streak > 0 ? "text-[#F7B731] fill-current" : "text-[#858079]"
                      }`}
                    />
                    <span>{t.streakLabel(puzzleProgress.streak)}</span>
                  </div>
                  {puzzleProgress.xp > 0 && (
                    <div className="h-9 rounded-xl px-3 bg-[#302E2B] border border-white/[0.07] text-xs font-extrabold font-mono-num flex items-center gap-1 text-[#A3D96C]">
                      <Zap className="w-3.5 h-3.5 text-[#81B64C] fill-current" />
                      <span>{puzzleProgress.xp} XP</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 4 Balanced High-Contrast Mode Cards (2x2 Grid on Mobile & Desktop) */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {/* Card 1: Analyze Game */}
                <button
                  type="button"
                  onClick={() => openView("analyze")}
                  className="group text-left rounded-2xl sm:rounded-3xl bg-[#302E2B] border border-white/[0.07] hover:border-[#81B64C]/70 p-4 sm:p-6 shadow-sm transition-all active:scale-[0.98] flex flex-col justify-between gap-4 sm:gap-5"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-[#81B64C]/18 border border-[#81B64C]/35 text-[#81B64C] flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
                      </span>
                      <Badge tone="green" className="hidden sm:inline-flex">
                        {t.homeAnalyzeBadge}
                      </Badge>
                    </div>
                    <div className="space-y-1 sm:space-y-1.5">
                      <h2 className="text-[15px] sm:text-lg font-extrabold text-[#F3F1EC] tracking-tight leading-snug">
                        {t.homeAnalyzeTitle}
                      </h2>
                      <p className="text-[11px] sm:text-[13px] text-[#B2ADA6] leading-snug sm:leading-relaxed">
                        {t.homeAnalyzeDesc}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-white/[0.06] text-[11px] sm:text-xs font-bold text-[#A3D96C]">
                    <span className="truncate">{t.tabs.analyze}</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>

                {/* Card 2: Learn */}
                <button
                  type="button"
                  onClick={() => openView("learn")}
                  className="group text-left rounded-2xl sm:rounded-3xl bg-[#302E2B] border border-white/[0.07] hover:border-[#58B4EE]/70 p-4 sm:p-6 shadow-sm transition-all active:scale-[0.98] flex flex-col justify-between gap-4 sm:gap-5"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-[#58B4EE]/18 border border-[#58B4EE]/35 text-[#58B4EE] flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
                      </span>
                      <Badge tone="sky" className="hidden sm:inline-flex">
                        {t.homeLearnBadge}
                      </Badge>
                    </div>
                    <div className="space-y-1 sm:space-y-1.5">
                      <h2 className="text-[15px] sm:text-lg font-extrabold text-[#F3F1EC] tracking-tight leading-snug">
                        {t.homeLearnTitle}
                      </h2>
                      <p className="text-[11px] sm:text-[13px] text-[#B2ADA6] leading-snug sm:leading-relaxed">
                        {t.homeLearnDesc}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-white/[0.06] text-[11px] sm:text-xs font-bold text-[#7CC7F5]">
                    <span className="truncate">{t.tabs.learn}</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>

                {/* Card 3: Train (Puzzles & Bots) */}
                <button
                  type="button"
                  onClick={() => openView("train")}
                  className="group text-left rounded-2xl sm:rounded-3xl bg-[#302E2B] border border-white/[0.07] hover:border-[#F7B731]/70 p-4 sm:p-6 shadow-sm transition-all active:scale-[0.98] flex flex-col justify-between gap-4 sm:gap-5"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-[#F7B731]/18 border border-[#F7B731]/35 text-[#F7B731] flex items-center justify-center shrink-0">
                        <Swords className="w-5 h-5 sm:w-6 sm:h-6" />
                      </span>
                      <Badge tone="yellow" className="hidden sm:inline-flex">
                        {t.homeTrainBadge}
                      </Badge>
                    </div>
                    <div className="space-y-1 sm:space-y-1.5">
                      <h2 className="text-[15px] sm:text-lg font-extrabold text-[#F3F1EC] tracking-tight leading-snug">
                        {t.homeTrainTitle}
                      </h2>
                      <p className="text-[11px] sm:text-[13px] text-[#B2ADA6] leading-snug sm:leading-relaxed">
                        {t.homeTrainDesc}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-white/[0.06] text-[11px] sm:text-xs font-bold text-[#FCD34D]">
                    <span className="truncate">{t.tabs.train}</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>

                {/* Card 4: GM Thinking */}
                <button
                  type="button"
                  onClick={() => openView("gm")}
                  className="group text-left rounded-2xl sm:rounded-3xl bg-[#302E2B] border border-white/[0.07] hover:border-[#A78BFA]/70 p-4 sm:p-6 shadow-sm transition-all active:scale-[0.98] flex flex-col justify-between gap-4 sm:gap-5"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-[#A78BFA]/18 border border-[#A78BFA]/35 text-[#A78BFA] flex items-center justify-center shrink-0">
                        <Brain className="w-5 h-5 sm:w-6 sm:h-6" />
                      </span>
                      <Badge tone="violet" className="hidden sm:inline-flex">
                        {t.homeGmBadge}
                      </Badge>
                    </div>
                    <div className="space-y-1 sm:space-y-1.5">
                      <h2 className="text-[15px] sm:text-lg font-extrabold text-[#F3F1EC] tracking-tight leading-snug">
                        {t.homeGmTitle}
                      </h2>
                      <p className="text-[11px] sm:text-[13px] text-[#B2ADA6] leading-snug sm:leading-relaxed">
                        {t.homeGmDesc}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 sm:pt-3 border-t border-white/[0.06] text-[11px] sm:text-xs font-bold text-[#C4B5FD]">
                    <span className="truncate">{t.tabs.gm}</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* FOCUSED MODES (Lazy-loaded on first visit, cached for 0ms instant return) */}
          {visited.analyze && (
            <div className={`flex-1 min-h-0 flex-col lg:overflow-hidden ${view === "analyze" ? "flex" : "hidden"}`}>
              <AnalyzeTab onOpenAccountModal={openAccountModal} />
            </div>
          )}
          {visited.learn && (
            <div className={`flex-1 min-h-0 flex-col lg:overflow-hidden ${view === "learn" ? "flex" : "hidden"}`}>
              <LearnTab onOpenAccountModal={openAccountModal} />
            </div>
          )}
          {visited.train && (
            <div className={`flex-1 min-h-0 flex-col lg:overflow-hidden ${view === "train" ? "flex" : "hidden"}`}>
              <TrainTab goAnalyze={goAnalyze} />
            </div>
          )}
          {visited.gm && (
            <div className={`flex-1 min-h-0 flex-col lg:overflow-hidden ${view === "gm" ? "flex" : "hidden"}`}>
              <GmThinkingTab />
            </div>
          )}
        </main>
      </div>

      {/* Settings Bottom Sheet (Theme, Language, Sound, Custom Coach Avatar & Name) */}
      <BottomSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={t.settingsTitle}
        icon={<Settings className="w-5 h-5 text-[#81B64C]" />}
      >
        <div className="space-y-4">
          {/* Theme: Dark | Light */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#D1CCC4]">{t.themeLabel}</span>
            <div className="p-1 rounded-xl bg-[#262421] border border-white/[0.08] grid grid-cols-2 gap-1 min-w-[168px]">
              {(
                [
                  { id: "dark", label: t.themeDark, Icon: Moon },
                  { id: "light", label: t.themeLight, Icon: Sun },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    className={`h-8 rounded-lg px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? "bg-[#81B64C] text-white shadow-xs"
                        : "text-[#9E9992] hover:text-[#F3F1EC]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language: EN | AZ */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#D1CCC4]">{t.languageLabel}</span>
            <div className="p-1 rounded-xl bg-[#262421] border border-white/[0.08] grid grid-cols-2 gap-1 min-w-[168px]">
              {(
                [
                  { code: "en", label: "English" },
                  { code: "az", label: "Azərbaycanca" },
                ] as const
              ).map(({ code, label }) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`h-8 rounded-lg px-2 text-xs font-bold transition-all ${
                      active
                        ? "bg-[#81B64C] text-white shadow-xs"
                        : "text-[#9E9992] hover:text-[#F3F1EC]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sound: On | Muted */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#D1CCC4]">{t.soundLabel}</span>
            <div className="p-1 rounded-xl bg-[#262421] border border-white/[0.08] grid grid-cols-2 gap-1 min-w-[168px]">
              <button
                type="button"
                onClick={() => handleSetSound(false)}
                className={`h-8 rounded-lg px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  !muted ? "bg-[#81B64C] text-white shadow-xs" : "text-[#9E9992] hover:text-[#F3F1EC]"
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t.soundEnabled}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetSound(true)}
                className={`h-8 rounded-lg px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  muted ? "bg-[#81B64C] text-white shadow-xs" : "text-[#9E9992] hover:text-[#F3F1EC]"
                }`}
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>{t.soundMuted}</span>
              </button>
            </div>
          </div>

          {/* Custom Coach Avatar & Name */}
          <div className="pt-3 border-t border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#F3F1EC] flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[#81B64C]" />
                <span>{t.coachProfileTitle}</span>
              </span>
              {hasCustomCoach && (
                <button
                  type="button"
                  onClick={resetCoachProfile}
                  className="text-[11px] font-bold text-[#F58273] hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t.reset}</span>
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3 flex items-center gap-3">
              <CoachAvatar avatar={coachProfile.avatar} name={coachDisplayName} size="xl" online />
              <div className="flex-1 min-w-0 space-y-2">
                <input
                  value={coachProfile.name}
                  onChange={(e) => setCoachProfile({ name: e.target.value })}
                  maxLength={32}
                  placeholder={t.coachNamePlaceholder}
                  aria-label={t.coachProfileTitle}
                  className="w-full h-9 rounded-xl bg-[#302E2B] border border-white/[0.1] px-3 text-xs font-bold text-[#F3F1EC] placeholder:text-[#858079] outline-none focus:border-[#81B64C] transition-colors"
                />
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 rounded-xl bg-[#3B3834] hover:bg-[#45423D] border-b-2 border-[#22201E] active:translate-y-[1px] text-xs font-bold text-[#F3F1EC] inline-flex items-center gap-1.5 transition-all"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#81B64C]" />
                    <span>{t.uploadPhoto}</span>
                  </button>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#9E9992] leading-relaxed">{t.coachAvatarHint}</p>
          </div>
        </div>
      </BottomSheet>

      {/* Quick Guide / Legend Bottom Sheet */}
      <BottomSheet
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title={t.guideTitle}
        icon={<HelpCircle className="w-5 h-5 text-[#58B4EE]" />}
      >
        <div className="space-y-3.5 text-xs">
          <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-extrabold text-[#F3F1EC]">{t.guideEvalTitle}</span>
              <div className="flex items-center gap-1 font-mono-num">
                <Badge tone="green">+1.5</Badge>
                <Badge tone="slate">0.0</Badge>
                <Badge tone="red">-2.0</Badge>
                <Badge tone="yellow">+M</Badge>
              </div>
            </div>
            <p className="text-[#B2ADA6] leading-relaxed">{t.guideEvalDesc}</p>
          </div>

          <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3 space-y-2.5">
            <div className="font-extrabold text-[#F3F1EC]">{t.guideBadgesTitle}</div>
            <ul className="space-y-2">
              <li className="flex items-start gap-2.5">
                <AnnotationBadge classification="blunder" className="mt-0.5 shrink-0 min-w-7" />
                <div>
                  <span className="font-bold text-[#F58273]">{classLabel("blunder", lang)} — </span>
                  <span className="text-[#B2ADA6]">{t.guideBlunderDesc}</span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <AnnotationBadge classification="mistake" className="mt-0.5 shrink-0 min-w-7" />
                <div>
                  <span className="font-bold text-[#FBBF24]">{classLabel("mistake", lang)} — </span>
                  <span className="text-[#B2ADA6]">{t.guideMistakeDesc}</span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <AnnotationBadge classification="inaccuracy" className="mt-0.5 shrink-0 min-w-7" />
                <div>
                  <span className="font-bold text-[#FCD34D]">{classLabel("inaccuracy", lang)} — </span>
                  <span className="text-[#B2ADA6]">{t.guideInaccuracyDesc}</span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <AnnotationBadge classification="best" className="mt-0.5 shrink-0 min-w-7" />
                <div>
                  <span className="font-bold text-[#A3D96C]">{classLabel("best", lang)} — </span>
                  <span className="text-[#B2ADA6]">{t.guideBestDesc}</span>
                </div>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-[#F3F1EC] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#F7B731] fill-current" />
                <span>{t.guideRushedTitle}</span>
              </span>
              <Badge tone="yellow" className="font-mono-num">
                &lt; 3s
              </Badge>
            </div>
            <p className="text-[#B2ADA6] leading-relaxed">{t.guideRushedDesc}</p>
          </div>

          <div className="rounded-2xl bg-[#262421] border border-white/[0.06] p-3 space-y-1.5">
            <div className="font-extrabold text-[#F3F1EC] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#81B64C]" />
              <span>{t.guideWorkflowTitle}</span>
            </div>
            <p className="text-[#B2ADA6] leading-relaxed">{t.guideWorkflowDesc}</p>
          </div>
        </div>
      </BottomSheet>

      {/* Account Setup Bottom Sheet */}
      <BottomSheet
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={t.accountModalTitle}
        icon={<UserCheck className="w-5 h-5 text-[#81B64C]" />}
      >
        <form className="space-y-4" onSubmit={handleSaveAccounts}>
          <p className="text-xs text-[#B2ADA6] leading-relaxed">{t.accountModalDesc}</p>
          <label className="block">
            <span className="text-xs font-bold text-[#D1CCC4]">{t.chesscomLabel}</span>
            <input
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={t.chesscomPlaceholder}
              className="mt-1.5 w-full rounded-xl bg-[#262421] border border-white/[0.1] px-3.5 py-3 text-sm text-[#F3F1EC] placeholder:text-[#75706A] outline-none focus:border-[#81B64C] transition-colors"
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
              className="mt-1.5 w-full rounded-xl bg-[#262421] border border-white/[0.1] px-3.5 py-3 text-sm text-[#F3F1EC] placeholder:text-[#75706A] outline-none focus:border-[#81B64C] transition-colors"
            />
          </label>
          <div className="pt-1 flex gap-2.5">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setAccountModalOpen(false)}>
              {t.cancel}
            </Button>
            <Button type="submit" className="flex-1">
              {t.save}
            </Button>
          </div>
        </form>
      </BottomSheet>
    </>
  );
}

export default function AppShell() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
