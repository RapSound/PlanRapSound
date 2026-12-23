import JSZip from "jszip";
import { supabase, STORAGE_BUCKET } from "./supabaseClient";
import * as db from "../services/db";
import { stripHtml } from "./format";

/* =====================================================================
   Export / Import — format v1 :
   data.json = { format: 1, data: { projects, tasks, ideas, events,
   resources, songs, artists, notes } }
   Champs anciens : name/title, notes, status, priority, due, date,
   type, project, artist, url, year, album, file, tags (virgules),
   folder ("A/B"), subtasks. Fichiers rangés sous leur chemin `file`.
   ===================================================================== */

export interface ExportData {
  format: 1;
  exportedAt: string;
  data: Record<string, any[]>;
}

function folderPath(folders: any[], folderId: string | null): string {
  if (!folderId) return "";
  const parts: string[] = [];
  let current = folders.find((f) => f.id === folderId);
  while (current) {
    parts.unshift(current.name);
    current = folders.find((f) => f.id === current.parent_id);
  }
  return parts.join("/");
}

export async function buildExportData(userId: string, workspaceId: string): Promise<ExportData> {
  const [projects, tasks, ideas, events, resources, songs, artists, notes, folders, tags, entityTags] = await Promise.all([
    db.listProjects(userId, workspaceId),
    db.listTasks(userId, workspaceId),
    db.listIdeas(userId, workspaceId),
    db.listEvents(userId, workspaceId),
    db.listResources(userId, workspaceId),
    db.listSongs(userId, workspaceId),
    db.listArtists(userId, workspaceId),
    db.listNotes(userId, workspaceId),
    db.listFolders(userId, workspaceId),
    db.listTags(userId, workspaceId),
    db.getEntityTags(userId),
  ]);

  const tagNames = (entityType: string, entityId: string) =>
    (entityTags[`${entityType}:${entityId}`] ?? [])
      .map((id) => tags.find((t) => t.id === id)?.name)
      .filter(Boolean)
      .join(",");

  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.title ?? "";
  const artistName = (id: string | null) => artists.find((a) => a.id === id)?.name ?? "";

  return {
    format: 1,
    exportedAt: new Date().toISOString(),
    data: {
      projects: projects.map((p) => ({
        name: p.title,
        notes: p.description ?? "",
        status: p.status ?? "",
        priority: p.priority,
        due: p.due_date ?? "",
        date: p.start_date ?? "",
        artist: artistName(p.metadata?.artist ?? null),
        tags: tagNames("projects", p.id),
        folder: folderPath(folders, p.folder_id),
        subtasks: p.metadata?.subtasks ?? [],
      })),
      tasks: tasks.map((t) => ({
        title: t.title,
        notes: t.description ?? "",
        status: t.status,
        priority: t.priority,
        due: t.due_at ?? "",
        project: projectName(t.project_id),
        tags: tagNames("tasks", t.id),
        subtasks: t.metadata?.subtasks ?? [],
      })),
      ideas: ideas.map((i) => ({
        title: i.title,
        notes: stripHtml(i.content?.notes ?? ""),
        type: i.idea_type ?? "libre",
        artist: artistName(i.content?.artist ?? null),
        project: projectName(i.content?.project ?? null),
        tags: tagNames("ideas", i.id),
      })),
      events: events.map((e) => ({
        title: e.title,
        notes: e.description ?? "",
        date: e.starts_at,
        type: e.event_type ?? "libre",
        project: projectName(e.project_id),
      })),
      resources: resources.map((r) => ({
        title: r.title,
        notes: r.description ?? "",
        type: r.resource_type ?? "",
        url: r.source_url ?? "",
        file: r.storage_path ?? "",
        project: projectName(r.metadata?.project ?? null),
        tags: tagNames("resources", r.id),
      })),
      songs: songs.map((s) => ({
        title: s.title,
        artist: artistName(s.artist_id),
        album: s.album ?? "",
        year: s.release_year ?? "",
        url: s.youtube_url ?? "",
        project: projectName(s.metadata?.project ?? null),
        tags: tagNames("songs", s.id),
      })),
      artists: artists.map((a) => ({
        name: a.name,
        notes: a.biography ?? "",
        url: a.metadata?.url ?? "",
      })),
      notes: notes.map((n) => ({
        title: n.title ?? "",
        notes: stripHtml(n.content?.notes ?? ""),
        artist: artistName(n.content?.artist ?? null),
        project: projectName(n.content?.project ?? null),
        tags: tagNames("notes", n.id),
      })),
    },
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportJson(userId: string, workspaceId: string): Promise<void> {
  const data = await buildExportData(userId, workspaceId);
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "rapsound-data.json");
}

export async function exportZip(userId: string, workspaceId: string): Promise<void> {
  const data = await buildExportData(userId, workspaceId);
  const zip = new JSZip();
  zip.file("data.json", JSON.stringify(data, null, 2));
  zip.file(
    "manifest.json",
    JSON.stringify(
      {
        app: "RapSound Studio",
        manifestVersion: 1,
        exportFormat: 1,
        exportedAt: data.exportedAt,
        counts: Object.fromEntries(Object.entries(data.data).map(([k, v]) => [k, v.length])),
      },
      null,
      2
    )
  );
  /* Fichiers rangés sous leur chemin `file` */
  const files = data.data.resources.filter((r: any) => r.file);
  for (const r of files) {
    try {
      const { data: blob, error } = await supabase.storage.from(STORAGE_BUCKET).download(r.file);
      if (!error && blob) zip.file(r.file, blob);
    } catch {
      /* fichier manquant : on continue sans lui */
    }
  }
  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, "rapsound-studio-export.zip");
}

