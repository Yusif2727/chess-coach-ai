"use client";
import type { ReactNode } from "react";

export function Card({ title, icon, children, right, className = "" }: { title?: ReactNode; icon?: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-slate-900/80 border border-slate-800 p-4 ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            {icon && <span aria-hidden>{icon}</span>}
            {title}
          </h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "red" | "orange" | "yellow" | "green" | "sky" | "violet" }) {
  const tones: Record<string, string> = {
    slate: "bg-slate-800 text-slate-300",
    red: "bg-red-500/15 text-red-400",
    orange: "bg-orange-500/15 text-orange-300",
    yellow: "bg-yellow-500/15 text-yellow-300",
    green: "bg-emerald-500/15 text-emerald-300",
    sky: "bg-sky-500/15 text-sky-300",
    violet: "bg-violet-500/15 text-violet-300",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`} />;
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
      </div>
      {label && <p className="text-xs text-slate-400">{label}</p>}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled,
  className = "",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const v: Record<string, string> = {
    primary: "bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:bg-emerald-600",
    secondary: "bg-slate-800 text-slate-100 hover:bg-slate-700 active:bg-slate-600",
    ghost: "bg-transparent text-slate-300 hover:bg-slate-800",
    danger: "bg-red-500/15 text-red-300 hover:bg-red-500/25",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-xl px-4 py-2.5 font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2 ${v[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-800/60 p-3 text-center">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-lg font-bold text-slate-100 leading-tight mt-0.5">{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

export function WDLBar({ win, draw, loss }: { win: number; draw: number; loss: number }) {
  const t = win + draw + loss || 1;
  return (
    <div className="flex h-2 w-full rounded-full overflow-hidden bg-slate-800">
      <div className="bg-emerald-500" style={{ width: `${(win / t) * 100}%` }} />
      <div className="bg-slate-400" style={{ width: `${(draw / t) * 100}%` }} />
      <div className="bg-red-500" style={{ width: `${(loss / t) * 100}%` }} />
    </div>
  );
}
