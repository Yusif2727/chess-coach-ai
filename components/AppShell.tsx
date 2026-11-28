"use client";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ChevronDown,
  LineChart,
  Swords,
  Target,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { isSoundMuted, playChessSound, setSoundMuted } from "@/lib/sound";
import AnalyzeTab from "./AnalyzeTab";
import OpeningsTab from "./OpeningsTab";
import { StoreProvider, useStore } from "./store";
import TrainTab from "./TrainTab";
import { BottomSheet, Button } from "./ui";

type Tab = "analyze" | "openings" | "train";

function Shell() {
  const [tab, setTab] = useState<Tab>("analyze");
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const { puzzles, usernames, setUsernames, hydrated } = useStore();
  const [cc, setCc] = useState("");
  const [li, setLi] = useState("");
  const pendingCount = puzzles.filter((p) => p.status !== "solved").length;

  useEffect(() => {
    setMuted(isSoundMuted());
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* ignore SW registration failure in dev/restricted contexts */
      });
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setCc(usernames.chesscom);
    setLi(usernames.lichess);
  }, [hydrated, usernames]);

  const hasNames = !!(usernames.chesscom || usernames.lichess);
  const activeAccountLabel = usernames.chesscom || usernames.lichess || "Hesab qoş";

  const navItems: {
    id: Tab;
    label: string;
    Icon: ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "analyze", label: "Analiz", Icon: LineChart },
    { id: "openings", label: "Açılışlar", Icon: BookOpen },
    { id: "train", label: "Məşq", Icon: Target, badge: pendingCount > 0 ? pendingCount : undefined },
  ];

  function handleSaveAccounts(e: React.FormEvent) {
    e.preventDefault();
    setUsernames({ chesscom: cc.trim(), lichess: li.trim() });
    setAccountModalOpen(false);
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
    <div className="h-dvh overflow-hidden flex flex-col max-w-lg mx-auto bg-[#0D0E11] text-[#ECEEF2]">
      {/* Compact native-style top header */}
      <header className="h-12 shrink-0 z-30 bg-[#0D0E11]/95 backdrop-blur-md border-b border-white/[0.08] px-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-7 w-7 rounded-lg bg-[#15171C] border border-white/[0.1] text-[#86B893] flex items-center justify-center shrink-0">
            <Swords className="w-4 h-4" />
          </span>
          <div className="truncate">
            <h1 className="text-sm font-semibold tracking-tight text-[#ECEEF2] leading-none">Şahmat Məşqçisi</h1>
            <p className="text-[10px] text-[#7D8492] leading-tight mt-0.5">Analiz və Taktiki Məşq</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? "Səsi aç" : "Səsi bağla"}
            title={muted ? "Səsi aç" : "Səsi bağla"}
            className="h-8 w-8 rounded-lg bg-[#15171C] border border-white/[0.08] hover:border-white/[0.16] text-[#A0A6B2] flex items-center justify-center transition-all active:scale-95"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#7D8492]" /> : <Volume2 className="w-3.5 h-3.5 text-[#86B893]" />}
          </button>

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className={`h-8 rounded-lg px-2.5 text-xs font-medium flex items-center gap-1.5 border transition-all active:scale-[0.98] ${
              hasNames
                ? "bg-[#15171C] border-white/[0.08] text-[#D5D8E0] hover:border-white/[0.16]"
                : "bg-[#6B9E78]/15 border-[#6B9E78]/35 text-[#86B893]"
            }`}
          >
            {hasNames ? <UserCheck className="w-3.5 h-3.5 text-[#86B893]" /> : <UserPlus className="w-3.5 h-3.5" />}
            <span className="max-w-[105px] truncate">{activeAccountLabel}</span>
            {usernames.chesscom && usernames.lichess && (
              <span className="text-[10px] text-[#7D8492] font-mono-num">+1</span>
            )}
            <ChevronDown className="w-3 h-3 text-[#7D8492]" />
          </button>
        </div>
      </header>

      {/* Viewport-first main area */}
      <main className="flex-1 min-h-0 overflow-hidden relative flex flex-col">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {tab === "analyze" && <AnalyzeTab onOpenAccountModal={() => setAccountModalOpen(true)} />}
            {tab === "openings" && (
              <OpeningsTab
                goAnalyze={() => setTab("analyze")}
                onOpenAccountModal={() => setAccountModalOpen(true)}
              />
            )}
            {tab === "train" && <TrainTab goAnalyze={() => setTab("analyze")} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Sleek bottom navigation */}
      <nav
        aria-label="Əsas naviqasiya"
        className="shrink-0 z-40 bg-[#0D0E11]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 h-13">
          {navItems.map((item) => {
            const active = tab === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center transition-colors active:scale-[0.97] ${
                  active ? "text-[#86B893]" : "text-[#7D8492] hover:text-[#B8BEC9]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-indicator"
                    className="absolute top-0 inset-x-8 h-0.5 rounded-full bg-[#6B9E78]"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-3.5 min-w-4 h-4 rounded-full bg-[#6B9E78] text-[#0D0E11] text-[9px] font-bold font-mono-num flex items-center justify-center px-1">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium mt-1 leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account Setup Bottom Sheet */}
      <BottomSheet
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title="Şahmat Hesabları"
        icon={<UserCheck className="w-4 h-4" />}
      >
        <form className="space-y-3.5" onSubmit={handleSaveAccounts}>
          <p className="text-xs text-[#8E95A2]">
            Son oyunlarını avtomatik gətirmək üçün Chess.com və ya Lichess istifadəçi adını daxil et.
          </p>
          <label className="block">
            <span className="text-xs font-medium text-[#A0A6B2]">Chess.com istifadəçi adı</span>
            <input
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="məs. hikaru"
              className="mt-1.5 w-full rounded-lg bg-[#0D0E11] border border-white/[0.1] px-3 py-2.5 text-sm text-[#ECEEF2] placeholder:text-[#555B66] outline-none focus:border-[#6B9E78] transition-colors"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#A0A6B2]">Lichess istifadəçi adı</span>
            <input
              value={li}
              onChange={(e) => setLi(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="məs. DrNykterstein"
              className="mt-1.5 w-full rounded-lg bg-[#0D0E11] border border-white/[0.1] px-3 py-2.5 text-sm text-[#ECEEF2] placeholder:text-[#555B66] outline-none focus:border-[#6B9E78] transition-colors"
            />
          </label>
          <div className="pt-1 flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setAccountModalOpen(false)}>
              Ləğv et
            </Button>
            <Button type="submit" className="flex-1">
              Yadda saxla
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
