import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Loader2, TriangleAlert, X, RotateCw } from "lucide-react";
import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cx = (...i: ClassValue[]) => twMerge(clsx(i));

export const SPRING = { type: "spring" as const, stiffness: 460, damping: 36, mass: 0.85 };
export const EASE: [number, number, number, number] = [0.22, 0.61, 0.36, 1];

export function useMedia(query: string, initial = false) {
  const [match, setMatch] = useState(initial);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

/* ------------------------------------------------------------------ boutons */

type Variant = "signal" | "outline" | "ghost" | "danger" | "plate";

const VARIANTS: Record<Variant, string> = {
  signal:
    "bg-signal text-void font-semibold hover:brightness-110 shadow-[0_8px_30px_-14px_#19e0d5]",
  outline:
    "border border-engrave bg-plate text-chalk hover:border-signal/50 hover:bg-[#1c222a] active:bg-[#11151a]",
  ghost: "text-screen hover:text-chalk hover:bg-plate/80",
  danger: "border border-clip/45 bg-clip/10 text-clip hover:bg-clip/20",
  plate: "bg-[#1b2027] border border-engrave text-chalk hover:border-screen/40",
};

const SIZES = {
  sm: "h-9 px-3 text-xs gap-1.5",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

export interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  block?: boolean;
}

export function Btn({
  variant = "outline",
  size = "md",
  loading,
  block,
  className,
  children,
  disabled,
  ...rest
}: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center rounded-[4px] font-medium transition-[background,border-color,color,transform,filter] duration-150 active:scale-[.975] disabled:pointer-events-none disabled:opacity-45",
        VARIANTS[variant],
        SIZES[size],
        block && "w-full",
        className,
      )}
    >
      {loading && <Loader2 size={15} className="animate-spin" />}
      {children}
    </button>
  );
}

export function IconBtn({
  className,
  label,
  active,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] border transition-colors duration-150 active:scale-95",
        active
          ? "border-signal/60 bg-signal/12 text-signal"
          : "border-engrave bg-plate/70 text-screen hover:text-chalk hover:border-screen/40",
        className,
      )}
    >
      {rest.children}
    </button>
  );
}

/* ------------------------------------------------------------------- champs */

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      {label && (
        <label className="scre pt-0.5" data-field-id={id}>
          {label}
        </label>
      )}
      <div className="[&>*]:w-full" data-field-id={id}>
        {children}
      </div>
      {error ? (
        <p className="flex items-center gap-1.5 text-xs text-clip">
          <TriangleAlert size={12} /> {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-screen/80">{hint}</p>
      ) : null}
    </div>
  );
}

const CONTROL =
  "w-full rounded-[4px] border border-engrave bg-[#0b0e12] px-3 text-sm text-chalk placeholder:text-[#5c6673] outline-none transition-[border-color,background] duration-150 focus:border-signal/70 focus:bg-[#0e1218]";

export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(CONTROL, "h-11", className)} />;
}

export function TextArea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea {...rest} className={cx(CONTROL, "min-h-[96px] resize-y py-2.5 leading-relaxed", className)} />
  );
}

export interface Opt {
  value: string;
  label: string;
  color?: string;
  hint?: string;
  disabled?: boolean;
}

