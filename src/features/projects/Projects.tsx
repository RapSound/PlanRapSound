import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { DndContext, PointerSensor, useSensor, useSensors, useDraggable, useDroppable, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import {
  Plus, Search, LayoutGrid, Columns3, List, Clapperboard, Trash2, Pencil,
  ImagePlus, Check, X, Sparkles, CalendarDays, Archive,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useSignedUrls } from "../../hooks/useSignedUrl";
import { useRoute } from "../../lib/router";
import { formatDateShort, toLocalDateInput, toNoonUTC } from "../../lib/dates";
import { KNOWN_STATUSES, PRIORITY_LABELS, type Priority, type Project } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, Pill, PriorityPill, ProgressBar,
  ProgressRing, Select, Sheet, StatusPill, TextArea, TextInput, Toggle, useToast,
} from "../../components/ui";
import { ArtistPicker, FolderPicker, TagPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";
import { ProjectDetail } from "./ProjectDetail";

/* ================= Modèles prêts ================= */

export interface ProjectTemplate {
  key: string;
  label: string;
  description: string;
  color: string;
  tasks: string[];
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    key: "blindtest", label: "Blind Test", color: "#8b5cf6",
    description: "Un quiz musical à deviner en extraits.",
    tasks: ["Choisir les extraits (10-15)", "Vérifier les droits d'usage", "Monter les extraits audio", "Écrire les questions et indices", "Enregistrer la voix off", "Monter la vidéo", "Miniature + titre", "Planifier la publication"],
  },
  {
    key: "karaoke", label: "Karaoké", color: "#0ea5e9",
    description: "Paroles synchronisées sur instrumental.",
    tasks: ["Trouver l'instrumental", "Nettoyer l'audio", "Synchroniser les paroles", "Créer les visuels", "Monter la vidéo", "Miniature + titre", "Planifier la publication"],
  },
  {
    key: "paroles", label: "Paroles", color: "#19E0D5",
    description: "Vidéo de paroles complète.",
    tasks: ["Récupérer les paroles vérifiées", "Choisir le fond visuel", "Synchroniser ligne par ligne", "Monter la vidéo", "Miniature + titre", "Planifier la publication"],
  },
  {
    key: "shorts", label: "Série de Shorts", color: "#FF7A1A",
    description: "Une série d'épisodes courts.",
    tasks: ["Définir le concept de la série", "Écrire l'épisode 1", "Tourner / monter l'épisode 1", "Écrire l'épisode 2", "Tourner / monter l'épisode 2", "Planifier les publications"],
  },
  {
    key: "retour", label: "Retour dans le passé", color: "#f59e0b",
    description: "Plongée dans une année du rap (ex. 2015).",
    tasks: ["Lister les sorties de l'année", "Sélectionner les morceaux cultes", "Vérifier les infos (dates, albums)", "Écrire le script", "Monter la vidéo", "Miniature + titre", "Planifier la publication"],
  },
];

type View = "cartes" | "kanban" | "liste";

