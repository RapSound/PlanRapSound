import React, { createContext, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabaseClient";

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isRecovery: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  clearRecovery: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function friendlyAuthError(error: any): string {
  const msg = (error?.message ?? "").toLowerCase();
  if (msg.includes("signups not allowed") || msg.includes("signup") && msg.includes("disabled") || msg.includes("not allowed")) {
    return "Les inscriptions sont désactivées pour cet espace. Contactez l'administrateur ou connectez-vous avec un compte existant.";
  }
  if (msg.includes("invalid login credentials")) return "E-mail ou mot de passe incorrect.";
  if (msg.includes("email not confirmed")) return "Veuillez confirmer votre e-mail avant de vous connecter.";
  if (msg.includes("user already registered")) return "Un compte existe déjà avec cet e-mail. Connectez-vous.";
  if (msg.includes("password should be at least")) return "Le mot de passe est trop court (6 caractères minimum).";
  if (msg.includes("rate limit") || msg.includes("too many")) return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
  if (msg.includes("network") || msg.includes("failed to fetch")) return "Connexion réseau impossible. Vérifiez votre connexion.";
  return error?.message ?? "Une erreur est survenue.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRecovery, setIsRecovery] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      setLoading(false);
      if (event === "PASSWORD_RECOVERY") setIsRecovery(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(friendlyAuthError(error));
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) throw new Error(friendlyAuthError(error));
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  };

  const requestPasswordReset = async (email: string) => {
    const redirectTo = `${window.location.origin}${window.location.pathname}#/nouveau-mot-de-passe`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw new Error(friendlyAuthError(error));
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(friendlyAuthError(error));
    setIsRecovery(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user, session, loading, isRecovery,
        signIn, signUp, signOut, requestPasswordReset, updatePassword,
        clearRecovery: () => setIsRecovery(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return ctx;
}
