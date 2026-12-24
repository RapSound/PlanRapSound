import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { auth, type AuthResult } from "../services/auth";
import { pingSupabase } from "../services/supabase";
import { workspaceStore } from "../services/workspace";

export type AuthPhase = "loading" | "authenticated" | "guest" | "offline";

interface AuthContextValue {
  phase: AuthPhase;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  forgot: (email: string) => Promise<AuthResult>;
  confirmNewPassword: (password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  useOfflineWorkspace: () => void;
  localMode: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<AuthPhase>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [offlineAllowed, setOfflineAllowed] = useState(false);
  const [localMode, setLocalMode] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await workspaceStore.bootstrap();
      const s = await auth.getSession();
      if (cancelled) return;
      if (s) {
        setSession(s);
        workspaceStore.setSession(s.user.id);
        setPhase("authenticated");
      } else {
        const reachable = await pingSupabase();
        if (cancelled) return;
        setPhase(reachable ? "guest" : "offline");
      }
    })();
    const stop = auth.onAuthStateChange((s) => {
      setSession(s);
      if (s) {
        workspaceStore.setSession(s.user.id);
        setPhase("authenticated");
      } else if (!offlineAllowed) {
        setPhase((p) => (p === "offline" ? p : "guest"));
      }
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [offlineAllowed]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await auth.signIn(email, password);
    if (res.ok) {
      setSession(res.session ?? null);
      workspaceStore.setSession(res.session?.user.id ?? null);
      setPhase("authenticated");
    }
    return res;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => auth.signUp(email, password), []);
  const forgot = useCallback(async (email: string) => auth.resetPassword(email), []);

  const confirmNewPassword = useCallback(async (password: string) => {
    const res = await auth.updatePassword(password);
    if (res.ok) setPhase("authenticated");
    return res;
  }, []);

  const signOut = useCallback(async () => {
    await auth.signOut();
    setSession(null);
    workspaceStore.setSession(null);
    setLocalMode(false);
    setPhase("guest");
  }, []);

  const useOfflineWorkspace = useCallback(() => {
    setOfflineAllowed(true);
    setLocalMode(true);
    setPhase("guest");
    workspaceStore.setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      phase,
      session,
      localMode,
      signIn,
      signUp,
      forgot,
      confirmNewPassword,
      signOut,
      useOfflineWorkspace,
    }),
    [phase, session, localMode, signIn, signUp, forgot, confirmNewPassword, signOut, useOfflineWorkspace],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return ctx;
}
