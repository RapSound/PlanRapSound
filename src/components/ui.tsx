import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, animate } from "framer-motion";
import { Check, ChevronDown, X, AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "../utils/cn";
import { hashColor, initials } from "../lib/format";
import { PRIORITY_COLORS, PRIORITY_LABELS, type Priority } from "../lib/types";

/* ================= Toasts ================= */

interface Toast {
  id: number;
  kind: "ok" | "err" | "info";
  message: string;
}

const ToastContext = createContext<{ push: (kind: Toast["kind"], message: string) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const push = (kind: Toast["kind"], message: string) => {
    const id = ++idRef.current;
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  };

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[120] flex flex-col items-center gap-2 pointer-events-none w-[92%] max-w-md">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className={cn(
                "pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-2xl border",
                t.kind === "ok" && "bg-[#0d1f1c] border-accent/40 text-ink",
                t.kind === "err" && "bg-[#241014] border-danger/40 text-ink",
                t.kind === "info" && "bg-surface2 border-line text-ink"
              )}
            >
              {t.kind === "ok" && <Check className="w-4 h-4 text-accent shrink-0" />}
              {t.kind === "err" && <AlertTriangle className="w-4 h-4 text-danger shrink-0" />}
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast hors ToastProvider");
  return {
    ok: (m: string) => ctx.push("ok", m),
    err: (m: string) => ctx.push("err", m),
    info: (m: string) => ctx.push("info", m),
  };
}

/* ================= Boutons ================= */

type BtnVariant = "primary" | "energy" | "ghost" | "subtle" | "danger" | "outline";
type BtnSize = "sm" | "md" | "lg";

type BtnProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd"
>;

export function Btn({
  variant = "primary", size = "md", className, children, ...rest
}: BtnProps & { variant?: BtnVariant; size?: BtnSize }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:pointer-events-none min-h-[44px]",
        size === "sm" && "px-3 py-2 text-[13px] min-h-[36px]",
        size === "md" && "px-4 py-2.5 text-sm",
        size === "lg" && "px-6 py-3.5 text-base",
        variant === "primary" && "bg-accent text-night hover:bg-[#3fe9df] shadow-[0_0_24px_rgba(25,224,213,0.25)]",
        variant === "energy" && "bg-energy text-night hover:bg-[#ff8f3d] shadow-[0_0_24px_rgba(255,122,26,0.25)]",
        variant === "ghost" && "text-ink2 hover:text-ink hover:bg-surface2",
        variant === "subtle" && "bg-surface2 text-ink hover:bg-surface3 border border-line",
        variant === "outline" && "border border-line2 text-ink hover:border-accent/60 hover:text-accent",
        variant === "danger" && "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
        className
      )}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function IconBtn({
  className, children, label, ...rest
}: BtnProps & { label: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center w-11 h-11 rounded-xl text-ink2 hover:text-ink hover:bg-surface2 transition-colors shrink-0",
        className
      )}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/* ================= Sheet / Modal ================= */

export function Sheet({
  open, onClose, title, children, wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-end lg:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className={cn(
              "relative w-full bg-surface border border-line rounded-t-3xl lg:rounded-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl",
              wide ? "lg:max-w-3xl" : "lg:max-w-lg"
            )}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-line shrink-0">
              <h2 className="font-display italic font-extrabold uppercase text-2xl tracking-wide text-ink">{title}</h2>
              <IconBtn label="Fermer" onClick={onClose}><X className="w-5 h-5" /></IconBtn>
            </div>
            <div className="overflow-y-auto overscroll-contain px-5 py-4 pb-safe">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ================= Pastilles & badges ================= */

export function Pill({ color, children, className }: { color?: string; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none border", className)}
      style={color ? { color, borderColor: `${color}55`, backgroundColor: `${color}14` } : undefined}
    >
      {children}
    </span>
  );
}

export function PriorityPill({ priority }: { priority: Priority | string }) {
  const p = (priority as Priority) || "normal";
  return <Pill color={PRIORITY_COLORS[p] ?? PRIORITY_COLORS.normal}>{PRIORITY_LABELS[p] ?? p}</Pill>;
}

export function StatusPill({ label, color }: { label: string; color?: string }) {
  return (
    <Pill color={color ?? "#94A0AD"}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color ?? "#94A0AD" }} />
      {label}
    </Pill>
  );
}

