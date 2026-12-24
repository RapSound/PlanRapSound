/** Traduction entre le modèle de l'application et les colonnes réelles de Supabase. */
type Row = Record<string, unknown>;

export const REMOTE_NAME: Record<string, string> = { events: "calendar_events" };

const META = "id owner_id workspace_id created_at updated_at ";
const COLUMNS: Record<string, string> = {
  project_statuses: "id owner_id workspace_id label color position is_default",
  folders: META + "parent_id name module_key position",
  projects: META + "folder_id title description cover_path status priority progress start_date due_date completed_at archived_at metadata",
  tasks: META + "project_id parent_task_id title description status priority due_at completed_at position metadata",
  ideas: META + "folder_id title content idea_type status is_favorite archived_at converted_project_id",
  notes: META + "folder_id title content is_favorite archived_at",
  artists: META + "name image_path biography notes verification_status metadata",
  songs: META + "artist_id title album release_year duration_seconds youtube_url spotify_url cover_path notes verification_status metadata",
  resources: META + "folder_id title description resource_type source_url storage_path mime_type size_bytes thumbnail_url metadata",
  events: META + "project_id task_id title description event_type starts_at ends_at all_day color",
  tags: "id owner_id workspace_id name color created_at",
  entity_tags: "id owner_id tag_id entity_type entity_id created_at",
  entity_links: "id owner_id source_type source_id target_type target_id relation_type created_at",
  favorites: "id owner_id entity_type entity_id created_at",
  trash: "id owner_id entity_type entity_id snapshot deleted_at",
  content_versions: "id owner_id entity_type entity_id version_number snapshot created_at",
  activity_log: "id owner_id entity_type entity_id action summary details created_at",
  dashboard_layouts: "owner_id layout updated_at",
  navigation_items: "id owner_id label module_key position is_visible created_at updated_at",
};
const DATES = ["start_date", "due_date", "due_at", "completed_at", "archived_at", "starts_at", "ends_at"];

export function toRemote(table: string, row: Row, owner: string, workspace: string): Row {
  const src: Row = { ...row, owner_id: owner, workspace_id: workspace };
  if (table === "trash") src.snapshot = row.payload ?? {};
  if (table === "content_versions") {
    src.version_number = Math.floor(Date.parse(String(row.created_at)) / 1000);
    src.snapshot = { ...(row.snapshot as Row), _label: row.label };
  }
  if (table === "entity_links") {
    Object.assign(src, { source_type: row.from_type, source_id: row.from_id, target_type: row.to_type, target_id: row.to_id });
  }
  const out: Row = {};
  for (const col of COLUMNS[table].split(" ")) {
    if (src[col] !== undefined) out[col] = DATES.includes(col) && src[col] === "" ? null : src[col];
  }
  return out;
}

export function fromRemote(table: string, row: Row): Row {
  const out: Row = { ...row, updated_at: row.updated_at ?? row.created_at ?? row.deleted_at ?? "" };
  if (table === "trash") {
    const p = (row.snapshot ?? {}) as Row;
    Object.assign(out, { payload: p, label: String(p.title ?? p.name ?? p.label ?? "Élément") });
  }
  if (table === "content_versions") out.label = (row.snapshot as Row | null)?._label ?? null;
  if (table === "entity_links") {
    Object.assign(out, { from_type: row.source_type, from_id: row.source_id, to_type: row.target_type, to_id: row.target_id });
  }
  return out;
}
