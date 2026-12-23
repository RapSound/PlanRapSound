import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { DndContext, PointerSensor, useSensor, useSensors, useDraggable, useDroppable, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import {
  Plus, ChevronLeft, ChevronRight, CalendarDays, Trash2, CheckSquare, Clapperboard,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { addDays, dayShort, formatDateFr, isSameDay, monthName, startOfDay, toLocalDateTimeInput } from "../../lib/dates";
import { EVENT_TYPES, type CalendarEvent } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, Select, Sheet,
  TextArea, TextInput, useToast,
} from "../../components/ui";
import { ProjectPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

type View = "mois" | "semaine" | "jour";

const eventColor = (e: CalendarEvent) => {
  if (e.color) return e.color;
  return EVENT_TYPES.find((t) => t.key === e.event_type)?.color ?? "#94A0AD";
};

export function Calendar() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<View>("mois");
  const [cursor, setCursor] = useState<Date>(() => startOfDay(new Date()));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [prefillDate, setPrefillDate] = useState<string>("");

  const wsId = workspace?.id ?? "";
  const eventsQ = useQuery({
    queryKey: ["events", wsId],
    queryFn: () => db.listEvents(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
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

  const events = eventsQ.data ?? [];
  const tasks = tasksQ.data ?? [];
  const projects = projectsQ.data ?? [];

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      setEditing(null);
      setPrefillDate("");
      setFormOpen(true);
    }
  }, [route.params]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["events"] });

  const handleSave = async (data: Partial<CalendarEvent>) => {
    if (!user || !workspace) throw new Error("Espace non prêt");
    if (editing) {
      const updated = await db.updateRow<CalendarEvent>("calendar_events", editing.id, data, editing.updated_at);
      await db.logActivity(user.id, "update", `Événement « ${updated.title} » modifié`, "events", updated.id);
      toast.ok("Événement mis à jour");
    } else {
      const created = await db.insertRow<CalendarEvent>("calendar_events", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: data.title!,
        description: data.description ?? null,
        event_type: data.event_type ?? "libre",
        starts_at: data.starts_at!,
        ends_at: data.ends_at ?? null,
        all_day: data.all_day ?? false,
        color: data.color ?? null,
        project_id: data.project_id ?? null,
      });
      await db.logActivity(user.id, "create", `Événement « ${created.title} » créé`, "events", created.id);
      toast.ok("Événement créé");
    }
    invalidate();
  };

  const handleDelete = async (e: CalendarEvent) => {
    if (!user) return;
    await db.moveToTrash(user.id, "events", e);
    toast.ok("Événement déplacé dans la corbeille");
    invalidate();
  };

  const moveEvent = async (e: CalendarEvent, newStart: Date) => {
    const oldStart = new Date(e.starts_at);
    const delta = newStart.getTime() - startOfDay(oldStart).getTime();
    const newStarts = new Date(oldStart.getTime() + delta);
    const newEnds = e.ends_at ? new Date(new Date(e.ends_at).getTime() + delta) : null;
    try {
      await db.updateRow<CalendarEvent>("calendar_events", e.id, {
        starts_at: newStarts.toISOString(),
        ends_at: newEnds ? newEnds.toISOString() : null,
      }, e.updated_at);
      toast.ok("Événement déplacé");
      invalidate();
    } catch (err: any) {
      toast.err(err?.message ?? "Échec du déplacement");
      invalidate();
    }
  };

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over) return;
    const event = events.find((x) => x.id === active.id);
    if (!event) return;
    const targetDay = new Date(String(over.id));
    if (isNaN(targetDay.getTime())) return;
    moveEvent(event, targetDay);
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const navigateCursor = (dir: number) => {
    if (view === "mois") setCursor((c) => new Date(c.getFullYear(), c.getMonth() + dir, 1));
    else if (view === "semaine") setCursor((c) => addDays(c, dir * 7));
    else setCursor((c) => addDays(c, dir));
  };

  const title = useMemo(() => {
    if (view === "mois") return `${monthName(cursor.getMonth())} ${cursor.getFullYear()}`;
    if (view === "semaine") {
      const end = addDays(cursor, 6);
      return `${cursor.getDate()} ${monthName(cursor.getMonth())} — ${end.getDate()} ${monthName(end.getMonth())} ${end.getFullYear()}`;
    }
    return formatDateFr(cursor.toISOString());
  }, [view, cursor]);

  if (eventsQ.isLoading) return <LoadingBlock label="Chargement du calendrier…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none capitalize">{title}</h1>
          <p className="text-sm text-ink2 mt-1.5">Publications, sessions et échéances — glissez pour déplacer.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-surface border border-line rounded-xl p-1">
            <IconBtn label="Période précédente" onClick={() => navigateCursor(-1)} className="w-10 h-10"><ChevronLeft className="w-5 h-5" /></IconBtn>
            <IconBtn label="Aujourd'hui" onClick={() => setCursor(startOfDay(new Date()))} className="w-auto px-3 h-10 text-[13px] font-bold">Aujourd'hui</IconBtn>
            <IconBtn label="Période suivante" onClick={() => navigateCursor(1)} className="w-10 h-10"><ChevronRight className="w-5 h-5" /></IconBtn>
          </div>
          <div className="flex bg-surface border border-line rounded-xl p-1">
            {([
              { key: "mois", label: "Mois" },
              { key: "semaine", label: "Semaine" },
              { key: "jour", label: "Jour" },
            ] as const).map((v) => (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                className={cn(
                  "px-3.5 h-10 rounded-lg text-[13px] font-semibold transition-colors",
                  view === v.key ? "bg-accent text-night" : "text-ink2 hover:text-ink"
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <Btn variant="primary" size="sm" onClick={() => { setEditing(null); setPrefillDate(""); setFormOpen(true); }}>
            <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Événement</span>
          </Btn>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        {view === "mois" && <MonthView cursor={cursor} events={events} tasks={tasks} projects={projects} onOpen={(e) => { setEditing(e); setFormOpen(true); }} onAdd={(d) => { setEditing(null); setPrefillDate(d); setFormOpen(true); }} />}
        {view === "semaine" && <WeekView cursor={cursor} events={events} tasks={tasks} projects={projects} onOpen={(e) => { setEditing(e); setFormOpen(true); }} onAdd={(d) => { setEditing(null); setPrefillDate(d); setFormOpen(true); }} />}
        {view === "jour" && <DayView cursor={cursor} events={events} tasks={tasks} projects={projects} onOpen={(e) => { setEditing(e); setFormOpen(true); }} onAdd={(d) => { setEditing(null); setPrefillDate(d); setFormOpen(true); }} />}
      </DndContext>

      <EventForm
        open={formOpen}
        event={editing}
        prefillDate={prefillDate}
        projects={projects}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
}

/* ================= Vues ================= */

function MonthView({ cursor, events, tasks, projects, onOpen, onAdd }: {
  cursor: Date; events: CalendarEvent[]; tasks: any[]; projects: any[];
  onOpen: (e: CalendarEvent) => void; onAdd: (d: string) => void;
}) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // lundi = 0
  const start = addDays(first, -startOffset);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) days.push(addDays(start, i));

  const eventsOn = (d: Date) => events.filter((e) => isSameDay(new Date(e.starts_at), d));
  const tasksOn = (d: Date) => tasks.filter((t) => t.status !== "done" && t.due_at && isSameDay(new Date(t.due_at), d));
  const projectsOn = (d: Date) => projects.filter((p) => !p.completed_at && p.due_date && isSameDay(new Date(p.due_date), d));

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 mb-1">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <p key={i} className="text-center text-[11px] font-bold uppercase tracking-wider text-ink3 py-1">{dayShort((i + 1) % 7)}</p>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => (
          <DayCell
            key={d.toISOString()}
            date={d}
            inMonth={d.getMonth() === month}
            events={eventsOn(d)}
            tasks={tasksOn(d)}
            projects={projectsOn(d)}
            onOpen={onOpen}
            onAdd={onAdd}
          />
        ))}
      </div>
    </div>
  );
}