/* ================= Progression ================= */

export function ProgressRing({ value, size = 56, stroke = 5, color = "#19E0D5", children }: {
  value: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#262C34" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export function ProgressBar({ value, color = "#19E0D5", className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cn("h-1.5 rounded-full bg-line overflow-hidden", className)}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/* ================= Égaliseur signature ================= */

const EQ_HEIGHTS = [38, 72, 55, 90, 64, 100, 48, 80];

export function Equalizer({ size = 18, color = "#19E0D5", className }: { size?: number; color?: string; className?: string }) {
  return (
    <div className={cn("flex items-end gap-[3px]", className)} style={{ height: size }} aria-hidden>
      {EQ_HEIGHTS.map((h, i) => (
        <span
          key={i}
          className="eq-bar w-[3px] rounded-full"
          style={{ height: `${h}%`, background: i % 3 === 2 ? "#FF7A1A" : color, animationDelay: `${i * 0.09}s` }}
        />
      ))}
    </div>
  );
}

export function Waveform({ className, bars = 48, color = "#19E0D5" }: { className?: string; bars?: number; color?: string }) {
  const heights = Array.from({ length: bars }, (_, i) => {
    const wave = Math.sin(i * 0.55) * 0.5 + Math.sin(i * 0.21) * 0.3 + 0.55;
    return Math.max(8, Math.min(100, wave * 100));
  });
  return (
    <div className={cn("flex items-center gap-[3px] h-full", className)} aria-hidden>
      {heights.map((h, i) => (
        <span
          key={i}
          className="wave-bar flex-1 rounded-full min-w-[2px]"
          style={{ height: `${h}%`, background: i % 5 === 3 ? "#FF7A1A" : color, opacity: 0.25 + (h / 100) * 0.75, animationDelay: `${i * 0.06}s` }}
        />
      ))}
    </div>
  );
}

/* ================= Compteur animé ================= */

export function StatCounter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const controls = animate(display, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span>{display}{suffix}</span>;
}

/* ================= Avatar ================= */

export function Avatar({ name, size = 40, imageUrl }: { name: string; size?: number; imageUrl?: string | null }) {
  const color = hashColor(name);
  if (imageUrl) {
    return <img src={imageUrl} alt={name} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />;
  }
  return (
    <div
      className="rounded-full flex items-center justify-center font-display font-extrabold italic shrink-0"
      style={{ width: size, height: size, background: `${color}22`, color, border: `1px solid ${color}55`, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </div>
  );
}

/* ================= États vides & squelettes ================= */

export function EmptyState({
  title, description, action, icon,
}: {
  title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center justify-center text-center py-14 px-6"
    >
      <div className="relative w-24 h-24 mb-5">
        <svg viewBox="0 0 96 96" className="w-full h-full">
          <circle cx="48" cy="48" r="44" fill="#101317" stroke="#262C34" strokeWidth="1.5" />
          {[14, 24, 34, 44, 54, 64, 74, 84].map((x, i) => (
            <rect key={i} x={x} y={48 - [10, 20, 14, 28, 18, 24, 12, 16][i]} width="4" height={[20, 40, 28, 56, 36, 48, 24, 32][i]} rx="2" fill={i % 3 === 2 ? "#FF7A1A" : "#19E0D5"} opacity={0.85} />
          ))}
        </svg>
        {icon && <div className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-surface2 border border-line flex items-center justify-center text-accent">{icon}</div>}
      </div>
      <h3 className="font-display italic font-extrabold uppercase text-2xl text-ink mb-1.5">{title}</h3>
      {description && <p className="text-sm text-ink2 max-w-xs mb-5">{description}</p>}
      {action}
    </motion.div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} />;
}

export function LoadingBlock({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <Equalizer size={28} />
      <p className="text-sm text-ink2">{label}</p>
    </div>
  );
}

/* ================= Champs ================= */

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block mb-4">
      <span className="block text-[12px] font-semibold uppercase tracking-wider text-ink2 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink3 mt-1">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full bg-surface2 border border-line rounded-xl px-3.5 py-3 text-[15px] text-ink placeholder:text-ink3 focus:border-accent/60 focus:ring-2 focus:ring-accent/20 outline-none transition min-h-[48px]";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputCls, props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputCls, "min-h-[96px] resize-y", props.className)} />;
}

export function Select({
  value, onChange, options, placeholder = "Choisir…",
}: {
  value: string | null;
  onChange: (v: string) => void;
  options: { value: string; label: string; color?: string }[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(inputCls, "flex items-center justify-between gap-2 text-left cursor-pointer")}
      >
        <span className={cn("flex items-center gap-2 truncate", !selected && "text-ink3")}>
          {selected?.color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: selected.color }} />}
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-ink2 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute z-20 mt-1.5 w-full max-h-64 overflow-y-auto bg-surface2 border border-line rounded-xl shadow-2xl py-1"
            >
              {options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-left hover:bg-surface3 transition-colors min-h-[44px]",
                    o.value === value && "text-accent"
                  )}
                >
                  {o.color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: o.color }} />}
                  <span className="flex-1 truncate">{o.label}</span>
                  {o.value === value && <Check className="w-4 h-4 shrink-0" />}
                </button>
              ))}
              {options.length === 0 && <p className="px-3.5 py-3 text-sm text-ink3">Aucune option</p>}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="flex items-center gap-3 min-h-[44px]">
      <span className={cn("relative w-12 h-7 rounded-full transition-colors shrink-0", checked ? "bg-accent" : "bg-line2")}>
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className={cn("absolute top-1 w-5 h-5 rounded-full bg-white shadow", checked ? "right-1" : "left-1")}
        />
      </span>
      <span className="text-sm text-ink">{label}</span>
    </button>
  );
}

