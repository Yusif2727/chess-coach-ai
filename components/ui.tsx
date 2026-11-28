"use client";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Card({
  title,
  icon,
  children,
  right,
  className = "",
}: {
  title?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl bg-[#15171C] border border-white/[0.08] p-3.5 ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-sm font-semibold text-[#ECEEF2] flex items-center gap-2 tracking-tight">
            {icon && <span className="text-[#86B893] flex items-center">{icon}</span>}
            {title}
          </h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: ReactNode;
  tone?: "slate" | "red" | "orange" | "yellow" | "green" | "sky" | "violet";
  className?: string;
}) {
  const tones: Record<string, string> = {
    slate: "bg-white/[0.06] text-[#A0A6B2] border-white/[0.08]",
    red: "bg-[#D95C5C]/12 text-[#E57373] border-[#D95C5C]/25",
    orange: "bg-[#D4944A]/12 text-[#E2A862] border-[#D4944A]/25",
    yellow: "bg-[#C9A84C]/12 text-[#DFC16D] border-[#C9A84C]/25",
    green: "bg-[#6B9E78]/15 text-[#86B893] border-[#6B9E78]/30",
    sky: "bg-[#5B89AD]/15 text-[#82B1D4] border-[#5B89AD]/25",
    violet: "bg-[#8C6FD1]/15 text-[#B399E8] border-[#8C6FD1]/25",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`}
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-lg skeleton-shimmer bg-white/[0.04] ${className}`} />;
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full bg-[#6B9E78] transition-all duration-300 ease-out"
          style={{ width: `${Math.max(3, Math.min(100, value))}%` }}
        />
      </div>
      {label && <p className="text-xs text-[#8E95A2]">{label}</p>}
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
    primary: "bg-[#6B9E78] text-[#0D0E11] hover:bg-[#78AB85] active:bg-[#5E8E6A] shadow-sm",
    secondary: "bg-[#1C1F26] text-[#ECEEF2] border border-white/[0.08] hover:bg-[#232730] active:bg-[#181B20]",
    ghost: "bg-transparent text-[#A0A6B2] hover:bg-white/[0.05] hover:text-[#ECEEF2]",
    danger: "bg-[#D95C5C]/12 text-[#E57373] border border-[#D95C5C]/25 hover:bg-[#D95C5C]/20",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-10 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center gap-1.5 ${v[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-lg bg-[#1A1D24] border border-white/[0.06] px-2.5 py-2 text-center">
      <div className="text-[11px] text-[#8E95A2] leading-tight">{label}</div>
      <div className="text-base font-bold text-[#ECEEF2] font-mono-num leading-tight mt-0.5">{value}</div>
      {sub && <div className="text-[10px] text-[#6E7582] mt-0.5">{sub}</div>}
    </div>
  );
}

export function WDLBar({ win, draw, loss }: { win: number; draw: number; loss: number }) {
  const t = win + draw + loss || 1;
  return (
    <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-white/[0.06]">
      <div className="bg-[#6B9E78] transition-all duration-300" style={{ width: `${(win / t) * 100}%` }} />
      <div className="bg-[#6E7582] transition-all duration-300" style={{ width: `${(draw / t) * 100}%` }} />
      <div className="bg-[#D95C5C] transition-all duration-300" style={{ width: `${(loss / t) * 100}%` }} />
    </div>
  );
}

export function ColorDot({ color, className = "" }: { color: "w" | "b"; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-2.5 w-2.5 rounded-full shrink-0 ${
        color === "w" ? "bg-[#E5E4DC] border border-black/30" : "bg-[#23262F] border border-white/30"
      } ${className}`}
    />
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  icon,
  right,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  icon?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative z-10 w-full max-w-lg mx-auto max-h-[82dvh] flex flex-col rounded-t-2xl bg-[#15171C] border-t border-x border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
          >
            <div className="flex justify-center pt-2 pb-1">
              <span className="h-1 w-9 rounded-full bg-white/[0.15]" />
            </div>
            <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#ECEEF2]">
                {icon && <span className="text-[#86B893]">{icon}</span>}
                {title}
              </div>
              <div className="flex items-center gap-2">
                {right}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Bağla"
                  className="h-7 w-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[#A0A6B2] flex items-center justify-center transition-colors active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto no-scrollbar flex-1 min-h-0">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
