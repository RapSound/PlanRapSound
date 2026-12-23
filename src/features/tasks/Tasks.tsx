import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { DndContext, PointerSensor, useSensor, useSensors, useDraggable, useDroppable, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import {
  Plus, Search, CheckSquare, Check, Trash2, Pencil, Sun, List, Columns3, FolderKanban,
  CalendarDays, Clock, Flame,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { formatDateShort, isOverdue, isToday, toLocalDateTimeInput } from "../../lib/dates";
import { PRIORITY_LABELS, type Priority, type Task } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, PriorityPill, Select, Sheet,
  TextArea, TextInput, useToast,
} from "../../components/ui";
import { ProjectPicker, TagPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

type View = "aujourdhui" | "liste" | "kanban" | "projet";

const COLUMNS: { key: string; label: string; color: string }[] = [
  { key: "todo", label: "À faire", color: "#19E0D5" },
  { key: "doing", label: "En cours", color: "#f59e0b" },
  { key: "done", label: "Terminé", color: "#10b981" },
];

export function Tasks() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<View>("aujourdhui");
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const wsId = workspace?.id ?? "";
  const tasksQ = useQuery({
    queryKey: ["tasks", wsId],
    queryFn: () => db.listTasks(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const projectsQ = useQuery({
    queryKey: ["projects", wsId],
    queryFn: () => db.listProjects(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const tagsMapQ = useQuery({
    queryKey: ["entity-tags", user?.id],
    queryFn: () => db.getEntityTags(user!.id),
    enabled: !!user,
  });

  const tasks = tasksQ.data ?? [];
  const projects = projectsQ.data ?? [];
  const tagsMap = tagsMapQ.data ?? {};

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      setEditing(null);
      setFormOpen(true);
    }
  }, [route.params]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["tasks"] });
    qc.invalidateQueries({ queryKey: ["projects"] });
  };

  const projectTitle = (id: string | null) => projects.find((p) => p.id === id)?.title ?? null;

  const filtered = useMemo(() => {
    let list = tasks;
    if (projectFilter !== "all") list = list.filter((t) => t.project_id === projectFilter);
    if (query) list = list.filter((t) => t.title.toLowerCase().includes(query.toLowerCase()));
    return list;
  }, [tasks, query, projectFilter]);

  const todayTasks = useMemo(
    () => filtered.filter((t) => t.status !== "done" && t.due_at && isToday(t.due_at)),
    [filtered]
  );
  const lateTasks = useMemo(
    () => filtered.filter((t) => t.status !== "done" && t.due_at && isOverdue(t.due_at)),
    [filtered]
  );
  const openTasks = useMemo(() => filtered.filter((t) => t.status !== "done"), [filtered]);

  const toggleDone = async (t: Task) => {
    if (!user) return;
    const done = t.status !== "done";
    try {
      await db.updateRow<Task>("tasks", t.id, {
        status: done ? "done" : "todo",
        completed_at: done ? new Date().toISOString() : null,
      }, t.updated_at);
      if (done) toast.ok("Tâche terminée");
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
      invalidate();
    }
  };

  const handleSave = async (data: Partial<Task>, subtasks: { title: string; done: boolean }[], tagIds: string[]) => {
    if (!user || !workspace) throw new Error("Espace non prêt");
    if (editing) {
      const updated = await db.updateRow<Task>("tasks", editing.id, {
        ...data,
        metadata: { ...(editing.metadata ?? {}), subtasks },
      }, editing.updated_at);
      await db.setEntityTags(user.id, "tasks", updated.id, tagIds);
      await db.logActivity(user.id, "update", `Tâche « ${updated.title} » modifiée`, "tasks", updated.id);
      toast.ok("Tâche mise à jour");
    } else {
      const created = await db.insertRow<Task>("tasks", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: data.title!,
        description: data.description ?? null,
        status: data.status ?? "todo",
        priority: data.priority ?? "normal",
        due_at: data.due_at ?? null,
        project_id: data.project_id ?? null,
        metadata: { subtasks },
      });
      await db.setEntityTags(user.id, "tasks", created.id, tagIds);
      await db.logActivity(user.id, "create", `Tâche « ${created.title} » créée`, "tasks", created.id);
      toast.ok("Tâche créée");
    }
    invalidate();
  };

  const handleDelete = async (t: Task) => {
    if (!user) return;
    await db.moveToTrash(user.id, "tasks", t);
    toast.ok("Tâche déplacée dans la corbeille");
    invalidate();
  };

  const handleStatusChange = async (t: Task, status: string) => {
    try {
      await db.updateRow<Task>("tasks", t.id, {
        status,
        completed_at: status === "done" ? new Date().toISOString() : null,
      }, t.updated_at);
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
      invalidate();
    }
  };

  if (tasksQ.isLoading) return <LoadingBlock label="Chargement des tâches…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Tâches <span className="text-accent">· {openTasks.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Balayez une tâche vers la droite pour la terminer.</p>
        </div>
        <Btn variant="primary" size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="w-4 h-4" /> Nouvelle tâche
        </Btn>
      </div>

      {/* Barre d'outils */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une tâche…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <Select
          value={projectFilter}
          onChange={setProjectFilter}
          options={[{ value: "all", label: "Tous les projets" }, ...projects.map((p) => ({ value: p.id, label: p.title }))]}
        />
        <div className="flex bg-surface border border-line rounded-xl p-1 overflow-x-auto no-scrollbar">
          {([
            { key: "aujourdhui", icon: Sun, label: "Aujourd'hui" },
            { key: "liste", icon: List, label: "Liste" },
            { key: "kanban", icon: Columns3, label: "Kanban" },
            { key: "projet", icon: FolderKanban, label: "Par projet" },
          ] as const).map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              aria-label={v.label}
              className={cn(
                "flex items-center gap-1.5 px-3 h-10 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap",
                view === v.key ? "bg-accent text-night" : "text-ink2 hover:text-ink"
              )}
            >
              <v.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{v.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Vues */}
      {view === "aujourdhui" && (
        <div className="space-y-6">
          <TaskSection
            title="Aujourd'hui"
            icon={Sun}
            color="#19E0D5"
            tasks={todayTasks}
            projectTitle={projectTitle}
            onToggle={toggleDone}
            onEdit={(t) => { setEditing(t); setFormOpen(true); }}
            onDelete={handleDelete}
            emptyTitle="Rien pour aujourd'hui"
            emptyDesc="Aucune tâche n'est due aujourd'hui."
          />
          <TaskSection
            title="En retard"
            icon={Flame}
            color="#FF7A1A"
            tasks={lateTasks}
            projectTitle={projectTitle}
            onToggle={toggleDone}
            onEdit={(t) => { setEditing(t); setFormOpen(true); }}
            onDelete={handleDelete}
            emptyTitle="Aucun retard"
            emptyDesc="Toutes les échéances sont respectées."
          />
          <TaskSection
            title="À venir"
            icon={Clock}
            color="#0ea5e9"
            tasks={openTasks.filter((t) => !t.due_at || (!isToday(t.due_at) && !isOverdue(t.due_at))).slice(0, 8)}
            projectTitle={projectTitle}
            onToggle={toggleDone}
            onEdit={(t) => { setEditing(t); setFormOpen(true); }}
            onDelete={handleDelete}
            emptyTitle="Rien à venir"
            emptyDesc="Planifiez vos prochaines étapes."
          />
        </div>
      )}

      {view === "liste" && (
        <TaskSection
          title="Toutes les tâches"
          icon={List}
          color="#19E0D5"
          tasks={[...filtered].sort((a, b) => (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0))}
          projectTitle={projectTitle}
          onToggle={toggleDone}
          onEdit={(t) => { setEditing(t); setFormOpen(true); }}
          onDelete={handleDelete}
          emptyTitle="Aucune tâche"
          emptyDesc="Créez votre première tâche."
          action={<Btn size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="w-4 h-4" /> Nouvelle tâche</Btn>}
        />
      )}

      {view === "kanban" && (
        <TaskKanban tasks={filtered} projectTitle={projectTitle} onStatusChange={handleStatusChange} onOpen={(t) => { setEditing(t); setFormOpen(true); }} />
      )}

      {view === "projet" && (
        <div className="space-y-6">
          {projects.length === 0 && <EmptyState title="Aucun projet" description="Créez un projet pour organiser vos tâches par production." />}
          {projects.map((p) => {
            const pt = filtered.filter((t) => t.project_id === p.id);
            if (pt.length === 0) return null;
            return (
              <TaskSection
                key={p.id}
                title={p.title}
                icon={FolderKanban}
                color="#8b5cf6"
                tasks={pt}
                projectTitle={projectTitle}
                onToggle={toggleDone}
                onEdit={(t) => { setEditing(t); setFormOpen(true); }}
                onDelete={handleDelete}
                emptyTitle="Aucune tâche"
                emptyDesc=""
              />
            );
          })}
          {filtered.some((t) => !t.project_id) && (
            <TaskSection
              title="Sans projet"
              icon={CheckSquare}
              color="#94A0AD"
              tasks={filtered.filter((t) => !t.project_id)}
              projectTitle={projectTitle}
              onToggle={toggleDone}
              onEdit={(t) => { setEditing(t); setFormOpen(true); }}
              onDelete={handleDelete}
              emptyTitle="Aucune tâche"
              emptyDesc=""
            />
          )}
        </div>
      )}

      <TaskForm
        open={formOpen}
        task={editing}
        projects={projects}
        tagsMap={tagsMap}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}

/* ================= Section de tâches ================= */

function TaskSection({ title, icon: Icon, color, tasks, projectTitle, onToggle, onEdit, onDelete, emptyTitle, emptyDesc, action }: {
  title: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
  tasks: Task[];
  projectTitle: (id: string | null) => string | null;
  onToggle: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  emptyTitle: string;
  emptyDesc: string;
  action?: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="flex items-center gap-2 font-display italic font-extrabold uppercase text-xl">
          <Icon className="w-5 h-5" style={{ color } as React.CSSProperties} /> {title}
          <span className="text-sm text-ink3 font-sans font-semibold">· {tasks.length}</span>
        </h2>
        {action}
      </div>
      {tasks.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDesc} />
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} projectTitle={projectTitle(t.project_id)} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

function TaskRow({ task, projectTitle, onToggle, onEdit, onDelete }: {
  task: Task;
  projectTitle: string | null;
  onToggle: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const done = task.status === "done";
  const late = !done && task.due_at && isOverdue(task.due_at);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 60, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.6}
        onDragEnd={(_, info) => {
          if (info.offset.x > 90 && !done) onToggle(task);
        }}
        className={cn(
          "relative flex items-center gap-3 rounded-2xl bg-surface border px-4 py-3 min-h-[64px] touch-pan-y",
          done ? "border-line opacity-60" : late ? "border-energy/40" : "border-line"
        )}
      >
        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => onToggle(task)}
          aria-label={done ? "Marquer à faire" : "Marquer terminée"}
          className={cn(
            "w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 transition-colors",
            done ? "bg-accent border-accent text-night" : "border-line2 hover:border-accent"
          )}
        >
          {done && <Check className="w-5 h-5" />}
        </motion.button>

        <button onClick={() => onEdit(task)} className="flex-1 min-w-0 text-left">
          <span className={cn("block truncate text-[15px] font-semibold", done && "line-through text-ink3")}>{task.title}</span>
          <span className="flex items-center gap-2 mt-0.5 text-xs text-ink3">
            {task.due_at && (
              <span className={cn("inline-flex items-center gap-1", late && "text-energy font-semibold")}>
                <CalendarDays className="w-3.5 h-3.5" /> {formatDateShort(task.due_at)}
              </span>
            )}
            {projectTitle && (
              <span className="inline-flex items-center gap-1 truncate">
                <FolderKanban className="w-3.5 h-3.5 shrink-0" /> {projectTitle}
              </span>
            )}
            {task.status === "doing" && <span className="text-[#f59e0b] font-semibold">En cours</span>}
          </span>
        </button>

        <PriorityPill priority={task.priority} />
        <IconBtn label="Modifier" onClick={() => onEdit(task)} className="w-10 h-10 hidden sm:inline-flex"><Pencil className="w-4 h-4" /></IconBtn>
        <IconBtn label="Supprimer" onClick={() => setConfirmDelete(true)} className="w-10 h-10 hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>

        <Confirm
          open={confirmDelete}
          title="Supprimer la tâche ?"
          message={`« ${task.title} » sera déplacée dans la corbeille.`}
          confirmLabel="Mettre à la corbeille"
          onConfirm={async () => { await onDelete(task); setConfirmDelete(false); }}
          onCancel={() => setConfirmDelete(false)}
        />
      </motion.div>
    </motion.li>
  );
}

/* ================= Kanban tâches ================= */

function TaskKanban({ tasks, projectTitle, onStatusChange, onOpen }: {
  tasks: Task[];
  projectTitle: (id: string | null) => string | null;
  onStatusChange: (t: Task, status: string) => void;
  onOpen: (t: Task) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over) return;
    const task = tasks.find((t) => t.id === active.id);
    const target = String(over.id);
    if (task && task.status !== target && COLUMNS.some((c) => c.key === target)) {
      onStatusChange(task, target);
    }
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 lg:mx-0 lg:px-0 no-scrollbar snap-x">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <TaskColumn key={col.key} col={col} tasks={colTasks} projectTitle={projectTitle} onOpen={onOpen} />
          );
        })}
      </div>
    </DndContext>
  );
}