export function ColorSwatches({ value, onChange, colors }: { value: string; onChange: (c: string) => void; colors: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Couleur ${c}`}
          onClick={() => onChange(c)}
          className={cn("w-10 h-10 rounded-full border-2 transition-transform hover:scale-110", value === c ? "border-white scale-110" : "border-transparent")}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

/* ================= Confirmation intégrée ================= */

export function Confirm({
  open, title, message, confirmLabel = "Confirmer", danger = true, onConfirm, onCancel, loading,
}: {
  open: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean;
  onConfirm: () => void; onCancel: () => void; loading?: boolean;
}) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <div className="flex items-start gap-3 mb-6">
        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0", danger ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent")}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-ink2 leading-relaxed pt-2">{message}</p>
      </div>
      <div className="flex gap-3">
        <Btn variant="subtle" className="flex-1" onClick={onCancel} disabled={loading}>Annuler</Btn>
        <Btn variant={danger ? "danger" : "primary"} className="flex-1" onClick={onConfirm} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : confirmLabel}
        </Btn>
      </div>
    </Sheet>
  );
}

/* ================= Titre de section ================= */

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="font-display italic font-extrabold uppercase text-xl tracking-wide text-ink">{children}</h2>
      {action}
    </div>
  );
}

/* ================= Indicateur de sauvegarde ================= */

export function SaveState({ state }: { state: "idle" | "dirty" | "saving" | "saved" | "error" }) {
  const labels = {
    idle: "Enregistré",
    dirty: "Modifié",
    saving: "Envoi…",
    saved: "Enregistré",
    error: "Échec — réessayez",
  };
  const colors = {
    idle: "#94A0AD",
    dirty: "#FF7A1A",
    saving: "#19E0D5",
    saved: "#2ee6a8",
    error: "#FF4D5E",
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: colors[state] }}>
      {state === "saving" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span className="w-1.5 h-1.5 rounded-full" style={{ background: colors[state] }} />}
      {labels[state]}
    </span>
  );
}
