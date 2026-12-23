import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  Lightbulb,
  ListChecks,
  MoveRight,
  Plus,
  Timer,
  TriangleAlert,
  Video,
} from "lucide-react";
import { Page } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate } from "../../app/router";
import { Badge, Btn, Chip, Empty, Skeleton, cx, useReducedMotion } from "../../components/ui";
import { Counter, ProgressRing, RackUnit, Waveform } from "../../components/rack";
import {
  loadEvents,
  loadIdeas,
  loadProjects,
  loadResources,
  loadTasks,
  update as updateRow,
  type Ctx,
} from "../../services/domain";
import { fetchAll, type Row } from "../../services/core";
import { frLong, isOverdue, isToday, parseDate, countdown, frShort, frTime } from "../../lib/dates";
import faders from "../../assets/faders.jpg";

const KEYS = ["favoris", "retard", "taches", "projets", "agenda", "idees", "videos"] as const;
type BlockKey = (typeof KEYS)[number];

const META: Record<BlockKey, { label: string; span: string; accent: string }> = {
  projets: { label: "Projets en cours", span: "lg:col-span-7", accent: "#19E0D5" },
  agenda: { label: "Prochains événements", span: "lg:col-span-5", accent: "#FF7A1A" },
  taches: { label: "Tâches à faire", span: "lg:col-span-4", accent: "#19E0D5" },
  retard: { label: "Retards", span: "lg:col-span-4", accent: "#FF7A1A" },
  favoris: { label: "Favoris", span: "lg:col-span-4", accent: "#19E0D5" },
  idees: { label: "Dernières idées", span: "lg:col-span-6", accent: "#8b5cf6" },
  videos: { label: "Dernières vidéos", span: "lg:col-span-6", accent: "#FF7A1A" },
};

