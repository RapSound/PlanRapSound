import { supabase, ASSETS_BUCKET, MAX_FILE_BYTES } from "./supabase";
import { storagePath } from "../lib/format";

export interface UploadResult {
  ok: boolean;
  path?: string;
  error?: string;
}

/** Upload vers le bucket privé `rapsound-assets`, chemin préfixé par {userId}/. */
export async function uploadAsset(
  userId: string,
  file: File,
  onStage?: (stage: "idle" | "sending" | "done" | "error") => void,
): Promise<UploadResult> {
  if (file.size > MAX_FILE_BYTES) {
    onStage?.("error");
    return { ok: false, error: `« ${file.name} » dépasse la limite de 100 Mo.` };
  }
  const path = storagePath(userId, file.name);
  onStage?.("sending");
  try {
    const { error } = await supabase.storage.from(ASSETS_BUCKET).upload(path, file, {
      upsert: false,
      contentType: file.type || undefined,
    });
    if (error) {
      onStage?.("error");
      return { ok: false, error: error.message };
    }
    onStage?.("done");
    return { ok: true, path };
  } catch {
    onStage?.("error");
    return { ok: false, error: "Envoi impossible : Supabase injoignable." };
  }
}

/** URL signée (valide 1 h) pour afficher un fichier du bucket privé. */
export async function signedUrl(path: string, expiresIn = 3600): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage
      .from(ASSETS_BUCKET)
      .createSignedUrl(path, expiresIn);
    if (error || !data) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}
