import JSZip from "jszip";
import { fetchAll, ENTITY_TABLE, type Entity, type Row } from "../services/core";

export const EXPORT_KEYS = [
  "projects",
  "tasks",
  "ideas",
  "events",
  "resources",
  "songs",
  "artists",
  "notes",
] as const;

export type ExportKey = (typeof EXPORT_KEYS)[number];

const KEY_TABLE: Record<ExportKey, string> = {
  projects: "projects",
  tasks: "tasks",
  ideas: "ideas",
  events: "calendar_events",
  resources: "resources",
  songs: "songs",
  artists: "artists",
  notes: "notes",
};

export const KEY_LABEL: Record<ExportKey, string> = {
  projects: "Projets",
  tasks: "Tâches",
  ideas: "Idées",
  events: "Événements",
  resources: "Ressources",
  songs: "Morceaux",
  artists: "Artistes",
  notes: "Notes",
};

export async function buildExport(uid: string) {
  const data: Record<string, Row[]> = {};
  await Promise.all(
    EXPORT_KEYS.map(async (k) => {
      data[k] = await fetchAll<Row>(KEY_TABLE[k], { eq: { owner_id: uid } }).catch(() => []);
    }),
  );
  return {
    format: 1,
    app: "rapsound-studio",
    exported_at: new Date().toISOString(),
    data,
  };
}

export function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportJSON(uid: string) {
  const payload = await buildExport(uid);
  download(
    `rapsound-export-${new Date().toISOString().slice(0, 10)}.json`,
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
  );
  return payload;
}

export async function exportZIP(uid: string) {
  const zip = new JSZip();
  const payload = await buildExport(uid);
  zip.file("data.json", JSON.stringify(payload, null, 2));
  const manifest = {
    format: 1,
    app: "rapsound-studio",
    version: "1.0.0",
    generated_at: payload.exported_at,
    counts: Object.fromEntries(EXPORT_KEYS.map((k) => [k, payload.data[k].length])),
    tables: Object.fromEntries(EXPORT_KEYS.map((k) => [k, KEY_TABLE[k]])),
    note: "Les fichiers sont rangés sous leur chemin de stockage (userId/fichier).",
  };
  zip.file("manifest.json", JSON.stringify(manifest, null, 2));

  const files = payload.data.resources.filter((r) => r.storage_path);
  let ok = 0;
  let failed = 0;
  for (const r of files) {
    try {
      const { data } = await (
        await import("../lib/supabase")
      ).supabase.storage.from("rapsound-assets").download(r.storage_path);
      if (data) {
        zip.file(r.storage_path, data);
        ok++;
        continue;
      }
      failed++;
    } catch {
      failed++;
    }
  }
  if (failed)
    zip.file(
      "FICHIERS-ABSENTS.txt",
      `${failed} fichier(s) n'ont pas pu être téléchargés depuis le bucket.\n` +
        `Ils restent disponibles dans Supabase → Storage → rapsound-assets.\n\n` +
        files
          .filter((f) => f.storage_path)
          .map((f) => f.storage_path)
          .join("\n"),
    );
  const blob = await zip.generateAsync({ type: "blob" });
  download(`rapsound-studio-${new Date().toISOString().slice(0, 10)}.zip`, blob);
  return { ok, failed };
}

/* ------------------------------------------------------------- import */

export interface ImportRow extends Row {
  __legacy?: boolean;
  __project_title?: string;
  __artist_name?: string;
}

export interface ParsedImport {
  kind: "json" | "zip";
  format: number;
  data: Partial<Record<ExportKey, ImportRow[]>>;
  files: { path: string; blob: Blob }[];
  warnings: string[];
}