/* ---------- Import ---------- */

export interface ImportPreview {
  counts: Record<string, number>;
  total: number;
}

export function previewImport(data: any): ImportPreview {
  const d = data?.data ?? {};
  const counts: Record<string, number> = {};
  let total = 0;
  for (const key of ["projects", "tasks", "ideas", "events", "resources", "songs", "artists", "notes"]) {
    const n = Array.isArray(d[key]) ? d[key].length : 0;
    counts[key] = n;
    total += n;
  }
  return { counts, total };
}

export async function parseImportFile(file: File): Promise<any> {
  if (file.name.endsWith(".zip")) {
    const zip = await JSZip.loadAsync(file);
    const dataFile = zip.file("data.json");
    if (!dataFile) throw new Error("Aucun data.json dans ce ZIP.");
    const text = await dataFile.async("string");
    return JSON.parse(text);
  }
  const text = await file.text();
  return JSON.parse(text);
}

export type ImportMode = "merge" | "replace";

export async function importData(
  userId: string,
  workspaceId: string,
  parsed: any,
  mode: ImportMode
): Promise<Record<string, number>> {
  const d = parsed?.data ?? {};
  const result: Record<string, number> = {
    projects: 0, tasks: 0, ideas: 0, events: 0, resources: 0, songs: 0, artists: 0, notes: 0,
  };

  if (mode === "replace") {
    /* Remplacement après confirmation : on supprime les lignes existantes du workspace */
    for (const table of ["projects", "tasks", "ideas", "calendar_events", "resources", "songs", "notes"]) {
      await supabase.from(table).delete().eq("owner_id", userId).eq("workspace_id", workspaceId);
    }
    /* Les artistes personnels sont conservés (catalogue commun intouchable) */
    await supabase.from("artists").delete().eq("owner_id", userId).eq("workspace_id", workspaceId);
  }

  /* --- Référentiels existants (pour fusion / résolution de noms) --- */
  const existingProjects = await db.listProjects(userId, workspaceId);
  const existingArtists = await db.listArtists(userId, workspaceId);
  const existingTags = await db.listTags(userId, workspaceId);
  const existingFolders = await db.listFolders(userId, workspaceId);

  const projectByName = new Map(existingProjects.map((p) => [p.title.toLowerCase(), p.id]));
  const artistByName = new Map(existingArtists.map((a) => [a.name.toLowerCase(), a.id]));
  const tagByName = new Map(existingTags.map((t) => [t.name.toLowerCase(), t.id]));
  const folderByPath = new Map(existingFolders.map((f) => [f.name.toLowerCase(), f.id]));

  const ensureTag = async (name: string): Promise<string | null> => {
    const key = name.trim().toLowerCase();
    if (!key) return null;
    if (tagByName.has(key)) return tagByName.get(key)!;
    const { data, error } = await supabase
      .from("tags")
      .insert({ owner_id: userId, workspace_id: workspaceId, name: name.trim() })
      .select()
      .single();
    if (error) return null;
    tagByName.set(key, data.id);
    return data.id;
  };

  const ensureFolder = async (path: string): Promise<string | null> => {
    const parts = path.split("/").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return null;
    let parentId: string | null = null;
    let currentId: string | null = null;
    for (const part of parts) {
      const key: string = `${parentId ?? "root"}:${part.toLowerCase()}`;
      if (folderByPath.has(key)) {
        currentId = folderByPath.get(key)!;
      } else {
        const res: any = await supabase
          .from("folders")
          .insert({ owner_id: userId, workspace_id: workspaceId, parent_id: parentId, name: part, module_key: "projects" })
          .select()
          .single();
        if (res.error) return currentId;
        currentId = res.data.id;
        folderByPath.set(key, res.data.id);
      }
      parentId = currentId;
    }
    return currentId;
  };

  const applyTags = async (entityType: string, entityId: string, tagsText: string) => {
    if (!tagsText) return;
    const ids: string[] = [];
    for (const name of tagsText.split(",")) {
      const id = await ensureTag(name);
      if (id) ids.push(id);
    }
    if (ids.length > 0) await db.setEntityTags(userId, entityType, entityId, ids);
  };

  const isDupe = (list: any[], title: string) =>
    mode === "merge" && list.some((x) => (x.title ?? x.name ?? "").toLowerCase() === title.toLowerCase());

  /* --- Artistes (avant les autres, pour résoudre les noms) --- */
  for (const a of d.artists ?? []) {
    const name = a.name ?? a.title;
    if (!name) continue;
    if (isDupe(existingArtists, name)) continue;
    const created = await db.insertRow("artists", {
      owner_id: userId,
      workspace_id: workspaceId,
      name,
      biography: a.notes ?? null,
      metadata: { url: a.url ?? null },
    });
    artistByName.set(name.toLowerCase(), created.id);
    result.artists++;
  }

  /* --- Projets --- */
  for (const p of d.projects ?? []) {
    const name = p.name ?? p.title;
    if (!name) continue;
    if (isDupe(existingProjects, name)) continue;
    const folderId = p.folder ? await ensureFolder(p.folder) : null;
    const created = await db.insertRow("projects", {
      owner_id: userId,
      workspace_id: workspaceId,
      title: name,
      description: p.notes ?? null,
      status: p.status ?? null,
      priority: ["low", "normal", "high", "urgent"].includes(p.priority) ? p.priority : "normal",
      due_date: p.due ?? null,
      start_date: p.date ?? null,
      folder_id: folderId,
      metadata: {
        artist: p.artist ? artistByName.get(String(p.artist).toLowerCase()) ?? null : null,
        subtasks: Array.isArray(p.subtasks) ? p.subtasks : [],
      },
    });
    projectByName.set(name.toLowerCase(), created.id);
    await applyTags("projects", created.id, p.tags ?? "");
    result.projects++;
  }

  /* --- Tâches --- */
  const existingTasks = await db.listTasks(userId, workspaceId);
  for (const t of d.tasks ?? []) {
    const title = t.title ?? t.name;
    if (!title) continue;
    if (isDupe(existingTasks, title)) continue;
    const created = await db.insertRow("tasks", {
      owner_id: userId,
      workspace_id: workspaceId,
      title,
      description: t.notes ?? null,
      status: ["todo", "doing", "done"].includes(t.status) ? t.status : "todo",
      priority: ["low", "normal", "high", "urgent"].includes(t.priority) ? t.priority : "normal",
      due_at: t.due ?? null,
      project_id: t.project ? projectByName.get(String(t.project).toLowerCase()) ?? null : null,
      metadata: { subtasks: Array.isArray(t.subtasks) ? t.subtasks : [] },
    });
    await applyTags("tasks", created.id, t.tags ?? "");
    result.tasks++;
  }

  /* --- Idées --- */
  const existingIdeas = await db.listIdeas(userId, workspaceId);
  for (const i of d.ideas ?? []) {
    const title = i.title ?? i.name;
    if (!title) continue;
    if (isDupe(existingIdeas, title)) continue;
    const created = await db.insertRow("ideas", {
      owner_id: userId,
      workspace_id: workspaceId,
      title,
      idea_type: i.type ?? "libre",
      content: {
        notes: i.notes ?? "",
        artist: i.artist ? artistByName.get(String(i.artist).toLowerCase()) ?? null : null,
        project: i.project ? projectByName.get(String(i.project).toLowerCase()) ?? null : null,
      },
    });
    await applyTags("ideas", created.id, i.tags ?? "");
    result.ideas++;
  }

  /* --- Événements --- */
  const existingEvents = await db.listEvents(userId, workspaceId);
  for (const e of d.events ?? []) {
    const title = e.title ?? e.name;
    if (!title) continue;
    if (isDupe(existingEvents, title)) continue;
    const starts = e.date ?? e.due;
    if (!starts) continue;
    const created = await db.insertRow("calendar_events", {
      owner_id: userId,
      workspace_id: workspaceId,
      title,
      description: e.notes ?? null,
      event_type: e.type ?? "libre",
      starts_at: starts,
      project_id: e.project ? projectByName.get(String(e.project).toLowerCase()) ?? null : null,
    });
    void created;
    result.events++;
  }

  /* --- Ressources --- */
  const existingResources = await db.listResources(userId, workspaceId);
  for (const r of d.resources ?? []) {
    const title = r.title ?? r.name;
    if (!title) continue;
    if (isDupe(existingResources, title)) continue;
    const created = await db.insertRow("resources", {
      owner_id: userId,
      workspace_id: workspaceId,
      title,
      description: r.notes ?? null,
      resource_type: r.type ?? null,
      source_url: r.url ?? null,
      storage_path: r.file ?? null,
      metadata: { project: r.project ? projectByName.get(String(r.project).toLowerCase()) ?? null : null },
    });
    await applyTags("resources", created.id, r.tags ?? "");
    result.resources++;
  }

  /* --- Morceaux --- */
  const existingSongs = await db.listSongs(userId, workspaceId);
  for (const s of d.songs ?? []) {
    const title = s.title ?? s.name;
    if (!title) continue;
    if (isDupe(existingSongs, title)) continue;
    const created = await db.insertRow("songs", {
      owner_id: userId,
      workspace_id: workspaceId,
      title,
      artist_id: s.artist ? artistByName.get(String(s.artist).toLowerCase()) ?? null : null,
      album: s.album ?? null,
      release_year: s.year ? Number(s.year) : null,
      youtube_url: s.url ?? null,
      metadata: { project: s.project ? projectByName.get(String(s.project).toLowerCase()) ?? null : null },
    });
    await applyTags("songs", created.id, s.tags ?? "");
    result.songs++;
  }

  /* --- Notes --- */
  const existingNotes = await db.listNotes(userId, workspaceId);
  for (const n of d.notes ?? []) {
    const title = n.title ?? "Note importée";
    if (isDupe(existingNotes, title)) continue;
    const created = await db.insertRow("notes", {
      owner_id: userId,
      workspace_id: workspaceId,
      title,
      content: {
        notes: n.notes ?? "",
        artist: n.artist ? artistByName.get(String(n.artist).toLowerCase()) ?? null : null,
        project: n.project ? projectByName.get(String(n.project).toLowerCase()) ?? null : null,
      },
    });
    await applyTags("notes", created.id, n.tags ?? "");
    result.notes++;
  }

  await db.logActivity(userId, "import", `Import ${mode === "replace" ? "(remplacement)" : "(fusion)"} : ${Object.values(result).reduce((a, b) => a + b, 0)} élément(s)`);
  return result;
}