export function Projects() {
  const { user } = useAuth();
  const { workspace, statuses } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<View>("cartes");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [template, setTemplate] = useState<ProjectTemplate | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const wsId = workspace?.id ?? "";
  const projectsQ = useQuery({
    queryKey: ["projects", wsId],
    queryFn: () => db.listProjects(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const tasksQ = useQuery({
    queryKey: ["tasks", wsId],
    queryFn: () => db.listTasks(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const artistsQ = useQuery({
    queryKey: ["artists", wsId],
    queryFn: () => db.listArtists(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const tagsMapQ = useQuery({
    queryKey: ["entity-tags", user?.id],
    queryFn: () => db.getEntityTags(user!.id),
    enabled: !!user,
  });

  const projects = projectsQ.data ?? [];
  const tasks = tasksQ.data ?? [];
  const artists = artistsQ.data ?? [];
  const tagsMap = tagsMapQ.data ?? {};

  const coverUrls = useSignedUrls(projects.map((p) => p.cover_path));

  /* Statuts : ceux de la base + statuts connus non présents (En attente, À vérifier, Archivé) */
  const statusOptions = useMemo(() => {
    const fromDb = statuses.map((s) => ({ label: s.label, color: s.color ?? "#94A0AD" }));
    const extra = KNOWN_STATUSES.filter((k) => !fromDb.some((f) => f.label === k.label));
    return [...fromDb, ...extra];
  }, [statuses]);

  const statusColor = (label: string | null) => statusOptions.find((s) => s.label === label)?.color ?? "#94A0AD";

  /* Progression auto selon les tâches */
  const progressOf = (p: Project): number => {
    if (p.metadata?.progressMode === "auto") {
      const pt = tasks.filter((t) => t.project_id === p.id);
      if (pt.length === 0) return 0;
      return Math.round((pt.filter((t) => t.status === "done").length / pt.length) * 100);
    }
    return p.progress ?? 0;
  };

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (query && !p.title.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [projects, query, statusFilter]);

  /* Ouverture du formulaire via ?nouveau=1 */
  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      setTemplatesOpen(true);
    }
  }, [route.params]);

  const openCreate = (tpl: ProjectTemplate | null) => {
    setTemplatesOpen(false);
    setTemplate(tpl);
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setTemplate(null);
    setFormOpen(true);
  };

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["tasks"] });
  };

  const handleSave = async (data: Partial<Project>, subtasks: { title: string; done: boolean }[], tagIds: string[]) => {
    if (!user || !workspace) throw new Error("Espace non prêt");
    if (editing) {
      const updated = await db.updateRow<Project>("projects", editing.id, {
        ...data,
        metadata: { ...(editing.metadata ?? {}), subtasks },
      }, editing.updated_at);
      await db.setEntityTags(user.id, "projects", updated.id, tagIds);
      await db.logActivity(user.id, "update", `Projet « ${updated.title} » modifié`, "projects", updated.id);
      toast.ok("Projet mis à jour");
    } else {
      const created = await db.insertRow<Project>("projects", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: data.title!,
        description: data.description ?? null,
        cover_path: data.cover_path ?? null,
        status: data.status ?? null,
        priority: data.priority ?? "normal",
        progress: data.progress ?? 0,
        start_date: data.start_date ?? null,
        due_date: data.due_date ?? null,
        folder_id: data.folder_id ?? null,
        metadata: { ...(data.metadata ?? {}), subtasks },
      });
      /* Tâches préremplies du modèle */
      if (template && template.tasks.length > 0) {
        for (const [i, title] of template.tasks.entries()) {
          await db.insertRow("tasks", {
            owner_id: user.id,
            workspace_id: workspace.id,
            project_id: created.id,
            title,
            status: "todo",
            priority: "normal",
            position: i,
          });
        }
      }
      await db.setEntityTags(user.id, "projects", created.id, tagIds);
      await db.logActivity(user.id, "create", `Projet « ${created.title} » créé`, "projects", created.id);
      toast.ok("Projet créé");
    }
    invalidate();
  };

  const handleDelete = async (p: Project) => {
    if (!user) return;
    await db.moveToTrash(user.id, "projects", p);
    toast.ok("Projet déplacé dans la corbeille");
    invalidate();
  };

  const handleStatusChange = async (p: Project, status: string) => {
    if (!user) return;
    try {
      await db.updateRow<Project>("projects", p.id, { status }, p.updated_at);
      toast.ok(`« ${p.title} » → ${status}`);
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de la mise à jour");
      invalidate();
    }
  };

  if (projectsQ.isLoading) return <LoadingBlock label="Chargement des projets…" />;

  const detailProject = detailId ? projects.find((p) => p.id === detailId) ?? null : null;

  return (
    <div className="space-y-5">
      {/* ===== En-tête ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Projets <span className="text-accent">· {projects.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Vos productions, du brouillon à la publication.</p>
        </div>
        <div className="flex gap-2">
          <Btn variant="subtle" size="sm" onClick={() => setTemplatesOpen(true)}>
            <Sparkles className="w-4 h-4" /> Modèles
          </Btn>
          <Btn variant="primary" size="sm" onClick={() => openCreate(null)}>
            <Plus className="w-4 h-4" /> Nouveau projet
          </Btn>
        </div>
      </div>

      {/* ===== Barre d'outils ===== */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un projet…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={setStatusFilter}
          options={[{ value: "all", label: "Tous les statuts" }, ...statusOptions.map((s) => ({ value: s.label, label: s.label, color: s.color }))]}
        />
        <div className="flex bg-surface border border-line rounded-xl p-1">
          {([
            { key: "cartes", icon: LayoutGrid, label: "Cartes" },
            { key: "kanban", icon: Columns3, label: "Kanban" },
            { key: "liste", icon: List, label: "Liste" },
          ] as const).map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              aria-label={v.label}
              className={cn(
                "w-11 h-10 rounded-lg flex items-center justify-center transition-colors",
                view === v.key ? "bg-accent text-night" : "text-ink2 hover:text-ink"
              )}
            >
              <v.icon className="w-5 h-5" />
            </button>
          ))}
        </div>
      </div>

      {/* ===== Vues ===== */}
      {filtered.length === 0 ? (
        <EmptyState
          title={projects.length === 0 ? "Aucun projet" : "Aucun résultat"}
          description={projects.length === 0 ? "Créez votre premier projet ou partez d'un modèle prêt à l'emploi." : "Essayez un autre mot-clé ou un autre statut."}
          action={projects.length === 0 ? <Btn onClick={() => setTemplatesOpen(true)}><Plus className="w-4 h-4" /> Créer un projet</Btn> : undefined}
          icon={<Clapperboard className="w-4 h-4" />}
        />
      ) : view === "cartes" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p, i) => (
            <ProjectCard
              key={p.id}
              project={p}
              index={i}
              coverUrl={coverUrls[p.cover_path ?? ""] ?? null}
              progress={progressOf(p)}
              statusColor={statusColor(p.status)}
              onOpen={() => setDetailId(p.id)}
              onEdit={() => openEdit(p)}
              onDelete={() => handleDelete(p)}
            />
          ))}
        </div>
      ) : view === "liste" ? (
        <div className="rounded-3xl bg-surface border border-line overflow-hidden">
          {filtered.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: i * 0.03 }}
              className="flex items-center gap-3 px-4 py-3 border-b border-line last:border-0 hover:bg-surface2/60 transition-colors"
            >
              <button onClick={() => setDetailId(p.id)} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[48px]">
                {coverUrls[p.cover_path ?? ""] ? (
                  <img src={coverUrls[p.cover_path ?? ""]} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" loading="lazy" />
                ) : (
                  <span className="w-12 h-12 rounded-xl bg-surface2 border border-line flex items-center justify-center shrink-0">
                    <Clapperboard className="w-5 h-5 text-ink3" />
                  </span>
                )}
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.title}</span>
                  <span className="block text-xs text-ink3 mt-0.5">{p.due_date ? `Échéance ${formatDateShort(p.due_date)}` : "Sans échéance"}</span>
                </span>
                <span className="hidden sm:block"><StatusPill label={p.status ?? "Sans statut"} color={statusColor(p.status)} /></span>
                <span className="hidden md:block w-24"><ProgressBar value={progressOf(p)} color={statusColor(p.status)} /></span>
                <span className="text-xs font-bold tabular-nums text-ink2 w-10 text-right">{Math.round(progressOf(p))}%</span>
              </button>
              <IconBtn label="Modifier" onClick={() => openEdit(p)} className="w-10 h-10"><Pencil className="w-4 h-4" /></IconBtn>
              <IconBtn label="Supprimer" onClick={() => handleDelete(p)} className="w-10 h-10 hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>
            </motion.div>
          ))}
        </div>
      ) : (
        <KanbanView
          projects={filtered}
          statusOptions={statusOptions}
          progressOf={progressOf}
          coverUrls={coverUrls}
          onOpen={(p) => setDetailId(p.id)}
          onStatusChange={handleStatusChange}
        />
      )}

      {/* ===== Modèles ===== */}
      <Sheet open={templatesOpen} onClose={() => setTemplatesOpen(false)} title="Modèles de projet" wide>
        <p className="text-sm text-ink2 mb-4">Partez d'un modèle : les tâches de production sont préremplies, vous pourrez les ajuster après création.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PROJECT_TEMPLATES.map((t, i) => (
            <motion.button
              key={t.key}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => openCreate(t)}
              className="text-left rounded-2xl bg-surface2 border border-line p-5 hover:border-accent/50 transition-colors min-h-[120px]"
            >
              <span className="inline-flex w-10 h-10 rounded-xl items-center justify-center mb-3" style={{ background: `${t.color}1f`, color: t.color }}>
                <Clapperboard className="w-5 h-5" />
              </span>
              <span className="block font-display italic font-extrabold uppercase text-xl">{t.label}</span>
              <span className="block text-sm text-ink2 mt-1">{t.description}</span>
              <span className="block text-xs text-ink3 mt-2">{t.tasks.length} tâches préremplies</span>
            </motion.button>
          ))}
          <motion.button
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
            onClick={() => openCreate(null)}
            className="text-left rounded-2xl border border-dashed border-line2 p-5 hover:border-accent/50 transition-colors min-h-[120px] flex flex-col justify-center"
          >
            <span className="font-display italic font-extrabold uppercase text-xl text-ink2">Projet vierge</span>
            <span className="text-sm text-ink3 mt-1">Sans tâches préremplies.</span>
          </motion.button>
        </div>
      </Sheet>

      {/* ===== Formulaire ===== */}
      <ProjectForm
        open={formOpen}
        project={editing}
        template={template}
        statusOptions={statusOptions}
        artists={artists}
        tagsMap={tagsMap}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      {/* ===== Fiche projet ===== */}
      <AnimatePresence>
        {detailProject && (
          <ProjectDetail
            project={detailProject}
            statusColor={statusColor(detailProject.status)}
            progress={progressOf(detailProject)}
            onClose={() => setDetailId(null)}
            onEdit={() => { setDetailId(null); openEdit(detailProject); }}
            onDeleted={() => { setDetailId(null); invalidate(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ================= Carte projet ================= */

function ProjectCard({ project, index, coverUrl, progress, statusColor, onOpen, onEdit, onDelete }: {
  project: Project; index: number; coverUrl: string | null; progress: number; statusColor: string;
  onOpen: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.05, 0.3), duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="group relative rounded-3xl bg-surface border border-line overflow-hidden hover:border-line2 transition-colors"
    >
      <button onClick={onOpen} className="block w-full text-left" aria-label={`Ouvrir ${project.title}`}>
        <div className="relative h-44 bg-surface2 overflow-hidden">
          {coverUrl ? (
            <img src={coverUrl} alt="" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500" loading="lazy" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface2 to-surface3">
              <Clapperboard className="w-10 h-10 text-ink3" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
          <div className="absolute top-3 left-3 flex gap-2">
            <StatusPill label={project.status ?? "Sans statut"} color={statusColor} />
            <PriorityPill priority={project.priority} />
          </div>
          <div className="absolute bottom-3 right-3">
            <ProgressRing value={progress} size={52} color={statusColor}>
              <span className="text-[11px] font-bold tabular-nums">{Math.round(progress)}%</span>
            </ProgressRing>
          </div>
        </div>
        <div className="p-4">
          <h3 className="font-display italic font-extrabold uppercase text-[22px] leading-tight truncate">{project.title}</h3>
          {project.description && <p className="text-sm text-ink2 mt-1 line-clamp-2">{project.description}</p>}
          <div className="flex items-center gap-3 mt-3 text-xs text-ink3">
            {project.due_date && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" /> {formatDateShort(project.due_date)}</span>}
            {project.archived_at && <span className="inline-flex items-center gap-1"><Archive className="w-3.5 h-3.5" /> Archivé</span>}
          </div>
          <ProgressBar value={progress} color={statusColor} className="mt-3" />
        </div>
      </button>
      <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <IconBtn label="Modifier" onClick={onEdit} className="w-9 h-9 bg-night/70 backdrop-blur"><Pencil className="w-4 h-4" /></IconBtn>
        <IconBtn label="Supprimer" onClick={() => setConfirmDelete(true)} className="w-9 h-9 bg-night/70 backdrop-blur hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>
      </div>
      <Confirm
        open={confirmDelete}
        title="Supprimer le projet ?"
        message={`« ${project.title} » sera déplacé dans la corbeille. Vous pourrez le restaurer pendant 30 jours.`}
        confirmLabel="Mettre à la corbeille"
        onConfirm={async () => { await onDelete(); setConfirmDelete(false); }}
        onCancel={() => setConfirmDelete(false)}
      />
    </motion.article>
  );
}

/* ================= Kanban ================= */

function KanbanView({ projects, statusOptions, progressOf, coverUrls, onOpen, onStatusChange }: {
  projects: Project[];
  statusOptions: { label: string; color: string }[];
  progressOf: (p: Project) => number;
  coverUrls: Record<string, string>;
  onOpen: (p: Project) => void;
  onStatusChange: (p: Project, status: string) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over) return;
    const project = projects.find((p) => p.id === active.id);
    const targetStatus = String(over.id);
    if (project && project.status !== targetStatus && statusOptions.some((s) => s.label === targetStatus)) {
      onStatusChange(project, targetStatus);
    }
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 lg:mx-0 lg:px-0 no-scrollbar snap-x">
        {statusOptions.map((status) => {
          const colProjects = projects.filter((p) => (p.status ?? "") === status.label);
          return (
            <KanbanColumn key={status.label} status={status} projects={colProjects} progressOf={progressOf} coverUrls={coverUrls} onOpen={onOpen} />
          );
        })}
      </div>
    </DndContext>
  );
}

function KanbanColumn({ status, projects, progressOf, coverUrls, onOpen }: {
  status: { label: string; color: string };
  projects: Project[];
  progressOf: (p: Project) => number;
  coverUrls: Record<string, string>;
  onOpen: (p: Project) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.label });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "w-[270px] shrink-0 rounded-3xl bg-surface border p-3 snap-start transition-colors",
        isOver ? "border-accent/60 bg-surface2" : "border-line"
      )}
    >
      <div className="flex items-center justify-between px-2 py-2">
        <span className="flex items-center gap-2 text-sm font-bold">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: status.color }} />
          {status.label}
        </span>
        <Pill>{projects.length}</Pill>
      </div>
      <div className="space-y-2 min-h-[80px]">
        {projects.map((p) => (
          <KanbanCard key={p.id} project={p} progress={progressOf(p)} coverUrl={coverUrls[p.cover_path ?? ""] ?? null} color={status.color} onOpen={onOpen} />
        ))}
        {projects.length === 0 && (
          <p className="text-xs text-ink3 text-center py-6 border border-dashed border-line rounded-2xl">Glissez un projet ici</p>
        )}
      </div>
    </div>
  );
}

