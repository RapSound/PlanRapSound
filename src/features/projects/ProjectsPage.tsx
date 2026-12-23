import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { motion } from "framer-motion";
import { Archive, Check, ChevronRight, LayoutGrid, List, Map, Plus, Search, X } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import {
  Badge,
  Btn,
  Chip,
  Empty,
  Field,
  IconBtn,
  Input,
  Modal,
  Seg,
  Select,
  Skeleton,
  TextArea,
  cx,
} from "../../components/ui";
import { ProgressRing } from "../../components/rack";
import {
  createProject,
  loadAllArtists,
  loadFolders,
  loadProjects,
  loadTags,
  loadTasks,
  update as updateRow,
} from "../../services/domain";
import { insertMany, signedUrl, type Row } from "../../services/core";
import { frShort, isOverdue, parseDate, toStamp } from "../../lib/dates";
import coverBlind from "../../assets/cover-blindtest.jpg";
import coverKaraoke from "../../assets/cover-karaoke.jpg";
import cover2015 from "../../assets/cover-2015.jpg";
import faders from "../../assets/faders.jpg";

type View = "cartes" | "kanban" | "liste";

export const STATUS_FALLBACK = [
  { label: "En attente", color: "#94A0AD" },
  { label: "À vérifier", color: "#FF7A1A" },
  { label: "Archivé", color: "#64748b" },
];

export function statusTone(label: string, statuses: Row[]) {
  const found = statuses.find((s) => s.label === label);
  if (found) return found.color || "#94A0AD";
  return STATUS_FALLBACK.find((s) => s.label === label)?.color ?? "#94A0AD";
}

export function defaultCover(title?: string) {
  const t = (title || "").toLowerCase();
  if (t.includes("blind")) return coverBlind;
  if (t.includes("karaoké") || t.includes("karaoke")) return coverKaraoke;
  if (t.includes("retour") || t.includes("2015") || t.includes("passé")) return cover2015;
  return faders;
}

export function Cover({ title, path, className }: { title?: string; path?: string | null; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (path) signedUrl(path).then((u) => alive && setUrl(u));
    else setUrl(null);
    return () => {
      alive = false;
    };
  }, [path]);
  return (
    <img
      src={url ?? defaultCover(title)}
      alt=""
      loading="lazy"
      className={cx("h-full w-full object-cover", className)}
    />
  );
}

export const TEMPLATES = [
  {
    key: "blindtest",
    label: "Blind Test",
    desc: "Sélection, découpe, montage, miniature, publication.",
    tasks: ["Lister les 10 extraits", "Écrire les indices", "Monter l'intro", "Créer la miniature", "Publier et épingler le commentaire"],
  },
  {
    key: "karaoke",
    label: "Karaoké",
    desc: "Paroles synchronisées, instrumental, rendu.",
    tasks: ["Choisir le morceau", "Récupérer l'instrumental", "Synchroniser les paroles", "Valider le rendu", "Publier"],
  },
  {
    key: "paroles",
    label: "Paroles",
    desc: "Vidéo de paroles illustrée.",
    tasks: ["Obtenir l'accord artiste", "Mettre en forme le texte", "Storyboard visuel", "Monter", "Publier"],
  },
  {
    key: "shorts",
    label: "Série de Shorts",
    desc: "Format vertical récurrent.",
    tasks: ["Définir le concept", "Écrire 5 sujets", "Tourner", "Monter en vertical", "Planifier la série"],
  },
  {
    key: "retour",
    label: "Retour dans le passé",
    desc: "Édition annuelle type « 2015 ».",
    tasks: ["Rassembler les sorties de l'année", "Choisir les morceaux", "Écrire le fil rouge", "Monter", "Publier"],
  },
] as const;

