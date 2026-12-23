import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  History,
  Music,
  Pencil,
  Plus,
  Star,
  StickyNote,
  Trash2,
  Video,
} from "lucide-react";
import { Page } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate } from "../../app/router";
import { Badge, Btn, ConfirmBtn, Empty, Input, Seg, cx } from "../../components/ui";
import { ProgressRing, SaveState, Waveform } from "../../components/rack";
import { Cover, ProjectForm, statusTone } from "./ProjectsPage";
import {
  loadIdeas,
  loadNotes,
  loadProjects,
  loadResources,
  loadSongs,
  loadTasks,
  update as updateRow,
} from "../../services/domain";
import { fetchAll, listVersions, softDelete, toggleFavorite, type Row } from "../../services/core";
import { frShort, isOverdue, parseDate } from "../../lib/dates";

type Tab = "apercu" | "taches" | "medias" | "ressources" | "notes" | "histoire";

const TABS: { key: Tab; label: string }[] = [
  { key: "apercu", label: "Vue d'ensemble" },
  { key: "taches", label: "Tâches" },
  { key: "medias", label: "Vidéos et morceaux" },
  { key: "ressources", label: "Ressources" },
  { key: "notes", label: "Notes" },
  { key: "histoire", label: "Historique" },
];

export function ProjectDetail({ id }: { id: string }) {
  const app = useApp();
  const save = useSave();
  const [tab, setTab] = useState<Tab>("apercu");
  const [edit, setEdit] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");

  const projects = useRows("projects", loadProjects);
  const tasks = useRows("tasks", loadTasks);
  const resources = useRows("resources", loadResources);
  const songs = useRows("songs", loadSongs);
  const notes = useRows("notes", loadNotes);
  const ideas = useRows("ideas", loadIdeas);
  const versions = useQuery({
    queryKey: ["versions", "projects", id, app.uid],
    queryFn: () => listVersions("projects", id),
    enabled: !!app.uid,
  });
  const activity = useRows("activite-projet", (ctx) =>
    fetchAll<Row>("activity_log", {
      eq: { owner_id: ctx.uid, entity_id: id },
      order: { column: "created_at", asc: false },
      limit: 30,
    }),
  );

  const project = (projects.data ?? []).find((p) => p.id === id);
  const projectTasks = (tasks.data ?? []).filter((t) => t.project_id === id);
  const projectVideos = (resources.data ?? []).filter(
    (r) => r.resource_type === "youtube" && (r.metadata?.project === id || r.project_id === id),
  );
  const projectFiles = (resources.data ?? []).filter((r) => r.resource_type !== "youtube" && r.metadata?.project === id);
  const projectSongs = (songs.data ?? []).filter((s) => s.metadata?.project === id || s.project_id === id);
  const projectNotes = (notes.data ?? []).filter((n) => n.content?.project === id || n.project_id === id);
  const projectIdeas = (ideas.data ?? []).filter((i) => i.content?.project === id || i.converted_project_id === id);

  const done = projectTasks.filter((t) => t.status === "terminé").length;
  const [saving, setSaving] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    if (project && (project.progress ?? 0) >= 100 && projectTasks.length && done === projectTasks.length) {
      setCelebrate(true);
      const t = setTimeout(() => setCelebrate(false), 3600);
      return () => clearTimeout(t);
    }
  }, [done, projectTasks.length, project?.progress]); // eslint-disable-line react-hooks/exhaustive-deps

  if (projects.isLoading)
    return (
      <Page>
        <div className="rack rounded-[6px] p-6">
          <div className="h-40 w-full animate-pulse rounded bg-[#15191f]" />
        </div>
      </Page>
    );
  if (!project)
    return (
      <Page>
        <Empty art="folder" title="Projet introuvable" action={<Btn onClick={() => navigate("/projets")}>Retour aux projets</Btn>}>
          Il a peut-être été supprimé ou restauré depuis la corbeille.
        </Empty>
      </Page>
    );

  const savePatch = async (patch: Row, message?: string) => {
    setSaving("saving");
    const res = await save(
      () => updateRow(app.ctx, "projects", project.id, patch, project.updated_at, "projects", project),
      { success: message },
    );
    setSaving(res.ok ? "saved" : "error");
    setTimeout(() => setSaving("idle"), 2400);
    projects.refetch();
    return res.ok;
  };

  const addTask = async () => {
    const title = taskTitle.trim();
    if (!title) return;
    setTaskTitle("");
    await save(
      () =>
        import("../../services/core").then((c) =>
          c.insertRow("tasks", {
            owner_id: app.uid,
            workspace_id: app.workspaceId,
            project_id: project.id,
            title,
            status: "à faire",
            priority: "normal",
            position: projectTasks.length,
            metadata: {},
          }),
        ),
      { success: "Tâche ajoutée" },
    );
    tasks.refetch();
  };

  const subtasks = (project.metadata?.subtasks ?? []) as { title: string; done: boolean }[];

  return (
    <div className="relative">
      <AnimatePresence>
        {celebrate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-void/80 backdrop-blur-sm"
          >
            <Waveform bars={40} level={1} height={90} className="w-4/5 max-w-lg" />
            <p className="display mt-6 text-4xl text-signal sm:text-6xl">Projet terminé</p>
            <p className="scre mt-2">100 % · publication bouclée</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------------------------------------------------------- bannière */}
      <section className="relative isolate overflow-hidden border-b border-engrave">
        <div className="absolute inset-0">
          <Cover title={project.title} path={project.cover_path} className="opacity-40" />
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,7,8,.75),rgba(6,7,8,.95))]" />
        <div className="grain-layer" />
        <div className="relative mx-auto w-full max-w-[1440px] px-4 pt-4 pb-6 sm:px-6 sm:pt-6">
          <button onClick={() => navigate("/projets")} className="scre flex items-center gap-1.5 hover:text-chalk">
            <ArrowLeft size={13} /> Projets
          </button>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color={statusTone(project.status, app.statuses)}>{project.status || "Sans statut"}</Badge>
                {project.priority && project.priority !== "normal" && (
                  <Badge color="#FF7A1A">{priorityLabel(project.priority)}</Badge>
                )}
                {project.due_date && (
                  <span className={cx("scre", isOverdue(project.due_date) && "text-clip")}>
                    échéance {frShort(parseDate(project.due_date)!)}
                  </span>
                )}
                <SaveState state={saving} />
              </div>
              <h1 className="display mt-2 text-[clamp(2.2rem,8vw,4.2rem)] text-chalk">{project.title}</h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-screen">
                {project.description || "Aucune description."}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <ProgressRing value={project.progress ?? 0} size={76} stroke={6} label={`${Math.round(project.progress ?? 0)}%`} sub="avancement" />
              <div className="flex flex-col gap-2">
                <Btn size="sm" onClick={() => setEdit(true)}>
                  <Pencil size={14} /> Modifier
                </Btn>
                <div className="flex gap-2">
                  <Btn
                    size="sm"
                    onClick={() =>
                      save(() => toggleFavorite("projects", project.id, true), { success: "Ajouté aux favoris" })
                    }
                  >
                    <Star size={14} />
                  </Btn>
                  <ConfirmBtn
                    label={<Trash2 size={14} />}
                    confirmLabel="Déplacer en corbeille"
                    onConfirm={async () => {
                      const ok = await save(() => softDelete("projects", project), { success: "Projet envoyé à la corbeille" });
                      if (ok.ok) navigate("/projets");
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <Seg<Tab> value={tab} onChange={setTab} options={TABS.map((t) => ({ value: t.key, label: t.label }))} className="mt-5" />
        </div>
      </section>

      <Page className="pt-5">
        {tab === "apercu" && (
          <div className="grid gap-3 lg:grid-cols-12">
            <div className="rack rounded-[6px] p-5 lg:col-span-7">
              <p className="scre mb-3">Planification</p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Info label="Début" value={project.start_date ? frShort(parseDate(project.start_date)!) : "—"} />
                <Info label="Échéance" value={project.due_date ? frShort(parseDate(project.due_date)!) : "—"} />
                <Info label="Statut" value={project.status || "—"} />
                <Info label="Tâches" value={`${done} / ${projectTasks.length}`} />
                <Info label="Priorité" value={priorityLabel(project.priority)} />
                <Info label="Modifié" value={new Date(project.updated_at).toLocaleDateString("fr-FR")} />
              </div>

              <div className="mt-5 border-t border-engrave pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="scre">Avancement</p>
                  <span className="tnum text-sm text-chalk">{Math.round(project.progress ?? 0)} %</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(project.progress ?? 0)}
                  onChange={() => setSaving("dirty")}
                  onMouseUp={(e) => savePatch({ progress: Number((e.target as HTMLInputElement).value) }, "Avancement enregistré")}
                  onTouchEnd={(e) => savePatch({ progress: Number((e.target as HTMLInputElement).value) }, "Avancement enregistré")}
                  className="w-full"
                  aria-label="Avancement du projet"
                />
                <p className="mt-2 text-xs text-screen">
                  L'avancement se recalcule aussi automatiquement selon l'état des tâches du projet.
                </p>
              </div>

              {subtasks.length > 0 && (
                <div className="mt-5 border-t border-engrave pt-4">
                  <p className="scre mb-3">Sous-tâches</p>
                  <ul className="flex flex-col gap-1.5">
                    {subtasks.map((s, i) => (
                      <li key={i} className="flex items-center gap-3">
                        <button
                          onClick={() =>
                            savePatch(
                              {
                                metadata: {
                                  ...project.metadata,
                                  subtasks: subtasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
                                },
                              },
                              "Sous-tâche mise à jour",
                            )
                          }
                          className={cx(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] border",
                            s.done ? "border-signal bg-signal text-void" : "border-engrave",
                          )}
                          aria-label={s.done ? "Rouvrir" : "Terminer"}
                        >
                          {s.done && <Check size={13} strokeWidth={3} />}
                        </button>
                        <span className={cx("text-sm", s.done ? "text-screen line-through" : "text-chalk")}>{s.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 lg:col-span-5">
              <div className="rack rounded-[6px] p-5">
                <p className="scre mb-3">Liens du projet</p>
                <ul className="flex flex-col gap-2 text-sm">
                  <LinkRow icon={<Video size={15} />} label={`${projectVideos.length} vidéo(s)`} onClick={() => setTab("medias")} />
                  <LinkRow icon={<Music size={15} />} label={`${projectSongs.length} morceau(x)`} onClick={() => setTab("medias")} />
                  <LinkRow icon={<StickyNote size={15} />} label={`${projectNotes.length} note(s)`} onClick={() => setTab("notes")} />
                  <LinkRow icon={<History size={15} />} label={`${projectIdeas.length} idée(s) rattachée(s)`} onClick={() => navigate("/idees")} />
                  <LinkRow icon={<CalendarClock size={15} />} label="Voir au calendrier" onClick={() => navigate("/calendrier")} />
                </ul>
              </div>

              <div className="rack rounded-[6px] p-5">
                <p className="scre mb-3">Ajouter une tâche</p>
                <div className="flex gap-2">
                  <Input
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addTask()}
                    placeholder="Ex. Monter l'intro"
                  />
                  <Btn variant="signal" onClick={addTask} disabled={!taskTitle.trim()}>
                    <Plus size={15} />
                  </Btn>
                </div>
                <ul className="mt-3 flex flex-col gap-1.5">
                  {projectTasks.slice(0, 5).map((t) => (
                    <li key={t.id} className="flex items-center gap-2.5 text-sm">
                      <span className={cx("h-2 w-2 rounded-full", t.status === "terminé" ? "bg-signal" : "bg-engrave")} />
                      <span className={cx("truncate", t.status === "terminé" ? "text-screen line-through" : "text-chalk")}>
                        {t.title}
                      </span>
                    </li>
                  ))}
                  {!projectTasks.length && <li className="text-xs text-screen">Aucune tâche.</li>}
                </ul>
              </div>
            </div>
          </div>
        )}

        {tab === "taches" && (
          <div className="rack rounded-[6px] p-5">
            <div className="mb-4 flex gap-2">
              <Input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTask()}
                placeholder="Nouvelle tâche du projet…"
              />
              <Btn variant="signal" onClick={addTask} disabled={!taskTitle.trim()}>
                <Plus size={15} /> Ajouter
              </Btn>
            </div>
            {projectTasks.length === 0 ? (
              <Empty art="wave" title="Aucune tâche">
                Ajoute les étapes de production pour suivre l'avancement automatique.
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {projectTasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    row={t}
                    onToggle={async () => {
                      const doneNow = t.status === "terminé";
                      await save(
                        () =>
                          updateRow(
                            app.ctx,
                            "tasks",
                            t.id,
                            { status: doneNow ? "à faire" : "terminé", completed_at: doneNow ? null : new Date().toISOString() },
                            t.updated_at,
                            "tasks",
                            t,
                          ),
                        { success: doneNow ? "Tâche rouverte" : "Tâche terminée" },
                      );
                      tasks.refetch();
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "medias" && (
          <div className="flex flex-col gap-3">
            <div className="rack rounded-[6px] p-5">
              <p className="scre mb-3">Vidéos YouTube liées</p>
              {projectVideos.length === 0 ? (
                <p className="text-sm text-screen">
                  Aucune vidéo rattachée.{" "}
                  <button className="text-signal underline" onClick={() => navigate("/videos?nouveau=1")}>
                    Ajouter une URL
                  </button>
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {projectVideos.map((v) => (
                    <button key={v.id} onClick={() => navigate("/videos")} className="overflow-hidden rounded-[5px] border border-engrave text-left hover:border-signal/50">
                      <span className="block aspect-video bg-[#0b0e12]">
                        {v.thumbnail_url && <img src={v.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover" />}
                      </span>
                      <span className="block truncate px-2.5 py-2 text-xs text-chalk">{v.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="rack rounded-[6px] p-5">
              <p className="scre mb-3">Morceaux liés</p>
              {projectSongs.length === 0 ? (
                <p className="text-sm text-screen">Aucun morceau rattaché à ce projet.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {projectSongs.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 rounded-[5px] border border-engrave px-3 py-2.5">
                      <Music size={15} className="text-signal" />
                      <span className="flex-1 truncate text-sm text-chalk">{s.title}</span>
                      <span className="scre">{s.release_year || ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === "ressources" && (
          <div className="rack rounded-[6px] p-5">
            {projectFiles.length === 0 ? (
              <Empty art="folder" title="Aucune ressource" action={<Btn onClick={() => navigate("/bibliotheque?nouveau=1")}>Importer un fichier</Btn>}>
                Images, MP3, PDF et documents rattachés à ce projet.
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {projectFiles.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-[5px] border border-engrave px-3 py-2.5">
                    <span className="scre w-16 shrink-0">{r.resource_type || "fichier"}</span>
                    <span className="flex-1 truncate text-sm text-chalk">{r.title}</span>
                    {r.source_url && (
                      <a href={r.source_url} target="_blank" rel="noreferrer" className="scre text-signal">
                        ouvrir
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "notes" && (
          <div className="rack rounded-[6px] p-5">
            {projectNotes.length === 0 ? (
              <Empty art="bulb" title="Aucune note" action={<Btn onClick={() => navigate("/carnet?nouveau=1")}>Écrire une note</Btn>}>
                Les notes du carnet rattachées à ce projet apparaîtront ici.
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {projectNotes.map((n) => (
                  <li key={n.id}>
                    <button onClick={() => navigate(`/carnet/${n.id}`)} className="w-full rounded-[5px] border border-engrave px-3 py-3 text-left hover:border-signal/50">
                      <span className="block font-display text-lg font-extrabold text-chalk uppercase italic">{n.title || "Sans titre"}</span>
                      <span className="mt-1 block truncate text-xs text-screen">
                        {String(n.content?.notes ?? "").replace(/<[^>]+>/g, "").slice(0, 120) || "…"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "histoire" && (
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rack rounded-[6px] p-5">
              <p className="scre mb-3">Versions (5 dernières)</p>
              {versions.isLoading && <p className="text-sm text-screen">Chargement…</p>}
              {(versions.data?.length ?? 0) === 0 && !versions.isLoading && (
                <p className="text-sm text-screen">Aucune version enregistrée pour l'instant.</p>
              )}
              <ul className="flex flex-col gap-2">
                {(versions.data ?? []).map((v) => (
                  <li key={v.id} className="flex items-center gap-3 rounded-[5px] border border-engrave px-3 py-2.5">
                    <span className="tnum font-display text-lg font-extrabold text-signal">v{v.version_number}</span>
                    <span className="flex-1 truncate text-xs text-screen">
                      {new Date(v.created_at).toLocaleString("fr-FR")}
                    </span>
                    <Btn
                      size="sm"
                      onClick={async () => {
                        const snap = { ...v.snapshot };
                        delete snap.__table;
                        delete snap.updated_at;
                        delete snap.created_at;
                        const ok = await save(
                          () => updateRow(app.ctx, "projects", project.id, snap, project.updated_at, "projects", project),
                          { success: "Version restaurée" },
                        );
                        if (ok.ok) {
                          projects.refetch();
                          versions.refetch();
                        }
                      }}
                    >
                      Restaurer
                    </Btn>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rack rounded-[6px] p-5">
              <p className="scre mb-3">Activité</p>
              <ul className="flex flex-col gap-2">
                {(activity.data ?? []).map((a) => (
                  <li key={a.id} className="flex items-baseline gap-3 text-sm">
                    <span className="scre w-16 shrink-0">{a.action}</span>
                    <span className="flex-1 truncate text-chalk">{a.summary}</span>
                    <span className="scre shrink-0">{new Date(a.created_at).toLocaleDateString("fr-FR")}</span>
                  </li>
                ))}
                {!activity.data?.length && <li className="text-sm text-screen">Journal vide.</li>}
              </ul>
            </div>
          </div>
        )}
      </Page>

      <ProjectForm
        open={edit}
        row={project}
        statuses={app.statuses.map((s) => ({ label: s.label, color: s.color || "#94A0AD" }))}
        folders={[]}
        tags={[]}
        artists={[]}
        onClose={() => setEdit(false)}
        onSaved={() => {
          setEdit(false);
          projects.refetch();
        }}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="scre">{label}</p>
      <p className="mt-1 truncate text-sm text-chalk">{value}</p>
    </div>
  );
}

function LinkRow({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 rounded-[5px] px-2 py-2.5 text-left hover:bg-[#0e1218]">
        <span className="text-signal">{icon}</span>
        <span className="flex-1 text-sm text-chalk">{label}</span>
      </button>
    </li>
  );
}

function TaskRow({ row, onToggle }: { row: Row; onToggle: () => void }) {
  const done = row.status === "terminé";
  return (
    <li className="flex items-center gap-3 rounded-[5px] border border-engrave px-3 py-2.5">
      <button
        onClick={onToggle}
        aria-label={done ? "Rouvrir" : "Terminer"}
        className={cx(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border",
          done ? "border-signal bg-signal text-void" : "border-engrave hover:border-signal",
        )}
      >
        {done && <Check size={14} strokeWidth={3} />}
      </button>
      <span className={cx("flex-1 truncate text-sm", done ? "text-screen line-through" : "text-chalk")}>{row.title}</span>
      {row.due_at && (
        <span className={cx("scre", isOverdue(row.due_at) && "text-clip")}>{frShort(parseDate(row.due_at)!)}</span>
      )}
      {row.priority && row.priority !== "normal" && <Badge color="#FF7A1A">{priorityLabel(row.priority)}</Badge>}
    </li>
  );
}

export function priorityLabel(p?: string | null) {
  switch (p) {
    case "low":
      return "Basse";
    case "high":
      return "Haute";
    case "urgent":
      return "Urgente";
    default:
      return "Normale";
  }
}


