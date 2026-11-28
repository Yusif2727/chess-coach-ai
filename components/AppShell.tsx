"use client";
import { useEffect, useState } from "react";
import { StoreProvider, useStore } from "./store";
import AnalyzeTab from "./AnalyzeTab";
import OpeningsTab from "./OpeningsTab";
import TrainTab from "./TrainTab";

type Tab = "analyze" | "openings" | "train";

function Shell() {
  const [tab, setTab] = useState<Tab>("analyze");
  const { puzzles } = useStore();
  const pendingCount = puzzles.filter((p) => p.status !== "solved").length;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* ignore SW registration failure in dev/restricted contexts */
      });
    }
  }, []);

  const navItems: { id: Tab; label: string; icon: string; badge?: number }[] = [
    { id: "analyze", label: "Analiz", icon: "🔍" },
    { id: "openings", label: "Açılışlar", icon: "📖" },
    { id: "train", label: "Məşq", icon: "🧩", badge: pendingCount > 0 ? pendingCount : undefined },
  ];

  return (
    <div className="min-h-dvh flex flex-col max-w-lg mx-auto">
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800/80 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 flex items-center justify-center text-lg font-bold shadow">
            ♞
          </span>
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-100">Şahmat Məşqçisi AI</h1>
            <p className="text-[11px] text-slate-400 leading-tight">Oyun sonrası təhlil və məşq</p>
          </div>
        </div>
        <span className="text-[11px] rounded-full bg-slate-800 text-emerald-300 px-2.5 py-1 font-medium">AZ</span>
      </header>

      <main className="flex-1 px-4 pt-4 pb-24">
        {tab === "analyze" && <AnalyzeTab />}
        {tab === "openings" && <OpeningsTab goAnalyze={() => setTab("analyze")} />}
        {tab === "train" && <TrainTab goAnalyze={() => setTab("analyze")} />}
      </main>

      <nav
        aria-label="Əsas naviqasiya"
        className="fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur border-t border-slate-800 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-3">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-2.5 min-h-14 transition-colors ${
                  active ? "text-emerald-400" : "text-slate-400 active:text-slate-200"
                }`}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {item.icon}
                </span>
                <span className="text-xs font-medium mt-1">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="absolute top-1.5 right-1/4 translate-x-3 min-w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center justify-center px-1">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
                {active && <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-emerald-400" />}
              </button>
            );
          })}
        </div>
      </nav>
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