const LEGACY_MAP: Record<string, (row: Row, out: ImportRow) => void> = {
  projects: (r, out) => {
    out.title = r.title || r.name || "Projet sans nom";
    out.description = r.notes || r.description || null;
    out.status = r.status || null;
    out.priority = normalizePriority(r.priority);
    out.start_date = r.start ? stamp(r.start) : null;
    out.due_date = r.due ? stamp(r.due) : null;
    out.progress = typeof r.progress === "number" ? r.progress : 0;
    out.metadata = { artist: r.artist || null, subtasks: normalizeSubtasks(r.subtasks) };
    out.__project_title = r.project || undefined;
    out.cover_path = r.file || null;
    out.folder_path = r.folder || undefined;
  },
  tasks: (r, out) => {
    out.title = r.title || r.name || "Tâche sans titre";
    out.description = r.notes || r.description || null;
    out.status = normalizeTaskStatus(r.status);
    out.priority = normalizePriority(r.priority);
    out.due_at = r.due ? stamp(r.due) : null;
    out.metadata = { subtasks: normalizeSubtasks(r.subtasks) };
    out.__project_title = r.project || undefined;
    out.folder_path = r.folder || undefined;
  },
  ideas: (r, out) => {
    out.title = r.title || r.name || "Idée sans titre";
    out.content = { notes: r.notes || r.content || "", artist: r.artist || null, project: r.project || null };
    out.idea_type = normalizeIdeaType(r.type);
    out.status = r.status || "new";
    out.__project_title = r.project || undefined;
  },
  events: (r, out) => {
    out.title = r.title || r.name || "Événement";
    out.description = r.notes || r.description || null;
    out.starts_at = r.date || r.due || r.start || new Date().toISOString();
    out.event_type = normalizeEventType(r.type);
    out.__project_title = r.project || undefined;
  },
  resources: (r, out) => {
    out.title = r.title || r.name || "Ressource";
    out.description = r.notes || null;
    out.resource_type = normalizeResourceType(r.type);
    out.source_url = r.url || null;
    out.storage_path = r.file || null;
    out.__project_title = r.project || undefined;
    out.folder_path = r.folder || undefined;
    if (out.resource_type === "youtube" && r.url) {
      const id = /(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/.exec(r.url)?.[1];
      out.thumbnail_url = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
      out.metadata = { videoId: id || null, channel: "", project: r.project || null };
    }
  },
  songs: (r, out) => {
    out.title = r.title || r.name || "Morceau";
    out.album = r.album || null;
    out.release_year = r.year ? Number(r.year) || null : null;
    out.youtube_url = r.url || null;
    out.spotify_url = r.spotify || null;
    out.cover_path = r.file || null;
    out.notes = r.notes || null;
    out.__artist_name = r.artist || undefined;
    out.__project_title = r.project || undefined;
    out.metadata = { project: r.project || null };
  },
  artists: (r, out) => {
    out.name = r.name || r.title || "Artiste";
    out.biography = r.notes || r.biography || null;
    out.url = r.url || null;
  },
  notes: (r, out) => {
    out.title = r.title || r.name || null;
    out.content = { notes: r.notes || r.content || "", artist: r.artist || null, project: r.project || null };
    out.__project_title = r.project || undefined;
  },
};

function stamp(v: any) {
  if (!v) return null;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v}T12:00:00Z`;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}T12:00:00Z`;
}

function normalizePriority(p: any): string {
  const v = String(p || "").toLowerCase();
  if (["basse", "low"].includes(v)) return "low";
  if (["haute", "high"].includes(v)) return "high";
  if (["urgente", "urgent"].includes(v)) return "urgent";
  return "normal";
}
function normalizeTaskStatus(s: any): string {
  const v = String(s || "").toLowerCase();
  if (["terminé", "termine", "done", "completed", "fini"].includes(v)) return "terminé";
  if (["en cours", "in_progress", "doing", "encours"].includes(v)) return "en cours";
  return "à faire";
}
function normalizeIdeaType(t: any): string {
  const v = String(t || "").toLowerCase();
  const map: Record<string, string> = {
    vidéo: "video",
    video: "video",
    short: "short",
    "blind test": "blindtest",
    blindtest: "blindtest",
    karaoké: "karaoke",
    karaoke: "karaoke",
    série: "serie",
    serie: "serie",
    collaboration: "collab",
  };
  return map[v] || "libre";
}
function normalizeEventType(t: any): string {
  const v = String(t || "").toLowerCase();
  const map: Record<string, string> = {
    publication: "publication",
    préparation: "preparation",
    preparation: "preparation",
    montage: "montage",
    session: "session",
    échéance: "echeance",
    echeance: "echeance",
    rappel: "rappel",
    idée: "idee",
    idee: "idee",
  };
  return map[v] || "libre";
}
function normalizeResourceType(t: any): string {
  const v = String(t || "").toLowerCase();
  if (["youtube", "vidéo", "video"].includes(v)) return "youtube";
  if (["image", "photo"].includes(v)) return "image";
  if (["audio", "mp3"].includes(v)) return "audio";
  if (["pdf"].includes(v)) return "pdf";
  return v || "document";
}
function normalizeSubtasks(s: any): { title: string; done: boolean }[] {
  if (Array.isArray(s))
    return s
      .map((x: any) =>
        typeof x === "string" ? { title: x, done: false } : { title: x.title || "", done: !!x.done },
      )
      .filter((x: any) => x.title);
  if (typeof s === "string")
    return s
      .split(/\n|,/)
      .map((x) => x.trim())
      .filter(Boolean)
      .map((title) => ({ title, done: false }));
  return [];
}
export async function parseImportFile(file: File): Promise<ParsedImport> {
  const warnings: string[] = [];
  const name = file.name.toLowerCase();
  if (name.endsWith(".zip")) {
    const zip = await JSZip.loadAsync(file);
    const entry =
      zip.file("data.json") ||
      zip.file(/data\.json$/)[0] ||
      Object.values(zip.files).find((f) => f.name.endsWith(".json"));
    if (!entry) throw new Error("Ce ZIP ne contient pas de data.json.");
    const text = await entry.async("string");
    const parsed = parseJSON(text, warnings);
    const files: { path: string; blob: Blob }[] = [];
    const entries = Object.values(zip.files).filter((f) => !f.dir && f.name !== entry.name);
    for (const f of entries) {
      if (f.name.endsWith(".json") || f.name.endsWith(".txt")) continue;
      const blob = await f.async("blob");
      files.push({ path: f.name, blob });
    }
    return { ...parsed, kind: "zip", files, warnings: parsed.warnings.concat(warnings) };
  }
  const text = await file.text();
  const parsed = parseJSON(text, warnings);
  return { ...parsed, kind: "json", files: [], warnings: parsed.warnings.concat(warnings) };
}

