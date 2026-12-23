/* Analyse des URL YouTube et accès aux métadonnées publiques. */

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function isValidVideoId(id: string): boolean {
  return VIDEO_ID_RE.test(id);
}

/**
 * Extrait l'identifiant de 11 caractères depuis :
 * watch?v=, youtu.be/, shorts/, embed/, live/, music.youtube.com, v/
 */
export function parseYouTubeUrl(raw: string): { id: string } | null {
  if (!raw) return null;
  const input = raw.trim();
  if (!input) return null;

  // Identifiant brut collé seul
  if (VIDEO_ID_RE.test(input)) return { id: input };

  let url: URL;
  try {
    url = new URL(input.startsWith("http") ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  let id: string | null = null;

  if (host === "youtu.be" && parts.length >= 1) {
    id = parts[0];
  } else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    if (parts[0] === "watch") {
      id = url.searchParams.get("v");
    } else if (["shorts", "embed", "live", "v"].includes(parts[0]) && parts[1]) {
      id = parts[1];
    }
  }

  if (id && isValidVideoId(id)) return { id };
  return null;
}

export function thumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function embedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
}

export function watchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export interface OEmbedResult {
  title: string;
  author_name: string;
  thumbnail_url?: string;
}

/**
 * Récupère titre + chaîne via oEmbed YouTube.
 * Retourne null si le navigateur bloque (CORS) — l'appelant proposera la saisie manuelle.
 */
export async function fetchOEmbed(id: string): Promise<OEmbedResult | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl(id))}&format=json`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data.title !== "string") return null;
    return { title: data.title, author_name: data.author_name ?? "", thumbnail_url: data.thumbnail_url };
  } catch {
    return null;
  }
}
