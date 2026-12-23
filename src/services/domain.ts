import { supabase } from "../lib/supabase";
import {
  fetchAll,
  insertRow,
  updateRow,
  deleteRow,
  ServiceError,
  type Row,
  type Entity,
  type ListOpts,
} from "./core";

export interface Ctx {
  uid: string;
  workspaceId: string;
}

const WS_TABLES = new Set([
  "projects",
  "tasks",
  "ideas",
  "notes",
  "calendar_events",
  "resources",
  "songs",
  "artists",
  "tags",
  "entity_tags",
  "entity_links",
  "favorites",
  "folders",
  "project_statuses",
  "navigation_items",
]);

/** Insertion en respectant RLS : owner_id toujours, workspace_id dès que la table le porte. */
export async function insert(ctx: Ctx, table: string, payload: Row): Promise<Row> {
  const body: Row = { ...payload, owner_id: ctx.uid };
  if (WS_TABLES.has(table) && !("workspace_id" in body)) body.workspace_id = ctx.workspaceId;
  return insertRow(table, body);
}

export async function update(
  _ctx: Ctx,
  table: string,
  id: string,
  patch: Row,
  prevUpdatedAt?: string | null,
  entity?: Entity,
  snapshot?: Row,
): Promise<Row> {
  return updateRow(table, id, patch, prevUpdatedAt, { entity, snapshot });
}

export function list(table: string, opts: ListOpts = {}) {
  return fetchAll<Row>(table, opts);
}

/* ------------------------------------------------------------------ auth */

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    if (/signups? ?not allowed|disabled/i.test(error.message || ""))
      throw new ServiceError(
        "L'inscription est désactivée sur ce projet. Demande une invitation à l'administrateur.",
        "signup_disabled",
      );
    throw new ServiceError(error.message || "Inscription impossible", error.code);
  }
  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/invalid login credentials/i.test(error.message || ""))
      throw new ServiceError("E-mail ou mot de passe incorrect.", "bad_credentials");
    throw new ServiceError(error.message || "Connexion impossible", error.code);
  }
  return data;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function resetPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname + "#/mot-de-passe",
  });
  if (error) throw new ServiceError(error.message || "Envoi impossible", error.code);
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new ServiceError(error.message || "Mise à jour impossible", error.code);
}

/* ------------------------------------------------------- données système */

export async function loadContext(uid: string) {
  const [profile, workspaces, statuses, settings, nav, dash] = await Promise.all([
    fetchAll<Row>("profiles", { eq: { id: uid }, limit: 1 }),
    fetchAll<Row>("workspaces", { eq: { owner_id: uid }, order: { column: "created_at" } }),
    fetchAll<Row>("project_statuses", {
      eq: { owner_id: uid },
      order: { column: "position" },
    }).catch(() => [] as Row[]),
    fetchAll<Row>("workspace_settings", { eq: { owner_id: uid }, limit: 1 }).catch(
      () => [] as Row[],
    ),
    fetchAll<Row>("navigation_items", {
      eq: { owner_id: uid },
      order: { column: "position" },
    }).catch(() => [] as Row[]),
    fetchAll<Row>("dashboard_layouts", { eq: { owner_id: uid }, limit: 1 }).catch(
      () => [] as Row[],
    ),
  ]);
  return {
    profile: profile[0] ?? null,
    workspace: workspaces[0] ?? null,
    statuses,
    settings: settings[0] ?? null,
    nav,
    dash: dash[0] ?? null,
  };
}

export async function updateProfile(uid: string, patch: Row) {
  return updateRow("profiles", uid, patch, undefined);
}


export async function updateSettings(ctx: Ctx, patch: Row) {
  const existing = await fetchAll<Row>("workspace_settings", {
    eq: { owner_id: ctx.uid, workspace_id: ctx.workspaceId },
    limit: 1,
  });
  if (existing[0])
    return updateRow("workspace_settings", existing[0].id, patch, existing[0].updated_at);
  return insertRow("workspace_settings", {
    owner_id: ctx.uid,
    workspace_id: ctx.workspaceId,
    ...patch,
  });
}

export async function saveDashboard(ctx: Ctx, layout: Row) {
  const existing = await fetchAll<Row>("dashboard_layouts", {
    eq: { owner_id: ctx.uid },
    limit: 1,
  });
  if (existing[0])
    return updateRow("dashboard_layouts", existing[0].id, { layout }, existing[0].updated_at);
  return insertRow("dashboard_layouts", { owner_id: ctx.uid, layout });
}