function KanbanCard({ project, progress, coverUrl, color, onOpen }: {
  project: Project; progress: number; coverUrl: string | null; color: string; onOpen: (p: Project) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: project.id });
  return (
    <motion.div
      ref={setNodeRef}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, zIndex: isDragging ? 30 : undefined }}
      {...attributes}
      {...listeners}
      onClick={() => !isDragging && onOpen(project)}
      className={cn(
        "rounded-2xl bg-surface2 border border-line p-3 cursor-grab active:cursor-grabbing touch-none select-none",
        isDragging && "shadow-2xl border-accent/60 rotate-2"
      )}
    >
      <div className="flex items-center gap-2.5">
        {coverUrl ? (
          <img src={coverUrl} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" loading="lazy" />
        ) : (
          <span className="w-10 h-10 rounded-lg bg-surface3 flex items-center justify-center shrink-0"><Clapperboard className="w-4 h-4 text-ink3" /></span>
        )}
        <span className="flex-1 min-w-0">
          <span className="block truncate text-sm font-semibold">{project.title}</span>
          <span className="block text-[11px] text-ink3">{project.due_date ? formatDateShort(project.due_date) : "Sans échéance"}</span>
        </span>
        <span className="text-[11px] font-bold tabular-nums" style={{ color }}>{Math.round(progress)}%</span>
      </div>
      <ProgressBar value={progress} color={color} className="mt-2.5" />
    </motion.div>
  );
}

