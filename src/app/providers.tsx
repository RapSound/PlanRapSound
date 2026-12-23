import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { setCachedUid, type Row } from "../services/core";
import { loadContext, signOut as doSignOut, type Ctx } from "../services/domain";

export type AppStatus = "loading" | "anon" | "ready" | "error";

export interface AppState {
  status: AppStatus;
  error?: string;
  uid: string;
  workspaceId: string;
  ctx: Ctx;
  profile: Row | null;
  workspace: Row | null;
  statuses: Row[];
  settings: Row | null;
  nav: Row[];
  dash: Row | null;
  refresh: () => Promise<void>;
  reloadStatuses: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp hors fournisseur");
  return v;
}

function useProvideApp(): AppState {
  const [status, setStatus] = useState<AppStatus>("loading");
  const [error, setError] = useState<string | undefined>();
  const [uid, setUid] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [profile, setProfile] = useState<Row | null>(null);
  const [workspace, setWorkspace] = useState<Row | null>(null);
  const [statuses, setStatuses] = useState<Row[]>([]);
  const [settings, setSettings] = useState<Row | null>(null);
  const [nav, setNav] = useState<Row[]>([]);
  const [dash, setDash] = useState<Row | null>(null);

  const load = useCallback(async (userId: string) => {
    try {
      const c = await loadContext(userId);
      if (!c.workspace) {
        // Le trigger crée le workspace : s'il manque, on attend un nouvel essai.
        setStatus("ready");
      }
      setProfile(c.profile);
      setWorkspace(c.workspace);
      setStatuses(c.statuses);
      setSettings(c.settings);
      setNav(c.nav);
      setDash(c.dash);
      setUid(userId);
      setWorkspaceId(c.workspace?.id ?? "");
      setCachedUid(userId);
      setError(undefined);
      setStatus("ready");
    } catch (e) {
      setError((e as Error).message || "Connexion à Supabase impossible.");
      setStatus("error");
    }
  }, []);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) {
      setUid("");
      setWorkspaceId("");
      setCachedUid(null);
      setStatus("anon");
      return;
    }
    await load(user.id);
  }, [load]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data, error: e } = await supabase.auth.getSession();
        if (!alive) return;
        if (e) throw e;
        const user = data.session?.user;
        if (!user) setStatus("anon");
        else await load(user.id);
      } catch (err) {
        if (!alive) return;
        setError((err as Error).message || "Impossible de vérifier la session.");
        setStatus("error");
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        setCachedUid(null);
        setUid("");
        setStatus("anon");
      } else if (event === "SIGNED_IN" && session?.user) {
        void load(session.user.id);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [load]);

  const reloadStatuses = useCallback(async () => {
    if (!uid) return;
    try {
      const c = await loadContext(uid);
      setStatuses(c.statuses);
      setNav(c.nav);
      setDash(c.dash);
      setSettings(c.settings);
    } catch {
      /* best-effort */
    }
  }, [uid]);

  const signOut = useCallback(async () => {
    await doSignOut();
    setCachedUid(null);
  }, []);

  return useMemo(
    () => ({
      status,
      error,
      uid,
      workspaceId,
      ctx: { uid, workspaceId },
      profile,
      workspace,
      statuses,
      settings,
      nav,
      dash,
      refresh,
      reloadStatuses,
      signOut,
    }),
    [status, error, uid, workspaceId, profile, workspace, statuses, settings, nav, dash, refresh, reloadStatuses, signOut],
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
      retryDelay: 800,
    },
    mutations: { retry: 0 },
  },
});

export function AppProviders({ children }: { children: ReactNode }) {
  const app = useProvideApp();
  return (
    <QueryClientProvider client={queryClient}>
      <Ctx.Provider value={app}>{children}</Ctx.Provider>
    </QueryClientProvider>
  );
}

export { queryClient };
