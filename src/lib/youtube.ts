export const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Analyse watch?v=, youtu.be, shorts, embed, live, /v/ ou un identifiant brut. */
export function parseVideoId(input: string): string | null {
  const s = (input || "").trim();
  if (!s) return null;
  if (YT_ID_RE.test(s)) return s;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./i, "").toLowerCase();
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    return YT_ID_RE.test(id) ? id : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    const v = u.searchParams.get("v");
    if (v && YT_ID_RE.test(v)) return v;
    const m = u.pathname.match(/\/(shorts|embed|live|v|e)\/([A-Za-z0-9_-]{11})/i);
    if (m) return m[2];
    const direct = u.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/);
    if (direct) return direct[1];
  }
  return null;
}

export interface ParsedBatch {
  ids: string[];
  invalid: string[];
  doublons: string[];
}

/** Analyse un texte contenant une ou plusieurs URLs (sauts de ligne, virgules, espaces). */
export function parseVideoBatch(text: string, existing: string[] = []): ParsedBatch {
  const tokens = (text || "")
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const ids: string[] = [];
  const invalid: string[] = [];
  const doublons: string[] = [];
  const seen = new Set(existing);
  for (const t of tokens) {
    const id = parseVideoId(t);
    if (!id) {
      invalid.push(t);
      continue;
    }
    if (seen.has(id) || ids.includes(id)) {
      doublons.push(id);
      continue;
    }
    seen.add(id);
    ids.push(id);
  }
  return { ids, invalid, doublons };
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const ytThumbMax = (id: string) => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
export const ytEmbed = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
export const ytWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export interface OEmbed {
  title: string;
  channel: string;
  thumbnail: string;
}

/** Titre + chaîne via oEmbed YouTube ; null si le navigateur refuse (CORS/réseau). */
export async function fetchOembed(id: string): Promise<OEmbed | null> {
  try {
    const url =
      "https://www.youtube.com/oembed?format=json&url=" +
      encodeURIComponent(ytWatch(id));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const j = await res.json();
    if (!j || typeof j.title !== "string") return null;
    return {
      title: j.title,
      channel: j.author_name || "",
      thumbnail: j.thumbnail_url || ytThumb(id),
    };
  } catch {
    return null;
  }
}