export function ProjectsPage() {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const projects = useRows("projects", loadProjects);
  const tasks = useRows("tasks", loadTasks);
  const folders = useRows("folders", loadFolders);
  const tags = useRows("tags", loadTags);
  const artists = useRows("artists-all", loadAllArtists);

  const [view, setView] = useState<View>(
    () => (localStorage.getItem("rs-projects-view") as View) || "cartes",
  );
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [folder, setFolder] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

  useEffect(() => {
    if (route.query.nouveau) {
      setCreating(true);
      navigate("/projets");
    }
  }, [route.query.nouveau]);

  const setV = (v: View) => {
    setView(v);
    localStorage.setItem("rs-projects-view", v);
  };

  const statuses = useMemo(() => {
    const fromDb = app.statuses.map((s) => ({ label: s.label as string, color: s.color || "#94A0AD" }));
    for (const f of STATUS_FALLBACK) if (!fromDb.some((s) => s.label === f.label)) fromDb.push(f);
    return fromDb;
  }, [app.statuses]);

  const all = projects.data ?? [];
  const list = all.filter((p) => {
    if (!showArchived && p.archived_at) return false;
    if (showArchived && !p.archived_at) return false;
    if (status && p.status !== status) return false;
    if (folder && p.folder_id !== folder) return false;
    if (q) {
      const hay = `${p.title} ${p.description ?? ""}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const overId = String(over.id);
    const proj = all.find((p) => p.id === String(active.id));
    if (!proj) return;
    const target = statuses.find((s) => s.label === overId);
    if (target && proj.status !== target.label) {
      await save(
        () => updateRow(app.ctx, "projects", proj.id, { status: target.label }, proj.updated_at, "projects", proj),
        { success: `Déplacé vers « ${target.label} »` },
      );
      projects.refetch();
    }
  };

  const counts = (label: string) => list.filter((p) => p.status === label).length;

  return (
    <Page>
      <PageHeader
        eyebrow={`${list.length} projet${list.length > 1 ? "s" : ""} · ${all.filter((p) => !p.archived_at).length} actifs`}
        title="Projets"
        actions={
          <>
            <Seg<View>
              value={view}
              onChange={setV}
              options={[
                { value: "cartes", label: "Cartes", icon: <LayoutGrid size={13} /> },
                { value: "kanban", label: "Kanban", icon: <Map size={13} /> },
                { value: "liste", label: "Liste", icon: <List size={13} /> },
              ]}
            />
            <Btn variant="signal" onClick={() => setCreating(true)}>
              <Plus size={15} /> Nouveau
            </Btn>
          </>
        }
      />

      {/* ------------------------------------------------------- filtres */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[190px] flex-1 sm:max-w-xs">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-screen" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filtrer les projets…"
            className="pl-9"
          />
        </div>
        <Select
          value={folder}
          onChange={setFolder}
          placeholder="Tous les dossiers"
          options={(folders.data ?? []).map((f) => ({ value: f.id, label: f.name }))}
          className="h-11 w-auto min-w-[160px]"
        />
        <div className="no-scrollbar -mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 pb-1">
          <Chip active={!status && !showArchived} onClick={() => { setStatus(""); setShowArchived(false); }}>
            Tous
          </Chip>
          {statuses.map((s) => (
            <Chip key={s.label} color={s.color} active={status === s.label} onClick={() => setStatus(status === s.label ? "" : s.label)}>
              {s.label}
            </Chip>
          ))}
          <Chip active={showArchived} onClick={() => setShowArchived((v) => !v)}>
            <Archive size={12} className="mr-1 inline" /> Archivés
          </Chip>
        </div>
      </div>

      {projects.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rack rounded-[6px] p-4">
              <Skeleton className="mb-3 aspect-[16/10] w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          ))}
        </div>
      ) : projects.isError ? (
        <Empty art="folder" title="Lecture impossible">
          {projects.error?.message}
        </Empty>
      ) : list.length === 0 ? (
        <Empty
          art="cassette"
          title={q || status ? "Aucun projet ne correspond" : "Aucun projet pour l'instant"}
          action={
            <Btn variant="signal" onClick={() => setCreating(true)}>
              <Plus size={15} /> Créer un projet
            </Btn>
          }
        >
          Part d'un modèle prêt : Blind Test, Karaoké, Paroles, Série de Shorts ou Retour dans le passé.
        </Empty>
      ) : view === "cartes" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => (
            <motion.button
              key={p.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.3), duration: 0.3 }}
              onClick={() => navigate(`/projets/${p.id}`)}
              className="group relative overflow-hidden rounded-[6px] border border-engrave bg-rack text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-signal/40"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-[#0b0e12]">
                <Cover title={p.title} path={p.cover_path} className="transition-transform duration-500 group-hover:scale-[1.04]" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060708] via-[#060708]/25 to-transparent" />
                <div className="absolute top-3 left-3">
                  <Badge color={statusTone(p.status, app.statuses)}>{p.status || "Sans statut"}</Badge>
                </div>
                <div className="absolute right-3 bottom-3 flex items-center gap-2">
                  <ProgressRing value={p.progress ?? 0} size={44} stroke={4} />
                </div>
              </div>
              <div className="p-4">
                <h3 className="display truncate text-2xl text-chalk">{p.title}</h3>
                <p className="mt-1 line-clamp-2 min-h-[2.5em] text-xs leading-relaxed text-screen">
                  {p.description || "Sans description."}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-engrave pt-3">
                  <span className="scre flex items-center gap-1.5">
                    {p.priority === "urgent" && <span className="h-1.5 w-1.5 rounded-full bg-clip" />}
                    {p.due_date
                      ? `échéance ${frShort(parseDate(p.due_date)!)}`
                      : "sans échéance"}
                  </span>
                  <ChevronRight size={15} className="text-screen transition-transform group-hover:translate-x-1 group-hover:text-signal" />
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      ) : view === "liste" ? (
        <div className="rack overflow-hidden rounded-[6px]">
          <div className="hidden border-b border-engrave px-4 py-2.5 sm:flex">
            <span className="scre flex-1">Projet</span>
            <span className="scre w-32">Statut</span>
            <span className="scre w-24">Avancement</span>
            <span className="scre w-28">Échéance</span>
          </div>
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => navigate(`/projets/${p.id}`)}
              className="flex w-full items-center gap-3 border-b border-engrave/60 px-4 py-3 text-left last:border-0 hover:bg-[#141920]"
            >
              <span className="h-10 w-16 shrink-0 overflow-hidden rounded-[3px] border border-engrave">
                <Cover title={p.title} path={p.cover_path} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-chalk">{p.title}</span>
                <span className="scre block truncate">{p.status || "sans statut"}</span>
              </span>
              <span className="hidden w-32 sm:block">
                <Badge color={statusTone(p.status, app.statuses)}>{p.status || "—"}</Badge>
              </span>
              <span className="hidden w-24 items-center gap-2 sm:flex">
                <span className="h-1.5 w-14 overflow-hidden rounded-full bg-engrave">
                  <span className="block h-full rounded-full bg-signal" style={{ width: `${p.progress ?? 0}%` }} />
                </span>
                <span className="tnum text-xs text-screen">{Math.round(p.progress ?? 0)}%</span>
              </span>
              <span className={cx("scre w-28 shrink-0 text-right", p.due_date && isOverdue(p.due_date) && "text-clip")}>
                {p.due_date ? frShort(parseDate(p.due_date)!) : "—"}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {statuses.map((s) => (
              <Column key={s.label} id={s.label} color={s.color} count={counts(s.label)} />
            ))}
          </div>
          <DragOverlay>{activeId ? <OverlayRow row={all.find((p) => p.id === activeId)!} /> : null}</DragOverlay>
        </DndContext>
      )}

      <ProjectForm
        open={creating || !!editing}
        row={editing}
        statuses={statuses}
        folders={folders.data ?? []}
        tags={tags.data ?? []}
        artists={artists.data ?? []}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          projects.refetch();
          tasks.refetch();
        }}
      />
    </Page>
  );
}

function Column({ id, color, count }: { id: string; color: string; count: number }) {
  const projects = useRows("projects", loadProjects);
  const { setNodeRef, isOver } = useDroppable({ id });
  const rows = (projects.data ?? []).filter((p) => p.status === id && !p.archived_at);
  return (
    <div
      ref={setNodeRef}
      className={cx(
        "flex w-[85vw] shrink-0 flex-col rounded-[6px] border bg-[#0c0f13] sm:w-[300px]",
        isOver ? "border-signal/70 bg-signal/[0.04]" : "border-engrave",
      )}
    >
      <header className="flex items-center justify-between border-b border-engrave px-3.5 py-3">
        <span className="flex items-center gap-2">
          <i className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          <span className="font-display text-base font-extrabold tracking-wide text-chalk uppercase italic">{id}</span>
        </span>
        <span className="tnum scre">{count || rows.length}</span>
      </header>
      <div className="flex flex-col gap-2 p-2.5">
        {rows.map((p) => (
          <Card key={p.id} row={p} />
        ))}
        {!rows.length && <p className="px-1 py-6 text-center text-xs text-screen">Vide</p>}
      </div>
      <div className="mt-auto border-t border-engrave p-2">
        <Btn size="sm" variant="ghost" block onClick={() => navigate("/projets?nouveau=1")}>
          <Plus size={13} /> Ajouter
        </Btn>
      </div>
    </div>
  );
}

function Card({ row }: { row: Row }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: row.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
      className={cx(
        "cursor-grab touch-none rounded-[5px] border border-engrave bg-[#12161b] p-3 active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
      onClick={() => navigate(`/projets/${row.id}`)}
    >
      <div className="mb-2 aspect-[16/9] overflow-hidden rounded-[3px]">
        <Cover title={row.title} path={row.cover_path} />
      </div>
      <p className="truncate font-display text-lg leading-tight font-extrabold text-chalk uppercase italic">{row.title}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-engrave">
          <span className="block h-full bg-signal" style={{ width: `${row.progress ?? 0}%` }} />
        </span>
        <span className="tnum scre">{Math.round(row.progress ?? 0)}%</span>
      </div>
    </div>
  );
}

function OverlayRow({ row }: { row: Row }) {
  if (!row) return null;
  return (
    <div className="w-[260px] rotate-2 rounded-[5px] border border-signal/50 bg-[#141920] p-3 shadow-[0_30px_60px_-25px_#000]">
      <p className="truncate font-display text-lg font-extrabold text-chalk uppercase italic">{row.title}</p>
      <p className="scre mt-1">{row.status}</p>
    </div>
  );
}

/* ------------------------------------------------------------- formulaire */

export function ProjectForm({
  open,
  row,
  statuses,
  folders,
  tags,
  artists,
  onClose,
  onSaved,
}: {
  open: boolean;
  row: Row | null;
  statuses: { label: string; color: string }[];
  folders: Row[];
  tags: Row[];
  artists: Row[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const app = useApp();
  const save = useSave();
  const [template, setTemplate] = useState<string>("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("normal");
  const [start, setStart] = useState("");
  const [due, setDue] = useState("");
  const [progress, setProgress] = useState(0);
  const [auto, setAuto] = useState(true);
  const [artist, setArtist] = useState("");
  const [folderId, setFolderId] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [subs, setSubs] = useState<{ title: string; done: boolean }[]>([]);
  const [busy, setBusy] = useState(false);
  const [cover, setCover] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = TEMPLATES.find((x) => x.key === template);
    if (row) {
      setTitle(row.title || "");
      setDescription(row.description || "");
      setStatus(row.status || "");
      setPriority(row.priority || "normal");
      setStart((row.start_date || "").slice(0, 10));
      setDue((row.due_date || "").slice(0, 10));
      setProgress(Math.round(row.progress ?? 0));
      setArtist(row.metadata?.artist || "");
      setFolderId(row.folder_id || "");
      setSubs(row.metadata?.subtasks || []);
      setTagIds([]);
      setTemplate("");
      setAuto(false);
    } else {
      setTitle(t ? `${t.label} — ` : "");
      setDescription(t ? t.desc : "");
      setStatus(statuses[0]?.label || "");
      setPriority("normal");
      setStart("");
      setDue("");
      setProgress(0);
      setAuto(true);
      setArtist("");
      setFolderId("");
      setTagIds([]);
      setSubs(t ? t.tasks.map((x) => ({ title: x, done: false })) : []);
      setCover(null);
    }
  }, [open, row, template]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      let coverPath = row?.cover_path ?? null;
      if (cover) {
        const { uploadFile } = await import("../../services/core");
        coverPath = await uploadFile(app.uid, cover);
      }
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        status: status || null,
        priority,
        start_date: start ? toStamp(new Date(start)) : null,
        due_date: due ? toStamp(new Date(due)) : null,
        progress: auto ? null : progress,
        folder_id: folderId || null,
        cover_path: coverPath,
        metadata: { ...(row?.metadata ?? {}), artist: artist || null, subtasks: subs },
      };
      const res = row
        ? await save(
            () => updateRow(app.ctx, "projects", row.id, payload, row.updated_at, "projects", row),
            { success: "Projet mis à jour" },
          )
        : await save(() => createProject(app.ctx, payload), { success: "Projet créé" });
      if (!res.ok) return;
      const created = res.data as Row;

      if (!row && template) {
        const t = TEMPLATES.find((x) => x.key === template);
        if (t) {
          try {
            await insertMany(
              "tasks",
              t.tasks.map((name, i) => ({
                owner_id: app.uid,
                workspace_id: app.workspaceId,
                project_id: created.id,
                title: name,
                status: "à faire",
                priority: i === 0 ? "high" : "normal",
                position: i,
                metadata: {},
              })),
            );
          } catch (e) {
            save(() => Promise.reject(e), { errorTitle: "Projet créé, tâches non importées" });
          }
        }
      }
      onSaved();
    } catch (e) {
      save(() => Promise.reject(e), {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={row ? "Modifier le projet" : "Nouveau projet"}
      subtitle={row ? row.title : "Choisis un modèle ou pars de zéro"}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Annuler
          </Btn>
          <div className="flex-1" />
          <Btn variant="signal" loading={busy} onClick={submit} disabled={!title.trim()}>
            <Check size={15} /> {row ? "Enregistrer" : "Créer le projet"}
          </Btn>
        </>
      }
    >
      {!row && (
        <div className="mb-5">
          <p className="scre mb-2">Modèles prêts</p>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Chip active={template === ""} onClick={() => setTemplate("")}>
              Vide
            </Chip>
            {TEMPLATES.map((t) => (
              <Chip key={t.key} active={template === t.key} onClick={() => setTemplate(t.key)}>
                {t.label}
              </Chip>
            ))}
          </div>
          {template && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 text-xs text-screen"
            >
              {TEMPLATES.find((t) => t.key === template)?.tasks.length} tâches préremplies seront créées
              avec le projet.
            </motion.p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-5">
        <Section label="Identification">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom du projet *" className="sm:col-span-2">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Blind Test — Rap français 2010s" autoFocus />
            </Field>
            <Field label="Description" className="sm:col-span-2">
              <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ce qu'on y fait, le ton, la forme…" />
            </Field>
            <Field label="Couverture">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCover(e.target.files?.[0] ?? null)}
                className="h-11 w-full rounded-[4px] border border-engrave bg-[#0b0e12] px-3 text-xs text-screen file:mr-3 file:rounded-[3px] file:border-0 file:bg-plate file:px-3 file:py-1.5 file:text-xs file:text-chalk"
              />
            </Field>
            <Field label="Artiste lié">
              <Select value={artist} onChange={setArtist} placeholder="Aucun" options={artists.map((a) => ({ value: a.id, label: a.name }))} />
            </Field>
          </div>
        </Section>

        <Section label="Planification">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Statut">
              <Select
                value={status}
                onChange={setStatus}
                placeholder="Choisir…"
                options={statuses.map((s) => ({ value: s.label, label: s.label, color: s.color }))}
              />
            </Field>
            <Field label="Priorité">
              <Select
                value={priority}
                onChange={setPriority}
                options={[
                  { value: "low", label: "Basse" },
                  { value: "normal", label: "Normale" },
                  { value: "high", label: "Haute" },
                  { value: "urgent", label: "Urgente" },
                ]}
              />
            </Field>
            <Field label="Dossier">
              <Select
                value={folderId}
                onChange={setFolderId}
                placeholder="Racine"
                options={folders.map((f) => ({ value: f.id, label: f.name }))}
              />
            </Field>
            <Field label="Début">
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Échéance">
              <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
            <Field label="Avancement" hint={auto ? "Calculé selon les tâches" : "Valeur manuelle"}>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={auto}
                  value={auto ? 0 : progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="h-11 flex-1 disabled:opacity-40"
                />
                <button
                  type="button"
                  onClick={() => setAuto((v) => !v)}
                  className={cx(
                    "h-11 rounded-[4px] border px-3 text-xs",
                    auto ? "border-signal/60 bg-signal/12 text-signal" : "border-engrave bg-plate text-screen",
                  )}
                >
                  {auto ? "Auto" : "Manuel"}
                </button>
                <span className="tnum w-10 text-right text-sm text-chalk">{auto ? "—" : `${progress}%`}</span>
              </div>
            </Field>
          </div>
        </Section>

        <Section label="Sous-tâches">
          <div className="flex flex-col gap-2">
            {subs.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={s.title}
                  onChange={(e) => setSubs(subs.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                  placeholder={`Sous-tâche ${i + 1}`}
                />
                <IconBtn label="Retirer" onClick={() => setSubs(subs.filter((_, j) => j !== i))}>
                  <X size={15} />
                </IconBtn>
              </div>
            ))}
            <Btn size="sm" onClick={() => setSubs([...subs, { title: "", done: false }])}>
              <Plus size={13} /> Ajouter une sous-tâche
            </Btn>
          </div>
        </Section>

        <Section label="Tags">
          <div className="flex flex-wrap gap-2">
            {tags.length === 0 && <span className="text-xs text-screen">Aucun tag créé pour l'instant.</span>}
            {tags.map((t) => (
              <Chip
                key={t.id}
                color={t.color}
                active={tagIds.includes(t.id)}
                onClick={() => setTagIds(tagIds.includes(t.id) ? tagIds.filter((x) => x !== t.id) : [...tagIds, t.id])}
              >
                {t.name}
              </Chip>
            ))}
          </div>
        </Section>
      </div>
    </Modal>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-engrave pt-4 first:border-0 first:pt-0">
      <p className="scre mb-3">{label}</p>
      {children}
    </section>
  );
}


