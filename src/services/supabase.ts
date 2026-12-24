import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Configuration publique — aucune clé service_role dans le dépôt. */
export const SUPABASE_URL = "https://dznuysfbyaxubhdtnoiw.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_8tcl70w8mv-9TA6gxOYbmA_Gbt9V6wm";
export const SUPABASE_PROJECT_REF = "dznuysfbyaxubhdtnoiw";
export const SUPABASE_REGION = "Irlande (eu-west-1)";
export const ASSETS_BUCKET = "rapsound-assets";
export const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 Mo

export const supabase: SupabaseClient = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: "rapsound.auth",
    },
  },
);

/** Vérifie réellement la réachibilité de l'API (jamais de faux « connecté »). */
export async function pingSupabase(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}