export async function saveNavigation(ctx: Ctx, items: Row[]) {
  const existing = await fetchAll<Row>("navigation_items", { eq: { owner_id: ctx.uid } });
  const byKey = new Map(existing.filter((r) => r.module_key).map((r) => [r.module_key as string, r]));

  for (const item of items) {
    const found = byKey.get(item.module_key);
    if (!found) {
      // Le trigger ne crée pas navigation_items : on crée la ligne à la volée.
      await insertRow("navigation_items", {
        owner_id: ctx.uid,
        parent_id: null,
        label: item.label,
        module_key: item.module_key,
        icon: item.icon,
        position: item.position,
        is_visible: item.is_visible,
      }).catch(() => undefined);
      continue;
    }
    if (
      found.position !== item.position ||
      found.is_visible !== item.is_visible ||
      found.label !== item.label ||
      found.icon !== item.icon
    )
      await updateRow("navigation_items", found.id, {
        position: item.position,
        is_visible: item.is_visible,
        label: item.label,
        icon: item.icon,
        module_key: item.module_key,
        parent_id: found.parent_id ?? null,
      });
  }
  return true;
}

/* ------------------------------------------------------------- statuts */

export async function createStatus(ctx: Ctx, payload: Row) {
  return insert(ctx, "project_statuses", payload);
}
export async function deleteStatus(id: string) {
  return deleteRow("project_statuses", id);
}
export async function reorderStatuses(rows: Row[]) {
  for (const r of rows) await updateRow("project_statuses", r.id, { position: r.position });
}

/* ---------------------------------------------------------------- tags */

export async function loadTags(ctx: Ctx) {
  return fetchAll<Row>("tags", {
    eq: { owner_id: ctx.uid },
    order: { column: "name" },
  });
}
export async function createTag(ctx: Ctx, name: string, color: string) {
  return insert(ctx, "tags", { name: name.trim(), color });
}
export async function deleteTag(id: string) {
  await supabase.from("entity_tags").delete().eq("tag_id", id);
  return deleteRow("tags", id);
}

/* -------------------------------------------------------------- dossiers */

export async function loadFolders(ctx: Ctx) {
  return fetchAll<Row>("folders", {
    eq: { owner_id: ctx.uid },
    order: { column: "position" },
  });
}
export async function createFolder(ctx: Ctx, name: string, parent: string | null, moduleKey?: string) {
  return insert(ctx, "folders", { name, parent_id: parent, module_key: moduleKey ?? null });
}

/* ------------------------------------------------------------- projets */

export async function loadProjects(ctx: Ctx) {
  return fetchAll<Row>("projects", {
    eq: { owner_id: ctx.uid },
    order: { column: "updated_at", asc: false },
  });
}

export async function createProject(ctx: Ctx, payload: Row) {
  const body: Row = { ...payload };
  if (!body.status) {
    const statuses = await fetchAll<Row>("project_statuses", {
      eq: { owner_id: ctx.uid },
      order: { column: "position" },
    });
    const def = statuses.find((s) => s.is_default) ?? statuses[0];
    if (def) body.status = def.label;
  }
  if (body.progress == null) body.progress = 0;
  return insert(ctx, "projects", body);
}

/** Avancement automatique : terminé / total, arrondi, sinon valeur manuelle. */
export function autoProgress(tasks: Row[], manual: number | null): number {
  const done = tasks.filter((t) => t.status === "termine" || t.status === "done").length;
  if (tasks.length) return Math.round((done / tasks.length) * 100);
  return manual ?? 0;
}

/* -------------------------------------------------------------- tâches */

export async function loadTasks(ctx: Ctx) {
  return fetchAll<Row>("tasks", {
    eq: { owner_id: ctx.uid },
    order: { column: "position" },
  });
}

export async function createTask(ctx: Ctx, payload: Row) {
  return insert(ctx, "tasks", { status: "todo", priority: "normal", ...payload });
}

/* ------------------------------------------------- calendrier / événements */

export const EVENT_TYPES: Record<string, { label: string; color: string }> = {
  publication: { label: "Publication", color: "#19E0D5" },
  preparation: { label: "Préparation", color: "#0ea5e9" },
  montage: { label: "Montage", color: "#8b5cf6" },
  session: { label: "Session", color: "#FF7A1A" },
  echeance: { label: "Échéance", color: "#f59e0b" },
  rappel: { label: "Rappel", color: "#ec4899" },
  idee: { label: "Idée à reprendre", color: "#64748b" },
  libre: { label: "Libre", color: "#94A0AD" },
};

export function eventTypeOf(key?: string | null) {
  return EVENT_TYPES[key || "libre"] ?? EVENT_TYPES.libre;
}

