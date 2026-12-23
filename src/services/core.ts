import { supabase, BUCKET, storagePath } from "../lib/supabase";

export type Row = Record<string, any>;
export type Entity =
  | "projects"
  | "tasks"
  | "ideas"
  | "events"
  | "resources"
  | "songs"
  | "artists"
  | "notes";

export const ENTITY_TABLE: Record<Entity, string> = {
  projects: "projects",
  tasks: "tasks",
  ideas: "ideas",
  events: "calendar_events",
  resources: "resources",
  songs: "songs",
  artists: "artists",
  notes: "notes",
};

export const ENTITY_LABEL: Record<Entity, string> = {
  projects: "Projet",
  tasks: "Tâche",
  ideas: "Idée",
  events: "Événement",
  resources: "Ressource",
  songs: "Morceau",
  artists: "Artiste",
  notes: "Note",
};

export const ENTITY_LABELS: Record<Entity, string> = {
  projects: "Projets",
  tasks: "Tâches",
  ideas: "Idées",
  events: "Événements",
  resources: "Ressources",
  songs: "Morceaux",
  artists: "Artistes",
  notes: "Notes",
};

export class ServiceError extends Error {
  code: string;
  conflict: boolean;
  constructor(message: string, code = "error", conflict = false) {
    super(message);
    this.code = code;
    this.conflict = conflict;
  }
}

function messageOf(err: any, fallback: string): string {
  if (!err) return fallback;
  const m = (err.message || err.error_description || err.error || "") + "";
  if (/row-level security/i.test(m)) return "Accès refusé par les règles de sécurité (RLS).";
  if (/duplicate key|unique constraint/i.test(m)) return "Cette valeur existe déjà.";
  if (/network|fetch|Failed to fetch|ENOTFOUND/i.test(m))
    return "Réseau indisponible — vérifie ta connexion.";
  if (/JWT|token|session/i.test(m)) return "Session expirée, reconnecte-toi.";
  return m && m !== "error" ? m : fallback;
}

export interface ListOpts {
  select?: string;
  eq?: Record<string, any>;
  in?: Record<string, any[]>;
  ilike?: Record<string, string>;
  order?: { column: string; asc?: boolean };
  limit?: number;
  from?: number;
}

/** Lecture paginée (pages de 1000) pour éviter les troncatures silencieuses. */
export async function fetchAll<T = Row>(table: string, opts: ListOpts = {}): Promise<T[]> {
  const select = opts.select ?? "*";
  const PAGE = 1000;
  const out: T[] = [];
  let from = opts.from ?? 0;
  const hardLimit = opts.limit ?? Infinity;
  for (;;) {
    let q = supabase.from(table).select(select);
    if (opts.eq) for (const [k, v] of Object.entries(opts.eq)) q = q.eq(k, v);
    if (opts.in) for (const [k, v] of Object.entries(opts.in)) q = q.in(k, v);
    if (opts.ilike)
      for (const [k, v] of Object.entries(opts.ilike)) q = q.ilike(k, v);
    if (opts.order) q = q.order(opts.order.column, { ascending: opts.order.asc ?? true });
    const size = Math.min(PAGE, hardLimit - out.length);
    if (size <= 0) break;
    q = q.range(from, from + size - 1);
    const { data, error } = await q;
    if (error) throw new ServiceError(messageOf(error, "Lecture impossible"), error.code);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < size) break;
    from += rows.length;
  }
  return out;
}

export async function insertRow<T = Row>(table: string, payload: Row): Promise<T> {
  const { data, error } = await supabase.from(table).insert(payload).select().single();
  if (error) throw new ServiceError(messageOf(error, "Enregistrement impossible"), error.code);
  return data as T;
}

export async function insertMany(table: string, payloads: Row[]): Promise<void> {
  if (!payloads.length) return;
  const { error } = await supabase.from(table).insert(payloads);
  if (error) throw new ServiceError(messageOf(error, "Enregistrement impossible"), error.code);
}

