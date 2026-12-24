import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, EmptyState, Field, Input, Modal, ModuleHeader, Panel, Select } from "../../components/ui";
import { frDate, frTime, noon, todayISO } from "../../lib/format";
import { EVENT_COLORS, type CalendarEvent } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";

type View = "jour" | "semaine" | "mois";

const TYPE_LABEL: Record<CalendarEvent["event_type"], string> = {
  publication: "Publication",
  tournage: "Tournage",
  montage: "Montage",
  deadline: "Échéance",
  autre: "Autre",
};

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
const WEEKDAYS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

export function CalendarView() {
  const { state } = useWorkspace();
  const [view, setView] = useState<View>("mois");
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const events = useMemo(
    () => state.events.filter((e) => !workspaceStore.isTrashed("events", e.id)),
    [state.events, state.trash],
  );

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const monthCells = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // lundi en premier
    const days = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push(new Date(year, month, d).toISOString().slice(0, 10));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [year, month]);

  const weekStart = useMemo(() => {
    const d = new Date(cursor);
    const offset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - offset);
    return d;
  }, [cursor]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return d;
    });
  }, [weekStart]);

  const eventsOf = (iso: string) => events.filter((e) => e.starts_at.slice(0, 10) === iso);

  /** Déplacement d'un événement vers un autre jour (glisser-déposer). */
  const moveEvent = (id: string, iso: string) => {
    const ev = events.find((e) => e.id === id);
    if (!ev || ev.starts_at.slice(0, 10) === iso) return;
    const time = ev.all_day ? "12:00:00" : `${ev.starts_at.slice(11, 19)}`;
    workspaceStore.pushVersion("events", ev.id, { starts_at: ev.starts_at }, "Déplacement dans le calendrier");
    const res = workspaceStore.update<CalendarEvent>(
      "events",
      ev.id,
      { starts_at: `${iso}T${time}Z` },
      ev.updated_at,
    );
    if (!res.ok) workspaceStore.update<CalendarEvent>("events", ev.id, { starts_at: `${iso}T${time}Z` });
  };

  const todayIso = todayISO();

  const step = (dir: -1 | 1) => {
    const d = new Date(cursor);
    if (view === "mois") d.setMonth(d.getMonth() + dir);
    else if (view === "semaine") d.setDate(d.getDate() + dir * 7);
    else d.setDate(d.getDate() + dir);
    setCursor(d);
  };

  const selectedEvent = events.find((e) => e.id === selected) ?? null;

  return (
    <div>
      <ModuleHeader
        eyebrow={`${events.length} événements`}
        title="Calendrier"
        subtitle="Publications, tournages, montages et échéances de projets ou de tâches."
        actions={
          <>
            <div className="flex rounded-full border border-line bg-surface p-0.5">
              {(["jour", "semaine", "mois"] as View[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={`h-9 rounded-full px-3.5 text-[13px] font-semibold capitalize transition-colors ${
                    view === v ? "bg-ink text-surface" : "text-ink2 hover:text-ink"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus size={16} /> Événement
            </Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
        <div className="flex items-center gap-1">
          <button
            onClick={() => step(-1)}
            aria-label="Période précédente"
            className="grid h-10 w-10 place-items-center rounded-full text-ink2 hover:bg-surface2"
          >
            <ChevronLeft size={19} />
          </button>
          <button
            onClick={() => step(1)}
            aria-label="Période suivante"
            className="grid h-10 w-10 place-items-center rounded-full text-ink2 hover:bg-surface2"
          >
            <ChevronRight size={19} />
          </button>
          <Button size="sm" variant="ghost" onClick={() => setCursor(new Date())}>
            Aujourd'hui
          </Button>
        </div>
        <h2 className="display text-[25px] uppercase sm:text-[31px]">
          {view === "mois"
            ? `${MONTHS[month]} ${year}`
            : view === "semaine"
              ? `Semaine du ${frDate(weekDays[0].toISOString(), { day: "numeric", month: "long" })}`
              : frDate(cursor.toISOString())}
        </h2>
        <span className="hidden text-[12.5px] text-ink2 sm:block">{frDate(todayIso)}</span>
      </div>

      {view === "mois" && (
        <div className="p-3 sm:p-6">
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {WEEKDAYS.map((w) => (
              <div key={w} className="smallcaps bg-surface2 px-2 py-2 text-center text-[10px] text-ink2">
                {w}
              </div>
            ))}
            {monthCells.map((iso, i) => (
              <div
                key={`${iso}-${i}`}
                onDragOver={(e) => {
                  if (!iso) return;
                  e.preventDefault();
                  setDropTarget(iso);
                }}
                onDragLeave={() => setDropTarget((t) => (t === iso ? null : t))}
                onDrop={() => {
                  if (iso && dragId) moveEvent(dragId, iso);
                  setDragId(null);
                  setDropTarget(null);
                }}
                className={`min-h-[92px] bg-surface p-1.5 transition-colors sm:min-h-[116px] ${
                  iso ? "" : "bg-surface2/60"
                } ${dropTarget === iso ? "bg-[rgba(255,0,51,0.06)] outline-2 -outline-offset-2 outline-studio" : ""}`}
              >
                {iso && (
                  <>
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={`tnum grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12.5px] font-semibold ${
                          iso === todayIso ? "bg-studio text-white" : "text-ink2"
                        }`}
                      >
                        {Number(iso.slice(8, 10))}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {eventsOf(iso)
                        .slice(0, 3)
                        .map((e) => (
                          <button
                            key={e.id}
                            draggable
                            onDragStart={(ev) => {
                              ev.dataTransfer.effectAllowed = "move";
                              ev.dataTransfer.setData("text/plain", e.id);
                              setDragId(e.id);
                            }}
                            onDragEnd={() => {
                              setDragId(null);
                              setDropTarget(null);
                            }}
                            onClick={() => setSelected(e.id)}
                            className={`block w-full truncate rounded px-1.5 py-1 text-left text-[11.5px] font-medium leading-4 text-white ${
                              dragId === e.id ? "opacity-50" : ""
                            }`}
                            style={{ background: e.color ?? EVENT_COLORS[e.event_type] }}
                          >
                            {e.all_day ? "" : `${frTime(e.starts_at)} `}
                            {e.title}
                          </button>
                        ))}
                      {eventsOf(iso).length > 3 && (
                        <div className="px-1.5 text-[11px] text-ink3">+{eventsOf(iso).length - 3} de plus</div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "semaine" && (
        <div className="overflow-x-auto p-3 sm:p-6">
          <div className="grid min-w-[760px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {weekDays.map((d) => {
              const iso = d.toISOString().slice(0, 10);
              return (
                <div key={iso} className="min-h-[300px] bg-surface p-2">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="smallcaps text-[10px] text-ink2">
                      {WEEKDAYS[(d.getDay() + 6) % 7]}
                    </span>
                    <span
                      className={`tnum grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold ${
                        iso === todayIso ? "bg-studio text-white" : "text-ink"
                      }`}
                    >
                      {d.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {eventsOf(iso).map((e) => (
                      <button
                        key={e.id}
                        onClick={() => setSelected(e.id)}
                        className="block w-full rounded-md border-l-4 bg-surface2 px-2 py-1.5 text-left"
                        style={{ borderColor: e.color ?? EVENT_COLORS[e.event_type] }}
                      >
                        <span className="tnum block text-[11px] text-ink2">{e.all_day ? "Journée" : frTime(e.starts_at)}</span>
                        <span className="block truncate text-[12.5px] font-medium">{e.title}</span>
                      </button>
                    ))}
                    {eventsOf(iso).length === 0 && <div className="text-[11.5px] text-ink3">—</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "jour" && (
        <div className="p-4 sm:p-6">
          <Panel className="overflow-hidden">
            <div className="border-b border-line px-4 py-3">
              <h3 className="text-[15px] font-semibold">{frDate(cursor.toISOString())}</h3>
            </div>
            {eventsOf(cursor.toISOString().slice(0, 10)).length === 0 ? (
              <EmptyState
                title="Journée sans événement"
                description="Planifie une publication, un tournage ou une échéance."
                action={
                  <Button variant="primary" onClick={() => setCreateOpen(true)}>
                    <Plus size={15} /> Ajouter
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {eventsOf(cursor.toISOString().slice(0, 10)).map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-4 py-3.5">
                    <span
                      className="h-10 w-1.5 shrink-0 rounded-full"
                      style={{ background: e.color ?? EVENT_COLORS[e.event_type] }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium">{e.title}</span>
                      <span className="block text-[12.5px] text-ink2">
                        {e.all_day ? "Journée" : `${frTime(e.starts_at)}${e.ends_at ? ` → ${frTime(e.ends_at)}` : ""}`}
                        {e.project_id && ` · ${state.projects.find((p) => p.id === e.project_id)?.title ?? ""}`}
                      </span>
                    </span>
                    <Badge tone="slate">{TYPE_LABEL[e.event_type]}</Badge>
                    <button
                      onClick={() => setSelected(e.id)}
                      className="h-9 rounded-full border border-line px-3 text-[13px] font-semibold hover:bg-surface2"
                    >
                      Ouvrir
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {/* Détail */}
      <Modal
        open={!!selectedEvent}
        onClose={() => setSelected(null)}
        title={selectedEvent?.title ?? ""}
        footer={
          <>
            <Button
              onClick={() => {
                if (selectedEvent) workspaceStore.softDelete("events", selectedEvent.id);
                setSelected(null);
              }}
            >
              <Trash2 size={15} /> Supprimer
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const dateInput = document.getElementById("event-date") as HTMLInputElement | null;
                if (selectedEvent && dateInput?.value) {
                  const iso = dateInput.value;
                  const time = selectedEvent.all_day ? "12:00:00" : selectedEvent.starts_at.slice(11, 19);
                  workspaceStore.pushVersion(
                    "events",
                    selectedEvent.id,
                    { starts_at: selectedEvent.starts_at },
                    "Changement de date",
                  );
                  workspaceStore.update<CalendarEvent>("events", selectedEvent.id, {
                    starts_at: `${iso}T${time}Z`,
                  });
                }
                setSelected(null);
              }}
            >
              Enregistrer
            </Button>
          </>
        }
      >
        {selectedEvent && (
          <div className="space-y-3 text-[13.5px] leading-6 text-ink2">
            <div className="flex items-center gap-2">
              <Badge tone="slate">{TYPE_LABEL[selectedEvent.event_type]}</Badge>
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ background: selectedEvent.color ?? EVENT_COLORS[selectedEvent.event_type] }}
              />
            </div>
            <div>
              <span className="smallcaps block text-[10.5px] text-ink3">Date</span>
              {frDate(selectedEvent.starts_at, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              {selectedEvent.all_day ? " · journée" : ` · ${frTime(selectedEvent.starts_at)}`}
            </div>
            <div>
              <span className="smallcaps mb-1.5 block text-[10.5px] text-ink3">
                Déplacer (alternative tactile au glisser-déposer)
              </span>
              <input
                id="event-date"
                type="date"
                defaultValue={selectedEvent.starts_at.slice(0, 10)}
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-linestrong"
              />
            </div>
            {selectedEvent.description && (
              <div>
                <span className="smallcaps block text-[10.5px] text-ink3">Description</span>
                {selectedEvent.description}
              </div>
            )}
            {selectedEvent.project_id && (
              <div>
                <span className="smallcaps block text-[10.5px] text-ink3">Projet lié</span>
                {state.projects.find((p) => p.id === selectedEvent.project_id)?.title ?? "—"}
              </div>
            )}
          </div>
        )}
      </Modal>

      <CreateEvent open={createOpen} onClose={() => setCreateOpen(false)} defaultDate={cursor.toISOString().slice(0, 10)} />
    </div>
  );
}

function CreateEvent({ open, onClose, defaultDate }: { open: boolean; onClose: () => void; defaultDate: string }) {
  const { state } = useWorkspace();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<CalendarEvent["event_type"]>("publication");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("18:00");
  const [allDay, setAllDay] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [description, setDescription] = useState("");

  const submit = () => {
    if (!title.trim()) return;
    workspaceStore.insert<CalendarEvent>("events", {
      project_id: projectId || null,
      task_id: null,
      title: title.trim(),
      description: description.trim() || null,
      event_type: type,
      starts_at: allDay ? noon(date) : `${date}T${time}:00Z`,
      ends_at: null,
      all_day: allDay,
      color: EVENT_COLORS[type],
    });
    setTitle("");
    setDescription("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouvel événement"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={submit} disabled={!title.trim()}>
            Créer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Titre">
          <Input value={title} autoFocus onChange={(e) => setTitle(e.target.value)} placeholder="Publication Blind Test #15" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">
            <Select value={type} onChange={(e) => setType(e.target.value as CalendarEvent["event_type"])}>
              {(Object.keys(TYPE_LABEL) as CalendarEvent["event_type"][]).map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Projet lié">
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">— Aucun —</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Heure (UTC)">
            <Input type="time" value={time} disabled={allDay} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center gap-2.5 text-[13.5px]">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            style={{ width: 18, height: 18 }}
            className="accent-[#FF0033]"
          />
          Événement sur toute la journée
        </label>
        <Field label="Description">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Facultatif" />
        </Field>
      </div>
    </Modal>
  );
}