export async function loadEvents(ctx: Ctx, opts: { from?: string; to?: string } = {}) {
  const eq: Record<string, any> = { owner_id: ctx.uid };
  return fetchAll<Row>("calendar_events", { eq, order: { column: "starts_at" } }).then((rows) =>
    rows.filter((r) => {
      const t = new Date(r.starts_at).getTime();
      if (opts.from && t < new Date(opts.from).getTime()) return false;
      if (opts.to && t > new Date(opts.to).getTime()) return false;
      return true;
    }),
  );
}

export async function createEvent(ctx: Ctx, payload: Row) {
  return insert(ctx, "calendar_events", { event_type: "libre", ...payload });
}

/* --------------------------------------------------------------- idées */

export const IDEA_TYPES: Record<string, { label: string; color: string; bg: string }> = {
  video: { label: "Vidéo", color: "#19E0D5", bg: "rgba(25,224,213,.10)" },
  short: { label: "Short", color: "#FF7A1A", bg: "rgba(255,122,26,.10)" },
  blindtest: { label: "Blind Test", color: "#8b5cf6", bg: "rgba(139,92,246,.12)" },
  karaoke: { label: "Karaoké", color: "#ec4899", bg: "rgba(236,72,153,.10)" },
  serie: { label: "Série", color: "#0ea5e9", bg: "rgba(14,165,233,.10)" },
  collab: { label: "Collaboration", color: "#f59e0b", bg: "rgba(245,158,11,.10)" },
  libre: { label: "Libre", color: "#94A0AD", bg: "rgba(148,160,173,.10)" },
};

export async function loadIdeas(ctx: Ctx) {
  return fetchAll<Row>("ideas", {
    eq: { owner_id: ctx.uid },
    order: { column: "updated_at", asc: false },
  });
}

export async function createIdea(ctx: Ctx, payload: Row) {
  return insert(ctx, "ideas", { idea_type: "libre", status: "new", ...payload });
}

/* --------------------------------------------------------------- notes */

export async function loadNotes(ctx: Ctx) {
  return fetchAll<Row>("notes", {
    eq: { owner_id: ctx.uid },
    order: { column: "updated_at", asc: false },
  });
}

export async function createNote(ctx: Ctx, payload: Row) {
  return insert(ctx, "notes", { content: { notes: "" }, ...payload });
}

/* ------------------------------------------- ressources / vidéos YouTube */

export async function loadResources(ctx: Ctx) {
  return fetchAll<Row>("resources", {
    eq: { owner_id: ctx.uid },
    order: { column: "updated_at", asc: false },
  });
}

export async function createVideo(
  ctx: Ctx,
  payload: {
    videoId: string;
    title: string;
    channel?: string;
    source_url: string;
    project?: string | null;
    notes?: string;
  },
): Promise<Row> {
  const body: Row = {
    title: payload.title,
    resource_type: "youtube",
    source_url: payload.source_url,
    thumbnail_url: `https://i.ytimg.com/vi/${payload.videoId}/hqdefault.jpg`,
    description: payload.channel || null,
    metadata: {
      videoId: payload.videoId,
      channel: payload.channel || "",
      project: payload.project || null,
    },
    folder_id: null,
  };
  if (payload.notes) body.notes = payload.notes;
  return insert(ctx, "resources", body);
}

/* ------------------------------------------------- morceaux / artistes */

export async function loadSongs(ctx: Ctx) {
  return fetchAll<Row>("songs", {
    eq: { owner_id: ctx.uid },
    order: { column: "updated_at", asc: false },
  });
}

export async function loadArtists(ctx: Ctx) {
  return fetchAll<Row>("artists", {
    eq: { owner_id: ctx.uid },
    order: { column: "name" },
  });
}

/** Tous les artistes : personnel + catalogue commun (owner_id null), sans doublon. */
export async function loadAllArtists(ctx: Ctx) {
  const [mine, common] = await Promise.all([
    loadArtists(ctx),
    loadCommonArtists().catch(() => [] as Row[]),
  ]);
  const map = new Map<string, Row>();
  for (const a of common) map.set(a.id, a);
  for (const a of mine) map.set(a.id, a);
  return [...map.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), "fr"));
}

/** Catalogue commun : owner_id null → lecture seule. */
export async function loadCommonArtists() {
  return fetchAll<Row>("artists", {
    select: "*",
    order: { column: "name" },
  }).then((rows) => rows.filter((r) => r.owner_id == null));
}

export async function createSong(ctx: Ctx, payload: Row) {
  return insert(ctx, "songs", { verification_status: "unverified", ...payload });
}