/**
 * Écriture avec protection anti-écrasement + sauvegarde de version.
 * `prevUpdatedAt` = valeur `updated_at` de la ligne affichée ; 0 ligne = conflit.
 */
export async function updateRow<T = Row>(
  table: string,
  id: string,
  patch: Row,
  prevUpdatedAt?: string | null,
  opts: { snapshot?: Row; entity?: Entity } = {},
): Promise<T> {
  if (opts.entity && opts.snapshot) {
    try {
      await saveVersion(opts.entity, id, opts.snapshot);
    } catch {
      /* la version est best-effort : elle ne bloque pas l'écriture */
    }
  }
  let q = supabase.from(table).update(patch).eq("id", id);
  if (prevUpdatedAt) q = q.eq("updated_at", prevUpdatedAt);
  const { data, error } = await q.select();
  if (error) throw new ServiceError(messageOf(error, "Mise à jour impossible"), error.code);
  const rows = (data ?? []) as T[];
  if (!rows.length) {
    throw new ServiceError(
      "Cette fiche a été modifiée ailleurs. Recharge et choisis quoi garder.",
      "conflict",
      true,
    );
  }
  if (opts.entity) {
    void logActivity(opts.entity, id, "update", patch.title || patch.name || "Mise à jour");
  }
  return rows[0];
}

export async function deleteRow(table: string, id: string): Promise<void> {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw new ServiceError(messageOf(error, "Suppression impossible"), error.code);
}

/* ---------------------------------------------------- versions / historique */

export async function saveVersion(entity: Entity, id: string, snapshot: Row) {
  const uid = await requireUid();
  const existing = await fetchAll<{ version_number: number }>("content_versions", {
    select: "version_number",
    eq: { owner_id: uid, entity_type: entity, entity_id: id },
    order: { column: "version_number", asc: false },
    limit: 1,
  });
  const next = (existing[0]?.version_number ?? 0) + 1;
  await insertRow("content_versions", {
    owner_id: uid,
    entity_type: entity,
    entity_id: id,
    version_number: next,
    snapshot: { ...snapshot, __table: ENTITY_TABLE[entity] },
  });
}

export async function listVersions(entity: Entity, id: string) {
  const uid = await requireUid();
  return fetchAll<Row>("content_versions", {
    eq: { owner_id: uid, entity_type: entity, entity_id: id },
    order: { column: "version_number", asc: false },
    limit: 5,
  });
}

/* --------------------------------------------------------------- corbeille */

export async function softDelete(entity: Entity, row: Row) {
  const uid = await requireUid();
  const now = new Date();
  const purge = new Date(now.getTime() + 30 * 86400000);
  await insertRow("trash", {
    owner_id: uid,
    entity_type: entity,
    entity_id: row.id,
    snapshot: row,
    deleted_at: now.toISOString(),
    purge_after: purge.toISOString(),
  });
  await logActivity(entity, row.id, "delete", `${row.title || row.name || ""}`.trim() || "Élément supprimé");
}

export async function restore(trashId: string) {
  const { error } = await supabase.from("trash").delete().eq("id", trashId);
  if (error) throw new ServiceError(messageOf(error, "Restauration impossible"), error.code);
}

export async function purgeEntity(entity: Entity, id: string) {
  const uid = await requireUid();
  const table = ENTITY_TABLE[entity];
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw new ServiceError(messageOf(error, "Suppression définitive impossible"), error.code);
  await supabase.from("trash").delete().eq("owner_id", uid).eq("entity_type", entity).eq("entity_id", id);
  await supabase.from("entity_tags").delete().eq("owner_id", uid).eq("entity_type", entity).eq("entity_id", id);
  await supabase.from("favorites").delete().eq("owner_id", uid).eq("entity_type", entity).eq("entity_id", id);
  await supabase.from("content_versions").delete().eq("owner_id", uid).eq("entity_type", entity).eq("entity_id", id);
}

/* ---------------------------------------------------------------- activité */

