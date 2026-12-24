import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export interface AuthResult {
  ok: boolean;
  error?: string;
  needsConfirmation?: boolean;
  session?: Session | null;
}

/** Traduction des erreurs Supabase en français, sans jamais mentir sur l'état. */
export function frAuthError(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Un compte existe déjà avec cette adresse e-mail.";
  if (m.includes("invalid login credentials"))
    return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed"))
    return "Adresse e-mail non confirmée. Vérifie ta boîte de réception.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled"))
    return "L'inscription est désactivée sur ce projet. Connecte-toi avec un compte existant.";
  if (m.includes("password should be") || m.includes("password too short"))
    return "Le mot de passe doit contenir au moins 6 caractères.";
  if (m.includes("invalid email") || m.includes("malformed"))
    return "Adresse e-mail invalide.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Trop de tentatives. Réessaie dans quelques instants.";
  if (m.includes("same password"))
    return "Le nouveau mot de passe doit être différent de l'actuel.";
  if (m.includes("not found") || m.includes("user not found"))
    return "Aucun compte trouvé pour cette adresse e-mail.";
  if (m.includes("refresh token") || m.includes("session expired"))
    return "Session expirée. Connecte-toi à nouveau.";
  return message || "Une erreur est survenue. Réessaie.";
}

const wrap = async (fn: () => Promise<AuthResult>): Promise<AuthResult> => {
  try {
    return await fn();
  } catch (e) {
    return {
      ok: false,
      error:
        "Supabase est injoignable (réseau ou projet). Vérifie la connexion puis réessaie.",
      cause: e,
    } as AuthResult;
  }
};

export const auth = {
  async signUp(email: string, password: string): Promise<AuthResult> {
    return wrap(async () => {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return { ok: false, error: frAuthError(error.message) };
      // Pas de session = confirmation par e-mail exigée (inscription confirmable).
      if (!data.session)
        return {
          ok: true,
          needsConfirmation: true,
          error: "Compte créé. Confirme ton adresse e-mail pour te connecter.",
        };
      return { ok: true, session: data.session };
    });
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    return wrap(async () => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: frAuthError(error.message) };
      return { ok: true, session: data.session };
    });
  },

  async signOut(): Promise<AuthResult> {
    return wrap(async () => {
      const { error } = await supabase.auth.signOut();
      if (error) return { ok: false, error: frAuthError(error.message) };
      return { ok: true };
    });
  },

  async getSession(): Promise<Session | null> {
    try {
      const { data } = await supabase.auth.getSession();
      return data.session;
    } catch {
      return null;
    }
  },

  async getUser(): Promise<User | null> {
    try {
      const { data } = await supabase.auth.getUser();
      return data.user;
    } catch {
      return null;
    }
  },

  async resetPassword(email: string): Promise<AuthResult> {
    return wrap(async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}${window.location.pathname}#/reset`,
      });
      if (error) return { ok: false, error: frAuthError(error.message) };
      return {
        ok: true,
        error: "E-mail de réinitialisation envoyé, si un compte existe pour cette adresse.",
      };
    });
  },

  async updatePassword(password: string): Promise<AuthResult> {
    return wrap(async () => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return { ok: false, error: frAuthError(error.message) };
      return { ok: true, error: "Mot de passe mis à jour." };
    });
  },

  onAuthStateChange(cb: (session: Session | null) => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => cb(session));
    return () => data.subscription.unsubscribe();
  },
};
