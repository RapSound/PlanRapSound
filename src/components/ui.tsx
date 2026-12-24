import { clsx, type ClassValue } from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { twMerge } from "tailwind-merge";
import type { SaveState } from "../services/workspace";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/* ------------------------------- Boutons ------------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "quiet";

const variants: Record<Variant, string> = {
  primary:
    "bg-studio text-white hover:bg-studiohover active:bg-studiohover disabled:bg-[#f2b3c0]",
  secondary:
    "bg-surface text-ink border border-linestrong hover:bg-surface2 disabled:text-ink3",
  ghost: "text-ink2 hover:bg-surface2 hover:text-ink disabled:text-ink3",
  danger: "bg-white text-[#b91c1c] border border-[#f3b4b4] hover:bg-[#fef2f2] dark:bg-transparent",
  quiet: "bg-surface2 text-ink hover:bg-line",
};

const sizes = {
  sm: "h-9 px-3 text-[13px] gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-[15px] gap-2",
  icon: "h-11 w-11 justify-center",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes }) {
  return (
    <button
      {...rest}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-medium transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-70",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {children}
    </button>
  );
}

/* -------------------------------- Badges -------------------------------- */

type Tone = "neutral" | "red" | "teal" | "amber" | "blue" | "violet" | "slate" | "green";

const tones: Record<Tone, string> = {
  neutral: "bg-surface2 text-ink2 border-line",
  red: "bg-[#ffe6ec] text-[#c00024] border-[#ffc9d5] dark:bg-[#3a0a15] dark:text-[#ff8ba3] dark:border-[#5c1226]",
  teal: "bg-[#e6f5f3] text-[#0b7a70] border-[#bfe6e1] dark:bg-[#0c2b28] dark:text-[#5eead4] dark:border-[#134e4a]",
  amber: "bg-[#fdf1e0] text-[#a45c05] border-[#f6ddb8] dark:bg-[#33210a] dark:text-[#fbbf24] dark:border-[#4d320f]",
  blue: "bg-[#e6f4fd] text-[#0b6fa4] border-[#c4e6fa] dark:bg-[#0a2635] dark:text-[#7dd3fc] dark:border-[#124055]",
  violet:
    "bg-[#f0ebfe] text-[#6d3fd6] border-[#ddd0fb] dark:bg-[#1f1636] dark:text-[#c4b5fd] dark:border-[#312452]",
  slate: "bg-surface2 text-ink2 border-line",
  green: "bg-[#e7f6ee] text-[#0d7a4f] border-[#c6ebd9] dark:bg-[#0c2a1e] dark:text-[#6ee7b7] dark:border-[#14523a]",
};

export function Badge({
  tone = "neutral",
  className,
  children,
  dot,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
  dot?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-5",
        tones[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot }} />}
      {children}
    </span>
  );
}

/* -------------------------------- Panneaux -------------------------------- */

export function Panel({
  className,
  children,
  ...rest
}: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cn("rounded-xl border border-line bg-surface text-ink", className)}
    >
      {children}
    </div>
  );
}

export function ModuleHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
      <div className="min-w-0">
        {eyebrow && (
          <div className="smallcaps mb-1 text-[11px] text-ink3">{eyebrow}</div>
        )}
        <h1 className="display text-[31px] uppercase sm:text-[39px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[13px] leading-5 text-ink2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* -------------------------------- Champs -------------------------------- */

const fieldBase =
  "w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink3 transition-colors focus:border-linestrong focus:outline-none focus-visible:outline-2 focus-visible:outline-studio";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(fieldBase, "h-11", className)} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cn(fieldBase, "min-h-24 resize-y py-2 leading-6", className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn(fieldBase, "h-11 appearance-none pr-8", className)}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <label className="block" htmlFor={htmlFor}>
      <span className="smallcaps mb-1.5 block text-[11px] text-ink2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-ink3">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium text-ink">{label}</div>
        {description && <div className="mt-0.5 text-[12.5px] leading-5 text-ink2">{description}</div>}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-150",
          checked ? "border-studio bg-studio" : "border-linestrong bg-surface2",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-all duration-150",
            checked ? "left-[22px]" : "left-0.5",
          )}
          style={{ height: 18, width: 18 }}
        />
      </button>
    </div>
  );
}

/* -------------------------------- Onglets -------------------------------- */

