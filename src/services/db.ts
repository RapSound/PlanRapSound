import { supabase, STORAGE_BUCKET } from "../lib/supabaseClient";
import { cleanFileName } from "../lib/format";
import type {
  ActivityLog, Artist, CalendarEvent, ContentVersion, DashboardLayout, Folder, Idea,
  NavigationItem, Note, Project, ProjectStatus, Profile, Resource, Song, Tag, Task,
  TrashEntry, Workspace, WorkspaceSettings,
} from "../lib/types";

/* =====================================================================
   Couche d'accès aux données — SEUL endroit qui appelle Supabase.
   Règles : owner_id + workspace_id toujours envoyés à l'insertion,
   version sauvegardée avant chaque modification, anti-écrasement
   via updated_at, corbeille sans suppression de la ligne d'origine.
   ===================================================================== */

export class ConflictError extends Error {
  constructor() {
    super("Cette ligne a été modifiée ailleurs. Rechargez pour voir la version actuelle.");
    this.name = "ConflictError";
  }
}

export const ENTITY_TABLE: Record<string, string> = {
  projects: "projects",
  tasks: "tasks",
  ideas: "ideas",
  events: "calendar_events",
  resources: "resources",
  songs: "songs",
  artists: "artists",
  notes: "notes",
};

export const TABLE_ENTITY: Record<string, string> = {
  projects: "projects",
  tasks: "tasks",
  ideas: "ideas",
  calendar_events: "events",
  resources: "resources",
  songs: "songs",
  artists: "artists",
  notes: "notes",
};

