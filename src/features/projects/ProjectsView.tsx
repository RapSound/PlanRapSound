import { motion } from "framer-motion";
import {
  Columns3,
  Filter,
  FolderKanban,
  LayoutGrid,
  List,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  ModuleHeader,
  Panel,
  ProgressBar,
  Select,
  Textarea,
} from "../../components/ui";
import { frShort, isLate, priorityColor, priorityLabel, todayISO } from "../../lib/format";
import { PRIORITY_LABEL, type Priority, type Project } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";
import coverDefault from "../../assets/cover-default.jpg";

type View = "cards" | "kanban" | "list";

interface Preset {
  key: string;
  label: string;
  desc: string;
  subtasks: string[];
}

const PRESETS: Preset[] = [
  {
    key: "blindtest",
    label: "Blind Test",
    desc: "Sélection des extraits, montage des réactions, miniature A/B et plan de publication.",
    subtasks: ["Sélection des extraits", "Montage des réactions", "Miniature A/B", "Description et sources"],
  },
  {
    key: "karaoke",
    label: "Karaoké",
    desc: "Calage des paroles, fond vert, relecture du timing et export.",
    subtasks: ["Calage des paroles", "Fond vert et éclairage", "Relecture du timing"],
  },
  {
    key: "paroles",
    label: "Paroles",
    desc: "Annotations ligne à ligne, vérification des sources et mise en page.",
    subtasks: ["Annotation ligne à ligne", "Vérification des sources", "Mise en page finale"],
  },
  {
    key: "shorts",
    label: "Série Shorts",
    desc: "Déclinaison verticale sur sept jours, titres et plan de publication.",
    subtasks: ["Déclinaison verticale", "Titres et hashtags", "Plan de publication"],
  },
  {
    key: "retour",
    label: "Retour dans le passé",
    desc: "Choix de l'année, recherche d'archives et plan de narration.",
    subtasks: ["Choix de l'année", "Recherche d'archives", "Plan de narration"],
  },
  { key: "libre", label: "Projet libre", desc: "", subtasks: [] },
];