function TaskColumn({ col, tasks, projectTitle, onOpen }: {
  col: { key: string; label: string; color: string };
  tasks: Task[];
  projectTitle: (id: string | null) => string | null;
  onOpen: (t: Task) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  return (
    <div ref={setNodeRef} className={cn("w-[270px] shrink-0 rounded-3xl bg-surface border p-3 snap-start transition-colors", isOver ? "border-accent/60 bg-surface2" : "border-line")}>
      <div className="flex items-center justify-between px-2 py-2">
        <span className="flex items-center gap-2 text-sm font-bold">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: col.color }} />
          {col.label}
        </span>
        <span className="text-xs text-ink3 font-semibold">{tasks.length}</span>
      </div>
      <div className="space-y-2 min-h-[80px]">
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t} projectTitle={projectTitle(t.project_id)} onOpen={onOpen} />
        ))}
        {tasks.length === 0 && <p className="text-xs text-ink3 text-center py-6 border border-dashed border-line rounded-2xl">Glissez une tâche ici</p>}
      </div>
    </div>
  );
}

function TaskCard({ task, projectTitle, onOpen }: { task: Task; projectTitle: string | null; onOpen: (t: Task) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, zIndex: isDragging ? 30 : undefined }}
      {...attributes}
      {...listeners}
      onClick={() => !isDragging && onOpen(task)}
      className={cn(
        "rounded-2xl bg-surface2 border border-line p-3 cursor-grab active:cursor-grabbing touch-none select-none",
        isDragging && "shadow-2xl border-accent/60 rotate-2"
      )}
    >
      <p className="text-sm font-semibold leading-snug">{task.title}</p>
      <div className="flex items-center gap-2 mt-2">
        <PriorityPill priority={task.priority} />
        {task.due_at && <span className="text-[11px] text-ink3 inline-flex items-center gap-1"><CalendarDays className="w-3 h-3" /> {formatDateShort(task.due_at)}</span>}
        {projectTitle && <span className="text-[11px] text-ink3 truncate">{projectTitle}</span>}
      </div>
    </div>
  );
}

