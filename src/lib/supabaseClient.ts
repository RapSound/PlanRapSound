import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://dznuysfbyaxubhdtnoiw.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_8tcl70w8mv-9TA6gxOYbmA_Gbt9V6wm";
export const STORAGE_BUCKET = "rapsound-assets";

/** Client Supabase — clé publique uniquement, jamais de service_role. */
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
