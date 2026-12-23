/* Types des 22 tables du schéma public RapSound (lecture seule de référence). */

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  owner_id: string;
  name: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceSettings {
  id: string;
  owner_id: string;
  workspace_id: string;
  settings: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  parent_id: string | null;
  name: string;
  module_key: string | null;
  position: number | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  folder_id: string | null;
  title: string;
  description: string | null;
  cover_path: string | null;
  status: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  progress: number;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  archived_at: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectStatus {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  label: string;
  color: string | null;
  position: number | null;
  is_default: boolean;
  created_at: string;
}

export interface Task {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  project_id: string | null;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  status: "todo" | "doing" | "done" | string;
  priority: "low" | "normal" | "high" | "urgent";
  due_at: string | null;
  completed_at: string | null;
  position: number | null;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface IdeaContent {
  notes?: string;
  artist?: string | null;
  project?: string | null;
}

export interface Idea {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  folder_id: string | null;
  title: string;
  content: IdeaContent | null;
  idea_type: string | null;
  status: string | null;
  is_favorite: boolean;
  archived_at: string | null;
  converted_project_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  folder_id: string | null;
  title: string | null;
  content: IdeaContent | null;
  is_favorite: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Artist {
  id: string;
  owner_id: string | null; // null = catalogue commun (lecture seule)
  workspace_id: string | null;
  name: string;
  image_path: string | null;
  biography: string | null;
  notes: string | null;
  verification_status: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface Song {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  artist_id: string | null;
  title: string;
  album: string | null;
  release_year: number | null;
  duration_seconds: number | null;
  youtube_url: string | null;
  spotify_url: string | null;
  cover_path: string | null;
  notes: string | null;
  verification_status: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface Resource {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  folder_id: string | null;
  title: string;
  description: string | null;
  resource_type: string | null;
  source_url: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  thumbnail_url: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  project_id: string | null;
  task_id: string | null;
  title: string;
  description: string | null;
  event_type: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  color: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tag {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  name: string;
  color: string | null;
  created_at: string;
}

export interface EntityTag {
  id: string;
  owner_id: string;
  tag_id: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
}

export interface Favorite {
  id: string;
  owner_id: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
}

export interface TrashEntry {
  id: string;
  owner_id: string;
  entity_type: string;
  entity_id: string;
  snapshot: Record<string, any>;
  deleted_at: string;
  purge_after: string | null;
}

export interface ContentVersion {
  id: string;
  owner_id: string;
  entity_type: string;
  entity_id: string;
  version_number: number;
  snapshot: Record<string, any>;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  owner_id: string;
  entity_type: string | null;
  entity_id: string | null;
  action: string;
  summary: string | null;
  details: Record<string, any> | null;
  created_at: string;
}

export interface DashboardLayout {
  id: string;
  owner_id: string;
  layout: { order: string[]; hidden: string[] } | null;
  updated_at: string;
}

export interface NavigationItem {
  id: string;
  owner_id: string;
  parent_id: string | null;
  label: string;
  module_key: string;
  icon: string | null;
  position: number | null;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

export type Priority = "low" | "normal" | "high" | "urgent";

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Basse",
  normal: "Normale",
  high: "Haute",
  urgent: "Urgente",
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: "#94A0AD",
  normal: "#19E0D5",
  high: "#FF7A1A",
  urgent: "#FF4D5E",
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  todo: "À faire",
  doing: "En cours",
  done: "Terminé",
};

export const EVENT_TYPES: { key: string; label: string; color: string }[] = [
  { key: "publication", label: "Publication", color: "#19E0D5" },
  { key: "preparation", label: "Préparation", color: "#0ea5e9" },
  { key: "montage", label: "Montage", color: "#8b5cf6" },
  { key: "session", label: "Session", color: "#f59e0b" },
  { key: "echeance", label: "Échéance", color: "#FF7A1A" },
  { key: "rappel", label: "Rappel", color: "#64748b" },
  { key: "idee", label: "Idée à reprendre", color: "#10b981" },
  { key: "libre", label: "Libre", color: "#94A0AD" },
];

export const IDEA_TYPES: { key: string; label: string; color: string }[] = [
  { key: "video", label: "Vidéo", color: "#19E0D5" },
  { key: "short", label: "Short", color: "#FF7A1A" },
  { key: "blindtest", label: "Blind Test", color: "#8b5cf6" },
  { key: "karaoke", label: "Karaoké", color: "#0ea5e9" },
  { key: "serie", label: "Série", color: "#f59e0b" },
  { key: "collaboration", label: "Collaboration", color: "#10b981" },
  { key: "libre", label: "Libre", color: "#94A0AD" },
];

export const KNOWN_STATUSES: { label: string; color: string }[] = [
  { label: "Idée", color: "#8b5cf6" },
  { label: "À préparer", color: "#0ea5e9" },
  { label: "En cours", color: "#f59e0b" },
  { label: "En pause", color: "#64748b" },
  { label: "Terminé", color: "#10b981" },
  { label: "En attente", color: "#64748b" },
  { label: "À vérifier", color: "#f59e0b" },
  { label: "Archivé", color: "#475569" },
];