export async function logActivity(
  entity: Entity | string,
  id: string | null,
  action: string,
  summary: string,
  details?: Row,
) {
  try {
    const uid = await requireUid();
    await insertRow("activity_log", {
      owner_id: uid,
      entity_type: entity,
      entity_id: id,
      action,
      summary: (summary || "").slice(0, 240),
      details: details ?? null,
    });
  } catch {
    /* journalisation best-effort */
  }
}

/* -------------------------------------------------------------- favoris/tags */

export async function toggleFavorite(entity: Entity, id: string, on: boolean) {
  const uid = await requireUid();
  if (on) {
    const { error } = await supabase
      .from("favorites")
      .insert({ owner_id: uid, entity_type: entity, entity_id: id });
    if (error && !/duplicate|unique/i.test(error.message || ""))
      throw new ServiceError(messageOf(error, "Action impossible"), error.code);
  } else {
    await supabase
      .from("favorites")
      .delete()
      .eq("owner_id", uid)
      .eq("entity_type", entity)
      .eq("entity_id", id);
  }
}

export async function setEntityTags(entity: Entity, id: string, tagIds: string[]) {
  const uid = await requireUid();
  const { data: current } = await supabase
    .from("entity_tags")
    .select("id, tag_id")
    .eq("owner_id", uid)
    .eq("entity_type", entity)
    .eq("entity_id", id);
  const have = new Set((current ?? []).map((r: any) => r.tag_id));
  const add = tagIds.filter((t) => !have.has(t));
  const remove = [...have].filter((t) => !tagIds.includes(t));
  if (remove.length)
    await supabase
      .from("entity_tags")
      .delete()
      .eq("owner_id", uid)
      .eq("entity_type", entity)
      .eq("entity_id", id)
      .in("tag_id", remove);
  if (add.length)
    await supabase.from("entity_tags").insert(
      add.map((tag_id) => ({
        owner_id: uid,
        tag_id,
        entity_type: entity,
        entity_id: id,
      })),
    );
}

export async function tagsFor(entity: Entity, ids: string[]): Promise<Record<string, Row[]>> {
  if (!ids.length) return {};
  const uid = await requireUid();
  const rows = await fetchAll<Row>("entity_tags", {
    select: "entity_id, tag_id, tags(id, name, color)",
    eq: { owner_id: uid, entity_type: entity },
  });
  const wanted = new Set(ids);
  const out: Record<string, Row[]> = {};
  for (const r of rows) {
    if (!wanted.has(r.entity_id)) continue;
    (out[r.entity_id] ||= []).push((r.tags as any) || r);
  }
  return out;
}

/* --------------------------------------------------------------- stockage */

export async function signedUrl(path: string, expiresIn = 3600): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresIn);
  if (error) return null;
  return data?.signedUrl ?? null;
}

export async function uploadFile(
  userId: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const path = storagePath(userId, file.name);
  return new Promise((resolve, reject) => {
    supabase.storage
      .from(BUCKET)
      .upload(path, file, { upsert: false, cacheControl: "3600" })
      .then(({ error }) => {
        if (error)
          reject(
            new ServiceError(messageOf(error, "Upload impossible"), (error as any).code || "upload"),
          );
        else {
          onProgress?.(100);
          resolve(path);
        }
      })
      .catch((e) => reject(new ServiceError(messageOf(e, "Upload impossible"))));
    onProgress?.(5);
  });
}

export async function removeFile(path: string) {
  if (!path || /^https?:\/\//.test(path)) return;
  await supabase.storage.from(BUCKET).remove([path]);
}

let cachedUid: string | null = null;
export function setCachedUid(uid: string | null) {
  cachedUid = uid;
}
export async function requireUid(): Promise<string> {
  if (cachedUid) return cachedUid;
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new ServiceError("Session expirée, reconnecte-toi.", "auth");
  cachedUid = uid;
  return uid;
}

export function errText(e: unknown, fallback = "Une erreur est survenue.") {
  if (e instanceof ServiceError) return e.message;
  if (e instanceof Error) return e.message || fallback;
  return fallback;
}