export async function createArtist(ctx: Ctx, payload: Row) {
  const name = String(payload.name || "").trim();
  const mine = await fetchAll<Row>("artists", { eq: { owner_id: ctx.uid, name } });
  const common = await fetchAll<Row>("artists", { eq: { name } }).catch(() => [] as Row[]);
  const dup = [...mine, ...common].find((a) => a.name?.toLowerCase() === name.toLowerCase());
  if (dup)
    throw new ServiceError(
      `Cet artiste existe déjà dans le catalogue${dup.owner_id ? "" : " commun"}.`,
      "duplicate",
    );
  return insert(ctx, "artists", payload);
}

/* ----------------------------------------------------------- recherche */

const esc = (s: string) => s.replace(/[%_,()]/g, " ").trim().slice(0, 60);

export interface SearchHit {
  entity: Entity;
  id: string;
  title: string;
  sub?: string;
  extra?: string;
}

export async function globalSearch(ctx: Ctx, qRaw: string): Promise<SearchHit[]> {
  const q = esc(qRaw);
  if (!q) return [];
  const pattern = `%${q}%`;
  const hits: SearchHit[] = [];
  const push = (entity: Entity, rows: Row[], titleOf: (r: Row) => string, subOf?: (r: Row) => string) => {
    for (const r of rows)
      hits.push({
        entity,
        id: r.id,
        title: titleOf(r) || "(sans titre)",
        sub: subOf?.(r),
        extra: r.status ?? r.resource_type ?? r.idea_type ?? undefined,
      });
  };

  const queries: [Entity, string, string[], (r: Row) => string, (r: Row) => string][] = [
    ["projects", "projects", ["title", "description"], (r) => r.title, (r) => r.status || ""],
    ["tasks", "tasks", ["title", "description"], (r) => r.title, (r) => r.status || ""],
    ["resources", "resources", ["title", "description"], (r) => r.title, (r) => r.resource_type || ""],
    ["songs", "songs", ["title", "album", "notes"], (r) => r.title, (r) => r.album || ""],
    ["artists", "artists", ["name", "biography", "notes"], (r) => r.name, () => ""],
    ["notes", "notes", ["title"], (r) => r.title, () => ""],
    ["ideas", "ideas", ["title"], (r) => r.title, (r) => r.idea_type || ""],
    ["events", "calendar_events", ["title", "description"], (r) => r.title, (r) => r.event_type || ""],
  ];

  await Promise.all(
    queries.map(async ([entity, table, cols, titleOf, subOf]) => {
      try {
        const or = cols.map((c) => `${c}.ilike.${pattern}`).join(",");
        const rows = await fetchAll<Row>(table, {
          eq: { owner_id: ctx.uid },
          order: { column: "updated_at", asc: false },
          limit: 400,
        });
        const low = q.toLowerCase();
        const filtered = rows.filter((r) =>
          cols.some((c) => String(r[c] ?? "").toLowerCase().includes(low)),
        );
        if (filtered.length) push(entity, filtered, titleOf, subOf);
        void or;
      } catch {
        /* module indisponible : ignoré silencieusement */
      }
    }),
  );

  // contenus riches (jsonb) + tags
  try {
    const [ideas, notes, tags, etags] = await Promise.all([
      fetchAll<Row>("ideas", { eq: { owner_id: ctx.uid }, limit: 400 }),
      fetchAll<Row>("notes", { eq: { owner_id: ctx.uid }, limit: 400 }),
      fetchAll<Row>("tags", { eq: { owner_id: ctx.uid } }),
      fetchAll<Row>("entity_tags", {
        select: "entity_type, entity_id, tag_id",
        eq: { owner_id: ctx.uid },
      }),
    ]);
    const low = q.toLowerCase();
    const contentHit = (r: Row) =>
      JSON.stringify(r.content ?? {}).toLowerCase().includes(low) ||
      String(r.description ?? "").toLowerCase().includes(low);
    for (const r of ideas.filter(contentHit))
      if (!hits.some((h) => h.entity === "ideas" && h.id === r.id))
        hits.push({ entity: "ideas", id: r.id, title: r.title || "(sans titre)", sub: r.idea_type });
    for (const r of notes.filter(contentHit))
      if (!hits.some((h) => h.entity === "notes" && h.id === r.id))
        hits.push({ entity: "notes", id: r.id, title: r.title || "(sans titre)" });

    const matchedTags = tags.filter((t) => String(t.name).toLowerCase().includes(low));
    for (const t of matchedTags) {
      for (const link of etags.filter((e) => e.tag_id === t.id)) {
        if (!hits.some((h) => h.entity === (link.entity_type as Entity) && h.id === link.entity_id))
          hits.push({
            entity: link.entity_type as Entity,
            id: link.entity_id,
            title: `Tag « ${t.name} »`,
            sub: "tag",
          });
      }
    }
  } catch {
    /* ignore */
  }
  return hits;
}
