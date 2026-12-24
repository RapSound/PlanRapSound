import {
  CalendarDays,
  CheckSquare,
  Columns3,
  List,
  Plus,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  ModuleHeader,
  Panel,
  Select,
} from "../../components/ui";
import { frShort, isLate, priorityColor, priorityLabel, todayISO } from "../../lib/format";
import { PRIORITY_LABEL, type Task } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";

type View = "today" | "list" | "kanban" | "project";

export function TasksView() {
  const { state } = useWorkspace();
  const location = useLocation() as { state?: { quick?: string } };
  const [view, setView] = useState<View>("today");
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);

  const tasks = useMemo(
    () => state.tasks.filter((t) => !workspaceStore.isTrashed("tasks", t.id)),
    [state.tasks, state.trash],
  );

  useEffect(() => {
    if (location.state?.quick === "task") setView("today");
  }, [location.state]);

  const add = () => {
    if (!title.trim()) return;
    workspaceStore.insert<Task>("tasks", {
      project_id: projectId || null,
      parent_task_id: null,
      title: title.trim(),
      description: null,
      status: "todo",
      priority: "normal",
      due_at: `${todayISO()}T12:00:00Z`,
      completed_at: null,
      position: tasks.length,
      metadata: {},
    });
    setTitle("");
  };

  const setStatus = (t: Task, status: Task["status"]) => {
    workspaceStore.pushVersion("tasks", t.id, { status: t.status }, "Changement d'état");
    const res = workspaceStore.update<Task>("tasks", t.id, {
      status,
      completed_at: status === "done" ? new Date().toISOString() : null,
    }, t.updated_at);
    if (!res.ok) workspaceStore.update<Task>("tasks", t.id, { status });
  };

  const today = tasks.filter((t) => t.status !== "done" && (t.due_at ?? "").slice(0, 10) === todayISO());
  const late = tasks.filter((t) => t.status !== "done" && isLate(t.due_at));
  const open = tasks.filter((t) => t.status !== "done");
  const done = tasks.filter((t) => t.status === "done");

  const projectOf = (t: Task) => state.projects.find((p) => p.id === t.project_id);

  const groups: Record<string, Task[]> = {
    todo: open.filter((t) => t.status === "todo"),
    doing: open.filter((t) => t.status === "doing"),
    done,
  };

  const list =
    view === "today"
      ? [...late, ...today].filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
      : view === "list"
        ? [...open, ...done]
        : tasks;

  const byProject = useMemo(() => {
    const map = new Map<string, Task[]>();
    state.projects.forEach((p) => map.set(p.id, []));
    tasks.forEach((t) => {
      const key = t.project_id ?? "sans-projet";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    });
    return [...map.entries()];
  }, [tasks, state.projects]);

  return (
    <div>
      <ModuleHeader
        eyebrow={`${open.length} ouverte${open.length > 1 ? "s" : ""} · ${done.length} terminée${done.length > 1 ? "s" : ""}`}
        title="Tâches"
        subtitle="Validation rapide, vue du jour, kanban tactile ou découpage par projet."
        actions={
          <div className="flex rounded-full border border-line bg-surface p-0.5">
            {(
              [
                ["today", Sun, "Aujourd'hui"],
                ["list", List, "Liste"],
                ["kanban", Columns3, "Kanban"],
                ["project", CalendarDays, "Par projet"],
              ] as [View, typeof Sun, string][]
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors ${
                  view === v ? "bg-ink text-surface" : "text-ink2 hover:text-ink"
                }`}
              >
                <Icon size={15} />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        }
      />

      <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:px-6">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Ajouter une tâche puis Entrée…"
          className="h-11 flex-1"
          aria-label="Nouvelle tâche"
        />
        <Select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="h-11 sm:w-56"
          aria-label="Projet associé"
        >
          <option value="">Sans projet</option>
          {state.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </Select>
        <Button variant="primary" onClick={add} disabled={!title.trim()}>
          <Plus size={16} /> Ajouter
        </Button>
      </div>

      {view === "kanban" ? (
        <div className="flex gap-3 overflow-x-auto px-4 py-4 sm:px-6">
          {(
            [
              ["todo", "À faire", "#64748B"],
              ["doing", "En cours", "#0EA5E9"],
              ["done", "Terminées", "#10B981"],
            ] as [Task["status"], string, string][]
          ).map(([key, label, color]) => (
            <div
              key={key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                const t = tasks.find((x) => x.id === dragId);
                if (t) setStatus(t, key);
                setDragId(null);
              }}
              className="flex w-[290px] shrink-0 flex-col rounded-xl border border-line bg-surface2/70"
            >
              <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
                <span className="flex items-center gap-2 text-[13px] font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                  {label}
                </span>
                <span className="tnum text-[12px] text-ink3">{groups[key].length}</span>
              </div>
              <div className="flex-1 space-y-2 p-2.5">
                {groups[key].length === 0 && (
                  <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-ink3">
                    Rien ici
                  </div>
                )}
                {groups[key].map((t) => (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={() => setDragId(t.id)}
                    onDragEnd={() => setDragId(null)}
                    className="rounded-lg border border-line bg-surface p-3"
                  >
                    <div className="text-[13.5px] font-medium">{t.title}</div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] text-ink2">
                        {projectOf(t)?.title ?? "Sans projet"}
                      </span>
                      <Select
                        value={t.status}
                        onChange={(e) => setStatus(t, e.target.value as Task["status"])}
                        aria-label={`État de ${t.title}`}
                        className="h-8 w-auto text-[12px]"
                      >
                        <option value="todo">À faire</option>
                        <option value="doing">En cours</option>
                        <option value="done">Terminée</option>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : view === "project" ? (
        <div className="space-y-4 p-4 sm:p-6">
          {byProject.map(([key, rows]) => (
            <Panel key={key} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <h3 className="text-[14px] font-semibold">
                  {state.projects.find((p) => p.id === key)?.title ?? "Sans projet"}
                </h3>
                <span className="tnum text-[12.5px] text-ink3">{rows.length}</span>
              </div>
              {rows.length === 0 ? (
                <div className="px-4 py-5 text-[13px] text-ink3">Aucune tâche.</div>
              ) : (
                <ul className="divide-y divide-line">
                  {rows.map((t) => (
                    <TaskRow key={t.id} task={t} onStatus={setStatus} />
                  ))}
                </ul>
              )}
            </Panel>
          ))}
        </div>
      ) : (
        <Panel className="m-4 overflow-hidden sm:m-6">
          {list.length === 0 ? (
            <EmptyState
              title={view === "today" ? "Journée dégagée" : "Aucune tâche"}
              description={
                view === "today"
                  ? "Aucune échéance aujourd'hui ni tâche en retard. Profite pour capturer une idée."
                  : "Ajoute une tâche avec le champ ci-dessus."
              }
              icon={<CheckSquare size={44} strokeWidth={1.2} />}
            />
          ) : (
            <ul className="divide-y divide-line">
              {list.map((t) => (
                <TaskRow key={t.id} task={t} onStatus={setStatus} />
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}

function TaskRow({ task, onStatus }: { task: Task; onStatus: (t: Task, s: Task["status"]) => void }) {
  const { state } = useWorkspace();
  const [touchX, setTouchX] = useState<number | null>(null);
  const [swiped, setSwiped] = useState(false);
  const project = state.projects.find((p) => p.id === task.project_id);
  const late = task.status !== "done" && isLate(task.due_at);

  return (
    <li
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const delta = e.changedTouches[0].clientX - touchX;
        if (delta < -80 && task.status !== "done") {
          setSwiped(true);
          onStatus(task, "done");
          setTimeout(() => setSwiped(false), 400);
        }
        setTouchX(null);
      }}
      className={`flex items-center gap-3 px-4 py-3 transition-colors ${
        swiped ? "bg-[#e7f6ee]" : "hover:bg-surface2"
      }`}
    >
      <button
        aria-label={task.status === "done" ? `Réouvrir ${task.title}` : `Valider ${task.title}`}
        onClick={() => onStatus(task, task.status === "done" ? "todo" : "done")}
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border transition-colors ${
          task.status === "done" ? "border-teal bg-teal text-white" : "border-linestrong hover:border-ink3"
        }`}
      >
        {task.status === "done" && (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
            <path d="M4 12.5l5.5 5.5L20 6.5" />
          </svg>
        )}
      </button>

      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-[14px] ${
            task.status === "done" ? "text-ink3 line-through" : "text-ink"
          }`}
        >
          {task.title}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-ink2">
          {project && <span className="truncate">{project.title}</span>}
          <span
            className={`inline-flex items-center gap-1 ${late ? "font-semibold text-studio" : ""}`}
            aria-hidden="true"
          >
            <CalendarDays size={12} />
            {task.due_at ? frShort(task.due_at) : "Sans échéance"}
          </span>
          {late && <Badge tone="red">En retard</Badge>}
        </span>
      </span>

      <span
        className="hidden h-2.5 w-2.5 shrink-0 rounded-full sm:block"
        style={{ background: priorityColor(task.priority) }}
        title={`Priorité ${priorityLabel(task.priority).toLowerCase()}`}
      />
      <span className="hidden text-[12px] text-ink2 sm:block w-16 text-right">
        {PRIORITY_LABEL[task.priority]}
      </span>

      <Select
        value={task.status}
        onChange={(e) => onStatus(task, e.target.value as Task["status"])}
        aria-label={`État de ${task.title}`}
        className="h-9 w-auto text-[12.5px]"
      >
        <option value="todo">À faire</option>
        <option value="doing">En cours</option>
        <option value="done">Terminée</option>
      </Select>

      <button
        onClick={() => workspaceStore.softDelete("tasks", task.id)}
        aria-label={`Envoyer ${task.title} à la corbeille`}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink2 hover:text-[#b91c1c]"
      >
        <Trash2 size={15} />
      </button>
    </li>
  );
}
