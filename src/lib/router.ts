import { useEffect, useState } from "react";

/* Routage par hash (GitHub Pages) : #/projets?nouveau=1 */

export interface Route {
  path: string;
  params: URLSearchParams;
}

export function parseHash(): Route {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const [pathPart, queryPart] = raw.split("?");
  return {
    path: pathPart.startsWith("/") ? pathPart : `/${pathPart}`,
    params: new URLSearchParams(queryPart ?? ""),
  };
}

export function navigate(path: string): void {
  if (window.location.hash === `#${path}`) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = path;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash());
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