/* ================= Formulaire projet ================= */

interface Subtask {
  title: string;
  done: boolean;
}

function ProjectForm({ open, project, template, statusOptions, artists, tagsMap, onClose, onSave }: {
  open: boolean;
  project: Project | null;
  template: ProjectTemplate | null;
  statusOptions: { label: string; color: string }[];
  artists: any[];
  tagsMap: Record<string, string[]>;
  onClose: () => void;
  onSave: (data: Partial<Project>, subtasks: Subtask[], tagIds: string[]) => Promise<void>;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [priority, setPriority] = useState<Priority>("normal");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [progress, setProgress] = useState(0);
  const [progressMode, setProgressMode] = useState<"auto" | "manual">("manual");
  const [artistId, setArtistId] = useState<string | null>(null);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setTitle(project.title);
      setDescription(project.description ?? "");
      setStatus(project.status);
      setPriority(project.priority ?? "normal");
      setStartDate(toLocalDateInput(project.start_date));
      setDueDate(toLocalDateInput(project.due_date));
      setProgress(project.progress ?? 0);
      setProgressMode(project.metadata?.progressMode === "auto" ? "auto" : "manual");
      setArtistId(project.metadata?.artist ?? null);
      setFolderId(project.folder_id);
      setTagIds(tagsMap[`projects:${project.id}`] ?? []);
      setSubtasks(project.metadata?.subtasks ?? []);
      setCoverPath(project.cover_path);
    } else {
      setTitle(template ? `${template.label} — ` : "");
      setDescription(template ? template.description : "");
      setStatus(statusOptions[0]?.label ?? null);
      setPriority("normal");
      setStartDate("");
      setDueDate("");
      setProgress(0);
      setProgressMode("manual");
      setArtistId(null);
      setFolderId(null);
      setTagIds([]);
      setSubtasks([]);
      setCoverPath(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project, template]);

  useEffect(() => {
    let cancelled = false;
    if (coverPath) {
      db.signedUrl(coverPath).then((u) => { if (!cancelled) setCoverUrl(u); });
    } else {
      setCoverUrl(null);
    }
    return () => { cancelled = true; };
  }, [coverPath]);

  const handleCover = async (file: File) => {
    if (!user) return;
    setUploading(true);
    try {
      const path = await db.uploadAsset(file, user.id);
      setCoverPath(path);
      toast.ok("Couverture téléversée");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec du téléversement");
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!title.trim()) {
      toast.err("Le nom du projet est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          description: description.trim() || null,
          cover_path: coverPath,
          status,
          priority,
          start_date: startDate ? toNoonUTC(startDate) : null,
          due_date: dueDate ? toNoonUTC(dueDate) : null,
          progress: progressMode === "manual" ? progress : 0,
          folder_id: folderId,
          metadata: { artist: artistId, progressMode },
        },
        subtasks,
        tagIds
      );
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={project ? "Modifier le projet" : template ? `Nouveau projet — ${template.label}` : "Nouveau projet"} wide>
      <div className="space-y-1">
        <Field label="Nom du projet">
          <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Blind Test Booba vs Ninho" autoFocus />
        </Field>

        <Field label="Description">
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Le concept, le format, les objectifs…" />
        </Field>

        <Field label="Couverture">
          <div className="flex items-center gap-3">
            {coverUrl ? (
              <img src={coverUrl} alt="" className="w-20 h-14 rounded-xl object-cover border border-line" />
            ) : (
              <span className="w-20 h-14 rounded-xl bg-surface2 border border-line flex items-center justify-center"><ImagePlus className="w-5 h-5 text-ink3" /></span>
            )}
            <label className={cn("inline-flex items-center gap-2 bg-surface2 border border-line rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-accent/50 min-h-[44px]", uploading && "opacity-50 pointer-events-none")}>
              <ImagePlus className="w-4 h-4" /> {uploading ? "Envoi…" : "Choisir une image"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleCover(e.target.files[0])} />
            </label>
            {coverPath && (
              <button type="button" onClick={() => setCoverPath(null)} className="text-sm text-danger font-medium">Retirer</button>
            )}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Statut">
            <Select value={status} onChange={setStatus} options={statusOptions.map((s) => ({ value: s.label, label: s.label, color: s.color }))} />
          </Field>
          <Field label="Priorité">
            <Select
              value={priority}
              onChange={(v) => setPriority(v as Priority)}
              options={(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Date de début">
            <TextInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Échéance">
            <TextInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>

        <Field label="Avancement">
          <div className="flex items-center gap-3 mb-3">
            <Toggle checked={progressMode === "auto"} onChange={(v) => setProgressMode(v ? "auto" : "manual")} label="Automatique (selon les tâches)" />
          </div>
          {progressMode === "manual" ? (
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="flex-1 accent-[#19E0D5] h-2"
                aria-label="Progression"
              />
              <span className="font-display font-black text-2xl tabular-nums w-14 text-right">{progress}%</span>
            </div>
          ) : (
            <p className="text-sm text-ink2">La progression sera calculée depuis les tâches liées au projet.</p>
          )}
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Artiste">
            <ArtistPicker value={artistId} onChange={setArtistId} artists={artists} />
          </Field>
          <Field label="Dossier">
            <FolderPicker value={folderId} onChange={setFolderId} moduleKey="projects" />
          </Field>
        </div>

        <Field label="Tags">
          <TagPicker selected={tagIds} onChange={setTagIds} />
        </Field>

        <Field label="Sous-tâches">
          <div className="space-y-1.5">
            {subtasks.map((st, i) => (
              <div key={i} className="flex items-center gap-2 bg-surface2 border border-line rounded-xl px-3 py-2.5 min-h-[48px]">
                <button
                  type="button"
                  aria-label={st.done ? "Marquer non terminée" : "Marquer terminée"}
                  onClick={() => setSubtasks(subtasks.map((s, j) => (j === i ? { ...s, done: !s.done } : s)))}
                  className={cn("w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors", st.done ? "bg-accent border-accent text-night" : "border-line2")}
                >
                  {st.done && <Check className="w-4 h-4" />}
                </button>
                <span className={cn("flex-1 text-sm", st.done && "line-through text-ink3")}>{st.title}</span>
                <button type="button" aria-label="Supprimer la sous-tâche" onClick={() => setSubtasks(subtasks.filter((_, j) => j !== i))} className="w-9 h-9 flex items-center justify-center text-ink3 hover:text-danger">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <TextInput
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Ajouter une sous-tâche…"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newSubtask.trim()) {
                    setSubtasks([...subtasks, { title: newSubtask.trim(), done: false }]);
                    setNewSubtask("");
                  }
                }}
              />
              <Btn
                type="button"
                variant="subtle"
                disabled={!newSubtask.trim()}
                onClick={() => { setSubtasks([...subtasks, { title: newSubtask.trim(), done: false }]); setNewSubtask(""); }}
              >
                <Plus className="w-4 h-4" />
              </Btn>
            </div>
          </div>
        </Field>

        <div className="flex gap-3 pt-3 pb-2">
          <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
          <Btn className="flex-1" onClick={submit} disabled={saving}>
            {saving ? "Enregistrement…" : project ? "Enregistrer" : "Créer le projet"}
          </Btn>
        </div>
      </div>
    </Sheet>
  );
}
