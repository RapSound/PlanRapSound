import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  ExternalLink,
  Film,
  History,
  Link2,
  NotebookPen,
  Play,
  Plus,
  Star,
  Trash2,
  Video,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Panel,
  ProgressBar,
  Select,
  SkeletonList,
  Tabs,
  Textarea,
} from "../../components/ui";
import {
  extractYouTubeId,
  frDate,
  frShort,
  frTime,
  isLate,
  priorityLabel,
  ytThumbnail,
  ytWatch,
} from "../../lib/format";
import type { Note, Project, Resource, Song, Task } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";
import coverDefault from "../../assets/cover-default.jpg";

const TABS = [
  { key: "apercu", label: "Vue d'ensemble" },
  { key: "taches", label: "Tâches" },
  { key: "medias", label: "Médias" },
  { key: "ressources", label: "Ressources" },
  { key: "notes", label: "Notes" },
  { key: "historique", label: "Historique" },
];

export function ProjectDetail() {
  const { id = "" } = useParams();
  const { state, ready } = useWorkspace();
  const navigate = useNavigate();
  const [tab, setTab] = useState("apercu");
  const [conflict, setConflict] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);

  const project = state.projects.find((p) => p.id === id);
  const prevUpdatedAt = useMemo(() => project?.updated_at, [project?.updated_at]);
  const [draft, setDraft] = useState<Partial<Project>>({});

  useEffect(() => {
    if (project) setDraft({});
  }, [project?.updated_at]);

  if (!project) {
    return (
      <div className="p-6">
        {ready ? (
          <Panel>
            <EmptyState
              title="Projet introuvable"
              description="Ce projet a peut-être été supprimé ou se trouve dans la corbeille."
              action={
                <Button onClick={() => navigate("/projets")}>
                  <ArrowLeft size={16} /> Retour aux projets
                </Button>
              }
            />
          </Panel>
        ) : (
          <SkeletonList rows={6} />
        )}
      </div>
    );
  }

  const patch = (p: Partial<Project>) => setDraft((d) => ({ ...d, ...p }));

  const save = () => {
    if (Object.keys(draft).length === 0) return;
    setSaving(true);
    workspaceStore.pushVersion(
      "projects",
      project.id,
      { title: project.title, status: project.status, progress: project.progress, description: project.description },
      "Modification de la fiche",
    );
    const res = workspaceStore.update<Project>("projects", project.id, draft, prevUpdatedAt);
    setSaving(false);
    if (!res.ok) setConflict(res.current);
    else setDraft({});
  };

  const forceSave = () => {
    workspaceStore.update<Project>("projects", project.id, draft);
    setDraft({});
    setConflict(null);
  };

  const merged: Project = { ...project, ...draft };
  const dirty = Object.keys(draft).length > 0;
  const tasks = state.tasks.filter((t) => t.project_id === project.id && !workspaceStore.isTrashed("tasks", t.id));
  const resources = state.resources.filter(
    (r) => !workspaceStore.isTrashed("resources", r.id) && (r.metadata?.project ?? merged.metadata?.project) === project.id,
  );
  const notes = state.notes.filter((n) => !workspaceStore.isTrashed("notes", n.id) && n.content?.project === project.id);
  const versions = workspaceStore.versionsFor("projects", project.id);

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="relative border-b border-line bg-surface">
        <img
          src={coverDefault}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-[0.13]"
        />
        <div className="relative px-4 pt-4 sm:px-6">
          <Link
            to="/projets"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink2 hover:text-ink"
          >
            <ArrowLeft size={15} /> Tous les projets
          </Link>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4 pb-4">
            <div className="min-w-0 flex-1">
              <input
                value={merged.title}
                onChange={(e) => patch({ title: e.target.value })}
                aria-label="Titre du projet"
                className="display w-full rounded-md bg-transparent text-[31px] uppercase outline-none focus:bg-surface2 sm:text-[43px]"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink2">
                <Badge dot={state.project_statuses.find((s) => s.label === merged.status)?.color}>
                  {merged.status}
                </Badge>
                <span>Priorité {priorityLabel(merged.priority).toLowerCase()}</span>
                <span>·</span>
                <span className={isLate(merged.due_date) && merged.progress < 100 ? "font-semibold text-studio" : ""}>
                  {merged.due_date ? `Échéance ${frShort(merged.due_date)}` : "Sans échéance"}
                </span>
                {merged.start_date && (
                  <>
                    <span>·</span>
                    <span>Démarré le {frShort(merged.start_date)}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => workspaceStore.toggleFavorite("projects", project.id)}
                aria-label="Favori"
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink2 hover:border-linestrong"
              >
                <Star
                  size={17}
                  className={workspaceStore.isFavorite("projects", project.id) ? "fill-[#D97706] text-[#D97706]" : ""}
                />
              </button>
              <button
                onClick={() => {
                  workspaceStore.softDelete("projects", project.id);
                  navigate("/projets");
                }}
                aria-label="Envoyer à la corbeille"
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink2 hover:border-[#f3b4b4] hover:text-[#b91c1c]"
              >
                <Trash2 size={17} />
              </button>
              <AnimatePresence>
                {dirty && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    className="flex items-center gap-2"
                  >
                    <Button variant="ghost" onClick={() => setDraft({})}>
                      Annuler
                    </Button>
                    <Button variant="primary" onClick={save} disabled={saving}>
                      {saving ? "Envoi…" : "Enregistrer"}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="max-w-md pb-4">
            <div className="mb-1.5 flex items-center justify-between text-[12px] text-ink2">
              <span className="smallcaps text-[10px]">Avancement</span>
              <span className="tnum font-semibold">{merged.progress}%</span>
            </div>
            <ProgressBar value={merged.progress} />
          </div>
        </div>

        <Tabs tabs={TABS} value={tab} onChange={setTab} />
      </div>

      <div className="p-4 sm:p-6">
        {tab === "apercu" && (
          <div className="grid gap-4 lg:grid-cols-12">
            <Panel className="p-4 lg:col-span-7">
              <h3 className="smallcaps mb-3 text-[11px] text-ink2">Description</h3>
              <Textarea
                value={merged.description ?? ""}
                onChange={(e) => patch({ description: e.target.value })}
                placeholder="Contexte, contraintes, références de production…"
                className="min-h-32"
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Statut">
                  <Select
                    value={merged.status}
                    onChange={(e) => {
                      patch({ status: e.target.value });
                      if (e.target.value === "Terminé") patch({ progress: 100, completed_at: new Date().toISOString() });
                    }}
                  >
                    {state.project_statuses.map((s) => (
                      <option key={s.id} value={s.label}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={`Progression — ${merged.progress}%`}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={merged.progress}
                    onChange={(e) => patch({ progress: Number(e.target.value) })}
                    aria-label="Progression"
                    className="mt-3 w-full accent-[#FF0033]"
                  />
                </Field>
                <Field label="Échéance">
                  <Input
                    type="date"
                    value={(merged.due_date ?? "").slice(0, 10)}
                    onChange={(e) => patch({ due_date: e.target.value || null })}
                  />
                </Field>
                <Field label="Priorité">
                  <Select value={merged.priority} onChange={(e) => patch({ priority: e.target.value as Project["priority"] })}>
                    {(["low", "normal", "high", "urgent"] as const).map((p) => (
                      <option key={p} value={p}>
                        {priorityLabel(p)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Panel>

            <div className="space-y-4 lg:col-span-5">
              <Panel className="p-4">
                <h3 className="smallcaps mb-3 text-[11px] text-ink2">Sous-tâches du preset</h3>
                <SubtaskList project={merged} />
              </Panel>
              <Panel className="p-4">
                <h3 className="smallcaps mb-3 text-[11px] text-ink2">Activité</h3>
                <ul className="space-y-2.5">
                  {state.activity_log
                    .filter((a) => a.entity_id === project.id)
                    .slice(0, 5)
                    .map((a) => (
                      <li key={a.id} className="text-[13px] leading-5 text-ink2">
                        {a.summary}
                        <span className="ml-2 text-[11.5px] text-ink3">{frTime(a.created_at)}</span>
                      </li>
                    ))}
                  {state.activity_log.filter((a) => a.entity_id === project.id).length === 0 && (
                    <li className="text-[13px] text-ink3">Aucune activité enregistrée.</li>
                  )}
                </ul>
              </Panel>
            </div>
          </div>
        )}

        {tab === "taches" && <ProjectTasks project={merged} tasks={tasks} />}
        {tab === "medias" && <ProjectMedias project={merged} />}
        {tab === "ressources" && <ProjectResources project={merged} resources={resources} />}
        {tab === "notes" && <ProjectNotes project={merged} notes={notes} />}
        {tab === "historique" && <ProjectHistory versions={versions} project={merged} />}
      </div>

      {/* Résolution de conflit optimiste */}
      <Modal
        open={!!conflict}
        onClose={() => setConflict(null)}
        title="Conflit de modification"
        footer={
          <>
            <Button
              onClick={() => {
                setDraft({});
                setConflict(null);
              }}
            >
              Recharger la version du serveur
            </Button>
            <Button variant="primary" onClick={forceSave}>
              Écraser en conscience
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber" />
          <div className="text-[13.5px] leading-6 text-ink2">
            Cette fiche a été modifiée ailleurs depuis ta lecture (
            <strong className="text-ink">{conflict ? frTime(conflict.updated_at) : ""}</strong>). Ta version
            n'a pas été enregistrée. Recharge pour adopter la dernière version, ou écrase explicitement avec
            ta version.
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SubtaskList({ project }: { project: Project }) {
  const subs = (project.metadata?.subtasks as { title: string; done: boolean }[] | undefined) ?? [];
  if (!subs.length)
    return <p className="text-[13px] text-ink3">Aucune sous-tâche. Ajoute des étapes depuis la création du projet.</p>;
  const toggle = (i: number) => {
    const next = subs.map((s, idx) => (idx === i ? { ...s, done: !s.done } : s));
    workspaceStore.pushVersion("projects", project.id, { metadata: project.metadata }, "Sous-tâches");
    workspaceStore.update<Project>("projects", project.id, { metadata: { ...project.metadata, subtasks: next } });
  };
  return (
    <ul className="space-y-2">
      {subs.map((s, i) => (
        <li key={s.title} className="flex items-center gap-2.5">
          <button
            onClick={() => toggle(i)}
            aria-label={s.done ? `Réouvrir ${s.title}` : `Terminer ${s.title}`}
            className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${
              s.done ? "border-teal bg-teal text-white" : "border-linestrong"
            }`}
          >
            {s.done && (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                <path d="M4 12.5l5.5 5.5L20 6.5" />
              </svg>
            )}
          </button>
          <span className={`text-[13.5px] ${s.done ? "text-ink3 line-through" : "text-ink"}`}>{s.title}</span>
        </li>
      ))}
    </ul>
  );
}

function ProjectTasks({ project, tasks }: { project: Project; tasks: Task[] }) {
  const [title, setTitle] = useState("");
  const add = () => {
    if (!title.trim()) return;
    workspaceStore.insert<Task>("tasks", {
      project_id: project.id,
      parent_task_id: null,
      title: title.trim(),
      description: null,
      status: "todo",
      priority: "normal",
      due_at: null,
      completed_at: null,
      position: tasks.length,
      metadata: {},
    });
    setTitle("");
  };
  return (
    <Panel className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Ajouter une tâche à ce projet…"
          className="h-10 flex-1 text-[13.5px]"
        />
        <Button size="sm" variant="primary" onClick={add} disabled={!title.trim()}>
          <Plus size={15} /> Ajouter
        </Button>
      </div>
      {tasks.length === 0 ? (
        <EmptyState
          title="Aucune tâche"
          description="Découpe le projet en étapes courtes pour suivre l'avancement au quotidien."
          icon={<CheckSquare size={44} strokeWidth={1.2} />}
        />
      ) : (
        <ul className="divide-y divide-line">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3">
              <button
                aria-label="Basculer"
                onClick={() =>
                  workspaceStore.update<Task>("tasks", t.id, {
                    status: t.status === "done" ? "todo" : "done",
                    completed_at: t.status === "done" ? null : new Date().toISOString(),
                  })
                }
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${
                  t.status === "done" ? "border-teal bg-teal text-white" : "border-linestrong"
                }`}
              >
                {t.status === "done" && (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
                    <path d="M4 12.5l5.5 5.5L20 6.5" />
                  </svg>
                )}
              </button>
              <span className={`flex-1 text-[14px] ${t.status === "done" ? "text-ink3 line-through" : ""}`}>
                {t.title}
              </span>
              <Badge tone={t.status === "doing" ? "blue" : t.status === "done" ? "teal" : "neutral"}>
                {t.status === "done" ? "Terminée" : t.status === "doing" ? "En cours" : "À faire"}
              </Badge>
              <span className="hidden text-[12.5px] text-ink2 sm:block">
                {t.due_at ? frShort(t.due_at) : "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ProjectMedias({ project }: { project: Project }) {
  const { state } = useWorkspace();
  const videos = state.resources.filter(
    (r) => r.resource_type === "video" && (r.metadata?.project as string | undefined) === project.id,
  );
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="text-[15px] font-semibold">Vidéos liées</h3>
          <p className="text-[13px] text-ink2">
            Ajoute un lien YouTube pour prévisualiser la vidéo. Aucun téléchargement ni extraction audio.
          </p>
        </div>
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Video size={16} /> Ajouter une vidéo
        </Button>
      </Panel>

      {videos.length === 0 ? (
        <Panel>
          <EmptyState
            title="Aucune vidéo liée"
            description="Colle un lien YouTube (watch, youtu.be, shorts, embed ou live) pour l'associer au projet."
            icon={<Film size={44} strokeWidth={1.2} />}
          />
        </Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => {
            const vid = extractYouTubeId(v.source_url ?? v.title ?? "");
            return (
              <Panel key={v.id} className="overflow-hidden">
                <div className="relative aspect-video bg-surface2">
                  {vid ? (
                    <img src={ytThumbnail(vid)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full place-items-center text-ink3">
                      <Play size={30} />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <div className="truncate text-[14px] font-semibold">{v.title}</div>
                  <div className="mt-1 text-[12.5px] text-ink2">{v.description ?? "Sans description"}</div>
                  <div className="mt-2.5 flex gap-2">
                    {vid && (
                      <a
                        href={ytWatch(vid)}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold hover:bg-surface2"
                      >
                        <ExternalLink size={14} /> Ouvrir
                      </a>
                    )}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <AddVideoModal open={open} onClose={() => setOpen(false)} project={project} />
    </div>
  );
}

function AddVideoModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
}) {
  const { state } = useWorkspace();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<"idle" | "loading" | "manual">("idle");
  const [songLink, setSongLink] = useState(true);
  const [artistId, setArtistId] = useState("");

  useEffect(() => {
    if (open) {
      setUrl("");
      setTitle("");
      setError(null);
      setLookup("idle");
      setSongLink(true);
      setArtistId("");
    }
  }, [open]);

  const id = extractYouTubeId(url);

  const onChangeUrl = async (value: string) => {
    setUrl(value);
    setError(null);
    const vid = extractYouTubeId(value);
    if (!vid) {
      setLookup("idle");
      return;
    }
    const exists = state.resources.some((r) => r.source_url && extractYouTubeId(r.source_url) === vid);
    if (exists) {
      setError("Cette vidéo est déjà ajoutée à la bibliothèque.");
      setLookup("idle");
      return;
    }
    setLookup("loading");
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(ytWatch(vid))}&format=json`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("oembed");
      const data = (await res.json()) as { title?: string };
      setTitle(data.title ?? "");
      setLookup("idle");
    } catch {
      setLookup("manual");
    }
  };

  const submit = () => {
    if (!id) {
      setError("Identifiant YouTube invalide : il doit contenir exactement 11 caractères.");
      return;
    }
    const row = workspaceStore.insert<Resource>("resources", {
      title: title.trim() || `Vidéo YouTube ${id}`,
      description: `Vidéo liée au projet « ${project.title} »`,
      resource_type: "video",
      source_url: ytWatch(id),
      storage_path: null,
      mime_type: "text/html",
      size_bytes: null,
      thumbnail_url: ytThumbnail(id),
      metadata: { project: project.id, youtube_id: id },
    });
    if (songLink) {
      workspaceStore.insert<Song>("songs", {
        artist_id: artistId || null,
        title: title.trim() || `Morceau lié — ${id}`,
        album: null,
        release_year: null,
        duration_seconds: null,
        youtube_url: ytWatch(id),
        spotify_url: null,
        cover_path: null,
        notes: `Créé depuis la vidéo du projet « ${project.title} »`,
        verification_status: "unverified",
        metadata: { project: project.id, resource: row.id },
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ajouter une vidéo YouTube"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={submit} disabled={!url.trim()}>
            Ajouter
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Lien YouTube" hint="Formats acceptés : watch?v=, youtu.be, /shorts/, /embed/, /live/.">
          <Input
            value={url}
            autoFocus
            onChange={(e) => onChangeUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
          />
        </Field>

        {lookup === "loading" && <p className="text-[13px] text-ink2">Récupération du titre (oEmbed)…</p>}
        {lookup === "manual" && (
          <p className="rounded-lg bg-surface2 px-3 py-2.5 text-[13px] text-ink2">
            oEmbed indisponible (réseau). Saisis le titre manuellement — rien n'est importé automatiquement.
          </p>
        )}
        {error && (
          <p className="flex items-start gap-2 rounded-lg border border-[#f6c9c9] bg-[#fff2f2] px-3 py-2.5 text-[13px] text-[#b00020] dark:border-[#5c1226] dark:bg-[#2a0d14] dark:text-[#ff9db1]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}

        <Field label="Titre">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre récupéré ou saisi" />
        </Field>

        {id && (
          <div className="flex gap-3 rounded-lg border border-line bg-surface2 p-3">
            <img src={ytThumbnail(id)} alt="" className="h-16 w-28 shrink-0 rounded-md object-cover" />
            <div className="min-w-0">
              <div className="text-[13px] font-semibold">Aperçu</div>
              <div className="truncate text-[12.5px] text-ink2">ID : {id}</div>
              <a
                href={ytWatch(id)}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-studio"
              >
                <Link2 size={13} /> youtube.com
              </a>
            </div>
          </div>
        )}

        <label className="flex items-center gap-2.5 text-[13.5px]">
          <input
            type="checkbox"
            checked={songLink}
            onChange={(e) => setSongLink(e.target.checked)}
            className="h-4.5 w-4.5 accent-[#FF0033]"
            style={{ width: 18, height: 18 }}
          />
          Créer un morceau lié dans le catalogue
        </label>

        {songLink && (
          <Field label="Artiste (facultatif)">
            <Select value={artistId} onChange={(e) => setArtistId(e.target.value)}>
              <option value="">— Non renseigné —</option>
              {state.artists.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <p className="text-[12px] leading-5 text-ink3">
          Lecture via youtube-nocookie.com. RapSound Studio ne télécharge ni n'extrait l'audio.
        </p>
      </div>
    </Modal>
  );
}

function ProjectResources({ project, resources }: { project: Project; resources: Resource[] }) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const add = () => {
    if (!title.trim()) return;
    workspaceStore.insert<Resource>("resources", {
      title: title.trim(),
      description: null,
      resource_type: url ? "link" : "document",
      source_url: url || null,
      storage_path: null,
      mime_type: null,
      size_bytes: null,
      thumbnail_url: null,
      metadata: { project: project.id },
    });
    setTitle("");
    setUrl("");
  };
  return (
    <Panel className="overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <h3 className="text-[15px] font-semibold">Ressources du projet</h3>
        <p className="text-[12.5px] text-ink2">Liens, documents et fichiers de production.</p>
      </div>
      <div className="flex flex-col gap-2 border-b border-line bg-surface2 px-4 py-3 sm:flex-row">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre de la ressource" className="h-10 flex-1" />
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL (facultatif)" className="h-10 flex-1" />
        <Button size="sm" variant="primary" onClick={add} disabled={!title.trim()}>
          <Plus size={15} /> Ajouter
        </Button>
      </div>
      {resources.length === 0 ? (
        <EmptyState
          title="Aucune ressource"
          description="Ajoute un lien, un document ou un visuel utile à la production de ce projet."
          icon={<Link2 size={44} strokeWidth={1.2} />}
        />
      ) : (
        <ul className="divide-y divide-line">
          {resources.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface2 text-ink2">
                <Link2 size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{r.title}</span>
                <span className="block truncate text-[12.5px] text-ink2">{r.description ?? r.resource_type}</span>
              </span>
              {r.source_url && (
                <a
                  href={r.source_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold hover:bg-surface2"
                >
                  <ExternalLink size={14} /> Ouvrir
                </a>
              )}
              <button
                onClick={() => workspaceStore.softDelete("resources", r.id)}
                aria-label={`Supprimer ${r.title}`}
                className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:text-[#b91c1c]"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ProjectNotes({ project, notes }: { project: Project; notes: ReturnType<typeof useWorkspace>["state"]["notes"] }) {
  const [title, setTitle] = useState("");
  const add = () => {
    if (!title.trim()) return;
    workspaceStore.insert<Note>("notes", {
      title: title.trim(),
      content: { notes: "", artist: null, project: project.id },
      is_favorite: false,
      archived_at: null,
    });
    setTitle("");
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel className="p-4">
        <h3 className="smallcaps mb-3 text-[11px] text-ink2">Note liée au projet</h3>
        <div className="flex gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre de la note" className="h-10" />
          <Button size="sm" variant="primary" onClick={add} disabled={!title.trim()}>
            <Plus size={15} />
          </Button>
        </div>
        <p className="mt-3 text-[12.5px] leading-5 text-ink3">
          Les notes restent dans le Carnet et apparaissent ici via <code>content.project</code>.
        </p>
      </Panel>
      {notes.length === 0 ? (
        <Panel>
          <EmptyState
            title="Aucune note liée"
            description="Crée une note pour garder le contexte de production de ce projet."
            icon={<NotebookPen size={44} strokeWidth={1.2} />}
          />
        </Panel>
      ) : (
        <div className="space-y-3">
          {notes.map((n) => (
            <Panel key={n.id} className="p-4">
              <div className="text-[14.5px] font-semibold">{n.title ?? "Note sans titre"}</div>
              <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-6 text-ink2">
                {n.content?.notes || "Note vide."}
              </p>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectHistory({
  versions,
  project,
}: {
  versions: ReturnType<typeof workspaceStore.versionsFor>;
  project: Project;
}) {
  return (
    <Panel className="overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold">
          <History size={16} /> Dernières versions
        </h3>
        <p className="text-[12.5px] text-ink2">Les 5 états précédents enregistrés avant chaque mutation.</p>
      </div>
      {versions.length === 0 ? (
        <EmptyState
          title="Pas encore d'historique"
          description="Chaque modification importante crée une version restaurable."
          icon={<History size={44} strokeWidth={1.2} />}
        />
      ) : (
        <ul className="divide-y divide-line">
          {versions.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface2 text-ink2">
                <History size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{v.label ?? "Version"}</span>
                <span className="block text-[12.5px] text-ink2">{frDate(v.created_at)} · {frTime(v.created_at)}</span>
              </span>
              <Button
                size="sm"
                onClick={() => {
                  workspaceStore.pushVersion(
                    "projects",
                    project.id,
                    { title: project.title, status: project.status, progress: project.progress },
                    "Restauration d'une version",
                  );
                  workspaceStore.update<Project>("projects", project.id, v.snapshot as Partial<Project>);
                }}
              >
                Restaurer
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