export function DashboardPage() {
  const app = useApp();
  const save = useSave();
  const reduce = useReducedMotion();
  const [edit, setEdit] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const projects = useRows("projects", loadProjects);
  const tasks = useRows("tasks", loadTasks);
  const events = useRows("events", loadEvents);
  const ideas = useRows("ideas", loadIdeas);
  const resources = useRows("resources", loadResources);
  const favorites = useRows("favoris", (ctx) =>
    fetchAll<Row>("favorites", { eq: { owner_id: ctx.uid }, order: { column: "created_at", asc: false } }),
  );
  const activity = useRows("activite", (ctx) =>
    fetchAll<Row>("activity_log", {
      eq: { owner_id: ctx.uid },
      order: { column: "created_at", asc: false },
      limit: 12,
    }),
  );

  const loading =
    projects.isLoading || tasks.isLoading || events.isLoading || ideas.isLoading;

  const P = projects.data ?? [];
  const T = tasks.data ?? [];
  const E = events.data ?? [];
  const I = ideas.data ?? [];
  const R = resources.data ?? [];

  /* --------------------------------------------------------- calculs */
  const nextPub = useMemo(() => {
    const future = E.filter(
      (e) => e.event_type === "publication" && new Date(e.starts_at).getTime() >= now.getTime(),
    ).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
    if (future[0]) return future[0];
    const anyFuture = E.filter((e) => new Date(e.starts_at).getTime() >= now.getTime()).sort(
      (a, b) => +new Date(a.starts_at) - +new Date(b.starts_at),
    );
    return anyFuture[0] ?? null;
  }, [E, now]);

  const running = P.filter((p) => !p.archived_at && (p.progress ?? 0) < 100);
  const todayTasks = T.filter((t) => isToday(t.due_at) && t.status !== "terminé");
  const lateTasks = T.filter((t) => isOverdue(t.due_at) && t.status !== "terminé");
  const lateProjects = P.filter((p) => isOverdue(p.due_date) && !p.archived_at && (p.progress ?? 0) < 100);
  const late = lateTasks.length + lateProjects.length;
  const openIdeas = I.filter((i) => !i.archived_at);

  const stats = [
    { key: "projets", label: "Projets en cours", value: running.length, accent: "#19E0D5", icon: <Video size={14} />, go: "/projets" },
    { key: "taches", label: "Tâches du jour", value: todayTasks.length, accent: "#19E0D5", icon: <ListChecks size={14} />, go: "/taches" },
    { key: "retards", label: "Retards", value: late, accent: "#FF7A1A", icon: <TriangleAlert size={14} />, go: "/taches?vue=liste" },
    { key: "idees", label: "Idées ouvertes", value: openIdeas.length, accent: "#8b5cf6", icon: <Lightbulb size={14} />, go: "/idees" },
  ];

  /* --------------------------------------------------- layout du rack */
  const saved = (app.dash?.layout ?? {}) as { order?: string[]; hidden?: string[] };
  const order = (saved.order?.filter((k) => KEYS.includes(k as BlockKey)) ?? [...KEYS]) as BlockKey[];
  const hidden = (saved.hidden ?? []) as BlockKey[];
  const visible = order.filter((k) => !hidden.includes(k));

  const persist = async (nextOrder: string[], nextHidden: string[]) => {
    await save(() => saveLayout(app.ctx, { order: nextOrder, hidden: nextHidden }));
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = visible.indexOf(String(active.id) as BlockKey);
    const to = visible.indexOf(String(over.id) as BlockKey);
    if (from < 0 || to < 0) return;
    const next = [...visible];
    next.splice(to, 0, next.splice(from, 1)[0]);
    const merged = [...next, ...order.filter((k) => !next.includes(k))];
    void persist(merged, hidden);
  };

  const name = app.profile?.display_name?.split(" ")[0] || "toi";
  const cd = nextPub ? countdown(parseDate(nextPub.starts_at) ?? now, now) : null;

  return (
    <div>
      {/* ------------------------------------------------------- héros */}
      <section className="relative isolate overflow-hidden border-b border-engrave">
        <img src={faders} alt="" className="absolute inset-0 h-full w-full object-cover object-center opacity-45" />
        <div className="absolute inset-0 bg-[linear-gradient(105deg,#060708_18%,rgba(6,7,8,.75)_52%,rgba(6,7,8,.35)_100%)]" />
        <div className="grain-layer" />
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-4 pt-7 pb-8 sm:px-6 sm:pt-9 sm:pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="scre flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-signal" />
              {frLong(now)}
            </p>
            <h1 className="display mt-3 text-[clamp(2.6rem,9vw,5rem)] text-chalk">
              Salut, <span className="text-signal">{name}</span>
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-screen">
              Le studio est allumé. {running.length} projet{running.length > 1 ? "s" : ""} en cours,{" "}
              {todayTasks.length} tâche{todayTasks.length > 1 ? "s" : ""} pour aujourd'hui.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <Btn variant="signal" onClick={() => navigate("/taches?nouveau=1")}>
                <Plus size={15} /> Tâche
              </Btn>
              <Btn onClick={() => navigate("/videos?nouveau=1")}>
                <Video size={15} /> Vidéo
              </Btn>
              <Btn onClick={() => navigate("/idees?nouveau=1")}>
                <Lightbulb size={15} /> Idée
              </Btn>
              <Btn onClick={() => navigate("/calendrier?nouveau=1")}>
                <CalendarDays size={15} /> Publication
              </Btn>
            </div>
          </div>

          {/* ------------------------------------------- afficheur master */}
          <div className="w-full max-w-md rounded-[6px] border border-engrave bg-[#0b0e12]/85 p-4 backdrop-blur-md sm:p-5 lg:w-[440px]">
            <div className="flex items-center justify-between">
              <p className="scre">Prochaine publication</p>
              <span className="scre text-signal">Timecode</span>
            </div>
            {nextPub ? (
              <>
                <p className="mt-2 truncate font-display text-xl font-extrabold tracking-wide text-chalk uppercase italic">
                  {nextPub.title}
                </p>
                <p className="text-xs text-screen">
                  {parseDate(nextPub.starts_at)?.toLocaleDateString("fr-FR", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                  {" · "}
                  {frTime(parseDate(nextPub.starts_at)!)}
                </p>
                <div className="tnum mt-3 flex items-end gap-1.5 font-display font-extrabold text-chalk italic">
                  <TimeCell v={cd!.j} l="j" />
                  <Sep />
                  <TimeCell v={cd!.h} l="h" />
                  <Sep />
                  <TimeCell v={cd!.m} l="m" />
                  <Sep />
                  <TimeCell v={cd!.s} l="s" />
                </div>
              </>
            ) : (
              <div className="mt-2">
                <p className="font-display text-2xl font-extrabold text-screen uppercase italic">
                  Aucune date planifiée
                </p>
                <p className="mt-1 text-xs text-screen">
                  Prochain événement : {nextPub ? "" : "rien au calendrier pour l'instant."}
                </p>
                <Btn size="sm" className="mt-3" variant="signal" onClick={() => navigate("/calendrier?nouveau=1")}>
                  Planifier une publication
                </Btn>
              </div>
            )}
            <Waveform
              bars={38}
              level={nextPub ? 0.85 : 0.3}
              height={34}
              className="mt-4"
              active={!reduce}
            />
            <div className="mt-3 flex items-center justify-between border-t border-engrave pt-3">
              <span className="scre">VU · sortie master</span>
              <button onClick={() => navigate("/calendrier")} className="flex items-center gap-1.5 text-xs text-signal">
                Calendrier <MoveRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <Page className="pt-5">
        {/* --------------------------------------------------- compteurs */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s, i) => (
            <motion.button
              key={s.key}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
              onClick={() => navigate(s.go)}
              className="rack group relative overflow-hidden rounded-[6px] p-3.5 text-left sm:p-4"
            >
              <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: s.accent }} />
              <span className="scre flex items-center gap-1.5" style={{ color: s.accent }}>
                {s.icon} {s.label}
              </span>
              <span className="mt-2 flex items-end justify-between">
                <Counter value={s.value} className="font-display text-[2.6rem] leading-none font-extrabold text-chalk" />
                <span className="scre opacity-0 transition-opacity group-hover:opacity-100">ouvrir</span>
              </span>
            </motion.button>
          ))}
        </div>

        {/* ------------------------------------------------ configuration */}
        <div className="mt-6 mb-3 flex items-center justify-between gap-3">
          <p className="scre">Blocs du tableau de bord</p>
          <div className="flex gap-2">
            <Chip active={edit} onClick={() => setEdit((v) => !v)}>
              <Eye size={13} className="mr-1 inline" />
              {edit ? "Terminer" : "Réorganiser"}
            </Chip>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rack rounded-[6px] p-5 lg:col-span-6">
                <Skeleton className="mb-4 h-3 w-28" />
                <Skeleton className="h-20 w-full" />
              </div>
            ))}
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={visible} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                {visible.map((key, idx) => (
                  <Block
                    key={key}
                    id={key}
                    index={idx + 1}
                    edit={edit}
                    className={META[key].span}
                    label={META[key].label}
                    accent={META[key].accent}
                    onHide={() => persist(order, [...hidden, key])}
                    onShow={() => persist(order, hidden.filter((h) => h !== key))}
                    hidden={false}
                  >
                    {key === "projets" && <ProjectsBlock rows={running} loading={projects.isLoading} />}
                    {key === "taches" && (
                      <TasksBlock rows={[...todayTasks, ...lateTasks].slice(0, 6)} ctx={app.ctx} />
                    )}
                    {key === "retard" && (
                      <LateBlock tasks={lateTasks} projects={lateProjects} onGo={() => navigate("/taches?vue=liste")} />
                    )}
                    {key === "agenda" && <AgendaBlock rows={E.filter((e) => new Date(e.starts_at).getTime() >= now.getTime() - 86400000).slice(0, 5)} />}
                    {key === "favoris" && (
                      <FavBlock rows={favorites.data ?? []} projects={P} onOpen={() => navigate("/projets")} />
                    )}
                    {key === "idees" && <IdeasBlock rows={I.slice(0, 5)} />}
                    {key === "videos" && <VideosBlock rows={R.filter((r) => r.resource_type === "youtube").slice(0, 6)} />}
                  </Block>
                ))}
              </div>
            </SortableContext>
            {hidden.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[6px] border border-dashed border-engrave p-3">
                <span className="scre mr-1">Masqués</span>
                {hidden.map((h) => (
                  <Chip key={h} onClick={() => persist(order, hidden.filter((x) => x !== h))}>
                    <EyeOff size={12} className="mr-1 inline" /> {META[h].label}
                  </Chip>
                ))}
              </div>
            )}
          </DndContext>
        )}

        {/* --------------------------------------------------- activité */}
        {(activity.data?.length ?? 0) > 0 && (
          <div className="mt-3">
            <RackUnit index={8} label="Journal" title="Activité récente" accent="#94A0AD">
              <ul className="flex flex-col gap-2">
                {activity.data!.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex items-baseline gap-3 text-sm">
                    <span className="scre w-20 shrink-0 truncate">{a.action}</span>
                    <span className="min-w-0 flex-1 truncate text-chalk">{a.summary}</span>
                    <span className="scre shrink-0">
                      {new Date(a.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}
                    </span>
                  </li>
                ))}
              </ul>
            </RackUnit>
          </div>
        )}

        {(P.length === 0 && !loading) && (
          <div className="mt-3">
            <Empty
              art="cassette"
              title="Le studio est vide"
              action={
                <Btn variant="signal" onClick={() => navigate("/projets?nouveau=1")}>
                  <Plus size={15} /> Créer le premier projet
                </Btn>
              }
            >
              Commence par un modèle : Blind Test, Karaoké, Paroles, Série de Shorts ou Retour dans le passé.
            </Empty>
          </div>
        )}
      </Page>
    </div>
  );
}

