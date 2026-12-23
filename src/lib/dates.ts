const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
const SHORT_MONTHS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];
const DAYS = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
];
const p2 = (n: number) => String(n).padStart(2, "0");

export const frLong = (d: Date) =>
  `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

export const frMedium = (d: Date) =>
  `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

export const frShort = (d: Date) => `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;

export const frTime = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;

export const frWeekday = (d: Date) => DAYS[d.getDay()];

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

export const isSameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

export const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, n: number) => {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
};

export const addMonths = (d: Date, n: number) => {
  const c = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return c;
};

/** Convention projet : date sans heure → AAAA-MM-JJT12:00:00Z */
export function toStamp(d: Date) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T12:00:00Z`;
}

export function todayStamp() {
  return toStamp(new Date());
}

/** Lit une valeur date/timestamptz sans décaler d'un jour. */
export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const noon = /^(\d{4})-(\d{2})-(\d{2})T12:00:00Z$/.exec(value);
  if (noon) return new Date(+noon[1], +noon[2] - 1, +noon[3]);
  const only = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (only) return new Date(+only[1], +only[2] - 1, +only[3]);
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function relative(value?: string | null, now = new Date()): string {
  const d = parseDate(value);
  if (!d) return "";
  const diff = d.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const min = Math.round(abs / 60000);
  const hr = Math.round(abs / 3600000);
  const day = Math.round(abs / 86400000);
  let base: string;
  if (min < 1) base = "à l'instant";
  else if (min < 60) base = `${min} min`;
  else if (hr < 24) base = `${hr} h`;
  else if (day < 31) base = `${day} j`;
  else base = frShort(d);
  if (min < 1) return base;
  return diff >= 0 ? `dans ${base}` : `il y a ${base}`;
}

export function isOverdue(value?: string | null, now = new Date()): boolean {
  const d = parseDate(value);
  if (!d) return false;
  return d.getTime() < startOfDay(now).getTime() && !isSameDay(d, now);
}

export function isToday(value?: string | null, now = new Date()): boolean {
  const d = parseDate(value);
  if (!d) return false;
  return isSameDay(d, now);
}

/** Grille mensuelle lundi→dimanche, 6 semaines. */
export function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function weekStart(d: Date): Date {
  const offset = (d.getDay() + 6) % 7;
  return addDays(startOfDay(d), -offset);
}

export function countdown(target: Date, now = new Date()) {
  const ms = Math.max(0, target.getTime() - now.getTime());
  return {
    total: ms,
    j: Math.floor(ms / 86400000),
    h: Math.floor(ms / 3600000) % 24,
    m: Math.floor(ms / 60000) % 60,
    s: Math.floor(ms / 1000) % 60,
  };
}

export function durationLabel(sec?: number | null) {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${p2(s)}`;
}

export function minutesLabel(min?: number | null) {
  if (!min && min !== 0) return "";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h} h ${p2(m)}` : `${m} min`;
}
