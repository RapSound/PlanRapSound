import { useEffect, useState } from "react";

export type RouteKey =
  | "dashboard"
  | "projets"
  | "projet"
  | "taches"
  | "idees"
  | "carnet"
  | "note"
  | "calendrier"
  | "videos"
  | "morceaux"
  | "artistes"
  | "artiste"
  | "bibliotheque"
  | "recherche"
  | "corbeille"
  | "parametres"
  | "mot-de-passe"
  | "inconnu";

const PATTERNS: [RegExp, RouteKey][] = [
  [/^\/?$/, "dashboard"],
  [/^\/projets\/?$/, "projets"],
  [/^\/projets\/([^/]+)\/?$/, "projet"],
  [/^\/taches\/?$/, "taches"],
  [/^\/idees\/?$/, "idees"],
  [/^\/carnet\/?$/, "carnet"],
  [/^\/carnet\/([^/]+)\/?$/, "note"],
  [/^\/calendrier\/?$/, "calendrier"],
  [/^\/videos\/?$/, "videos"],
  [/^\/morceaux\/?$/, "morceaux"],
  [/^\/artistes\/?$/, "artistes"],
  [/^\/artistes\/([^/]+)\/?$/, "artiste"],
  [/^\/bibliotheque\/?$/, "bibliotheque"],
  [/^\/recherche\/?$/, "recherche"],
  [/^\/corbeille\/?$/, "corbeille"],
  [/^\/parametres\/?$/, "parametres"],
  [/^\/mot-de-passe\/?$/, "mot-de-passe"],
];

export interface Resolved {
  key: RouteKey;
  id?: string;
  query: Record<string, string>;
  path: string;
}

export function resolve(hash: string): Resolved {
  const raw = (hash || "").replace(/^#/, "");
  const [pathname, search = ""] = raw.split("?");
  const query: Record<string, string> = {};
  new URLSearchParams(search).forEach((v, k) => (query[k] = v));
  const clean = pathname || "/";
  for (const [re, key] of PATTERNS) {
    const m = re.exec(clean);
    if (m) return { key, id: m[1] ? decodeURIComponent(m[1]) : undefined, query, path: clean };
  }
  return { key: "inconnu", query, path: clean };
}

export function navigate(to: string) {
  const target = to.startsWith("#") ? to : `#${to}`;
  if (window.location.hash === target) return;
  window.location.hash = target;
}

export function useRoute(): Resolved {
  const [route, setRoute] = useState<Resolved>(() => resolve(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(resolve(window.location.hash));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      else window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
