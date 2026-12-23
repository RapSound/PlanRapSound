import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useMotionValue, useSpring, animate } from "framer-motion";
import { cx } from "./ui";

/* ------------------------------------------------------- signature visuelle */

/** Égaliseur : la signature de RapSound (chargement, progression, sauvegarde). */
export function Waveform({
  bars = 24,
  level = 0.55,
  active = true,
  className,
  color = "#19E0D5",
  secondary = "#FF7A1A",
  height = 28,
}: {
  bars?: number;
  level?: number;
  active?: boolean;
  className?: string;
  color?: string;
  secondary?: string;
  height?: number;
}) {
  const seeds = useRef(
    Array.from({ length: bars }, (_, i) => 0.35 + Math.abs(Math.sin(i * 1.7)) * 0.65),
  ).current;
  return (
    <div
      className={cx("flex items-end gap-[3px]", className)}
      style={{ height }}
      role="presentation"
      aria-hidden
    >
      {seeds.map((s, i) => {
        const target = Math.max(0.08, Math.min(1, s * level * (active ? 1 : 0.35)));
        return (
          <motion.span
            key={i}
            className="flex-1 rounded-full"
            style={{
              background: i % 7 === 3 ? secondary : color,
              opacity: i % 7 === 3 ? 0.85 : 0.55,
              minWidth: 2,
            }}
            initial={{ height: "12%" }}
            animate={
              active
                ? { height: `${target * 100}%`, opacity: [0.45, 0.95, 0.45] }
                : { height: `${target * 100}%`, opacity: 0.35 }
            }
            transition={
              active
                ? {
                    height: { duration: 0.45, repeat: Infinity, repeatType: "mirror", delay: i * 0.045, ease: "easeInOut" },
                    opacity: { duration: 1.6, repeat: Infinity, delay: i * 0.08 },
                  }
                : { duration: 0.3 }
            }
          />
        );
      })}
    </div>
  );
}

/** Petit indicateur d'état de sauvegarde : vaguelette + texte. */
export function SaveState({
  state,
  className,
}: {
  state: "idle" | "dirty" | "saving" | "saved" | "error";
  className?: string;
}) {
  const map = {
    idle: { t: "Prêt", c: "#94A0AD", on: false },
    dirty: { t: "Modifié", c: "#FF7A1A", on: false },
    saving: { t: "Envoi…", c: "#19E0D5", on: true },
    saved: { t: "Enregistré", c: "#19E0D5", on: false },
    error: { t: "Échec", c: "#FF7A1A", on: false },
  }[state];
  return (
    <span className={cx("inline-flex items-center gap-2", className)} aria-live="polite">
      <motion.span
        key={state}
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 24 }}
        className="flex h-4 w-8 items-end gap-[2px]"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.i
            key={i}
            style={{ background: map.c, width: 3, borderRadius: 2 }}
            animate={
              map.on
                ? { height: [4, 14, 6, 12, 4] }
                : { height: state === "saved" ? [6, 12, 6] : state === "error" ? 4 : 6 }
            }
            transition={map.on ? { duration: 0.9, repeat: Infinity, delay: i * 0.08 } : { duration: 0.35 }}
          />
        ))}
      </motion.span>
      <span className="scre" style={{ color: map.c }}>
        {map.t}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------- unité de rack */

/**
 * Unité de rack : plaque + oreille gauche (barre de signal + numéro de canal
 * vertical) + vis d'angle. C'est le conteneur de base de tout l'app.
 */
export function RackUnit({
  index,
  label,
  title,
  accent = "#19E0D5",
  actions,
  children,
  className,
  bleed,
  dragHandle,
}: {
  index?: number;
  label?: string;
  title?: ReactNode;
  accent?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bleed?: boolean;
  dragHandle?: ReactNode;
}) {
  return (
    <section className={cx("rack relative overflow-hidden rounded-[6px]", className)}>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: accent, opacity: 0.9 }} />
      <span className="screwdot absolute top-2.5 left-2.5 h-1.5 w-1.5 rounded-full" />
      <span className="screwdot absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full" />
      <span className="screwdot absolute bottom-2.5 left-2.5 h-1.5 w-1.5 rounded-full" />
      <span className="screwdot absolute right-2.5 bottom-2.5 h-1.5 w-1.5 rounded-full" />
      {index != null && (
        <span
          className="scre absolute top-1/2 left-[11px] hidden -translate-y-1/2 -rotate-90 text-[10px] tracking-[0.3em] sm:block"
          style={{ color: accent, opacity: 0.65 }}
        >
          {String(index).padStart(2, "0")}
        </span>
      )}
      <div className={cx("py-4 pr-4 pl-5 sm:pl-7", bleed && "p-0 pl-5 sm:pl-7")}>
        {(label || title || actions) && (
          <header className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {label && (
                <p className="scre flex items-center gap-2">
                  {dragHandle}
                  {label}
                </p>
              )}
              {title && <h2 className="display mt-1 text-xl text-chalk sm:text-2xl">{title}</h2>}
            </div>
            {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
          </header>
        )}
        <div>{children}</div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ compteurs */

export function Counter({
  value,
  duration = 0.9,
  className,
  suffix,
}: {
  value: number;
  duration?: number;
  className?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, {
      duration,
      ease: [0.22, 0.61, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, inView, duration]);
  return (
    <span ref={ref} className={cx("tnum", className)}>
      {display}
      {suffix}
    </span>
  );
}

export function ProgressRing({
  value,
  size = 62,
  stroke = 5,
  color = "#19E0D5",
  label,
  sub,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: ReactNode;
  sub?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const target = Math.max(0, Math.min(100, value ?? 0));
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 90, damping: 20 });
  const [pct, setPct] = useState(0);
  useEffect(() => {
    mv.set(target);
  }, [target, mv]);
  useEffect(() => spring.on("change", (v) => setPct(v)), [spring]);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#262C34" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          style={{ strokeDashoffset: c - (pct / 100) * c }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-display text-base leading-none font-extrabold text-chalk">
          {label ?? `${Math.round(pct)}%`}
        </span>
        {sub && <span className="scre mt-0.5 text-[8px]">{sub}</span>}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------- logos */

export function EqMark({ size = 34, animate = true }: { size?: number; animate?: boolean }) {
  const bars = [0.45, 0.75, 1, 0.6, 0.85, 0.35];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="RapSound" role="img">
      {bars.map((b, i) => (
        <motion.rect
          key={i}
          x={4 + i * 7.4}
          width="5"
          rx="2.5"
          fill={i === 3 ? "#FF7A1A" : "#19E0D5"}
          initial={{ y: 24 - b * 16, height: b * 32 }}
          animate={animate ? { y: [24 - b * 16, 24 - b * 8, 24 - b * 16], height: [b * 32, b * 16, b * 32] } : {}}
          transition={{ duration: 1.4 + i * 0.12, repeat: Infinity, ease: "easeInOut", delay: i * 0.1 }}
        />
      ))}
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx("flex items-baseline gap-2", className)}>
      <span className="display text-[1.35em] tracking-[-0.02em] text-chalk">
        Rap<span className="text-signal">Sound</span>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------ squelettes */

export function RackSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rack rounded-[6px] p-5">
      <div className="mb-4 h-3 w-24 rounded bg-[#1c222a]" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-12 rounded-[4px] bg-[#15191f]" style={{ opacity: 1 - i * 0.18 }} />
        ))}
      </div>
    </div>
  );
}
