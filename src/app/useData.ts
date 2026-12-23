import { useCallback } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useApp } from "./providers";
import { useToast } from "../components/ui";
import { errText, type Row } from "../services/core";
import type { Ctx } from "../services/domain";

/** Chargement paginé + cache TanStack, recâblé à l'utilisateur connecté. */
export function useRows<T = Row>(
  key: string,
  fn: (ctx: Ctx) => Promise<T[]>,
  opts: { enabled?: boolean } = {}): UseQueryResult<T[], Error> {
  const app = useApp();
  return useQuery<T[], Error>({
    queryKey: [key, app.uid],
    queryFn: () => fn(app.ctx),
    enabled: app.status === "ready" && !!app.uid && opts.enabled !== false,
  });
}

export function useOne<T>(key: string, fn: (ctx: Ctx) => Promise<T | null>): UseQueryResult<T | null, Error> {
  const app = useApp();
  return useQuery<T | null, Error>({
    queryKey: [key, app.uid],
    queryFn: () => fn(app.ctx),
    enabled: app.status === "ready" && !!app.uid,
  });
}

/**
 * Écriture validée : le toast « enregistré » n'apparaît qu'après retour
 * confirmé de Supabase. Sinon l'erreur est affichée telle quelle.
 */
export function useSave() {
  const toast = useToast();
  return useCallback(
    async (
      fn: () => Promise<unknown>,
      opts: { success?: string; errorTitle?: string } = {},
    ) => {
      try {
        const data = await fn();
        if (opts.success) toast({ title: opts.success, tone: "ok" });
        return { ok: true as const, data };
      } catch (e) {
        const conflict = !!(e as any)?.conflict;
        toast({
          title: opts.errorTitle || (conflict ? "Conflit de version" : "Échec de l'enregistrement"),
          msg: errText(e),
          tone: "error",
        });
        return { ok: false as const, error: e as Error };
      }
    },
    [toast],
  );
}

export function useErr() {
  const toast = useToast();
  return useCallback(
    (e: unknown, title = "Une erreur est survenue") => {
      toast({ title, msg: errText(e), tone: "error" });
    },
    [toast],
  );
}