function DayCell({ date, inMonth, events, tasks, projects, onOpen, onAdd }: {
  date: Date; inMonth: boolean; events: CalendarEvent[]; tasks: any[]; projects: any[];
  onOpen: (e: CalendarEvent) => void; onAdd: (d: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: date.toISOString() });
  const today = isSameDay(date, new Date());
  const total = events.length + tasks.length + projects.length;

  return (
    <div
      ref={setNodeRef}
      onClick={() => onAdd(date.toISOString())}
      className={cn(
        "relative min-h-[76px] sm:min-h-[96px] rounded-xl border p-1.5 cursor-pointer transition-colors",
        isOver ? "border-accent/70 bg-accent/10" : "border-line bg-surface hover:border-line2",
        !inMonth && "opacity-40"
      )}
    >
      <span className={cn(
        "inline-flex w-6 h-6 items-center justify-center rounded-full text-[11px] font-bold",
        today ? "bg-accent text-night" : "text-ink2"
      )}>
        {date.getDate()}
      </span>
      <div className="mt-1 space-y-0.5">
        {events.slice(0, 2).map((e) => (
          <EventChip key={e.id} event={e} onOpen={onOpen} />
        ))}
        {tasks.slice(0, 1).map((t) => (
          <p key={t.id} className="flex items-center gap-1 text-[10px] text-[#f59e0b] truncate px-1">
            <CheckSquare className="w-3 h-3 shrink-0" /> {t.title}
          </p>
        ))}
        {projects.slice(0, 1).map((p) => (
          <p key={p.id} className="flex items-center gap-1 text-[10px] text-accent truncate px-1">
            <Clapperboard className="w-3 h-3 shrink-0" /> {p.title}
          </p>
        ))}
        {total > 3 && <p className="text-[10px] text-ink3 px-1">+{total - 3} autre(s)</p>}
      </div>
    </div>
  );
}