/* ================= Formulaire tâche ================= */

function TaskForm({ open, task, projects, tagsMap, onClose, onSave }: {
  open: boolean;
  task: Task | null;
  projects: any[];
  tagsMap: Record<string, string[]>;
  onClose: () => void;
  onSave: (data: Partial<Task>, subtasks: { title: string; done: boolean }[], tagIds: string[]) => Promise<void>;
}) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("todo");
  const [priority, setPriority] = useState<Priority>("normal");
  const [dueAt, setDueAt] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<{ title: string; done: boolean }[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setStatus(task.status ?? "todo");
      setPriority(task.priority ?? "normal");
      setDueAt(toLocalDateTimeInput(task.due_at));
      setProjectId(task.project_id);
      setTagIds(tagsMap[`tasks:${task.id}`] ?? []);
      setSubtasks(task.metadata?.subtasks ?? []);
    } else {
      setTitle("");
      setDescription("");
      setStatus("todo");
      setPriority("normal");
      setDueAt("");
      setProjectId(null);
      setTagIds([]);
      setSubtasks([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task]);

  const submit = async () => {
    if (!title.trim()) {
      toast.err("Le titre est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          description: description.trim() || null,
          status,
          priority,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          project_id: projectId,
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
    <Sheet open={open} onClose={onClose} title={task ? "Modifier la tâche" : "Nouvelle tâche"}>
      <Field label="Titre">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Monter la vidéo du Blind Test" autoFocus />
      </Field>
      <Field label="Description">
        <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Détails, liens, consignes…" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Statut">
          <Select value={status} onChange={setStatus} options={COLUMNS.map((c) => ({ value: c.key, label: c.label, color: c.color }))} />
        </Field>
        <Field label="Priorité">
          <Select value={priority} onChange={(v) => setPriority(v as Priority)} options={(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))} />
        </Field>
      </div>
      <Field label="Échéance">
        <TextInput type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
      </Field>
      <Field label="Projet">
        <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
      </Field>
      <Field label="Tags">
        <TagPicker selected={tagIds} onChange={setTagIds} />
      </Field>
      <Field label="Sous-tâches">
        <div className="space-y-1.5">
          {subtasks.map((st, i) => (
            <div key={i} className="flex items-center gap-2 bg-surface2 border border-line rounded-xl px-3 py-2.5 min-h-[48px]">
              <button
                type="button"
                onClick={() => setSubtasks(subtasks.map((s, j) => (j === i ? { ...s, done: !s.done } : s)))}
                className={cn("w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0", st.done ? "bg-accent border-accent text-night" : "border-line2")}
                aria-label="Basculer la sous-tâche"
              >
                {st.done && <Check className="w-4 h-4" />}
              </button>
              <span className={cn("flex-1 text-sm", st.done && "line-through text-ink3")}>{st.title}</span>
              <button type="button" onClick={() => setSubtasks(subtasks.filter((_, j) => j !== i))} className="w-9 h-9 flex items-center justify-center text-ink3 hover:text-danger" aria-label="Supprimer">
                <Trash2 className="w-4 h-4" />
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
            <Btn type="button" variant="subtle" disabled={!newSubtask.trim()} onClick={() => { setSubtasks([...subtasks, { title: newSubtask.trim(), done: false }]); setNewSubtask(""); }}>
              <Plus className="w-4 h-4" />
            </Btn>
          </div>
        </div>
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : task ? "Enregistrer" : "Créer la tâche"}</Btn>
      </div>
    </Sheet>
  );
}
