import type { Priority } from "./types";

export const uid = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Convention legacy : dates sans heure en timestamptz à midi UTC. */
export const noon = (isoDate: string): string => `${isoDate}T12:00:00Z`;

export const todayISO = (): string => new Date().toISOString().slice(0, 10);

export const nowISO = (): string => new Date().toISOString();

const dt = (v: string | null | undefined): Date | null => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const frDate = (v: string | null | undefined, opts?: Intl.DateTimeFormatOptions): string => {
  const d = dt(v);
  if (!d) return "—";
  return new Intl.DateTimeFormat("fr-FR", opts ?? { weekday: "long", day: "numeric", month: "long" }).format(d);
};

export const frShort = (v: string | null | undefined): string => {
  const d = dt(v);
  if (!d) return "—";
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(d);
};

export const frTime = (v: string | null | undefined): string => {
  const d = dt(v);
  if (!d) return "—";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(d);
};

export const frDateTime = (v: string | null | undefined): string =>
  v ? `${frShort(v)} · ${frTime(v)}` : "—";

export const relative = (v: string | null | undefined): string => {
  const d = dt(v);
  if (!d) return "—";
  const diff = d.getTime() - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });
  const min = 60_000;
  const hour = 60 * min;
  const day = 24 * hour;
  if (abs < hour) return rtf.format(Math.round(diff / min), "minute");
  if (abs < day) return rtf.format(Math.round(diff / hour), "hour");
  if (abs < 30 * day) return rtf.format(Math.round(diff / day), "day");
  return frShort(v);
};

export const isLate = (v: string | null | undefined): boolean => {
  const d = dt(v);
  if (!d) return false;
  d.setHours(23, 59, 59, 999);
  return d.getTime() < Date.now();
};

export interface Countdown {
  over: boolean;
  d: number;
  h: number;
  m: number;
  s: number;
}

export const countdown = (v: string | null | undefined): Countdown => {
  const target = dt(v)?.getTime() ?? 0;
  let diff = target - Date.now();
  const over = diff < 0;
  diff = Math.abs(diff);
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return { over, d, h, m, s };
};

export const pad2 = (n: number): string => String(n).padStart(2, "0");

export const priorityLabel = (p: Priority): string =>
  ({ low: "Basse", normal: "Normale", high: "Haute", urgent: "Urgente" })[p];

export const priorityColor = (p: Priority): string =>
  ({ low: "#64748B", normal: "#0EA5E9", high: "#D97706", urgent: "#FF0033" })[p];

export const formatBytes = (n: number | null | undefined): string => {
  if (!n && n !== 0) return "—";
  if (n < 1024) return `${n} o`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} Ko`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} Mo`;
  return `${(n / 1024 ** 3).toFixed(2)} Go`;
};

export const cleanFileName = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "fichier";

/** Chemin de stockage imposé : {userId}/{Date.now()}-{nomNettoyé} */
export const storagePath = (userId: string, fileName: string): string =>
  `${userId}/${Date.now()}-${cleanFileName(fileName)}`;

/* ------------------------------- YouTube ------------------------------- */

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** Extrait et valide un identifiant YouTube (11 caractères) depuis toutes les formes d'URL. */
export const extractYouTubeId = (input: string): string | null => {
  const raw = input.trim();
  if (!raw) return null;
  if (YT_ID.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  const allowed = ["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"];
  if (!allowed.includes(host)) return null;
  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return YT_ID.test(id) ? id : null;
  }
  const seg = url.pathname.split("/").filter(Boolean);
  if (url.searchParams.get("v")) {
    const id = url.searchParams.get("v")!;
    return YT_ID.test(id) ? id : null;
  }
  const kinds = ["shorts", "embed", "live", "v"];
  if (seg.length >= 2 && kinds.includes(seg[0]) && YT_ID.test(seg[1])) return seg[1];
  return null;
};

export const ytThumbnail = (id: string): string => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const ytEmbed = (id: string): string => `https://www.youtube-nocookie.com/embed/${id}`;
export const ytWatch = (id: string): string => `https://www.youtube.com/watch?v=${id}`;

export const slugify = (s: string): string =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