function parseJSON(text: string, warnings: string[]): Omit<ParsedImport, "kind" | "files"> {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Fichier JSON illisible.");
  }
  const src = raw && raw.data ? raw.data : raw;
  const data: Partial<Record<ExportKey, ImportRow[]>> = {};
  let legacyCount = 0;
  let rowCount = 0;
  for (const key of EXPORT_KEYS) {
    const rows = src?.[key];
    if (!Array.isArray(rows)) continue;
    const mapped: ImportRow[] = [];
    for (const r of rows) {
      if (!r || typeof r !== "object") continue;
      rowCount++;
      const out: ImportRow = { ...r };
      if (r.id == null || r.created_at == null) {
        out.__legacy = true;
        legacyCount++;
        LEGACY_MAP[key](r, out);
      }
      if (out.owner_id) delete out.owner_id;
      if (out.workspace_id) delete out.workspace_id;
      mapped.push(out);
    }
    data[key] = mapped;
  }
  if (!rowCount) throw new Error("Aucune donnée reconnue dans ce fichier.");
  if (legacyCount)
    warnings.push(
      `${legacyCount} ligne(s) ancien format détectée(s) : conversion automatique (champs traduits, dossiers « A/B » recomposés, tags listés).`,
    );
  if (raw && raw.format && Number(raw.format) > 1)
    warnings.push("Ce fichier vient d'une version plus récente : certaines options sont ignorées.");
  return { format: Number(raw?.format || 1), data, warnings };
}

export interface ImportPlan {
  rows: { key: ExportKey; row: ImportRow; action: "insert" | "update" | "skip"; reason: string }[];
  counts: Record<string, { total: number; insert: number; update: number; skip: number }>;
  warnings: string[];
}

