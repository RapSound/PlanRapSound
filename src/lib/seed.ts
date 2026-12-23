import { noon, nowISO } from "./format";
import type {
  Artist,
  CalendarEvent,
  ContentVersion,
  DashboardLayout,
  Favorite,
  Folder,
  Idea,
  LibraryFile,
  ModuleKey,
  NavigationItem,
  Note,
  Project,
  ProjectStatus,
  Resource,
  Settings,
  Tag,
  Task,
  WorkspaceState,
} from "./types";

const now = nowISO();
const day = 86_400_000;
const at = (offsetDays: number, hour = 12): string => {
  const d = new Date(Date.now() + offsetDays * day);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const dateOnly = (offsetDays: number): string => new Date(Date.now() + offsetDays * day).toISOString().slice(0, 10);

const base = () => ({
  owner_id: null,
  workspace_id: "ws-rapsound",
  created_at: now,
  updated_at: now,
});

/* -------------------------------------------------------------------------
   Catalogue commun : les 41 artistes déjà présents. Jamais réinsérés,
   jamais de biographie inventée (champ vide + statut « À vérifier »).
------------------------------------------------------------------------- */
export const CATALOG_ARTISTS = [
  "Gambi",
  "Aya Nakamura",
  "SCH",
  "SDM",
  "La Mano 1.9",
  "Siaka",
  "Kaaris",
  "Djadja & Dinaz",
  "Hamza",
  "Koba LaD",
  "L2B",
  "Soolking",
  "Heuss L'Enfoiré",
  "Franglish",
  "Keblack",
  "Timal",
  "Naza",
  "Joy",
  "D'Filey",
  "R2",
  "Tiakola",
  "Ninho",
  "Soprano",
  "Booba",
  "Niska",
  "Dr Yaro",
  "PLK",
  "PNL",
  "GIMS",
  "Théodora",
  "Jul",
  "Dadju",
  "Damso",
  "RK",
  "La Crim'",
  "Vacra",
  "Leto",
  "RNBOI",
  "Gazo",
  "Tayc",
  "Anyme",
];

const artists: Artist[] = CATALOG_ARTISTS.map((name, i) => ({
  ...base(),
  id: `artist-${i + 1}`,
  owner_id: null,
  name,
  image_path: null,
  biography: null,
  notes: null,
  verification_status: "unverified",
  metadata: {},
}));

const project_statuses: ProjectStatus[] = [
  { id: "st-1", label: "Idée", color: "#8b5cf6", position: 0, is_default: true },
  { id: "st-2", label: "À préparer", color: "#0ea5e9", position: 1, is_default: false },
  { id: "st-3", label: "En cours", color: "#f59e0b", position: 2, is_default: false },
  { id: "st-4", label: "En pause", color: "#64748b", position: 3, is_default: false },
  { id: "st-5", label: "Terminé", color: "#10b981", position: 4, is_default: false },
  { id: "st-6", label: "En attente", color: "#94a3b8", position: 5, is_default: false },
  { id: "st-7", label: "À vérifier", color: "#d97706", position: 6, is_default: false },
  { id: "st-8", label: "Archivé", color: "#334155", position: 7, is_default: false },
];

const folders: Folder[] = [
  { ...base(), id: "f-1", parent_id: null, name: "Production en cours", module_key: "projects", position: 0 },
  { ...base(), id: "f-2", parent_id: "f-1", name: "Formats hebdo", module_key: "projects", position: 1 },
  { ...base(), id: "f-3", parent_id: null, name: "Archives", module_key: "projects", position: 2 },
];

type P = Partial<Project> & { title: string; status: string };

const projectDefs: P[] = [
  {
    title: "Blind Test #14 — édition années 2010",
    status: "En cours",
    description:
      "Format complet : 12 extraits, doublage des réactions, miniature A/B et plan de publication.",
    priority: "high",
    progress: 62,
    folder_id: "f-2",
    due_date: dateOnly(4),
    start_date: dateOnly(-6),
    metadata: { subtasks: [{ title: "Sélection des 12 extraits", done: true }, { title: "Montage réactions", done: false }] },
  },
  {
    title: "Karaoké n°27",
    status: "À préparer",
    description: "Préparation des sous-titres calés, fond vert et vérification du timing.",
    priority: "normal",
    progress: 20,
    folder_id: "f-2",
    due_date: dateOnly(7),
    start_date: dateOnly(-1),
    metadata: { subtasks: [{ title: "Calage des paroles", done: false }] },
  },
  {
    title: "Paroles annotées — session 08",
    status: "En cours",
    description: "Annotations ligne à ligne, sources à vérifier avant mise en ligne.",
    priority: "normal",
    progress: 45,
    folder_id: "f-2",
    due_date: dateOnly(2),
    metadata: {},
  },
  {
    title: "Série Shorts — 7 jours / 7 morceaux",
    status: "En cours",
    description: "Déclinaison verticale du catalogue, un short par jour.",
    priority: "urgent",
    progress: 78,
    due_date: dateOnly(1),
    metadata: { subtasks: [{ title: "Jours 1 à 5 montés", done: true }, { title: "Jours 6 et 7", done: false }] },
  },
  {
    title: "Retour dans le passé — épisode 05",
    status: "Idée",
    description: "Choix de l'année, recherche d'archives et plan de narration.",
    priority: "low",
    progress: 5,
    due_date: dateOnly(12),
    metadata: {},
  },
  {
    title: "Fiche artiste — montage portraits",
    status: "En pause",
    description: "Mise en page des fiches et relecture des informations à vérifier.",
    priority: "low",
    progress: 30,
    due_date: dateOnly(-3),
    metadata: {},
  },
  {
    title: "Blind Test #13",
    status: "Terminé",
    description: "Publié, retours exploités pour le format suivant.",
    priority: "normal",
    progress: 100,
    due_date: dateOnly(-9),
    completed_at: at(-9),
    metadata: {},
  },
  {
    title: "Karaoké n°26",
    status: "Terminé",
    description: "Publié et vérifié.",
    priority: "normal",
    progress: 100,
    due_date: dateOnly(-14),
    completed_at: at(-14),
    metadata: {},
  },
  {
    title: "Paroles annotées — session 07",
    status: "Terminé",
    description: "Archive de production.",
    priority: "normal",
    progress: 100,
    due_date: dateOnly(-21),
    completed_at: at(-21),
    metadata: {},
  },
];

const projects: Project[] = projectDefs.map((p, i) => ({
  ...base(),
  id: `prj-${i + 1}`,
  folder_id: p.folder_id ?? null,
  title: p.title,
  description: p.description ?? null,
  cover_path: null,
  status: p.status,
  priority: p.priority ?? "normal",
  progress: p.progress ?? 0,
  start_date: p.start_date ?? null,
  due_date: p.due_date ?? null,
  completed_at: p.completed_at ?? null,
  archived_at: null,
  metadata: p.metadata ?? {},
}));

const taskDefs: [string, string, Task["status"], Task["priority"], number][] = [
  ["prj-1", "Sélectionner les 12 extraits audio", "done", "high", -5],
  ["prj-1", "Monter les réactions et caler le son", "doing", "high", -1],
  ["prj-1", "Deux variantes de miniature", "todo", "urgent", 1],
  ["prj-1", "Rédiger la description et les sources", "todo", "normal", 3],
  ["prj-2", "Calage des paroles mot à mot", "doing", "normal", 2],
  ["prj-2", "Vérifier le fond vert et l'éclairage", "todo", "low", 5],
  ["prj-3", "Relire les annotations ligne à ligne", "doing", "high", 0],
  ["prj-3", "Contrôler chaque source citée", "todo", "urgent", 2],
  ["prj-4", "Monter les shorts 6 et 7", "doing", "urgent", 0],
  ["prj-4", "Préparer les titres et hashtags", "todo", "normal", 1],
  ["prj-5", "Choisir l'année de l'épisode 05", "todo", "low", 6],
  ["prj-6", "Reprendre la mise en page des fiches", "todo", "normal", -2],
  ["prj-7", "Archiver les rushes du #13", "done", "low", -8],
  ["prj-8", "Vérifier le rendu final du n°26", "done", "normal", -13],
];

const tasks: Task[] = taskDefs.map(([project_id, title, status, priority, offset], i) => ({
  ...base(),
  id: `tsk-${i + 1}`,
  project_id,
  parent_task_id: null,
  title,
  description: null,
  status,
  priority,
  due_at: offset < 0 && status !== "done" ? noon(dateOnly(offset)) : status === "done" ? null : noon(dateOnly(offset)),
  completed_at: status === "done" ? at(offset) : null,
  position: i,
  metadata: {},
}));

const ideaDefs: [string, Idea["idea_type"], Idea["status"], string][] = [
  ["Comparer deux époques de la production d'un même producteur", "retour", "inbox", "Épisode de fond à construire sur 8 minutes."],
  ["Blind Test « intro ou refrain ? »", "blindtest", "inbox", "Le public devine si l'extrait est une intro ou un refrain."],
  ["Karaoké avec sous-titres colorés par voix", "karaoke", "en_cours", "Test de lisibilité mobile avant validation."],
  ["Série de 5 Shorts sur les couvertures emblématiques", "shorts", "inbox", "Revue visuelle du catalogue."],
  ["Fiche artiste : méthode de travail et collaborations", "fiche", "inbox", "Format portrait, interviews à vérifier."],
  ["Paroles annotées : glossaire des expressions récurrentes", "paroles", "inbox", "Article lié à la chaîne, sources à recouper."],
];

const ideas: Idea[] = ideaDefs.map(([title, idea_type, status, notes], i) => ({
  ...base(),
  id: `ide-${i + 1}`,
  title,
  content: { notes, artist: null, project: null },
  idea_type,
  status,
  is_favorite: i === 1,
  archived_at: null,
  converted_project_id: null,
}));

const notes: Note[] = [
  {
    ...base(),
    id: "not-1",
    title: "Règles de la chaîne",
    content: {
      notes:
        "Toujours citer la source d'un extrait. Aucune donnée artiste publiée sans vérification. Miniatures testées en 320 px avant export.",
    },
    is_favorite: true,
    archived_at: null,
  },
  {
    ...base(),
    id: "not-2",
    title: "Checklist avant publication",
    content: {
      notes: "1. Sous-titres relus\n2. Sources dans la description\n3. Miniature A/B\n4. Planificateur de sortie\n5. Vérifier les liens du catalogue",
    },
    is_favorite: false,
    archived_at: null,
  },
  {
    ...base(),
    id: "not-3",
    title: "Idées de collaboration",
    content: { notes: "Croiser les formats paroles et blind test pour une série de trois vidéos." },
    is_favorite: false,
    archived_at: null,
  },
  {
    ...base(),
    id: "not-4",
    title: "Relecture — points à corriger",
    content: { notes: "Vérifier l'orthographe des titres affichés à l'écran avant export final." },
    is_favorite: false,
    archived_at: null,
  },
];

const events: CalendarEvent[] = [
  { ...base(), id: "evt-1", project_id: "prj-1", task_id: null, title: "Publication Blind Test #14", description: null, event_type: "publication", starts_at: at(4, 18), ends_at: null, all_day: false, color: "#FF0033" },
  { ...base(), id: "evt-2", project_id: "prj-4", task_id: null, title: "Publication Short jour 6", description: null, event_type: "publication", starts_at: at(1, 17), ends_at: null, all_day: false, color: "#FF0033" },
  { ...base(), id: "evt-3", project_id: "prj-2", task_id: null, title: "Tournage karaoké n°27", description: null, event_type: "tournage", starts_at: at(3, 10), ends_at: at(3, 14), all_day: false, color: "#0EA5E9" },
  { ...base(), id: "evt-4", project_id: "prj-3", task_id: null, title: "Montage paroles annotées", description: null, event_type: "montage", starts_at: at(0, 14), ends_at: null, all_day: false, color: "#D97706" },
  { ...base(), id: "evt-5", project_id: "prj-3", task_id: null, title: "Limite de relecture session 08", description: null, event_type: "deadline", starts_at: noon(dateOnly(2)), ends_at: null, all_day: true, color: "#8B5CF6" },
  { ...base(), id: "evt-6", project_id: "prj-4", task_id: null, title: "Limite série Shorts", description: null, event_type: "deadline", starts_at: noon(dateOnly(1)), ends_at: null, all_day: true, color: "#8B5CF6" },
  { ...base(), id: "evt-7", project_id: "prj-5", task_id: null, title: "Recherche d'archives épisode 05", description: null, event_type: "montage", starts_at: at(6, 9), ends_at: null, all_day: false, color: "#D97706" },
  { ...base(), id: "evt-8", project_id: null, task_id: null, title: "Revue du catalogue artistes", description: "Contrôle des statuts de vérification.", event_type: "autre", starts_at: at(8, 11), ends_at: null, all_day: false, color: "#64748B" },
  { ...base(), id: "evt-9", project_id: "prj-6", task_id: null, title: "Reprise fiches artistes", description: null, event_type: "deadline", starts_at: noon(dateOnly(-3)), ends_at: null, all_day: true, color: "#8B5CF6" },
  { ...base(), id: "evt-10", project_id: "prj-1", task_id: null, title: "Réponse aux retours du #13", description: null, event_type: "autre", starts_at: at(-2, 16), ends_at: null, all_day: false, color: "#64748B" },
];

const resources: Resource[] = [
  { ...base(), id: "res-1", title: "Storyboard — Blind Test #14", description: "Planche de découpes des 12 extraits.", resource_type: "document", source_url: null, storage_path: null, mime_type: "application/pdf", size_bytes: 1_240_000, thumbnail_url: null, metadata: { project: "prj-1" } },
  { ...base(), id: "res-2", title: "Gabarit de miniature", description: "Modèle 1280×720, zones de sécurité.", resource_type: "image", source_url: null, storage_path: null, mime_type: "image/png", size_bytes: 480_000, thumbnail_url: null, metadata: { project: "prj-1" } },
  { ...base(), id: "res-3", title: "Checklist de vérification des sources", description: "À compléter avant chaque publication.", resource_type: "link", source_url: null, storage_path: null, mime_type: null, size_bytes: null, thumbnail_url: null, metadata: { project: "prj-3" } },
  { ...base(), id: "res-4", title: "Plan de publication — série Shorts", description: "Calendrier des 7 sorties.", resource_type: "document", source_url: null, storage_path: null, mime_type: "text/csv", size_bytes: 12_400, thumbnail_url: null, metadata: { project: "prj-4" } },
];

const library: LibraryFile[] = [
  { ...base(), id: "lib-1", folder_id: "lf-1", name: "miniature-blindtest-14.png", storage_path: "local/miniature-blindtest-14.png", mime_type: "image/png", size_bytes: 842_000, thumbnail_url: null },
  { ...base(), id: "lib-2", folder_id: "lf-1", name: "plan-publication-shorts.csv", storage_path: "local/plan-publication-shorts.csv", mime_type: "text/csv", size_bytes: 9_800, thumbnail_url: null },
  { ...base(), id: "lib-3", folder_id: "lf-2", name: "rushes-tournage-karaoke-27.mov", storage_path: "local/rushes-tournage-karaoke-27.mov", mime_type: "video/quicktime", size_bytes: 94_000_000, thumbnail_url: null },
  { ...base(), id: "lib-4", folder_id: null, name: "sources-paroles-session-08.md", storage_path: "local/sources-paroles-session-08.md", mime_type: "text/markdown", size_bytes: 4_200, thumbnail_url: null },
];

const libraryFolders: Folder[] = [
  { ...base(), id: "lf-1", parent_id: null, name: "Miniatures", module_key: "library", position: 0 },
  { ...base(), id: "lf-2", parent_id: null, name: "Rushes", module_key: "library", position: 1 },
  { ...base(), id: "lf-3", parent_id: "lf-2", name: "Tournages karaoké", module_key: "library", position: 2 },
];

const tags: Tag[] = [
  { ...base(), id: "tag-1", name: "à vérifier", color: "#D97706" },
  { ...base(), id: "tag-2", name: "chaîne", color: "#FF0033" },
  { ...base(), id: "tag-3", name: "shorts", color: "#0D9488" },
  { ...base(), id: "tag-4", name: "priorité publication", color: "#8B5CF6" },
];

const favorites: Favorite[] = [
  { ...base(), id: "fav-1", entity_type: "projects", entity_id: "prj-1" },
  { ...base(), id: "fav-2", entity_type: "ideas", entity_id: "ide-2" },
  { ...base(), id: "fav-3", entity_type: "notes", entity_id: "not-1" },
];

const content_versions: ContentVersion[] = [
  {
    ...base(),
    id: "ver-1",
    entity_type: "projects",
    entity_id: "prj-1",
    label: "Progression 50 → 62",
    snapshot: { title: "Blind Test #14 — édition années 2010", progress: 50, status: "En cours" },
  },
  {
    ...base(),
    id: "ver-2",
    entity_type: "projects",
    entity_id: "prj-1",
    label: "Création de la fiche",
    snapshot: { title: "Blind Test #14 — édition années 2010", progress: 0, status: "Idée" },
  },
];

const navigation_items: NavigationItem[] = (
  [
    ["dashboard", "Accueil", 0, true],
    ["projects", "Projets", 1, true],
    ["tasks", "Tâches", 2, true],
    ["calendar", "Calendrier", 3, true],
    ["ideas", "Idées", 4, true],
    ["catalog", "Catalogue", 5, true],
    ["library", "Bibliothèque", 6, true],
    ["notes", "Carnet", 7, true],
    ["search", "Recherche", 8, true],
    ["trash", "Corbeille", 9, true],
    ["settings", "Paramètres", 10, true],
  ] as [ModuleKey, string, number, boolean][]
).map(([module_key, label, position, is_visible]) => ({ ...base(), id: `nav-${module_key}`, module_key, label, position, is_visible }));

const dashboard_layouts: DashboardLayout[] = [
  {
    ...base(),
    id: "dbl-1",
    layout: { order: ["projets", "taches", "agenda", "retard", "idees", "favoris"], hidden: [] },
  },
];

const activity_log = [
  ["projects", "prj-1", "update", "Progression du Blind Test #14 portée à 62 %"],
  ["tasks", "tsk-3", "create", "Tâche « Deux variantes de miniature » créée"],
  ["ideas", "ide-3", "update", "Idée « Karaoké avec sous-titres colorés » passée en cours"],
  ["notes", "not-2", "update", "Checklist avant publication modifiée"],
  ["system", null, "signin", "Connexion à l'espace RapSound Studio"],
].map(([entity_type, entity_id, action, summary], i) => ({
  ...base(),
  id: `act-${i + 1}`,
  entity_type: entity_type as "projects",
  entity_id: entity_id as string | null,
  action: action as string,
  summary: summary as string,
}));

const settings: Settings = {
  theme: "light",
  density: "comfortable",
  animations: true,
  next_publication_at: noon(dateOnly(4)),
  next_publication_title: "Blind Test #14 — édition années 2010",
};

export function createSeedState(displayName = "RapSound"): WorkspaceState {
  return {
    profile: { ...base(), id: "local-user", display_name: displayName, avatar_path: null },
    settings: { ...settings },
    project_statuses,
    folders: [...folders, ...libraryFolders],
    projects,
    tasks,
    ideas,
    notes,
    artists,
    songs: [],
    resources,
    events,
    tags,
    entity_tags: [
      { ...base(), id: "etg-1", entity_type: "projects", entity_id: "prj-1", tag_id: "tag-4" },
      { ...base(), id: "etg-2", entity_type: "projects", entity_id: "prj-3", tag_id: "tag-1" },
    ],
    entity_links: [
      { ...base(), id: "eln-1", from_type: "projects", from_id: "prj-1", to_type: "resources", to_id: "res-1" },
      { ...base(), id: "eln-2", from_type: "projects", from_id: "prj-4", to_type: "resources", to_id: "res-4" },
    ],
    favorites,
    trash: [
      {
        ...base(),
        id: "trh-1",
        entity_type: "ideas",
        entity_id: "ide-old",
        label: "Idée : teaser vertical du Blind Test #12",
        payload: { title: "Teaser vertical du Blind Test #12", idea_type: "shorts", status: "inbox" },
        deleted_at: at(-4),
      },
      {
        ...base(),
        id: "trh-2",
        entity_type: "tasks",
        entity_id: "tsk-old",
        label: "Tâche : corriger la miniature du n°12",
        payload: { title: "Corriger la miniature du n°12", status: "done" },
        deleted_at: at(-11),
      },
    ],
    content_versions,
    activity_log,
    dashboard_layouts,
    navigation_items,
    library,
  };
}