function saveLayout(ctx: Ctx, layout: { order: string[]; hidden: string[] }) {
  return import("../../services/domain").then((d) => d.saveDashboard(ctx, { layout }));
}

function TimeCell({ v, l }: { v: number; l: string }) {
  return (
    <span className="flex flex-col items-center">
      <span className="text-[clamp(2.4rem,11vw,3.6rem)] leading-[0.85] text-chalk">
        {String(v).padStart(2, "0")}
      </span>
      <span className="scre mt-1 text-[9px]">{l}</span>
    </span>
  );
}

function Sep() {
  return <span className="pb-6 text-2xl text-signal/60">:</span>;
}

/* ------------------------------------------------------------ blocs */

function Block({
  id,
  index,
  label,
  accent,
  className,
  edit,
  hidden,
  onHide,
  onShow,
  children,
}: {
  id: string;
  index: number;
  label: string;
  accent: string;
  className?: string;
  edit: boolean;
  hidden: boolean;
  onHide: () => void;
  onShow: () => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <motion.div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(className, isDragging && "z-20 opacity-90")}
      {...attributes}
    >
      <RackUnit
        index={index}
        label={label}
        accent={accent}
        className={cx(isDragging && "rotate-[0.6deg] shadow-[0_30px_60px_-25px_#000]")}
        actions={
          edit ? (
            <>
              <button
                className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-engrave text-screen hover:text-chalk"
                aria-label={hidden ? "Afficher" : "Masquer"}
                onClick={hidden ? onShow : onHide}
              >
                <EyeOff size={14} />
              </button>
              <span
                className="flex h-8 w-8 cursor-grab items-center justify-center rounded-[4px] border border-engrave text-screen active:cursor-grabbing"
                {...listeners}
              >
                <GripVertical size={14} />
              </span>
            </>
          ) : null
        }
        dragHandle={
          edit ? <GripVertical size={11} className="mr-1 inline text-signal" /> : undefined
        }
      >
        {children}
      </RackUnit>
    </motion.div>
  );
}