/** Compare l'import aux lignes existantes et propose un plan (fusionner / ignorer / remplacer). */
export async function planImport(
  parsed: ParsedImport,
  mode: "fusionner" | "ignorer" | "remplacer",
): Promise<ImportPlan> {
  const rows: ImportPlan["rows"] = [];
  const warnings = [...parsed.warnings];
  const counts: ImportPlan["counts"] = {};

  const existingByTable = new Map<string, Row[]>();
  for (const key of EXPORT_KEYS) {
    if (!parsed.data[key]?.length) continue;
    existingByTable.set(
      key,
      await fetchAll<Row>(KEY_TABLE[key], { eq: { owner_id: (await import("../services/core")).requireUid() } }).catch(
        () => [],
      ),
    );
  }

  for (const key of EXPORT_KEYS) {
    const list = parsed.data[key] ?? [];
    const existing = existingByTable.get(key) ?? [];
    const byId = new Map(existing.map((e) => [String(e.id), e]));
    const byTitle = new Map(
      existing.map((e) => [String(e.title || e.name || "").toLowerCase(), e]),
    );
    const stat = { total: list.length, insert: 0, update: 0, skip: 0 };
    for (const row of list) {
      const id = row.id ? String(row.id) : null;
      const title = String(row.title || row.name || "").toLowerCase();
      const dupId = id && byId.has(id);
      const dupTitle = title && byTitle.has(title);
      let action: "insert" | "update" | "skip" = "insert";
      let reason = "Nouvelle ligne";
      if (dupId) {
        if (mode === "ignorer") {
          action = "skip";
          reason = "Existe déjà (identique)";
        } else if (mode === "remplacer") {
          action = "update";
          reason = "Remplace la ligne existante";
        } else {
          action = "skip";
          reason = "Doublon ignoré (fusion)";
        }
      } else if (dupTitle && title) {
        if (mode === "ignorer" || mode === "fusionner") {
          action = "skip";
          reason = "Titre déjà présent";
        } else {
          action = "insert";
          reason = "Nouvelle variante (remplacement)";
        }
      } else if (mode === "ignorer" && dupTitle) {
        action = "skip";
        reason = "Doublon";
      }
      if (action === "insert") stat.insert++;
      else if (action === "update") stat.update++;
      else stat.skip++;
      rows.push({ key, row, action, reason });
    }
    counts[key] = stat;
  }
  return { rows, counts, warnings };
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export async function runImport(plan: ImportPlan): Promise<ImportResult> {
  const c = await import("../services/core");
  const d = await import("../services/domain");
  const uid = await c.requireUid();
  const ws = await d
    .loadContext(uid)
    .then((x) => x.workspace?.id)
    .catch(() => null);

  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const projectByTitle = new Map<string, string>();
  const artistByName = new Map<string, string>();

  // 1) projets puis artistes, pour résoudre les références par titre/nom
  const ordered: ExportKey[] = [
    "projects",
    "artists",
    ...EXPORT_KEYS.filter((k) => k !== "projects" && k !== "artists"),
  ];

  for (const key of ordered) {
    const items = plan.rows.filter((r) => r.key === key);
    const table = KEY_TABLE[key];
    for (const { row, action, reason } of items) {
      if (action === "skip") {
        result.skipped++;
        continue;
      }
      try {
        const body: Row = { ...row };
        delete body.__legacy;
        const projTitle = body.__project_title || body.project;
        const artistName = body.__artist_name || body.artist;
        delete body.__project_title;
        delete body.__artist_name;
        delete body.project;
        delete body.artist;
        delete body.folder_path;
        delete body.file;
        delete body.year;
        delete body.spotify;
        delete body.type;
        delete body.due;
        delete body.date;
        delete body.start;
        delete body.notes_raw;

        if (projTitle) {
          const pid = projectByTitle.get(String(projTitle).toLowerCase());
          if (pid) {
            if (key === "projects") body.folder_id = body.folder_id ?? null;
            else if (key === "tasks") body.project_id = pid;
            else if (key === "ideas") body.content = { ...(body.content || {}), project: pid };
            else if (key === "events") body.project_id = pid;
            else if (key === "resources" || key === "songs")
              body.metadata = { ...(body.metadata || {}), project: pid };
          }
        }
        if (artistName && key === "songs") {
          const aid = artistByName.get(String(artistName).toLowerCase());
          if (aid) body.artist_id = aid;
        }

        body.owner_id = uid;
        if (ws && !("profiles" === table)) body.workspace_id = ws;

        if (action === "insert") {
          if (body.id && (await exists(table, body.id))) {
            result.skipped++;
            continue;
          }
          const created = await c.insertRow(table, body);
          result.created++;
          if (key === "projects" && created?.id)
            projectByTitle.set(String(body.title || "").toLowerCase(), created.id);
          if (key === "artists" && created?.id)
            artistByName.set(String(body.name || "").toLowerCase(), created.id);
        } else {
          const prev = await fetchAll<Row>(table, { eq: { id: body.id }, limit: 1 });
          if (!prev[0]) {
            result.created++;
            await c.insertRow(table, body);
          } else {
            delete body.updated_at;
            await c.updateRow(table, String(body.id), body, prev[0].updated_at);
            result.updated++;
          }
        }
      } catch (e) {
        result.errors.push(`${KEY_LABEL[key]} — ${reason} : ${(e as Error).message}`);
      }
    }
  }
  return result;
}

async function exists(table: string, id: any) {
  const rows = await fetchAll<Row>(table, { select: "id", eq: { id }, limit: 1 }).catch(() => []);
  return rows.length > 0;
}

export function entityTable(entity: Entity) {
  return ENTITY_TABLE[entity];
}
