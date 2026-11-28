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
    <section className={`rounded-2xl bg-[#302E2B] border border-white/[0.06] p-4 shadow-sm ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-[#F3F1EC] flex items-center gap-2 tracking-tight">
            {icon && <span className="flex items-center">{icon}</span>}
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
    slate: "bg-white/[0.08] text-[#C4BFB8] border-white/[0.08]",
    red: "bg-[#E05A47]/18 text-[#F58273] border-[#E05A47]/30",
    orange: "bg-[#F59E0B]/18 text-[#FBBF24] border-[#F59E0B]/30",
    yellow: "bg-[#F7B731]/18 text-[#FCD34D] border-[#F7B731]/30",
    green: "bg-[#81B64C]/20 text-[#A3D96C] border-[#81B64C]/35",
    sky: "bg-[#58B4EE]/18 text-[#7CC7F5] border-[#58B4EE]/30",
    violet: "bg-[#F7B731]/18 text-[#FCD34D] border-[#F7B731]/30",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold leading-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`}
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-xl skeleton-shimmer bg-white/[0.05] ${className}`} />;
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div className="space-y-2">
      <div className="h-2.5 w-full rounded-full bg-[#1E1C1A] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full bg-[#81B64C] transition-all duration-300 ease-out"
          style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
        />
      </div>
      {label && <p className="text-xs font-medium text-[#B2ADA6]">{label}</p>}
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
    primary:
      "bg-[#81B64C] hover:bg-[#8CC255] text-white font-bold border-b-4 border-[#5D8A33] active:border-b-0 active:translate-y-[3px] shadow-sm",
    secondary:
      "bg-[#3B3834] hover:bg-[#45423D] text-[#F3F1EC] font-semibold border-b-4 border-[#22201E] active:border-b-0 active:translate-y-[3px]",
    ghost: "bg-transparent text-[#B2ADA6] hover:bg-white/[0.06] hover:text-[#F3F1EC] active:scale-[0.98]",
    danger:
      "bg-[#E05A47]/18 text-[#F58273] font-semibold border-b-4 border-[#E05A47]/35 hover:bg-[#E05A47]/25 active:border-b-0 active:translate-y-[3px]",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-xl px-4 py-2.5 text-sm transition-all duration-100 disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center gap-2 select-none ${v[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-[#262421] border border-white/[0.06] px-3 py-2.5 text-center">
      <div className="text-[11px] font-medium text-[#9E9992] leading-tight">{label}</div>
      <div className="text-lg font-extrabold text-[#F3F1EC] font-mono-num leading-tight mt-1">{value}</div>
      {sub && <div className="text-[10px] text-[#858079] mt-0.5">{sub}</div>}
    </div>
  );
}

export function WDLBar({ win, draw, loss }: { win: number; draw: number; loss: number }) {
  const t = win + draw + loss || 1;
  return (
    <div className="flex h-2 w-full rounded-full overflow-hidden bg-[#1E1C1A]">
      <div className="bg-[#81B64C] transition-all duration-300" style={{ width: `${(win / t) * 100}%` }} />
      <div className="bg-[#858079] transition-all duration-300" style={{ width: `${(draw / t) * 100}%` }} />
      <div className="bg-[#E05A47] transition-all duration-300" style={{ width: `${(loss / t) * 100}%` }} />
    </div>
  );
}

export function ColorDot({ color, className = "" }: { color: "w" | "b"; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-3 w-3 rounded-full shrink-0 shadow-xs ${
        color === "w" ? "bg-[#F3F1EC] border border-black/30" : "bg-[#1A1917] border border-white/35"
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
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative z-10 w-full max-w-lg mx-auto max-h-[84dvh] flex flex-col rounded-t-3xl bg-[#302E2B] border-t border-x border-white/[0.08] shadow-2xl overflow-hidden pb-safe"
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1.5 w-10 rounded-full bg-white/[0.15]" />
            </div>
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-base font-bold text-[#F3F1EC]">
                {icon && <span>{icon}</span>}
                {title}
              </div>
              <div className="flex items-center gap-2">
                {right}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Bağla"
                  className="h-8 w-8 rounded-xl bg-[#3B3834] hover:bg-[#47433F] text-[#B2ADA6] flex items-center justify-center transition-colors active:scale-95"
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
