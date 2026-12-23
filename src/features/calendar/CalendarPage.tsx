import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Map, Plus, X } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Chip, Empty, Field, Input, Modal, Seg, Select, TextArea, cx } from "../../components/ui";
import { EVENT_TYPES, createEvent, loadEvents, loadProjects, update as updateRow } from "../../services/domain";
import { deleteRow, type Row } from "../../services/core";
import {
  addDays,
  dayKey,
  frLong,
  frShort,
  frTime,
  monthGrid,
  parseDate,
  startOfDay,
  weekStart,
} from "../../lib/dates";

type View = "jour" | "semaine" | "mois";

export function CalendarPage() {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const events = useRows("events", loadEvents);
  const projects = useRows("projects", loadProjects);

  const [view, setView] = useState<View>(() => (localStorage.getItem("rs-cal-view") as View) || "mois");
  const [cursor, setCursor] = useState(() => new Date());
  const [editing, setEditing] = useState<Row | null>(null);
  const [draftDay, setDraftDay] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  useEffect(() => {
    if (route.query.nouveau) {
      setDraftDay(dayKey(new Date()));
      setEditing({ __new: true } as any);
      navigate("/calendrier");
    }
  }, [route.query.nouveau]);

  const rows = events.data ?? [];
  const P = projects.data ?? [];

  const forDay = (d: Date) =>
    rows.filter((e) => {
      const s = parseDate(e.starts_at);
      if (!s) return false;
      return dayKey(s) === dayKey(d);
    });

  const visibleRange = useMemo(() => {
    if (view === "jour") return [startOfDay(cursor)];
    if (view === "semaine") {
      const s = weekStart(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(s, i));
    }
    return monthGrid(cursor);
  }, [view, cursor]);

  const moveEvent = async (event: Row, day: Date) => {
    const prev = parseDate(event.starts_at)!;
    const delta = startOfDay(day).getTime() - startOfDay(prev).getTime();
    if (!delta) return;
    const next = new Date(prev.getTime() + delta);
    await save(
      () =>
        updateRow(
          app.ctx,
          "calendar_events",
          event.id,
          { starts_at: next.toISOString(), ends_at: event.ends_at ? new Date(new Date(event.ends_at).getTime() + delta).toISOString() : null },
          event.updated_at,
          "events",
          event,
        ),
      { success: "Événement déplacé" },
    );
    events.refetch();
  };

  const nav = (dir: number) =>
    setCursor((c) => (view === "jour" ? addDays(c, dir) : view === "semaine" ? addDays(c, dir * 7) : new Date(c.getFullYear(), c.getMonth() + dir, 1)));

  const title =
    view === "jour"
      ? frLong(cursor)
      : view === "semaine"
        ? `Semaine du ${frShort(weekStart(cursor))}`
        : cursor.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  const today = startOfDay(new Date());

  return (
    <Page>
      <PageHeader
        eyebrow={`${rows.length} événement(s) · ${Object.keys(EVENT_TYPES).length} types`}
        title="Calendrier"
        actions={
          <>
            <Seg<View>
              value={view}
              onChange={(v) => {
                setView(v);
                localStorage.setItem("rs-cal-view", v);
              }}
              options={[
                { value: "jour", label: "Jour" },
                { value: "semaine", label: "Semaine" },
                { value: "mois", label: "Mois", icon: <Map size={13} /> },
              ]}
            />
            <Btn variant="signal" onClick={() => { setDraftDay(dayKey(cursor)); setEditing({ __new: true } as any); }}>
              <Plus size={15} /> Événement
            </Btn>
          </>
        }
      />

      {/* légende des types */}
      <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {Object.entries(EVENT_TYPES).map(([k, v]) => (
          <span key={k} className="flex shrink-0 items-center gap-1.5 rounded-full border border-engrave bg-plate/60 px-2.5 py-1.5 text-[11px] text-screen">
            <i className="h-2 w-2 rounded-full" style={{ background: v.color }} />
            {v.label}
          </span>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button onClick={() => nav(-1)} aria-label="Précédent" className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-engrave bg-plate text-screen hover:text-chalk">
            <ChevronLeft size={17} />
          </button>
          <button onClick={() => nav(1)} aria-label="Suivant" className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-engrave bg-plate text-screen hover:text-chalk">
            <ChevronRight size={17} />
          </button>
          <button onClick={() => setCursor(new Date())} className="ml-1 h-10 rounded-[4px] border border-engrave bg-plate px-3 text-xs text-screen hover:text-chalk">
            Aujourd'hui
          </button>
        </div>
        <h2 className="display truncate text-xl text-chalk sm:text-2xl">{title}</h2>
      </div>

      {events.isLoading ? (
        <div className="rack rounded-[6px] p-4">
          <div className="h-72 w-full animate-pulse rounded bg-[#15191f]" />
        </div>
      ) : view === "mois" ? (
        <div className="rack overflow-hidden rounded-[6px]">
          <div className="grid grid-cols-7 border-b border-engrave">
            {["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((d) => (
              <div key={d} className="scre py-2 text-center">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {visibleRange.map((d) => {
              const inMonth = d.getMonth() === cursor.getMonth();
              const isToday = dayKey(d) === dayKey(today);
              const list = forDay(d);
              return (
                <div
                  key={dayKey(d)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async (e) => {
                    const id = e.dataTransfer.getData("text/plain") || dragId;
                    const ev = rows.find((r) => r.id === id);
                    if (ev) await moveEvent(ev, d);
                    setDragId(null);
                  }}
                  onClick={() => {
                    setDraftDay(dayKey(d));
                    setEditing({ __new: true } as any);
                  }}
                  className={cx(
                    "min-h-[92px] cursor-pointer border-r border-b border-engrave/60 p-1.5 transition-colors last:border-r-0 hover:bg-[#12161b]",
                    !inMonth && "opacity-35",
                  )}
                >
                  <span
                    className={cx(
                      "tnum inline-flex h-6 w-6 items-center justify-center rounded-full text-xs",
                      isToday ? "bg-signal font-bold text-void" : "text-screen",
                    )}
                  >
                    {d.getDate()}
                  </span>
                  <div className="mt-1 flex flex-col gap-1">
                    {list.slice(0, 3).map((e) => {
                      const c = EVENT_TYPES[e.event_type]?.color ?? "#94A0AD";
                      return (
                        <button
                          key={e.id}
                          draggable
                          onDragStart={(ev) => {
                            ev.dataTransfer.setData("text/plain", e.id);
                            setDragId(e.id);
                          }}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setEditing(e);
                          }}
                          className="truncate rounded-[2px] px-1.5 py-0.5 text-left text-[10px] font-medium text-void"
                          style={{ background: c }}
                          title={`${e.title} — glisse pour déplacer`}
                        >
                          {e.title}
                        </button>
                      );
                    })}
                    {list.length > 3 && <span className="scre text-[9px]">+{list.length - 3}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : view === "semaine" ? (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-7 sm:px-0">
          {visibleRange.map((d) => {
            const list = forDay(d);
            return (
              <div
                key={dayKey(d)}
                onClick={() => { setDraftDay(dayKey(d)); setEditing({ __new: true } as any); }}
                className={cx(
                  "w-[70vw] shrink-0 cursor-pointer rounded-[6px] border p-3 sm:w-auto",
                  dayKey(d) === dayKey(today) ? "border-signal/50 bg-signal/[0.04]" : "border-engrave bg-[#0c0f13]",
                )}
              >
                <p className="scre">{d.toLocaleDateString("fr-FR", { weekday: "short" })}</p>
                <p className="tnum font-display text-2xl font-extrabold text-chalk">{d.getDate()}</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {list.map((e) => (
                    <button
                      key={e.id}
                      onClick={(ev) => { ev.stopPropagation(); setEditing(e); }}
                      className="rounded-[3px] px-2 py-1.5 text-left text-[11px] font-medium text-void"
                      style={{ background: EVENT_TYPES[e.event_type]?.color ?? "#94A0AD" }}
                    >
                      <span className="block truncate">{e.title}</span>
                      <span className="tnum block text-[10px] opacity-80">{frTime(parseDate(e.starts_at)!)}</span>
                    </button>
                  ))}
                  {!list.length && <span className="text-[11px] text-screen">—</span>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <DayAgenda
          day={cursor}
          rows={forDay(cursor)}
          onAdd={() => { setDraftDay(dayKey(cursor)); setEditing({ __new: true } as any); }}
          onOpen={(e) => setEditing(e)}
        />
      )}

      {view === "jour" && (
        <div className="mt-3">
          <DayBand cursor={cursor} onPick={setCursor} forDay={forDay} />
        </div>
      )}

      <EventForm
        row={editing}
        day={draftDay}
        projects={P}
        onClose={() => { setEditing(null); setDraftDay(null); }}
        onSaved={() => { setEditing(null); setDraftDay(null); events.refetch(); }}
      />
    </Page>
  );
}

function DayBand({ cursor, onPick, forDay }: { cursor: Date; onPick: (d: Date) => void; forDay: (d: Date) => Row[] }) {
  const days = Array.from({ length: 21 }, (_, i) => addDays(startOfDay(new Date()), i - 3));
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {days.map((d) => {
        const active = dayKey(d) === dayKey(cursor);
        const n = forDay(d).length;
        return (
          <button
            key={dayKey(d)}
            onClick={() => onPick(d)}
            className={cx(
              "flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-[5px] border py-2 transition-colors",
              active ? "border-signal bg-signal/10" : "border-engrave bg-[#0c0f13]",
            )}
          >
            <span className="scre text-[9px]">{d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}</span>
            <span className={cx("tnum font-display text-xl leading-none font-extrabold", active ? "text-signal" : "text-chalk")}>
              {d.getDate()}
            </span>
            <span className={cx("h-1.5 w-1.5 rounded-full", n ? "bg-clip" : "bg-transparent")} />
          </button>
        );
      })}
    </div>
  );
}

function DayAgenda({
  day,
  rows,
  onAdd,
  onOpen,
}: {
  day: Date;
  rows: Row[];
  onAdd: () => void;
  onOpen: (e: Row) => void;
}) {
  return (
    <div className="rack rounded-[6px] p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="scre">{frLong(day)}</p>
        <Btn size="sm" variant="ghost" onClick={onAdd}>
          <Plus size={13} /> Ajouter
        </Btn>
      </div>
      {rows.length === 0 ? (
        <Empty art="wave" title="Journée libre" action={<Btn size="sm" variant="signal" onClick={onAdd}>Planifier</Btn>}>
          Aucun événement, aucune échéance. Garde le silence ou remplis la journée.
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows
            .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
            .map((e) => {
              const meta = EVENT_TYPES[e.event_type] ?? EVENT_TYPES.libre;
              return (
                <li key={e.id}>
                  <button
                    onClick={() => onOpen(e)}
                    className="flex w-full items-center gap-3 rounded-[5px] border border-engrave px-3 py-3 text-left hover:border-signal/40"
                  >
                    <span className="w-16 shrink-0">
                      <span className="tnum block text-sm text-chalk">{frTime(parseDate(e.starts_at)!)}</span>
                      <span className="scre text-[9px]">{e.all_day ? "tout le jour" : "horaire"}</span>
                    </span>
                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: meta.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-chalk">{e.title}</span>
                      <span className="scre">{meta.label}</span>
                    </span>
                    <Badge color={meta.color}>{meta.label}</Badge>
                  </button>
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}

function EventForm({
  row,
  day,
  projects,
  onClose,
  onSaved,
}: {
  row: Row | null;
  day: string | null;
  projects: Row[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const app = useApp();
  const save = useSave();
  const isNew = !!row?.__new;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("publication");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("18:00");
  const [allDay, setAllDay] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!row) return;
    if (isNew) {
      const d = day ? new Date(day + "T12:00:00") : new Date();
      setTitle("");
      setDescription("");
      setType("publication");
      setDate(dayKey(d));
      setTime("18:00");
      setAllDay(false);
      setProjectId("");
    } else {
      const s = parseDate(row.starts_at)!;
      setTitle(row.title || "");
      setDescription(row.description || "");
      setType(row.event_type || "libre");
      setDate(dayKey(s));
      setTime(`${String(s.getHours()).padStart(2, "0")}:${String(s.getMinutes()).padStart(2, "0")}`);
      setAllDay(!!row.all_day);
      setProjectId(row.project_id || "");
    }
  }, [row, day, isNew]);

  const submit = async () => {
    if (!title.trim() || !date) return;
    setBusy(true);
    const d = new Date(`${date}T${allDay ? "12:00" : time}:00`);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      event_type: type,
      starts_at: d.toISOString(),
      ends_at: allDay ? null : new Date(d.getTime() + 3600000).toISOString(),
      all_day: allDay,
      project_id: projectId || null,
      color: EVENT_TYPES[type]?.color ?? "#94A0AD",
    };
    const res = row && !isNew
      ? await save(() => updateRow(app.ctx, "calendar_events", row.id, payload, row.updated_at, "events", row), { success: "Événement mis à jour" })
      : await save(() => createEvent(app.ctx, payload), { success: "Événement créé" });
    setBusy(false);
    if (res.ok) onSaved();
  };

  return (
    <Modal
      open={!!row}
      onClose={onClose}
      title={isNew ? "Nouvel événement" : "Modifier l'événement"}
      footer={
        <>
          {row && !isNew && (
            <Btn
              variant="danger"
              onClick={async () => {
                const ok = await save(() => deleteRow("calendar_events", row.id), { success: "Événement supprimé" });
                if (ok.ok) onSaved();
              }}
            >
              <X size={14} />
            </Btn>
          )}
          <div className="flex-1" />
          <Btn variant="signal" loading={busy} onClick={submit} disabled={!title.trim()}>
            Enregistrer
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Titre *">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Publier le Karaoké — SCH" autoFocus />
        </Field>
        <Field label="Description">
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Détails de préparation…" />
        </Field>
        <Field label="Type">
          <div className="flex flex-wrap gap-2">
            {Object.entries(EVENT_TYPES).map(([k, v]) => (
              <Chip key={k} color={v.color} active={type === k} onClick={() => setType(k)}>
                {v.label}
              </Chip>
            ))}
          </div>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date *">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {!allDay && (
            <Field label="Heure">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Chip active={allDay} onClick={() => setAllDay((v) => !v)}>
            <CalendarDays size={12} className="mr-1 inline" /> Toute la journée
          </Chip>
        </div>
        <Field label="Projet lié" hint="Facultatif">
          <Select
            value={projectId}
            onChange={setProjectId}
            placeholder="Aucun"
            options={projects.map((p) => ({ value: p.id, label: p.title }))}
          />
        </Field>
      </div>
    </Modal>
  );
}
