/** Types du schéma RapSound Studio (22 tables public + conventions legacy). */

export type Priority = "low" | "normal" | "high" | "urgent";

export type EntityType =
  | "projects"
  | "tasks"
  | "ideas"
  | "events"
  | "resources"
  | "songs"
  | "artists"
  | "notes";

export type ModuleKey =
  | "dashboard"
  | "projects"
  | "tasks"
  | "calendar"
  | "ideas"
  | "catalog"
  | "library"
  | "notes"
  | "search"
  | "trash"
  | "settings";

export interface Timestamps {
  id: string;
  owner_id: string | null;
  workspace_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile extends Timestamps {
  id: string;
  display_name: string;
  avatar_path: string | null;
}

export interface Workspace extends Timestamps {
  name: string;
  slug: string;
}

export interface WorkspaceSettings extends Timestamps {
  workspace_id: string;
  theme: "light" | "dark";
  density: "comfortable" | "compact";
  animations: boolean;
  next_publication_at: string | null;
  next_publication_title: string | null;
}

export interface Folder extends Timestamps {
  parent_id: string | null;
  name: string;
  module_key: string;
  position: number;
}

export interface ProjectStatus {
  id: string;
  label: string;
  color: string;
  position: number;
  is_default: boolean;
}

export interface Project extends Timestamps {
  folder_id: string | null;
  title: string;
  description: string | null;
  cover_path: string | null;
  status: string;
  priority: Priority;
  progress: number;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  archived_at: string | null;
  metadata: Record<string, unknown>;
}

export interface Task extends Timestamps {
  project_id: string | null;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  status: "todo" | "doing" | "done";
  priority: Priority;
  due_at: string | null;
  completed_at: string | null;
  position: number;
  metadata: Record<string, unknown>;
}

export interface Idea extends Timestamps {
  title: string;
  content: { notes?: string; artist?: string | null; project?: string | null };
  idea_type: "karaoke" | "paroles" | "blindtest" | "shorts" | "retour" | "fiche" | "autre";
  status: "inbox" | "en_cours" | "convertie" | "archivee";
  is_favorite: boolean;
  archived_at: string | null;
  converted_project_id: string | null;
}

export interface Note extends Timestamps {
  title: string | null;
  content: { notes?: string; artist?: string | null; project?: string | null };
  is_favorite: boolean;
  archived_at: string | null;
}

export interface Artist extends Timestamps {
  owner_id: string | null;
  name: string;
  image_path: string | null;
  biography: string | null;
  notes: string | null;
  verification_status: "unverified" | "verified" | "disputed";
  metadata: Record<string, unknown>;
}

export interface Song extends Timestamps {
  artist_id: string | null;
  title: string;
  album: string | null;
  release_year: number | null;
  duration_seconds: number | null;
  youtube_url: string | null;
  spotify_url: string | null;
  cover_path: string | null;
  notes: string | null;
  verification_status: "unverified" | "verified" | "disputed";
  metadata: Record<string, unknown>;
}

export interface Resource extends Timestamps {
  title: string;
  description: string | null;
  resource_type: "image" | "audio" | "video" | "document" | "link" | "other";
  source_url: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  thumbnail_url: string | null;
  metadata: Record<string, unknown>;
}

export interface CalendarEvent extends Timestamps {
  project_id: string | null;
  task_id: string | null;
  title: string;
  description: string | null;
  event_type: "publication" | "tournage" | "montage" | "deadline" | "autre";
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  color: string | null;
}

export interface Tag extends Timestamps {
  name: string;
  color: string | null;
}

export interface EntityTag extends Timestamps {
  entity_type: EntityType;
  entity_id: string;
  tag_id: string;
}

export interface EntityLink extends Timestamps {
  from_type: EntityType;
  from_id: string;
  to_type: EntityType;
  to_id: string;
}

export interface Favorite extends Timestamps {
  entity_type: EntityType;
  entity_id: string;
}

export interface TrashEntry extends Timestamps {
  entity_type: EntityType;
  entity_id: string;
  label: string;
  payload: Record<string, unknown>;
  deleted_at: string;
}

export interface ContentVersion extends Timestamps {
  entity_type: EntityType;
  entity_id: string;
  snapshot: Record<string, unknown>;
  label: string | null;
}

export interface ActivityLog extends Timestamps {
  entity_type: EntityType | "system";
  entity_id: string | null;
  action: string;
  summary: string;
}

export interface DashboardLayout extends Timestamps {
  layout: { order: string[]; hidden: string[] };
}

export interface NavigationItem extends Timestamps {
  module_key: ModuleKey;
  label: string;
  position: number;
  is_visible: boolean;
}

export interface LibraryFile extends Timestamps {
  folder_id: string | null;
  name: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  thumbnail_url: string | null;
}

export interface Settings {
  theme: "light" | "dark";
  density: "comfortable" | "compact";
  animations: boolean;
  next_publication_at: string | null;
  next_publication_title: string | null;
}

export interface WorkspaceState {
  profile: Profile;
  settings: Settings;
  project_statuses: ProjectStatus[];
  folders: Folder[];
  projects: Project[];
  tasks: Task[];
  ideas: Idea[];
  notes: Note[];
  artists: Artist[];
  songs: Song[];
  resources: Resource[];
  events: CalendarEvent[];
  tags: Tag[];
  entity_tags: EntityTag[];
  entity_links: EntityLink[];
  favorites: Favorite[];
  trash: TrashEntry[];
  content_versions: ContentVersion[];
  activity_log: ActivityLog[];
  dashboard_layouts: DashboardLayout[];
  navigation_items: NavigationItem[];
  library: LibraryFile[];
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Basse",
  normal: "Normale",
  high: "Haute",
  urgent: "Urgente",
};

export const IDEA_TYPES: { value: Idea["idea_type"]; label: string }[] = [
  { value: "karaoke", label: "Karaoké" },
  { value: "paroles", label: "Paroles" },
  { value: "blindtest", label: "Blind Test" },
  { value: "shorts", label: "Série Shorts" },
  { value: "retour", label: "Retour dans le passé" },
  { value: "fiche", label: "Fiche artiste" },
  { value: "autre", label: "Autre" },
];

export const EVENT_COLORS: Record<CalendarEvent["event_type"], string> = {
  publication: "#FF0033",
  tournage: "#0EA5E9",
  montage: "#D97706",
  deadline: "#8B5CF6",
  autre: "#64748B",
};

export const DASHBOARD_WIDGETS = [
  { key: "favoris", label: "Favoris" },
  { key: "retard", label: "En retard" },
  { key: "taches", label: "Tâches du jour" },
  { key: "projets", label: "Projets actifs" },
  { key: "agenda", label: "Agenda" },
  { key: "idees", label: "Idées récentes" },
] as const;