function EventChip({ event, onOpen }: { event: CalendarEvent; onOpen: (e: CalendarEvent) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: event.id });
  const color = eventColor(event);
  return (
    <button
      ref={setNodeRef}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, zIndex: isDragging ? 30 : undefined, background: `${color}22`, color }}
      {...attributes}
      {...listeners}
      onClick={(e) => { e.stopPropagation(); if (!isDragging) onOpen(event); }}
      className={cn(
        "w-full flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold truncate text-left cursor-grab active:cursor-grabbing touch-none",
        isDragging && "shadow-xl rotate-2"
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
      <span className="truncate">{event.title}</span>
    </button>
  );
}

function WeekView({ cursor, events, tasks, projects, onOpen, onAdd }: {
  cursor: Date; events: CalendarEvent[]; tasks: any[]; projects: any[];
  onOpen: (e: CalendarEvent) => void; onAdd: (d: string) => void;
}) {
  const start = addDays(cursor, -((cursor.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((d) => {
        const dayEvents = events.filter((e) => isSameDay(new Date(e.starts_at), d));
        const dayTasks = tasks.filter((t) => t.status !== "done" && t.due_at && isSameDay(new Date(t.due_at), d));
        const dayProjects = projects.filter((p) => !p.completed_at && p.due_date && isSameDay(new Date(p.due_date), d));
        return (
          <div key={d.toISOString()} className="min-w-0">
            <p className={cn("text-center text-[11px] font-bold uppercase tracking-wider py-1.5", isSameDay(d, new Date()) ? "text-accent" : "text-ink3")}>
              {dayShort(d.getDay())} {d.getDate()}
            </p>
            <DayCell date={d} inMonth events={dayEvents} tasks={dayTasks} projects={dayProjects} onOpen={onOpen} onAdd={onAdd} />
          </div>
        );
      })}
    </div>
  );
}

function DayView({ cursor, events, tasks, projects, onOpen, onAdd }: {
  cursor: Date; events: CalendarEvent[]; tasks: any[]; projects: any[];
  onOpen: (e: CalendarEvent) => void; onAdd: (d: string) => void;
}) {
  const dayEvents = events.filter((e) => isSameDay(new Date(e.starts_at), cursor)).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
  const dayTasks = tasks.filter((t) => t.status !== "done" && t.due_at && isSameDay(new Date(t.due_at), cursor));
  const dayProjects = projects.filter((p) => !p.completed_at && p.due_date && isSameDay(new Date(p.due_date), cursor));

  return (
    <div className="space-y-5">
      <button
        onClick={() => onAdd(cursor.toISOString())}
        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line2 py-4 text-sm font-semibold text-ink2 hover:text-accent hover:border-accent/50 transition-colors min-h-[56px]"
      >
        <Plus className="w-4 h-4" /> Ajouter un événement ce jour-là
      </button>

      {dayEvents.length === 0 && dayTasks.length === 0 && dayProjects.length === 0 ? (
        <EmptyState title="Journée libre" description="Aucun événement, aucune échéance ce jour-là." icon={<CalendarDays className="w-4 h-4" />} />
      ) : (
        <div className="space-y-2">
          {dayEvents.map((e) => (
            <motion.button
              key={e.id}
              layout
              onClick={() => onOpen(e)}
              className="w-full flex items-center gap-3 rounded-2xl bg-surface border border-line px-4 py-3.5 text-left hover:border-line2 transition-colors min-h-[60px]"
            >
              <span className="w-2.5 h-10 rounded-full shrink-0" style={{ background: eventColor(e) }} />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-[15px] font-semibold">{e.title}</span>
                <span className="block text-xs text-ink3 mt-0.5">
                  {EVENT_TYPES.find((t) => t.key === e.event_type)?.label ?? "Événement"}
                  {e.all_day ? " · Toute la journée" : ` · ${new Date(e.starts_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}
                </span>
              </span>
            </motion.button>
          ))}
          {dayTasks.map((t) => (
            <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-surface border border-[#f59e0b]/30 px-4 py-3.5 min-h-[60px]">
              <CheckSquare className="w-5 h-5 text-[#f59e0b] shrink-0" />
              <span className="flex-1 truncate text-[15px] font-semibold">{t.title}</span>
              <span className="text-xs text-[#f59e0b] font-semibold">Échéance tâche</span>
            </div>
          ))}
          {dayProjects.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface border border-accent/30 px-4 py-3.5 min-h-[60px]">
              <Clapperboard className="w-5 h-5 text-accent shrink-0" />
              <span className="flex-1 truncate text-[15px] font-semibold">{p.title}</span>
              <span className="text-xs text-accent font-semibold">Échéance projet</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================= Formulaire événement ================= */

function EventForm({ open, event, prefillDate, projects, onClose, onSave, onDelete }: {
  open: boolean;
  event: CalendarEvent | null;
  prefillDate: string;
  projects: any[];
  onClose: () => void;
  onSave: (data: Partial<CalendarEvent>) => Promise<void>;
  onDelete: (e: CalendarEvent) => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] = useState("libre");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (event) {
      setTitle(event.title);
      setDescription(event.description ?? "");
      setEventType(event.event_type ?? "libre");
      setStartsAt(toLocalDateTimeInput(event.starts_at));
      setEndsAt(event.ends_at ? toLocalDateTimeInput(event.ends_at) : "");
      setAllDay(event.all_day ?? false);
      setProjectId(event.project_id);
    } else {
      setTitle("");
      setDescription("");
      setEventType("publication");
      const base = prefillDate ? new Date(prefillDate) : new Date();
      const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12, 0);
      const end = new Date(start.getTime() + 3600000);
      setStartsAt(toLocalDateTimeInput(start.toISOString()));
      setEndsAt(toLocalDateTimeInput(end.toISOString()));
      setAllDay(false);
      setProjectId(null);
    }
  }, [open, event, prefillDate]);

  const submit = async () => {
    if (!title.trim()) {
      toast.err("Le titre est obligatoire.");
      return;
    }
    if (!startsAt) {
      toast.err("La date de début est obligatoire.");
      return;
    }
    const start = new Date(startsAt);
    const end = endsAt ? new Date(endsAt) : null;
    if (end && end < start) {
      toast.err("La fin doit être après le début.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim() || null,
        event_type: eventType,
        starts_at: start.toISOString(),
        ends_at: end ? end.toISOString() : null,
        all_day: allDay,
        project_id: projectId,
      });
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={event ? "Modifier l'événement" : "Nouvel événement"}>
      <Field label="Titre">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Publication Blind Test #12" autoFocus />
      </Field>
      <Field label="Type">
        <Select value={eventType} onChange={setEventType} options={EVENT_TYPES.map((t) => ({ value: t.key, label: t.label, color: t.color }))} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Début">
          <TextInput type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </Field>
        <Field label="Fin">
          <TextInput type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </Field>
      </div>
      <Field label="Description">
        <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Détails de l'événement…" />
      </Field>
      <Field label="Projet lié">
        <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        {event && (
          <Btn variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="w-4 h-4" /></Btn>
        )}
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : event ? "Enregistrer" : "Créer"}</Btn>
      </div>
      <Confirm
        open={confirmDelete}
        title="Supprimer l'événement ?"
        message={`« ${event?.title ?? ""} » sera déplacé dans la corbeille.`}
        confirmLabel="Mettre à la corbeille"
        onConfirm={async () => { if (event) { await onDelete(event); setConfirmDelete(false); onClose(); } }}
        onCancel={() => setConfirmDelete(false)}
      />
    </Sheet>
  );
}