/* ---------- Lecture paginée (au-delà de 1000 lignes) ---------- */
export async function fetchAll<T>(table: string, build?: (q: any) => any): Promise<T[]> {
  const pageSize = 1000;
  let from = 0;
  const results: T[] = [];
  for (;;) {
    let q = supabase.from(table).select("*").range(from, from + pageSize - 1);
    if (build) q = build(q);
    const { data, error } = await q;
    if (error) throw error;
    if (!data || data.length === 0) break;
    results.push(...(data as T[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return results;
}

/* ---------- Journal d'activité ---------- */
export async function logActivity(
  ownerId: string,
  action: string,
  summary: string,
  entityType?: string,
  entityId?: string,
  details?: Record<string, any>
): Promise<void> {
  try {
    await supabase.from("activity_log").insert({
      owner_id: ownerId,
      action,
      summary,
      entity_type: entityType ?? null,
      entity_id: entityId ?? null,
      details: details ?? null,
    });
  } catch {
    /* le journal ne doit jamais bloquer l'action */
  }
}

/* ---------- Versions (content_versions) ---------- */
export async function saveVersion(
  ownerId: string,
  entityType: string,
  entityId: string,
  snapshot: Record<string, any>
): Promise<void> {
  const { data } = await supabase
    .from("content_versions")
    .select("version_number")
    .eq("owner_id", ownerId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("version_number", { ascending: false })
    .limit(1);
  const next = (data && data[0]?.version_number ? data[0].version_number : 0) + 1;
  await supabase.from("content_versions").insert({
    owner_id: ownerId,
    entity_type: entityType,
    entity_id: entityId,
    version_number: next,
    snapshot,
  });
}

export async function listVersions(
  ownerId: string,
  entityType: string,
  entityId: string
): Promise<ContentVersion[]> {
  const { data, error } = await supabase
    .from("content_versions")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("version_number", { ascending: false })
    .limit(5);
  if (error) throw error;
  return data ?? [];
}

/* ---------- Mise à jour anti-écrasement ---------- */
export async function updateRow<T extends Record<string, any>>(
  table: string,
  id: string,
  changes: Partial<T>,
  expectedUpdatedAt?: string | null
): Promise<T> {
  const entityType = TABLE_ENTITY[table];
  const { data: current } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
  if (current && entityType) {
    await saveVersion(current.owner_id, entityType, id, current);
  }
  let q = supabase.from(table).update(changes as any).eq("id", id);
  if (expectedUpdatedAt) q = q.eq("updated_at", expectedUpdatedAt);
  const { data, error } = await q.select();
  if (error) throw error;
  if (!data || data.length === 0) throw new ConflictError();
  return data[0] as T;
}

/* ---------- Corbeille ---------- */
export async function moveToTrash(
  ownerId: string,
  entityType: string,
  row: Record<string, any>
): Promise<void> {
  const purge = new Date(Date.now() + 30 * 86400000).toISOString();
  const { error } = await supabase.from("trash").insert({
    owner_id: ownerId,
    entity_type: entityType,
    entity_id: row.id,
    snapshot: row,
    purge_after: purge,
  });
  if (error) throw error;
  await logActivity(ownerId, "trash", `« ${row.title ?? row.name ?? "Élément"} » déplacé dans la corbeille`, entityType, row.id);
}

export async function restoreFromTrash(trashId: string): Promise<void> {
  const { error } = await supabase.from("trash").delete().eq("id", trashId);
  if (error) throw error;
}

export async function purgeFromTrash(entry: TrashEntry): Promise<void> {
  const table = ENTITY_TABLE[entry.entity_type];
  if (table) {
    await supabase.from(table).delete().eq("id", entry.entity_id);
  }
  await supabase.from("trash").delete().eq("entity_type", entry.entity_type).eq("entity_id", entry.entity_id);
  await supabase.from("entity_tags").delete().eq("entity_type", entry.entity_type).eq("entity_id", entry.entity_id);
  await supabase.from("favorites").delete().eq("entity_type", entry.entity_type).eq("entity_id", entry.entity_id);
  await supabase.from("content_versions").delete().eq("entity_type", entry.entity_type).eq("entity_id", entry.entity_id);
  await logActivity(entry.owner_id, "purge", `Suppression définitive (${entry.entity_type})`, entry.entity_type, entry.entity_id);
}

/* ---------- Favoris ---------- */
export async function toggleFavorite(ownerId: string, entityType: string, entityId: string): Promise<boolean> {
  const { data: existing } = await supabase
    .from("favorites")
    .select("id")
    .eq("owner_id", ownerId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .maybeSingle();
  if (existing) {
    await supabase.from("favorites").delete().eq("id", existing.id);
    return false;
  }
  const { error } = await supabase.from("favorites").insert({ owner_id: ownerId, entity_type: entityType, entity_id: entityId });
  if (error) throw error;
  return true;
}

/* ---------- Tags ---------- */
export async function setEntityTags(ownerId: string, entityType: string, entityId: string, tagIds: string[]): Promise<void> {
  await supabase.from("entity_tags").delete().eq("owner_id", ownerId).eq("entity_type", entityType).eq("entity_id", entityId);
  if (tagIds.length > 0) {
    const rows = tagIds.map((tag_id) => ({ owner_id: ownerId, tag_id, entity_type: entityType, entity_id: entityId }));
    const { error } = await supabase.from("entity_tags").insert(rows);
    if (error) throw error;
  }
}

export async function getEntityTags(ownerId: string): Promise<Record<string, string[]>> {
  const rows = await fetchAll<{ tag_id: string; entity_type: string; entity_id: string }>("entity_tags", (q) =>
    q.eq("owner_id", ownerId)
  );
  const map: Record<string, string[]> = {};
  for (const r of rows) {
    const key = `${r.entity_type}:${r.entity_id}`;
    if (!map[key]) map[key] = [];
    map[key].push(r.tag_id);
  }
  return map;
}

/* ---------- Fichiers (bucket privé rapsound-assets) ---------- */
export async function uploadAsset(file: File, userId: string): Promise<string> {
  const path = `${userId}/${Date.now()}-${cleanFileName(file.name)}`;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: false });
  if (error) throw error;
  return path;
}

export async function signedUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function removeAsset(path: string | null | undefined): Promise<void> {
  if (!path) return;
  await supabase.storage.from(STORAGE_BUCKET).remove([path]);
}

export async function downloadAsset(path: string, filename: string): Promise<void> {
  const { data, error } = await supabase.storage.from(STORAGE_BUCKET).download(path);
  if (error) throw error;
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Profil / Workspace / Réglages ---------- */
export async function getProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  return data ?? null;
}

export async function upsertProfile(userId: string, changes: Partial<Profile>): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .upsert({ id: userId, ...changes, updated_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getWorkspace(userId: string): Promise<Workspace | null> {
  const { data } = await supabase
    .from("workspaces")
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1);
  return data && data[0] ? data[0] : null;
}

export async function createWorkspace(userId: string): Promise<Workspace> {
  const { data, error } = await supabase
    .from("workspaces")
    .insert({ owner_id: userId, name: "RapSound Studio" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getWorkspaceSettings(userId: string, workspaceId: string): Promise<WorkspaceSettings | null> {
  const { data } = await supabase
    .from("workspace_settings")
    .select("*")
    .eq("owner_id", userId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  return data ?? null;
}

export async function saveWorkspaceSettings(userId: string, workspaceId: string, settings: Record<string, any>): Promise<void> {
  const existing = await getWorkspaceSettings(userId, workspaceId);
  if (existing) {
    const { error } = await supabase
      .from("workspace_settings")
      .update({ settings, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("workspace_settings")
      .insert({ owner_id: userId, workspace_id: workspaceId, settings });
    if (error) throw error;
  }
}

/* ---------- Statuts de projet ---------- */
export const DEFAULT_STATUSES = [
  { label: "Idée", color: "#8b5cf6" },
  { label: "À préparer", color: "#0ea5e9" },
  { label: "En cours", color: "#f59e0b" },
  { label: "En pause", color: "#64748b" },
  { label: "Terminé", color: "#10b981" },
];

export async function getStatuses(userId: string, workspaceId: string): Promise<ProjectStatus[]> {
  let rows = await fetchAll<ProjectStatus>("project_statuses", (q) =>
    q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("position", { ascending: true })
  );
  if (rows.length === 0) {
    // Filet de sécurité : le trigger les crée normalement à l'inscription.
    const toInsert = DEFAULT_STATUSES.map((s, i) => ({
      owner_id: userId,
      workspace_id: workspaceId,
      label: s.label,
      color: s.color,
      position: i,
      is_default: i === 0,
    }));
    const { data, error } = await supabase.from("project_statuses").insert(toInsert).select();
    if (!error && data) rows = data;
  }
  return rows;
}

/* ---------- Navigation personnalisable ---------- */
export const DEFAULT_NAV: { module_key: string; label: string; icon: string; position: number }[] = [
  { module_key: "dashboard", label: "Tableau de bord", icon: "LayoutDashboard", position: 0 },
  { module_key: "calendrier", label: "Calendrier", icon: "CalendarDays", position: 1 },
  { module_key: "projets", label: "Projets", icon: "Clapperboard", position: 2 },
  { module_key: "idees", label: "Idées", icon: "Lightbulb", position: 3 },
  { module_key: "taches", label: "Tâches", icon: "CheckSquare", position: 4 },
  { module_key: "carnet", label: "Carnet", icon: "NotebookPen", position: 5 },
  { module_key: "videos", label: "Vidéos", icon: "Youtube", position: 6 },
  { module_key: "morceaux", label: "Morceaux", icon: "Music", position: 7 },
  { module_key: "artistes", label: "Artistes", icon: "Mic2", position: 8 },
  { module_key: "bibliotheque", label: "Bibliothèque", icon: "FolderOpen", position: 9 },
  { module_key: "recherche", label: "Recherche", icon: "Search", position: 10 },
  { module_key: "corbeille", label: "Corbeille", icon: "Trash2", position: 11 },
  { module_key: "parametres", label: "Paramètres", icon: "Settings", position: 12 },
];

export async function getNavigationItems(userId: string): Promise<NavigationItem[]> {
  let rows = await fetchAll<NavigationItem>("navigation_items", (q) =>
    q.eq("owner_id", userId).order("position", { ascending: true })
  );
  if (rows.length === 0) {
    const toInsert = DEFAULT_NAV.map((n) => ({
      owner_id: userId,
      label: n.label,
      module_key: n.module_key,
      icon: n.icon,
      position: n.position,
      is_visible: true,
    }));
    const { data, error } = await supabase.from("navigation_items").insert(toInsert).select();
    if (!error && data) rows = data;
  }
  return rows;
}

/* ---------- Disposition du tableau de bord ---------- */
export const DEFAULT_DASHBOARD_ORDER = ["favoris", "retard", "taches", "projets", "agenda", "idees", "videos", "activite"];

export async function getDashboardLayout(userId: string): Promise<DashboardLayout | null> {
  const { data } = await supabase.from("dashboard_layouts").select("*").eq("owner_id", userId).maybeSingle();
  return data ?? null;
}

export async function saveDashboardLayout(userId: string, layout: { order: string[]; hidden: string[] }): Promise<void> {
  const existing = await getDashboardLayout(userId);
  if (existing) {
    const { error } = await supabase.from("dashboard_layouts").update({ layout, updated_at: new Date().toISOString() }).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("dashboard_layouts").insert({ owner_id: userId, layout });
    if (error) throw error;
  }
}

/* ---------- Listes par domaine ---------- */
export const listProjects = (userId: string, workspaceId: string) =>
  fetchAll<Project>("projects", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("updated_at", { ascending: false }));

export const listTasks = (userId: string, workspaceId: string) =>
  fetchAll<Task>("tasks", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("position", { ascending: true }));

export const listIdeas = (userId: string, workspaceId: string) =>
  fetchAll<Idea>("ideas", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("updated_at", { ascending: false }));

export const listNotes = (userId: string, workspaceId: string) =>
  fetchAll<Note>("notes", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("updated_at", { ascending: false }));

export const listSongs = (userId: string, workspaceId: string) =>
  fetchAll<Song>("songs", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("title", { ascending: true }));

/** Artistes : catalogue commun (owner_id null, lecture seule) + artistes personnels. */
export const listArtists = (userId: string, workspaceId: string) =>
  fetchAll<Artist>("artists", (q) =>
    q.or(`owner_id.eq.${userId},and(owner_id.is.null,workspace_id.eq.${workspaceId})`).order("name", { ascending: true })
  );

export const listResources = (userId: string, workspaceId: string) =>
  fetchAll<Resource>("resources", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("created_at", { ascending: false }));

export const listEvents = (userId: string, workspaceId: string) =>
  fetchAll<CalendarEvent>("calendar_events", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("starts_at", { ascending: true }));

export const listTags = (userId: string, workspaceId: string) =>
  fetchAll<Tag>("tags", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("name", { ascending: true }));

export const listFolders = (userId: string, workspaceId: string) =>
  fetchAll<Folder>("folders", (q) => q.eq("owner_id", userId).eq("workspace_id", workspaceId).order("position", { ascending: true }));

export const listTrash = (userId: string) =>
  fetchAll<TrashEntry>("trash", (q) => q.eq("owner_id", userId).order("deleted_at", { ascending: false }));

export const listActivity = (userId: string, limit = 30) =>
  fetchAll<ActivityLog>("activity_log", (q) => q.eq("owner_id", userId).order("created_at", { ascending: false }).limit(limit));

export const listFavorites = (userId: string) =>
  fetchAll<{ entity_type: string; entity_id: string }>("favorites", (q) => q.eq("owner_id", userId));

/* ---------- Créations (owner_id + workspace_id systématiques) ---------- */
export async function insertRow<T extends Record<string, any>>(table: string, row: Record<string, any>): Promise<T> {
  const { data, error } = await supabase.from(table).insert(row as any).select().single();
  if (error) throw error;
  return data as T;
}

export async function deleteRow(table: string, id: string): Promise<void> {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
}
