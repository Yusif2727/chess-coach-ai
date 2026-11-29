"use client";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Crown,
  Flame,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { COPY } from "@/lib/i18n";
import { isSoundMuted, playChessSound, setSoundMuted } from "@/lib/sound";
import AnalyzeTab from "./AnalyzeTab";
import { StoreProvider, useStore } from "./store";
import { BottomSheet, Button, Skeleton, Spinner } from "./ui";

function TabSkeleton() {
  return (
    <div className="flex-1 min-h-0 p-4 space-y-3 max-w-2xl mx-auto w-full">
      <Skeleton className="h-14 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full max-w-[360px] mx-auto rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-2xl" />
    </div>
  );
}

const OpeningsTab = dynamic(() => import("./OpeningsTab"), {
  ssr: false,
  loading: () => <TabSkeleton />,
});
const TrainTab = dynamic(() => import("./TrainTab"), {
  ssr: false,
  loading: () => <TabSkeleton />,
});

type Tab = "analyze" | "openings" | "train";

function Shell() {
  const [tab, setTab] = useState<Tab>("analyze");
  const [visitedTabs, setVisitedTabs] = useState<Record<Tab, boolean>>({
    analyze: true,
    openings: false,
    train: false,
  });
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const {
    lang,
    setLang,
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

  const selectTab = useCallback((next: Tab) => {
    setTab(next);
    setVisitedTabs((prev) => (prev[next] ? prev : { ...prev, [next]: true }));
  }, []);

  const goAnalyze = useCallback(() => selectTab("analyze"), [selectTab]);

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

  const navItems: {
    id: Tab;
    label: string;
    Icon: ComponentType<{ className?: string }>;
    activeColor: string;
    badge?: number;
  }[] = [
    { id: "analyze", label: t.tabs.analyze, Icon: Sparkles, activeColor: "text-[#81B64C]" },
    { id: "openings", label: t.tabs.openings, Icon: BookOpen, activeColor: "text-[#58B4EE]" },
    {
      id: "train",
      label: t.tabs.train,
      Icon: Flame,
      activeColor: "text-[#F7B731]",
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
  ];

  async function handleSaveAccounts(e: React.FormEvent) {
    e.preventDefault();
    setAccountModalOpen(false);
    await switchAccount({ chesscom: cc, lichess: li });
  }

  function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) {
      playChessSound("move");
    }
  }

  return (
    <div className="h-dvh w-full max-w-lg md:max-w-3xl lg:max-w-6xl mx-auto overflow-hidden flex flex-col bg-[#262421] text-[#F3F1EC] lg:border-x lg:border-white/[0.05]">
      {/* Global Account Error Toast */}
      <AnimatePresence>
        {accountErrors.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-14 inset-x-3 z-50 mx-auto max-w-md rounded-2xl bg-[#E05A47] text-white px-4 py-3 text-xs font-bold shadow-2xl flex items-center justify-between gap-2"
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

      {/* Sticky Top Header (Mobile: Brand + Controls; Desktop lg+: Brand + Top Nav Bar + Controls) */}
      <header className="sticky top-0 h-12 lg:h-14 shrink-0 z-30 bg-[#302E2B]/95 backdrop-blur-xs border-b border-white/[0.06] px-3 lg:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-7 w-7 lg:h-8 lg:w-8 rounded-xl bg-[#81B64C] border-b-2 border-[#5D8A33] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Crown className="w-4 h-4" />
          </span>
          <h1 className="text-sm lg:text-base font-extrabold tracking-tight text-[#F3F1EC] truncate">
            {t.appName}
          </h1>
        </div>

        {/* Dedicated Desktop Top Navigation Bar (>= 1024px) */}
        <nav
          aria-label="Desktop navigation"
          className="hidden lg:flex items-center gap-1 bg-[#262421] p-1 rounded-xl border border-white/[0.06]"
        >
          {navItems.map((item) => {
            const active = tab === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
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

        {/* Right Controls: EN | AZ Switcher + Sound + Account */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Compact EN | AZ Language Toggle */}
          <div
            role="group"
            aria-label="Language"
            className="h-8 rounded-xl bg-[#262421] border border-white/[0.08] p-0.5 flex items-center"
          >
            {(["en", "az"] as const).map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`h-full px-2 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all ${
                    active
                      ? "bg-[#81B64C] text-white shadow-xs"
                      : "text-[#9E9992] hover:text-[#F3F1EC]"
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? t.soundOn : t.soundOff}
            title={muted ? t.soundOn : t.soundOff}
            className="h-8 w-8 rounded-xl bg-[#3B3834] border-b-2 border-[#22201E] text-[#B2ADA6] flex items-center justify-center transition-all active:translate-y-[1px]"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#8F8A83]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#81B64C]" />
            )}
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
              <span className="max-w-[96px] sm:max-w-[130px] lg:max-w-[170px] truncate">{activeAccountLabel}</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area: Persistent visited tabs toggled via CSS for 0ms instant switching */}
      <main className="flex-1 min-h-0 overflow-hidden relative flex flex-col">
        <div className={`flex-1 min-h-0 flex-col overflow-hidden ${tab === "analyze" ? "flex" : "hidden"}`}>
          <AnalyzeTab onOpenAccountModal={openAccountModal} />
        </div>
        {visitedTabs.openings && (
          <div className={`flex-1 min-h-0 flex-col overflow-hidden ${tab === "openings" ? "flex" : "hidden"}`}>
            <OpeningsTab goAnalyze={goAnalyze} onOpenAccountModal={openAccountModal} />
          </div>
        )}
        {visitedTabs.train && (
          <div className={`flex-1 min-h-0 flex-col overflow-hidden ${tab === "train" ? "flex" : "hidden"}`}>
            <TrainTab goAnalyze={goAnalyze} />
          </div>
        )}
      </main>

      {/* Mobile-Only Bottom Navigation (< 1024px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden shrink-0 z-40 bg-[#302E2B] border-t border-white/[0.06] pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 h-13">
          {navItems.map((item) => {
            const active = tab === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`relative flex flex-col items-center justify-center transition-all active:scale-95 ${
                  active ? "text-[#F3F1EC]" : "text-[#9E9992] hover:text-[#D1CCC4]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-indicator"
                    className="absolute top-0 inset-x-9 h-1 rounded-b-full bg-[#81B64C]"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <div className="relative">
                  <Icon className={`w-4 h-4 ${active ? item.activeColor : ""}`} />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-3 min-w-4 h-4 rounded-full bg-[#F7B731] text-[#262421] text-[10px] font-extrabold font-mono-num flex items-center justify-center px-1 shadow-xs">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold mt-1 leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
    </div>
  );
}

export default function AppShell() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