function ProjectsBlock({ rows, loading }: { rows: Row[]; loading: boolean }) {
  if (loading) return <Skeleton className="h-24 w-full" />;
  if (!rows.length)
    return <p className="text-sm text-screen">Aucun projet en cours. Crée-en un pour lancer la chaîne.</p>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {rows.slice(0, 4).map((p) => (
        <button
          key={p.id}
          onClick={() => navigate(`/projets/${p.id}`)}
          className="group flex items-center gap-3 rounded-[5px] border border-engrave bg-[#0e1218] p-3 text-left transition-colors hover:border-signal/50"
        >
          <ProgressRing value={p.progress ?? 0} size={52} stroke={4} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-lg leading-tight font-extrabold text-chalk uppercase italic">
              {p.title}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              {p.status && <Badge color={statusColor(p.status)}>{p.status}</Badge>}
              {p.due_date && (
                <span className={cx("scre", isOverdue(p.due_date) && "text-clip")}>
                  échéance {frShort(parseDate(p.due_date)!)}
                </span>
              )}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function statusColor(label: string) {
  const known: Record<string, string> = {
    "Idée": "#8b5cf6",
    "À préparer": "#0ea5e9",
    "En cours": "#f59e0b",
    "En pause": "#64748b",
    "Terminé": "#10b981",
    "En attente": "#94A0AD",
    "À vérifier": "#FF7A1A",
    "Archivé": "#64748b",
  };
  return known[label] ?? "#94A0AD";
}

function TasksBlock({ rows, ctx }: { rows: Row[]; ctx: Ctx }) {
  const save = useSave();
  const [busy, setBusy] = useState<string | null>(null);
  if (!rows.length)
    return <p className="text-sm text-screen">Rien à faire aujourd'hui. Profite pour piocher une idée.</p>;
  const toggle = async (t: Row) => {
    setBusy(t.id);
    const done = t.status === "terminé";
    await save(
      () =>
        updateRow(
          ctx,
          "tasks",
          t.id,
          { status: done ? "à faire" : "terminé", completed_at: done ? null : new Date().toISOString() },
          t.updated_at,
          "tasks",
          t,
        ),
      { success: done ? "Tâche rouverte" : "Tâche terminée" },
    );
    setBusy(null);
  };
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map((t) => {
        const done = t.status === "terminé";
        return (
          <li key={t.id}>
            <div className="flex items-center gap-3 rounded-[5px] border border-transparent px-2 py-2 transition-colors hover:border-engrave hover:bg-[#0e1218]">
              <button
                onClick={() => toggle(t)}
                disabled={busy === t.id}
                aria-label={done ? "Rouvrir" : "Terminer"}
                className={cx(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border transition-colors",
                  done ? "border-signal bg-signal text-void" : "border-engrave hover:border-signal",
                )}
              >
                {done && <Check size={14} strokeWidth={3} />}
              </button>
              <span className={cx("min-w-0 flex-1 truncate text-sm", done ? "text-screen line-through" : "text-chalk")}>
                {t.title}
              </span>
              {t.priority === "urgent" || t.priority === "high" ? (
                <span className="scre shrink-0 text-clip">{t.priority === "urgent" ? "urgente" : "haute"}</span>
              ) : null}
              {isOverdue(t.due_at) && <Timer size={13} className="shrink-0 text-clip" />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function LateBlock({
  tasks,
  projects,
  onGo,
}: {
  tasks: Row[];
  projects: Row[];
  onGo: () => void;
}) {
  if (!tasks.length && !projects.length)
    return <p className="text-sm text-screen">Aucun retard. Tout est à l'heure.</p>;
  return (
    <div className="flex flex-col gap-2">
      {projects.slice(0, 3).map((p) => (
        <div key={p.id} className="flex items-center gap-3 rounded-[5px] border border-clip/30 bg-clip/[0.07] px-3 py-2.5">
          <TriangleAlert size={15} className="shrink-0 text-clip" />
          <button onClick={() => navigate(`/projets/${p.id}`)} className="min-w-0 flex-1 truncate text-left text-sm text-chalk">
            {p.title}
          </button>
          <span className="scre shrink-0 text-clip">{frShort(parseDate(p.due_date)!)}</span>
        </div>
      ))}
      {tasks.slice(0, 4).map((t) => (
        <div key={t.id} className="flex items-center gap-3 rounded-[5px] border border-engrave px-3 py-2.5">
          <Timer size={15} className="shrink-0 text-clip" />
          <span className="min-w-0 flex-1 truncate text-sm text-chalk">{t.title}</span>
          <span className="scre shrink-0">{relativeShort(t.due_at)}</span>
        </div>
      ))}
      <Btn size="sm" variant="ghost" onClick={onGo} className="justify-start">
        Voir toutes les tâches <MoveRight size={13} />
      </Btn>
    </div>
  );
}

function relativeShort(v?: string) {
  const d = parseDate(v);
  if (!d) return "";
  const diff = Math.round((d.getTime() - Date.now()) / 86400000);
  if (diff === 0) return "aujourd'hui";
  if (diff === -1) return "hier";
  if (diff < 0) return `J+${Math.abs(diff)}`;
  return frShort(d);
}

function AgendaBlock({ rows }: { rows: Row[] }) {
  if (!rows.length)
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-screen">Calendrier vide pour l'instant.</p>
        <Btn size="sm" onClick={() => navigate("/calendrier?nouveau=1")}>
          <Plus size={14} /> Ajouter un événement
        </Btn>
      </div>
    );
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((e) => {
        const d = parseDate(e.starts_at)!;
        const color = EVENT_COLORS[e.event_type] ?? "#94A0AD";
        return (
          <li key={e.id}>
            <button
              onClick={() => navigate("/calendrier")}
              className="flex w-full items-center gap-3 rounded-[5px] border border-engrave bg-[#0e1218] px-3 py-2.5 text-left transition-colors hover:border-signal/40"
            >
              <span className="flex w-11 shrink-0 flex-col items-center border-r border-engrave pr-2">
                <span className="tnum font-display text-lg leading-none font-extrabold text-chalk">{d.getDate()}</span>
                <span className="scre text-[9px]">
                  {d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-chalk">{e.title}</span>
                <span className="scre" style={{ color }}>
                  {EVENT_LABELS[e.event_type] ?? "Libre"} · {frTime(d)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const EVENT_COLORS: Record<string, string> = {
  publication: "#19E0D5",
  preparation: "#0ea5e9",
  montage: "#8b5cf6",
  session: "#FF7A1A",
  echeance: "#f59e0b",
  rappel: "#ec4899",
  idee: "#64748b",
  libre: "#94A0AD",
};
const EVENT_LABELS: Record<string, string> = {
  publication: "Publication",
  preparation: "Préparation",
  montage: "Montage",
  session: "Session",
  echeance: "Échéance",
  rappel: "Rappel",
  idee: "Idée à reprendre",
  libre: "Libre",
};

function FavBlock({ rows, projects, onOpen }: { rows: Row[]; projects: Row[]; onOpen: () => void }) {
  const items = rows
    .map((f) => {
      if (f.entity_type === "projects") {
        const p = projects.find((x) => x.id === f.entity_id);
        return p ? { id: f.id, title: p.title, go: `/projets/${p.id}` } : null;
      }
      return { id: f.id, title: `${f.entity_type} · ${String(f.entity_id).slice(0, 8)}`, go: "/recherche" };
    })
    .filter(Boolean) as { id: string; title: string; go: string }[];
  if (!items.length)
    return (
      <p className="text-sm text-screen">
        Ajoute des favoris depuis un projet pour les retrouver ici.{" "}
        <button onClick={onOpen} className="text-signal underline">
          Ouvrir les projets
        </button>
      </p>
    );
  return (
    <ul className="flex flex-col gap-1.5">
      {items.slice(0, 6).map((f) => (
        <li key={f.id}>
          <button
            onClick={() => navigate(f.go)}
            className="flex w-full items-center gap-2.5 rounded-[5px] px-2 py-2 text-left text-sm text-chalk hover:bg-[#0e1218]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-signal" />
            <span className="truncate">{f.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function IdeasBlock({ rows }: { rows: Row[] }) {
  if (!rows.length)
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-screen">Le laboratoire est vide : note la première idée.</p>
        <Btn size="sm" onClick={() => navigate("/idees?nouveau=1")}>
          <Plus size={14} /> Capturer une idée
        </Btn>
      </div>
    );
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {rows.map((i) => (
        <button
          key={i.id}
          onClick={() => navigate("/idees")}
          className="rounded-[5px] border border-engrave bg-[#0e1218] p-3 text-left transition-colors hover:border-signal/40"
        >
          <span className="scre block" style={{ color: IDEA_COLORS[i.idea_type] ?? "#94A0AD" }}>
            {IDEA_LABELS[i.idea_type] ?? "Libre"}
          </span>
          <span className="mt-1 block truncate font-display text-lg font-extrabold text-chalk uppercase italic">
            {i.title}
          </span>
        </button>
      ))}
    </div>
  );
}

const IDEA_COLORS: Record<string, string> = {
  video: "#19E0D5",
  short: "#FF7A1A",
  blindtest: "#8b5cf6",
  karaoke: "#ec4899",
  serie: "#0ea5e9",
  collab: "#f59e0b",
  libre: "#94A0AD",
};
const IDEA_LABELS: Record<string, string> = {
  video: "Vidéo",
  short: "Short",
  blindtest: "Blind Test",
  karaoke: "Karaoké",
  serie: "Série",
  collab: "Collaboration",
  libre: "Libre",
};

function VideosBlock({ rows }: { rows: Row[] }) {
  if (!rows.length)
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-screen">Aucune vidéo enregistrée.</p>
        <Btn size="sm" variant="signal" onClick={() => navigate("/videos?nouveau=1")}>
          <Plus size={14} /> Coller une URL YouTube
        </Btn>
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {rows.map((r) => (
        <button
          key={r.id}
          onClick={() => navigate("/videos")}
          className="group overflow-hidden rounded-[5px] border border-engrave bg-[#0e1218] text-left transition-colors hover:border-signal/50"
        >
          <span className="relative block aspect-video overflow-hidden bg-[#0b0e12]">
            {r.thumbnail_url && (
              <img src={r.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover opacity-85 transition group-hover:opacity-100" />
            )}
          </span>
          <span className="block truncate px-2.5 py-2 text-xs text-chalk">{r.title}</span>
        </button>
      ))}
    </div>
  );
}