/** Sélecteur maison : ouvre une feuille (mobile) / un panneau (desktop), jamais de select natif. */
export function Select({
  value,
  onChange,
  options,
  placeholder = "Choisir…",
  tone = "outline",
  className,
}: {
  value?: string | null;
  onChange: (v: string) => void;
  options: Opt[];
  placeholder?: string;
  tone?: Variant;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cx(
          "inline-flex h-11 w-full items-center justify-between gap-2 rounded-[4px] px-3 text-left text-sm transition-colors duration-150",
          VARIANTS[tone],
          !current && "text-screen",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {current?.color && (
            <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: current.color }} />
          )}
          <span className="truncate">{current?.label ?? placeholder}</span>
        </span>
        <ChevronDown size={15} className="shrink-0 opacity-60" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={placeholder} sheet>
        <ul className="max-h-[60vh] overflow-y-auto pb-2">
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                disabled={o.disabled}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className="flex min-h-[52px] w-full items-center gap-3 border-b border-engrave/60 px-1 text-left last:border-0 disabled:opacity-40"
              >
                {o.color && (
                  <i className="h-3 w-3 shrink-0 rounded-full" style={{ background: o.color }} />
                )}
                <span className="flex-1">
                  <span className="block text-sm text-chalk">{o.label}</span>
                  {o.hint && <span className="block text-xs text-screen">{o.hint}</span>}
                </span>
                {value === o.value && <Check size={17} className="text-signal" />}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ modales */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
  sheet,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  sheet?: boolean;
}) {
  const desktop = useMedia("(min-width: 640px)");
  const asSheet = sheet || !desktop;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
        <motion.div
          className="absolute inset-0 bg-black/72 backdrop-blur-[3px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        />
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={asSheet ? { y: "100%" } : { opacity: 0, y: 18, scale: 0.985 }}
          animate={asSheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
          exit={asSheet ? { y: "100%" } : { opacity: 0, y: 12, scale: 0.99 }}
          transition={SPRING}
          className={cx(
            "relative flex max-h-[92vh] w-full flex-col overflow-hidden border border-engrave bg-rack",
            asSheet ? "sheet-shadow rounded-t-2xl" : "shadow-[0_40px_90px_-30px_#000] rounded-lg",
            wide ? "sm:max-w-3xl" : "sm:max-w-lg",
          )}
        >
          <div className="grain-layer" aria-hidden />
          {title && (
            <header className="relative flex items-start justify-between gap-4 border-b border-engrave px-5 py-4">
              <div className="min-w-0">
                <h2 className="display truncate text-xl text-chalk">{title}</h2>
                {subtitle && <p className="mt-1 text-xs text-screen">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                aria-label="Fermer"
                className="-mr-1.5 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] text-screen hover:bg-plate hover:text-chalk"
              >
                <X size={17} />
              </button>
            </header>
          )}
          <div className="relative flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          {footer && (
            <footer className="relative flex items-center gap-2 border-t border-engrave bg-[#0c0f13] px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {footer}
            </footer>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body,
  );
}

/* ------------------------------------------------------------------ toasts */

interface ToastItem {
  id: number;
  title: string;
  msg?: string;
  tone?: "ok" | "error" | "info";
}
const ToastCtx = createContext<(t: Omit<ToastItem, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l, { ...t, id }]);
    setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), t.tone === "error" ? 6000 : 3400);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[80] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-4 sm:items-end">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
              transition={SPRING}
              className={cx(
                "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[6px] border bg-[#12161b]/95 px-4 py-3 backdrop-blur-md shadow-[0_20px_50px_-20px_#000]",
                t.tone === "error" ? "border-clip/50" : t.tone === "ok" ? "border-signal/45" : "border-engrave",
              )}
            >
              <span
                className={cx(
                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                  t.tone === "error" ? "bg-clip/15 text-clip" : "bg-signal/15 text-signal",
                )}
              >
                {t.tone === "error" ? <TriangleAlert size={12} /> : <Check size={12} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-chalk">{t.title}</span>
                {t.msg && <span className="mt-0.5 block text-xs leading-snug text-screen">{t.msg}</span>}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ------------------------------------------------------- états de contenu */

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cx("animate-pulse rounded-[4px] bg-[#171b21]", className)}
      style={{ animationDuration: "1.6s" }}
    />
  );
}

