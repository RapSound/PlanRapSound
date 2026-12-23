import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronRight, ListChecks, Map, Plus, Search, X } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Chip, Empty, Field, Input, Modal, Seg, Select, TextArea, cx } from "../../components/ui";
import { Counter } from "../../components/rack";
import { loadProjects, loadTasks, createTask, update as updateRow, type Ctx } from "../../services/domain";
import { deleteRow, type Row } from "../../services/core";
import { frShort, isOverdue, isToday, parseDate, toStamp } from "../../lib/dates";
import { priorityLabel } from "../projects/ProjectDetail";

type View = "jour" | "liste" | "kanban" | "projet";
const STATUSES = ["à faire", "en cours", "terminé"];

export function TasksPage() {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const tasks = useRows("tasks", loadTasks);
  const projects = useRows("projects", loadProjects);

  const [view, setView] = useState<View>(() => (localStorage.getItem("rs-tasks-view") as View) || "jour");
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [quick, setQuick] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (route.query.nouveau) {
      setCreating(true);
      navigate("/taches");
    }
  }, [route.query.nouveau]);

  const all = tasks.data ?? [];
  const P = projects.data ?? [];
  const projectName = (id?: string | null) => P.find((p) => p.id === id)?.title ?? "";

  const filtered = all.filter((t) =>
    q ? `${t.title} ${t.description ?? ""} ${projectName(t.project_id)}`.toLowerCase().includes(q.toLowerCase()) : true,
  );

  const today = filtered.filter((t) => t.status !== "terminé" && (isToday(t.due_at) || isOverdue(t.due_at)));
  const rest = filtered.filter((t) => !today.includes(t));

  const setV = (v: View) => {
    setView(v);
    localStorage.setItem("rs-tasks-view", v);
  };

  const toggle = async (t: Row) => {
    setBusy(t.id);
    const done = t.status === "terminé";
    await save(
      () =>
        updateRow(
          app.ctx,
          "tasks",
          t.id,
          { status: done ? "à faire" : "terminé", completed_at: done ? null : new Date().toISOString() },
          t.updated_at,
          "tasks",
          t,
        ),
      { success: done ? "Tâche rouverte" : "Terminé · bien joué" },
    );
    setBusy(null);
    tasks.refetch();
  };

  const quickAdd = async () => {
    const title = quick.trim();
    if (!title) return;
    setQuick("");
    await save(() => createTask(app.ctx, { title, status: "à faire", priority: "normal", metadata: {} }), {
      success: "Tâche créée",
    });
    tasks.refetch();
  };

  const late = all.filter((t) => t.status !== "terminé" && isOverdue(t.due_at)).length;

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.filter((t) => t.status !== "terminé").length} ouvertes · ${late} en retard`}
        title="Tâches"
        actions={
          <>
            <Counter value={all.filter((t) => t.status === "terminé").length} className="font-display text-3xl font-extrabold text-signal" />
            <span className="scre self-end pb-1.5">terminées</span>
            <Btn variant="signal" onClick={() => setCreating(true)}>
              <Plus size={15} /> Nouvelle
            </Btn>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Seg<View>
          value={view}
          onChange={setV}
          options={[
            { value: "jour", label: "Aujourd'hui", icon: <ListChecks size={13} /> },
            { value: "liste", label: "Liste" },
            { value: "kanban", label: "Kanban", icon: <Map size={13} /> },
            { value: "projet", label: "Par projet" },
          ]}
        />
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-screen" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer…" className="pl-9" />
        </div>
      </div>

      <div className="mb-4 flex gap-2">
        <Input
          value={quick}
          onChange={(e) => setQuick(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && quickAdd()}
          placeholder="Ajouter une tâche vite fait…"
        />
        <Btn variant="signal" onClick={quickAdd} disabled={!quick.trim()}>
          <Plus size={15} />
        </Btn>
      </div>

      {tasks.isLoading ? (
        <div className="rack rounded-[6px] p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="mb-2 h-12 animate-pulse rounded bg-[#15191f]" style={{ opacity: 1 - i * 0.15 }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Empty art="wave" title="Rien à faire" action={<Btn variant="signal" onClick={() => setCreating(true)}>Créer une tâche</Btn>}>
          Profite pour piocher une idée dans le laboratoire ou planifier la prochaine publication.
        </Empty>
      ) : view === "jour" ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rack rounded-[6px] p-4">
            <p className="scre mb-3">Aujourd'hui + retards</p>
            {today.length === 0 ? (
              <p className="py-6 text-center text-sm text-screen">Journée libre.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {today.map((t) => (
                  <TaskItem key={t.id} row={t} busy={busy === t.id} project={projectName(t.project_id)} onToggle={() => toggle(t)} onEdit={() => setEditing(t)} />
                ))}
              </ul>
            )}
          </div>
          <div className="rack rounded-[6px] p-4">
            <p className="scre mb-3">À suivre</p>
            <ul className="flex flex-col gap-1.5">
              {rest.slice(0, 12).map((t) => (
                <TaskItem key={t.id} row={t} busy={busy === t.id} project={projectName(t.project_id)} onToggle={() => toggle(t)} onEdit={() => setEditing(t)} />
              ))}
              {!rest.length && <li className="py-6 text-center text-sm text-screen">Tout est traité.</li>}
            </ul>
          </div>
        </div>
      ) : view === "liste" ? (
        <div className="rack rounded-[6px] p-4">
          <ul className="flex flex-col gap-1.5">
            {filtered.map((t) => (
              <TaskItem key={t.id} row={t} busy={busy === t.id} project={projectName(t.project_id)} onToggle={() => toggle(t)} onEdit={() => setEditing(t)} />
            ))}
          </ul>
        </div>
      ) : view === "kanban" ? (
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {STATUSES.map((s) => (
            <div key={s} className="w-[86vw] shrink-0 rounded-[6px] border border-engrave bg-[#0c0f13] sm:w-[320px]">
              <header className="flex items-center justify-between border-b border-engrave px-3.5 py-3">
                <span className="font-display text-base font-extrabold tracking-wide text-chalk uppercase italic">{s}</span>
                <span className="tnum scre">{filtered.filter((t) => t.status === s).length}</span>
              </header>
              <ul className="flex flex-col gap-2 p-2.5">
                {filtered
                  .filter((t) => t.status === s)
                  .map((t) => (
                    <li key={t.id} className="rounded-[5px] border border-engrave bg-[#12161b] p-3">
                      <div className="flex items-start gap-2">
                        <button
                          onClick={() => toggle(t)}
                          className={cx(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] border",
                            t.status === "terminé" ? "border-signal bg-signal text-void" : "border-engrave",
                          )}
                          aria-label="Basculer"
                        >
                          {t.status === "terminé" && <Check size={13} strokeWidth={3} />}
                        </button>
                        <button onClick={() => setEditing(t)} className="min-w-0 flex-1 text-left">
                          <span className={cx("block text-sm", t.status === "terminé" ? "text-screen line-through" : "text-chalk")}>
                            {t.title}
                          </span>
                          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {t.project_id && <Badge color="#0ea5e9">{projectName(t.project_id)}</Badge>}
                            {t.priority !== "normal" && <Badge color="#FF7A1A">{priorityLabel(t.priority)}</Badge>}
                          </span>
                        </button>
                      </div>
                    </li>
                  ))}
                {!filtered.filter((t) => t.status === s).length && <li className="py-5 text-center text-xs text-screen">Vide</li>}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {P.map((p) => {
            const rows = filtered.filter((t) => t.project_id === p.id);
            const noProject = P.length === 0;
            if (!rows.length && !noProject) return null;
            return (
              <div key={p.id} className="rack rounded-[6px] p-4">
                <button onClick={() => navigate(`/projets/${p.id}`)} className="mb-3 flex w-full items-center gap-2 text-left">
                  <span className="font-display text-xl font-extrabold text-chalk uppercase italic">{p.title}</span>
                  <ChevronRight size={15} className="text-screen" />
                  <span className="scre ml-auto">{rows.length} tâche(s)</span>
                </button>
                <ul className="flex flex-col gap-1.5">
                  {rows.map((t) => (
                    <TaskItem key={t.id} row={t} busy={busy === t.id} project="" onToggle={() => toggle(t)} onEdit={() => setEditing(t)} />
                  ))}
                </ul>
              </div>
            );
          })}
          <div className="rack rounded-[6px] p-4">
            <p className="scre mb-3">Sans projet</p>
            <ul className="flex flex-col gap-1.5">
              {filtered.filter((t) => !t.project_id).map((t) => (
                <TaskItem key={t.id} row={t} busy={busy === t.id} project="" onToggle={() => toggle(t)} onEdit={() => setEditing(t)} />
              ))}
              {filtered.filter((t) => !t.project_id).length === 0 && (
                <li className="py-4 text-center text-xs text-screen">Aucune tâche isolée.</li>
              )}
            </ul>
          </div>
        </div>
      )}

      <TaskForm
        open={creating || !!editing}
        row={editing}
        projects={P}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          tasks.refetch();
        }}
      />
    </Page>
  );
}

function TaskItem({
  row,
  project,
  busy,
  onToggle,
  onEdit,
}: {
  row: Row;
  project: string;
  busy: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const done = row.status === "terminé";
  const overdue = row.status !== "terminé" && isOverdue(row.due_at);
  return (
    <li className="relative overflow-hidden rounded-[5px]">
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.55}
        onDragEnd={(_, info) => {
          if (info.offset.x > 90 && !done) onToggle();
        }}
        className="relative flex items-center gap-3 border border-transparent px-2.5 py-2.5 transition-colors hover:border-engrave hover:bg-[#0e1218]"
      >
        <button
          onClick={onToggle}
          disabled={busy}
          aria-label={done ? "Rouvrir la tâche" : "Terminer la tâche"}
          className={cx(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border transition-colors",
            done ? "border-signal bg-signal text-void" : "border-engrave hover:border-signal",
          )}
        >
          <AnimatePresence>
            {done && (
              <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                <Check size={14} strokeWidth={3} />
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <button onClick={onEdit} className="min-w-0 flex-1 text-left">
          <span className={cx("block truncate text-sm", done ? "text-screen line-through" : "text-chalk")}>{row.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {project && <span className="scre">{project}</span>}
            {row.due_at && (
              <span className={cx("scre", overdue && "text-clip")}>
                {isToday(row.due_at) ? "aujourd'hui" : frShort(parseDate(row.due_at)!)}
              </span>
            )}
            {row.priority && row.priority !== "normal" && (
              <span className="scre text-clip">{priorityLabel(row.priority)}</span>
            )}
            {row.metadata?.subtasks?.length > 0 && (
              <span className="scre">
                {row.metadata.subtasks.filter((s: any) => s.done).length}/{row.metadata.subtasks.length} sous-tâches
              </span>
            )}
          </span>
        </button>
        <ChevronRight size={15} className="shrink-0 text-screen" />
      </motion.div>
    </li>
  );
}

function TaskForm({
  open,
  row,
  projects,
  onClose,
  onSaved,
}: {
  open: boolean;
  row: Row | null;
  projects: Row[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const app = useApp();
  const save = useSave();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("à faire");
  const [priority, setPriority] = useState("normal");
  const [due, setDue] = useState("");
  const [projectId, setProjectId] = useState("");
  const [subs, setSubs] = useState<{ title: string; done: boolean }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (row) {
      setTitle(row.title || "");
      setDescription(row.description || "");
      setStatus(row.status || "à faire");
      setPriority(row.priority || "normal");
      setDue((row.due_at || "").slice(0, 10));
      setProjectId(row.project_id || "");
      setSubs(row.metadata?.subtasks || []);
    } else {
      setTitle("");
      setDescription("");
      setStatus("à faire");
      setPriority("normal");
      setDue("");
      setProjectId("");
      setSubs([]);
    }
  }, [open, row]);

  const submit = async () => {
    if (!title.trim()) return;
    setBusy(true);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      due_at: due ? toStamp(new Date(due)) : null,
      project_id: projectId || null,
      metadata: { subtasks: subs },
    };
    const res = row
      ? await save(() => updateRow(app.ctx, "tasks", row.id, payload, row.updated_at, "tasks", row), { success: "Tâche mise à jour" })
      : await save(() => createTask(app.ctx, payload), { success: "Tâche créée" });
    setBusy(false);
    if (res.ok) onSaved();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={row ? "Modifier la tâche" : "Nouvelle tâche"}
      footer={
        <>
          {row && (
            <Btn
              variant="danger"
              onClick={async () => {
                const ok = await save(() => deleteRow("tasks", row.id), { success: "Tâche supprimée" });
                if (ok.ok) onSaved();
              }}
            >
              <X size={14} /> Supprimer
            </Btn>
          )}
          <div className="flex-1" />
          <Btn variant="signal" loading={busy} onClick={submit} disabled={!title.trim()}>
            <Check size={15} /> Enregistrer
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Titre *">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Synchroniser les paroles" autoFocus />
        </Field>
        <Field label="Description">
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Détails, consignes…" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Statut">
            <Select
              value={status}
              onChange={setStatus}
              options={[
                { value: "à faire", label: "À faire" },
                { value: "en cours", label: "En cours" },
                { value: "terminé", label: "Terminé" },
              ]}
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
          <Field label="Échéance">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="Projet">
            <Select value={projectId} onChange={setProjectId} placeholder="Sans projet" options={projects.map((p) => ({ value: p.id, label: p.title }))} />
          </Field>
        </div>
        <Field label="Sous-tâches">
          <div className="flex flex-col gap-2">
            {subs.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={s.title}
                  onChange={(e) => setSubs(subs.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                  placeholder={`Sous-tâche ${i + 1}`}
                />
                <Btn size="sm" variant="ghost" onClick={() => setSubs(subs.filter((_, j) => j !== i))}>
                  <X size={14} />
                </Btn>
              </div>
            ))}
            <Btn size="sm" onClick={() => setSubs([...subs, { title: "", done: false }])}>
              <Plus size={13} /> Ajouter
            </Btn>
          </div>
        </Field>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
              {s}
            </Chip>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export type { Ctx };
