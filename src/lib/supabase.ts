import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://dznuysfbyaxubhdtnoiw.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_8tcl70w8mv-9TA6gxOYbmA_Gbt9V6wm";
export const BUCKET = "rapsound-assets";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: "rapsound-studio-auth",
  },
  global: { headers: { "x-application-name": "rapsound-studio" } },
});

/** Premier dossier du chemin de stockage = id de l'utilisateur (contrainte RLS). */
export function storagePath(userId: string, fileName: string) {
  const clean = fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `${userId}/${Date.now()}-${clean || "fichier"}`;
}
