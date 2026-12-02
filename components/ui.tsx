"use client";
import { AnimatePresence, motion } from "framer-motion";
import { GraduationCap, X } from "lucide-react";
import type { ReactNode } from "react";
import type { Classification } from "@/lib/types";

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
    violet: "bg-[#A78BFA]/18 text-[#C4B5FD] border-[#A78BFA]/35",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold leading-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Crisp classic chess annotation badge (??, ?, ?!, !) with subtle semantic color coding. */
export function AnnotationBadge({
  classification,
  className = "",
}: {
  classification: Classification;
  className?: string;
}) {
  const map: Record<Classification, { symbol: string; style: string } | null> = {
    blunder: {
      symbol: "??",
      style: "bg-[#E05A47]/22 text-[#F58273] border-[#E05A47]/40",
    },
    mistake: {
      symbol: "?",
      style: "bg-[#F59E0B]/22 text-[#FBBF24] border-[#F59E0B]/40",
    },
    inaccuracy: {
      symbol: "?!",
      style: "bg-[#F7B731]/20 text-[#FCD34D] border-[#F7B731]/35",
    },
    best: {
      symbol: "!",
      style: "bg-[#81B64C]/22 text-[#A3D96C] border-[#81B64C]/40",
    },
    good: {
      symbol: "!",
      style: "bg-[#81B64C]/15 text-[#B5D692] border-[#81B64C]/30",
    },
    book: null,
  };
  const cfg = map[classification];
  if (!cfg) return null;
  return (
    <span
      className={`inline-flex items-center justify-center font-mono-num font-extrabold text-[10px] leading-none rounded-md border px-1.5 py-0.5 ${cfg.style} ${className}`}
    >
      {cfg.symbol}
    </span>
  );
}

/** Parses inline **bold**, *italic*, and `code/move` tokens into styled React nodes without raw * or ` characters. */
export function renderFormattedInline(line: string) {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  const parts = line.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[#F3F1EC]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono-num font-bold text-[#A3D96C] bg-[#383531] border border-white/[0.08] rounded-md px-1.5 py-0.5 mx-0.5 text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <strong key={idx} className="font-bold text-[#F3F1EC]">
          {part.slice(1, -1)}
        </strong>
      );
    }
    return <span key={idx}>{part.replace(/\*\*/g, "").replace(/`/g, "")}</span>;
  });
}

export function renderFormattedMessage(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const isBullet = /^([•\-*]|\d+\.)\s+/.test(line);
        const cleanLine = line.replace(/^([•\-*])\s+/, "");
        return (
          <div key={i} className={isBullet ? "flex items-start gap-1.5" : ""}>
            {isBullet && <span className="text-[#81B64C] font-bold leading-relaxed shrink-0">•</span>}
            <span className="leading-relaxed">{renderFormattedInline(cleanLine)}</span>
          </div>
        );
      })}
    </div>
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

export function CoachAvatar({
  avatar,
  name,
  size = "md",
  online = false,
  className = "",
}: {
  avatar?: string | null;
  name?: string;
  size?: "sm" | "md" | "lg" | "xl";
  online?: boolean;
  className?: string;
}) {
  const sizes: Record<string, { box: string; icon: string }> = {
    sm: { box: "h-8 w-8 rounded-xl", icon: "w-4 h-4" },
    md: { box: "h-9 w-9 rounded-xl", icon: "w-5 h-5" },
    lg: { box: "h-11 w-11 rounded-2xl", icon: "w-6 h-6" },
    xl: { box: "h-14 w-14 rounded-2xl", icon: "w-7 h-7" },
  };
  const cfg = sizes[size];

  return (
    <div className={`relative shrink-0 ${className}`}>
      {avatar ? (
        <div
          className={`${cfg.box} overflow-hidden border-2 border-[#81B64C]/75 bg-[#262421] shadow-xs flex items-center justify-center`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar} alt={name || "Coach"} className="w-full h-full object-cover" />
        </div>
      ) : (
        <div
          className={`${cfg.box} bg-[#81B64C] border-b-2 border-[#5D8A33] text-white flex items-center justify-center shadow-xs`}
        >
          <GraduationCap className={cfg.icon} />
        </div>
      )}
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#81B64C] ring-2 ring-[#302E2B]" />
      )}
    </div>
  );
}

const CONFETTI_PIECES = [
  { x: -72, y: -38, rot: -45, color: "#81B64C", delay: 0 },
  { x: -50, y: -62, rot: 35, color: "#F7B731", delay: 0.02 },
  { x: -24, y: -74, rot: -25, color: "#58B4EE", delay: 0.01 },
  { x: 0, y: -78, rot: 60, color: "#A3D96C", delay: 0.03 },
  { x: 26, y: -72, rot: -40, color: "#F7B731", delay: 0.01 },
  { x: 52, y: -58, rot: 45, color: "#81B64C", delay: 0.02 },
  { x: 74, y: -34, rot: -55, color: "#58B4EE", delay: 0 },
  { x: -62, y: -12, rot: 70, color: "#F59E0B", delay: 0.04 },
  { x: 64, y: -10, rot: -65, color: "#A3D96C", delay: 0.04 },
  { x: -34, y: -44, rot: 20, color: "#F3F1EC", delay: 0.02 },
  { x: 36, y: -42, rot: -30, color: "#81B64C", delay: 0.03 },
  { x: 10, y: -54, rot: 50, color: "#F7B731", delay: 0.01 },
];

export function ConfettiBurst({ burstKey }: { burstKey: number }) {
  if (burstKey <= 0) return null;
  return (
    <div
      key={burstKey}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-1/2 flex items-center justify-center overflow-visible z-30"
    >
      {CONFETTI_PIECES.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, scale: [0.6, 1.15, 0.7], opacity: [1, 1, 0], rotate: p.rot }}
          transition={{ duration: 0.65, delay: p.delay, ease: "easeOut" }}
          className="absolute h-2 w-2 rounded-xs shadow-xs"
          style={{ backgroundColor: p.color }}
        />
      ))}
    </div>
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
        <div className="fixed inset-0 z-[60] flex flex-col justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative z-10 w-full max-w-lg mx-auto max-h-[84dvh] flex flex-col rounded-t-3xl bg-[#302E2B] border-t border-x border-white/[0.08] shadow-2xl overflow-hidden pb-[max(0.75rem,env(safe-area-inset-bottom))]"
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
                  aria-label="Close"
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
