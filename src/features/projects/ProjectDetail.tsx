import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Check, CheckSquare, Clapperboard, History, MonitorPlay, Music, NotebookPen, Pencil,
  Plus, RotateCcw, Trash2, Archive, FolderOpen, CalendarDays, User,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useSignedUrl } from "../../hooks/useSignedUrl";
import { formatDateFr, relativeTime } from "../../lib/dates";
import type { Project } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, IconBtn, LoadingBlock, Pill, PriorityPill, ProgressBar,
  ProgressRing, StatusPill, useToast,
} from "../../components/ui";
import { cn } from "../../utils/cn";

const TABS = [
  { key: "overview", label: "Vue d'ensemble", icon: Clapperboard },
  { key: "tasks", label: "Tâches", icon: CheckSquare },
  { key: "media", label: "Vidéos et morceaux", icon: MonitorPlay },
  { key: "resources", label: "Ressources", icon: FolderOpen },
  { key: "notes", label: "Notes", icon: NotebookPen },
  { key: "history", label: "Historique", icon: History },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function ProjectDetail({ project, statusColor, progress, onClose, onEdit, onDeleted }: {
  project: Project;
  statusColor: string;
  progress: number;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const { user } = useAuth();
  const { workspace, tags } = useWorkspace();
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<TabKey>("overview");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const wsId = workspace?.id ?? "";
  const coverUrl = useSignedUrl(project.cover_path);

  const tasksQ = useQuery({
    queryKey: ["tasks", wsId],
    queryFn: () => db.listTasks(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const resourcesQ = useQuery({
    queryKey: ["resources", wsId],
    queryFn: () => db.listResources(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const songsQ = useQuery({
    queryKey: ["songs", wsId],
    queryFn: () => db.listSongs(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const notesQ = useQuery({
    queryKey: ["notes", wsId],
    queryFn: () => db.listNotes(user!.id, wsId),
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
  const versionsQ = useQuery({
    queryKey: ["versions", project.id],
    queryFn: () => db.listVersions(user!.id, "projects", project.id),
    enabled: !!user && tab === "history",
  });

  const projectTasks = useMemo(() => (tasksQ.data ?? []).filter((t) => t.project_id === project.id), [tasksQ.data, project.id]);
  const projectVideos = useMemo(
    () => (resourcesQ.data ?? []).filter((r) => r.resource_type === "youtube" && r.metadata?.project === project.id),
    [resourcesQ.data, project.id]
  );
  const projectResources = useMemo(
    () => (resourcesQ.data ?? []).filter((r) => r.metadata?.project === project.id && r.resource_type !== "youtube"),
    [resourcesQ.data, project.id]
  );
  const projectSongs = useMemo(
    () => (songsQ.data ?? []).filter((s) => s.metadata?.project === project.id),
    [songsQ.data, project.id]
  );
  const projectNotes = useMemo(
    () => (notesQ.data ?? []).filter((n) => n.content?.project === project.id),
    [notesQ.data, project.id]
  );
  const artist = useMemo(() => (artistsQ.data ?? []).find((a) => a.id === project.metadata?.artist), [artistsQ.data, project.metadata?.artist]);
  const projectTags = useMemo(() => {
    const ids = tagsMapQ.data?.[`projects:${project.id}`] ?? [];
    return tags.filter((t) => ids.includes(t.id));
  }, [tagsMapQ.data, tags, project.id]);
  const subtasks: { title: string; done: boolean }[] = project.metadata?.subtasks ?? [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["tasks"] });
    qc.invalidateQueries({ queryKey: ["resources"] });
    qc.invalidateQueries({ queryKey: ["songs"] });
    qc.invalidateQueries({ queryKey: ["notes"] });
  };

  const markComplete = async () => {
    if (!user) return;
    try {
      await db.updateRow<Project>("projects", project.id, {
        completed_at: new Date().toISOString(),
        status: "Terminé",
        progress: 100,
      }, project.updated_at);
      toast.ok("Projet terminé — bravo !");
      invalidate();
      onDeleted();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    }
  };

  const archive = async () => {
    if (!user) return;
    await db.updateRow<Project>("projects", project.id, { archived_at: new Date().toISOString(), status: "Archivé" }, project.updated_at);
    toast.ok("Projet archivé");
    setConfirmArchive(false);
    invalidate();
    onDeleted();
  };

  const remove = async () => {
    if (!user) return;
    await db.moveToTrash(user.id, "projects", project);
    toast.ok("Projet déplacé dans la corbeille");
    setConfirmDelete(false);
    invalidate();
    onDeleted();
  };

  const toggleSubtask = async (i: number) => {
    const next = subtasks.map((s, j) => (j === i ? { ...s, done: !s.done } : s));
    await db.updateRow<Project>("projects", project.id, { metadata: { ...(project.metadata ?? {}), subtasks: next } }, project.updated_at);
    invalidate();
  };

  const restoreVersion = async (snapshot: Record<string, any>) => {
    if (!user) return;
    const { id, owner_id, workspace_id, created_at, updated_at, ...fields } = snapshot;
    void id; void owner_id; void workspace_id; void created_at; void updated_at;
    try {
      await db.updateRow<Project>("projects", project.id, fields as Partial<Project>, project.updated_at);
      toast.ok("Version restaurée");
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de la restauration");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] flex items-end lg:items-center justify-center"
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 34 }}
        className="relative w-full lg:max-w-4xl bg-surface border border-line rounded-t-3xl lg:rounded-3xl max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* ===== En-tête ===== */}
        <div className="relative shrink-0">
          <div className="h-36 sm:h-44 bg-surface2 relative overflow-hidden">
            {coverUrl ? (
              <img src={coverUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-surface2 via-surface3 to-surface" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent" />
            <div className="absolute top-3 right-3 flex gap-1.5">
              <IconBtn label="Modifier" onClick={onEdit} className="w-10 h-10 bg-night/60 backdrop-blur"><Pencil className="w-4 h-4" /></IconBtn>
              <IconBtn label="Fermer" onClick={onClose} className="w-10 h-10 bg-night/60 backdrop-blur"><Check className="w-4 h-4 rotate-45" /></IconBtn>
            </div>
          </div>
          <div className="px-5 sm:px-6 -mt-10 relative">
            <div className="flex items-end gap-4">
              <ProgressRing value={progress} size={76} stroke={6} color={statusColor}>
                <span className="font-display font-black text-xl tabular-nums">{Math.round(progress)}%</span>
              </ProgressRing>
              <div className="flex-1 min-w-0 pb-1">
                <h2 className="font-display italic font-black uppercase text-3xl sm:text-4xl leading-none truncate">{project.title}</h2>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <StatusPill label={project.status ?? "Sans statut"} color={statusColor} />
                  <PriorityPill priority={project.priority} />
                  {projectTags.map((t) => <Pill key={t.id} color={t.color ?? "#94A0AD"}>{t.name}</Pill>)}
                </div>
              </div>
            </div>
          </div>

          {/* ===== Onglets ===== */}
          <div className="flex gap-1 px-4 sm:px-6 mt-4 border-b border-line overflow-x-auto no-scrollbar">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  "relative flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap min-h-[44px] transition-colors",
                  tab === t.key ? "text-accent" : "text-ink2 hover:text-ink"
                )}
              >
                <t.icon className="w-4 h-4" />
                {t.label}
                {tab === t.key && <motion.span layoutId="tab-underline" className="absolute bottom-0 inset-x-2 h-0.5 rounded-full bg-accent" />}
              </button>
            ))}
          </div>
        </div>

        {/* ===== Contenu ===== */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 pb-safe">
          {tab === "overview" && (
            <div className="space-y-5">
              {project.description && <p className="text-[15px] text-ink2 leading-relaxed">{project.description}</p>}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <InfoCell icon={CalendarDays} label="Début" value={project.start_date ? formatDateFr(project.start_date) : "—"} />
                <InfoCell icon={CalendarDays} label="Échéance" value={project.due_date ? formatDateFr(project.due_date) : "—"} />
                <InfoCell icon={User} label="Artiste" value={artist?.name ?? "—"} />
              </div>

              <ProgressBar value={progress} color={statusColor} className="h-2.5" />

              {subtasks.length > 0 && (
                <div>
                  <h3 className="font-display italic font-extrabold uppercase text-lg mb-2">Sous-tâches</h3>
                  <ul className="space-y-1.5">
                    {subtasks.map((st, i) => (
                      <li key={i}>
                        <button onClick={() => toggleSubtask(i)} className="w-full flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3 text-left min-h-[48px]">
                          <span className={cn("w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0", st.done ? "bg-accent border-accent text-night" : "border-line2")}>
                            {st.done && <Check className="w-4 h-4" />}
                          </span>
                          <span className={cn("text-sm", st.done && "line-through text-ink3")}>{st.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                {!project.completed_at && (
                  <Btn variant="primary" onClick={markComplete}><Check className="w-4 h-4" /> Marquer terminé</Btn>
                )}
                <Btn variant="subtle" onClick={() => setConfirmArchive(true)}><Archive className="w-4 h-4" /> Archiver</Btn>
                <Btn variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="w-4 h-4" /> Corbeille</Btn>
              </div>
            </div>
          )}

          {tab === "tasks" && (
            <ProjectTasks projectId={project.id} tasks={projectTasks} loading={tasksQ.isLoading} onChanged={invalidate} />
          )}

          {tab === "media" && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display italic font-extrabold uppercase text-lg mb-3 flex items-center gap-2"><MonitorPlay className="w-4 h-4 text-accent" /> Vidéos liées</h3>
                {projectVideos.length === 0 ? (
                  <EmptyState title="Aucune vidéo" description="Liez une vidéo YouTube à ce projet depuis le module Vidéos." />
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {projectVideos.map((v) => (
                      <div key={v.id} className="rounded-2xl bg-surface2 border border-line overflow-hidden">
                        {v.thumbnail_url && <img src={v.thumbnail_url} alt="" className="w-full h-24 object-cover" loading="lazy" />}
                        <p className="text-xs font-semibold p-2.5 line-clamp-2">{v.title}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h3 className="font-display italic font-extrabold uppercase text-lg mb-3 flex items-center gap-2"><Music className="w-4 h-4 text-accent" /> Morceaux liés</h3>
                {projectSongs.length === 0 ? (
                  <EmptyState title="Aucun morceau" description="Liez un morceau à ce projet depuis le module Morceaux." />
                ) : (
                  <ul className="space-y-1.5">
                    {projectSongs.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                        <Music className="w-4 h-4 text-ink2 shrink-0" />
                        <span className="flex-1 truncate text-sm font-medium">{s.title}</span>
                        <span className="text-xs text-ink3">{s.release_year ?? ""}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === "resources" && (
            projectResources.length === 0 ? (
              <EmptyState title="Aucune ressource" description="Les fichiers liés à ce projet apparaîtront ici." />
            ) : (
              <ul className="space-y-1.5">
                {projectResources.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                    <FolderOpen className="w-4 h-4 text-ink2 shrink-0" />
                    <span className="flex-1 truncate text-sm font-medium">{r.title}</span>
                    <Pill>{r.resource_type ?? "fichier"}</Pill>
                  </li>
                ))}
              </ul>
            )
          )}

          {tab === "notes" && (
            projectNotes.length === 0 ? (
              <EmptyState title="Aucune note" description="Les notes liées à ce projet apparaîtront ici." />
            ) : (
              <ul className="space-y-1.5">
                {projectNotes.map((n) => (
                  <li key={n.id} className="bg-surface2 border border-line rounded-xl px-3.5 py-3">
                    <p className="text-sm font-semibold">{n.title ?? "Sans titre"}</p>
                    <p className="text-xs text-ink3 mt-0.5">{relativeTime(n.updated_at)}</p>
                  </li>
                ))}
              </ul>
            )
          )}

          {tab === "history" && (
            versionsQ.isLoading ? (
              <LoadingBlock label="Chargement de l'historique…" />
            ) : (versionsQ.data ?? []).length === 0 ? (
              <EmptyState title="Aucune version" description="Chaque modification crée une version restaurable. Modifiez le projet pour en générer." />
            ) : (
              <ul className="space-y-2">
                {(versionsQ.data ?? []).map((v) => (
                  <li key={v.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                    <History className="w-4 h-4 text-ink2 shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold">Version {v.version_number}</span>
                      <span className="block text-xs text-ink3">{relativeTime(v.created_at)} · « {v.snapshot?.title ?? "—"} »</span>
                    </span>
                    <Btn variant="subtle" size="sm" onClick={() => restoreVersion(v.snapshot)}>
                      <RotateCcw className="w-3.5 h-3.5" /> Restaurer
                    </Btn>
                  </li>
                ))}
              </ul>
            )
          )}
        </div>

        <Confirm
          open={confirmArchive}
          title="Archiver le projet ?"
          message={`« ${project.title} » sera archivé. Vous pourrez le retrouver dans la liste des projets.`}
          confirmLabel="Archiver"
          danger={false}
          onConfirm={archive}
          onCancel={() => setConfirmArchive(false)}
        />
        <Confirm
          open={confirmDelete}
          title="Supprimer le projet ?"
          message={`« ${project.title} » sera déplacé dans la corbeille.`}
          confirmLabel="Mettre à la corbeille"
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      </motion.div>
    </motion.div>
  );
}

function InfoCell({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="bg-surface2 border border-line rounded-2xl p-3.5">
      <Icon className="w-4 h-4 text-ink3 mb-1.5" />
      <p className="text-[11px] uppercase tracking-wider text-ink3 font-semibold">{label}</p>
      <p className="text-sm font-semibold truncate mt-0.5">{value}</p>
    </div>
  );
}

function ProjectTasks({ projectId, tasks, loading, onChanged }: { projectId: string; tasks: any[]; loading: boolean; onChanged: () => void }) {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const toast = useToast();
  const [newTitle, setNewTitle] = useState("");

  if (loading) return <LoadingBlock label="Chargement des tâches…" />;

  const addTask = async () => {
    if (!newTitle.trim() || !user || !workspace) return;
    await db.insertRow("tasks", {
      owner_id: user.id,
      workspace_id: workspace.id,
      project_id: projectId,
      title: newTitle.trim(),
      status: "todo",
      priority: "normal",
      position: tasks.length,
    });
    setNewTitle("");
    toast.ok("Tâche ajoutée");
    onChanged();
  };

  const toggle = async (t: any) => {
    await db.updateRow("tasks", t.id, {
      status: t.status === "done" ? "todo" : "done",
      completed_at: t.status === "done" ? null : new Date().toISOString(),
    }, t.updated_at);
    onChanged();
  };

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addTask()}
          placeholder="Nouvelle tâche pour ce projet…"
          className="flex-1 bg-surface2 border border-line rounded-xl px-3.5 py-3 text-sm outline-none focus:border-accent/60 min-h-[48px]"
        />
        <Btn onClick={addTask} disabled={!newTitle.trim()}><Plus className="w-4 h-4" /></Btn>
      </div>
      {tasks.length === 0 ? (
        <EmptyState title="Aucune tâche" description="Ajoutez les étapes de production de ce projet." />
      ) : (
        <ul className="space-y-1.5">
          {tasks.map((t) => (
            <li key={t.id}>
              <button onClick={() => toggle(t)} className="w-full flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3 text-left min-h-[48px]">
                <span className={cn("w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0", t.status === "done" ? "bg-accent border-accent text-night" : "border-line2")}>
                  {t.status === "done" && <Check className="w-4 h-4" />}
                </span>
                <span className={cn("flex-1 text-sm", t.status === "done" && "line-through text-ink3")}>{t.title}</span>
                <PriorityPill priority={t.priority} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