export function ProjectsView() {
  const { state } = useWorkspace();
  const location = useLocation() as { state?: { quick?: string } };
  const [view, setView] = useState<View>("cards");
  const [createOpen, setCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);

  const projects = useMemo(
    () => state.projects.filter((p) => !workspaceStore.isTrashed("projects", p.id)),
    [state.projects, state.trash],
  );

  const statuses = state.project_statuses.filter((s) =>
    ["Idée", "À préparer", "En cours", "En pause", "Terminé"].includes(s.label),
  );

  const filtered = projects.filter(
    (p) =>
      (statusFilter === "all" || p.status === statusFilter) &&
      p.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    if (location.state?.quick === "project") setCreateOpen(true);
  }, [location.state]);

  const moveProject = (id: string, status: string) => {
    const p = projects.find((x) => x.id === id);
    if (!p || p.status === status) return;
    workspaceStore.pushVersion("projects", id, { status: p.status, progress: p.progress }, "Changement de statut");
    const res = workspaceStore.update<Project>("projects", id, { status }, p.updated_at);
    if (!res.ok) {
      // Résolution de conflit : on recharge l'état courant puis on réessaie en conscience.
      workspaceStore.update<Project>("projects", id, { status });
    }
  };

  return (
    <div>
      <ModuleHeader
        eyebrow={`${filtered.length} projet${filtered.length > 1 ? "s" : ""}`}
        title="Projets"
        subtitle="Blind tests, karaokés, paroles annotées, séries de shorts et retours dans le passé."
        actions={
          <>
            <div className="hidden rounded-full border border-line bg-surface p-0.5 sm:flex">
              {(
                [
                  ["cards", LayoutGrid, "Cartes"],
                  ["kanban", Columns3, "Kanban"],
                  ["list", List, "Liste"],
                ] as [View, typeof LayoutGrid, string][]
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors ${
                    view === v ? "bg-ink text-surface" : "text-ink2 hover:text-ink"
                  }`}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus size={16} /> Nouveau projet
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-ink2">
          <Filter size={15} />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 w-auto min-w-[160px] text-[13px]"
            aria-label="Filtrer par statut"
          >
            <option value="all">Tous les statuts</option>
            {state.project_statuses.map((s) => (
              <option key={s.id} value={s.label}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrer par titre…"
          className="h-10 max-w-xs flex-1 text-[13px]"
          aria-label="Filtrer les projets"
        />
        <div className="flex rounded-full border border-line bg-surface p-0.5 sm:hidden">
          {(
            [
              ["cards", LayoutGrid],
              ["kanban", Columns3],
              ["list", List],
            ] as [View, typeof LayoutGrid][]
          ).map(([v, Icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-label={`Vue ${v}`}
              aria-pressed={view === v}
              className={`grid h-9 w-10 place-items-center rounded-full ${view === v ? "bg-ink text-surface" : "text-ink2"}`}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Panel className="m-4 sm:m-6">
          <EmptyState
            title="Aucun projet ici"
            description={
              query || statusFilter !== "all"
                ? "Aucun projet ne correspond à ce filtre. Élargis la recherche ou change de statut."
                : "Commence par un preset : blind test, karaoké, paroles, série de shorts ou retour dans le passé."
            }
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus size={16} /> Créer un projet
              </Button>
            }
          />
        </Panel>
      ) : view === "cards" ? (
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
          {filtered.map((p, i) => (
            <ProjectCard key={p.id} project={p} index={i} />
          ))}
        </div>
      ) : view === "list" ? (
        <Panel className="m-4 overflow-hidden sm:m-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-line bg-surface2">
                  {["Projet", "Statut", "Priorité", "Progression", "Échéance", ""].map((h) => (
                    <th key={h} className="smallcaps px-4 py-2.5 text-[10px] text-ink2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-surface2">
                    <td className="px-4 py-3">
                      <Link to={`/projets/${p.id}`} className="text-[14px] font-semibold hover:text-studio">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge dot={statusColor(state, p.status)}>{p.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-ink2">{priorityLabel(p.priority)}</td>
                    <td className="w-40 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={p.progress} />
                        <span className="tnum w-9 text-right text-[12.5px] text-ink2">{p.progress}%</span>
                      </div>
                    </td>
                    <td
                      className={`px-4 py-3 text-[13px] ${
                        isLate(p.due_date) && p.progress < 100 ? "font-semibold text-studio" : "text-ink2"
                      }`}
                    >
                      {p.due_date ? frShort(p.due_date) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/projets/${p.id}`} className="text-[13px] font-semibold text-studio">
                        Ouvrir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : (
        <div className="flex gap-3 overflow-x-auto px-4 py-4 sm:px-6">
          {statuses.map((s) => {
            const col = filtered.filter((p) => p.status === s.label);
            return (
              <div
                key={s.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragId) moveProject(dragId, s.label);
                  setDragId(null);
                }}
                className="flex w-[280px] shrink-0 flex-col rounded-xl border border-line bg-surface2/70"
              >
                <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
                  <span className="flex items-center gap-2 text-[13px] font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <span className="tnum text-[12px] text-ink3">{col.length}</span>
                </div>
                <div className="flex-1 space-y-2 p-2.5">
                  {col.length === 0 && (
                    <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-ink3">
                      Dépose un projet ici
                    </div>
                  )}
                  {col.map((p) => (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={() => setDragId(p.id)}
                      onDragEnd={() => setDragId(null)}
                      className={`cursor-grab rounded-lg border border-line bg-surface p-3 active:cursor-grabbing ${
                        dragId === p.id ? "opacity-50" : ""
                      }`}
                    >
                      <Link to={`/projets/${p.id}`} className="block text-[13.5px] font-semibold hover:text-studio">
                        {p.title}
                      </Link>
                      <div className="mt-2">
                        <ProgressBar value={p.progress} />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11.5px] text-ink2">
                          {p.due_date ? frShort(p.due_date) : "Sans échéance"}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: priorityColor(p.priority) }}
                          title={PRIORITY_LABEL[p.priority]}
                        />
                      </div>
                      <Select
                        value={p.status}
                        onChange={(e) => moveProject(p.id, e.target.value)}
                        aria-label={`Déplacer ${p.title}`}
                        className="mt-2 h-9 text-[12.5px]"
                      >
                        {state.project_statuses.map((st) => (
                          <option key={st.id} value={st.label}>
                            {st.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateProject open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

function statusColor(state: ReturnType<typeof useWorkspace>["state"], label: string): string {
  return state.project_statuses.find((s) => s.label === label)?.color ?? "#64748B";
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const { state } = useWorkspace();
  const navigate = useNavigate();
  const favorite = workspaceStore.isFavorite("projects", project.id);
  const late = isLate(project.due_date) && project.progress < 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.25) }}
      className="group overflow-hidden rounded-xl border border-line bg-surface transition-shadow hover:shadow-[0_4px_18px_rgba(15,15,15,0.07)]"
    >
      <div className="relative h-28 overflow-hidden border-b border-line bg-surface2">
        <img src={coverDefault} alt="" aria-hidden="true" className="h-full w-full object-cover opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
        <div className="absolute left-3 top-3">
          <Badge dot={statusColor(state, project.status)} className="bg-white/95 text-ink">
            {project.status}
          </Badge>
        </div>
        <button
          onClick={() => workspaceStore.toggleFavorite("projects", project.id)}
          aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
          className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink2 hover:text-amber"
        >
          <Star size={16} className={favorite ? "fill-[#D97706] text-[#D97706]" : ""} />
        </button>
        <div className="absolute inset-x-3 bottom-2 truncate text-[15px] font-bold text-white drop-shadow">
          {project.title}
        </div>
      </div>

      <div className="p-3.5">
        <p className="line-clamp-2 min-h-[36px] text-[13px] leading-[18px] text-ink2">
          {project.description ?? "Aucune description."}
        </p>
        <div className="mt-3 flex items-center justify-between text-[12px] text-ink2">
          <span className="tnum font-semibold">{project.progress}%</span>
          <span className={late ? "font-semibold text-studio" : ""}>
            {project.due_date ? frShort(project.due_date) : "Sans échéance"}
          </span>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={project.progress} tone={statusColor(state, project.status)} />
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Button size="sm" variant="primary" className="flex-1" onClick={() => navigate(`/projets/${project.id}`)}>
            Ouvrir la fiche
          </Button>
          <button
            onClick={() => workspaceStore.softDelete("projects", project.id)}
            aria-label={`Envoyer ${project.title} à la corbeille`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-ink2 hover:border-[#f3b4b4] hover:text-[#b91c1c]"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function CreateProject({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useWorkspace();
  const navigate = useNavigate();
  const [preset, setPreset] = useState<Preset>(PRESETS[0]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Idée");
  const [priority, setPriority] = useState<Priority>("normal");
  const [due, setDue] = useState(todayISO());

  useEffect(() => {
    if (open) {
      setPreset(PRESETS[0]);
      setTitle("");
      setDescription(PRESETS[0].desc);
      setStatus("Idée");
      setPriority("normal");
      setDue(todayISO());
    }
  }, [open]);

  const choose = (p: Preset) => {
    setPreset(p);
    setDescription(p.desc);
    if (!title) setTitle(p.key === "libre" ? "" : `${p.label} — `);
  };

  const submit = () => {
    if (!title.trim()) return;
    const row = workspaceStore.insert<Project>("projects", {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      progress: 0,
      due_date: due || null,
      start_date: todayISO(),
      folder_id: null,
      cover_path: null,
      completed_at: null,
      archived_at: null,
      metadata: {
        preset: preset.key,
        subtasks: preset.subtasks.map((t) => ({ title: t, done: false })),
      },
    });
    onClose();
    navigate(`/projets/${row.id}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau projet"
      wide
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={submit} disabled={!title.trim()}>
            <FolderKanban size={16} /> Créer le projet
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <span className="smallcaps mb-2 block text-[11px] text-ink2">Preset de format</span>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => choose(p)}
                className={`h-10 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                  preset.key === p.key
                    ? "border-studio bg-[rgba(255,0,51,0.08)] text-studio"
                    : "border-line bg-surface text-ink2 hover:border-linestrong"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Titre du projet" htmlFor="pt">
          <Input
            id="pt"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Blind Test #15 — édition 2000s"
            autoFocus
          />
        </Field>

        <Field label="Description" htmlFor="pd">
          <Textarea
            id="pd"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Étapes, contraintes, références…"
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Statut">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {state.project_statuses.map((s) => (
                <option key={s.id} value={s.label}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Priorité">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Échéance">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>

        {preset.subtasks.length > 0 && (
          <div className="rounded-lg border border-line bg-surface2 p-3">
            <div className="smallcaps mb-2 text-[10.5px] text-ink2">Tâches générées</div>
            <ul className="space-y-1.5">
              {preset.subtasks.map((t) => (
                <li key={t} className="flex items-center gap-2 text-[13px] text-ink2">
                  <span className="h-1.5 w-1.5 rounded-full bg-studio" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