export function Loading({ label = "Chargement" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-screen">
      <Loader2 size={20} className="animate-spin text-signal" />
      <p className="scre">{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-clip/40 bg-clip/10 text-clip">
        <TriangleAlert size={20} />
      </span>
      <p className="text-sm leading-relaxed text-screen">{message}</p>
      {onRetry && (
        <Btn variant="outline" onClick={onRetry}>
          <RotateCw size={14} /> Réessayer
        </Btn>
      )}
    </div>
  );
}

export function Empty({
  art = "wave",
  title,
  action,
  children,
}: {
  art?: "wave" | "cassette" | "folder" | "bulb";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
      <EmptyArt kind={art} />
      <div className="max-w-sm">
        <h3 className="display text-2xl text-chalk">{title}</h3>
        {children && <p className="mt-2 text-sm leading-relaxed text-screen">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyArt({ kind }: { kind: "wave" | "cassette" | "folder" | "bulb" }) {
  const stroke = "#262C34";
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden>
      <rect x="1" y="1" width="130" height="94" rx="6" stroke={stroke} strokeDasharray="4 6" />
      {kind === "cassette" && (
        <>
          <rect x="24" y="26" width="84" height="46" rx="4" fill="#14181E" stroke={stroke} />
          <circle cx="50" cy="49" r="9" stroke="#19E0D5" strokeWidth="2" />
          <circle cx="82" cy="49" r="9" stroke="#19E0D5" strokeWidth="2" />
          <path d="M40 64h52" stroke={stroke} />
          <path d="M59 34h14" stroke="#FF7A1A" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === "folder" && (
        <>
          <path
            d="M28 34h26l6 8h44v34H28z"
            fill="#14181E"
            stroke={stroke}
            strokeLinejoin="round"
          />
          <path d="M46 66v-12M56 66v-20M66 66v-8M76 66v-16" stroke="#19E0D5" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {kind === "bulb" && (
        <>
          <path
            d="M66 22a18 18 0 0 0-10 33v7h20v-7a18 18 0 0 0-10-33Z"
            fill="#14181E"
            stroke={stroke}
          />
          <path d="M56 70h20M59 78h14" stroke={stroke} strokeLinecap="round" />
          <path d="M66 40v14" stroke="#FF7A1A" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {kind === "wave" && (
        <>
          {[16, 30, 44, 58, 72, 86, 100].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={52 - [10, 22, 34, 16, 30, 12, 20][i]}
              width="8"
              height={[10, 22, 34, 16, 30, 12, 20][i] * 2}
              rx="4"
              fill={i === 3 ? "#FF7A1A" : "#19E0D5"}
              opacity={i === 3 ? 0.9 : 0.35 + i * 0.06}
            />
          ))}
          <path d="M16 84h100" stroke={stroke} />
        </>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------- contrôles */

export function Seg<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
  className?: string;
}) {
  const uid = useId();
  return (
    <div
      role="tablist"
      className={cx(
        "no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-[5px] border border-engrave bg-[#0b0e12] p-1",
        className,
      )}
    >
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "relative flex h-9 shrink-0 items-center gap-1.5 rounded-[3px] px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150",
            value === o.value ? "text-void" : "text-screen hover:text-chalk",
          )}
        >
          {value === o.value && (
            <motion.span
              layoutId={`seg-${uid}`}
              className="absolute inset-0 rounded-[3px] bg-signal"
              transition={SPRING}
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            {o.icon}
            {o.label}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  color,
  children,
}: {
  active?: boolean;
  onClick?: () => void;
  color?: string;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-all duration-150 active:scale-95",
        active
          ? "border-signal/60 bg-signal/12 text-signal"
          : "border-engrave bg-plate/60 text-screen hover:text-chalk hover:border-screen/40",
      )}
    >
      {color && <i className="h-2 w-2 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  );
}

export function Badge({
  color,
  children,
  soft,
}: {
  color?: string;
  children: ReactNode;
  soft?: boolean;
}) {
  const c = color || "#94A0AD";
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 truncate rounded-[3px] border px-2 py-1 text-[11px] font-semibold tracking-[0.06em] uppercase"
      style={
        soft
          ? { color: c, borderColor: `${c}44`, background: `${c}18` }
          : { color: "#060708", background: c, borderColor: c }
      }
    >
      {children}
    </span>
  );
}

/** Confirmation intégrée : deux états, pas de window.confirm. */
export function ConfirmBtn({
  label,
  confirmLabel = "Confirmer",
  onConfirm,
  tone = "danger",
  size = "sm",
  className,
}: {
  label: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
  tone?: Variant;
  size?: "sm" | "md";
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  return (
    <Btn
      variant={armed ? "danger" : tone}
      size={size}
      loading={busy}
      className={className}
      onClick={async () => {
        if (!armed) {
          setArmed(true);
          timer.current = window.setTimeout(() => setArmed(false), 4000);
          return;
        }
        setBusy(true);
        try {
          await onConfirm();
        } finally {
          setBusy(false);
          setArmed(false);
        }
      }}
    >
      {armed ? confirmLabel : label}
    </Btn>
  );
}