export function Tabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { key: string; label: string; count?: number }[];
  value: string;
  onChange: (k: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto border-b border-line px-2 sm:px-4", className)} role="tablist">
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className={cn(
              "relative shrink-0 px-3 py-3 text-[13px] font-semibold transition-colors",
              active ? "text-ink" : "text-ink2 hover:text-ink",
            )}
          >
            {t.label}
            {typeof t.count === "number" && (
              <span className="ml-1.5 text-[11px] tabular-nums text-ink3">{t.count}</span>
            )}
            {active && (
              <motion.span
                layoutId="tab-underline"
                className="absolute inset-x-2 -bottom-px h-0.5 bg-studio"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------ Modale / sheet ------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className={cn(
              "relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-surface pb-safe sm:rounded-2xl",
              wide ? "sm:max-w-3xl" : "sm:max-w-lg",
            )}
          >
            <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
              <h2 className="text-[15px] font-semibold">{title}</h2>
              <button
                onClick={onClose}
                aria-label="Fermer"
                className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:bg-surface2"
              >
                <X size={18} />
              </button>
            </div>
            <div className="px-4 py-4">{children}</div>
            {footer && (
              <div className="sticky bottom-0 flex justify-end gap-2 border-t border-line bg-surface px-4 py-3">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------- États -------------------------------- */

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 text-ink3">
        {icon ?? (
          <svg width="96" height="72" viewBox="0 0 96 72" fill="none" aria-hidden="true">
            <rect x="6" y="12" width="84" height="54" rx="6" stroke="currentColor" strokeWidth="2" />
            <path d="M6 26h84" stroke="currentColor" strokeWidth="2" />
            <path d="M20 40h24M20 49h40" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="15" cy="19" r="2.5" fill="currentColor" />
            <path d="M64 44l10 6-10 6z" fill="#FF0033" />
          </svg>
        )}
      </div>
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13px] leading-5 text-ink2">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-md", className)} />;
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Skeleton className="h-4 w-4 rounded-full" />
          <div className="skeleton h-3.5 rounded-md" style={{ width: `${60 - i * 5}%` }} />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/* --------------------------- Statut d'enregistrement --------------------------- */

export function SaveChip({ save, message }: { save: SaveState; message: string }) {
  const map: Record<SaveState, { label: string; icon: ReactNode; cls: string }> = {
    idle: { label: "À jour", icon: <Check size={13} />, cls: "text-ink3" },
    saving: { label: "Envoi…", icon: <Loader2 size={13} className="animate-spin" />, cls: "text-ink2" },
    saved: { label: "Enregistré", icon: <Check size={13} />, cls: "text-teal" },
    local: { label: "Local", icon: <Check size={13} />, cls: "text-ink3" },
    error: { label: "Échec", icon: <AlertTriangle size={13} />, cls: "text-amber" },
  };
  const s = map[save];
  return (
    <span
      title={message}
      className={cn(
        "inline-flex max-w-[220px] items-center gap-1.5 truncate rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold",
        s.cls,
      )}
    >
      {s.icon}
      <span className="truncate">{save === "error" && message ? message : s.label}</span>
    </span>
  );
}

/* ------------------------------ Compteur KPI ------------------------------ */

export function useCountUp(target: number, duration = 700): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  const ref = useRef(0);
  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = ref.current;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(from + (target - from) * eased);
      setValue(v);
      ref.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);
  return value;
}

export function Kpi({
  label,
  value,
  suffix,
  tone = "ink",
  hint,
}: {
  label: string;
  value: number;
  suffix?: string;
  tone?: "ink" | "red" | "amber" | "teal";
  hint?: string;
}) {
  const n = useCountUp(value);
  const color =
    tone === "red" ? "text-studio" : tone === "amber" ? "text-amber" : tone === "teal" ? "text-teal" : "text-ink";
  return (
    <div className="min-w-0 px-4 py-3.5">
      <div className="smallcaps truncate text-[10.5px] text-ink3">{label}</div>
      <div className={cn("display mt-1 text-[39px] tabular-nums", color)}>
        {n}
        {suffix && <span className="ml-0.5 text-[20px]">{suffix}</span>}
      </div>
      {hint && <div className="mt-0.5 truncate text-[12px] text-ink2">{hint}</div>}
    </div>
  );
}

/* -------------------------------- Divers -------------------------------- */

export function ProgressBar({ value, tone }: { value: number; tone?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface2">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="h-full rounded-full"
        style={{ background: tone ?? (value >= 100 ? "#0D9488" : value < 30 ? "#FF0033" : "#0F0F0F") }}
      />
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
      <Input
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9"
        aria-label={placeholder}
      />
      {value && (
        <button
          onClick={() => onChange("")}
          aria-label="Effacer"
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink2 hover:bg-surface2"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export function Sparkline({ points }: { points: number[] }) {
  const max = Math.max(...points, 1);
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i / (points.length - 1)) * 100},${28 - (p / max) * 24}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full" aria-hidden="true">
      <path d={`${d} L100,30 L0,30 Z`} fill="rgba(255,0,51,0.08)" />
      <path d={d} fill="none" stroke="#FF0033" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function QuickHint({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink3">
      <Sparkles size={13} />
      {children}
    </span>
  );
}
