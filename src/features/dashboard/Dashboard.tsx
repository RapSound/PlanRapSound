import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { DndContext, PointerSensor, useSensor, useSensors, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Star, Clock, CheckSquare, Clapperboard, CalendarDays, Lightbulb, MonitorPlay, Activity,
  GripVertical, Eye, EyeOff, Plus, ArrowRight, Flame, CalendarClock, CheckCircle2,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { navigate } from "../../lib/router";
import { countdownParts, formatDateFr, formatDayLong, isOverdue, isToday, relativeTime } from "../../lib/dates";
import { Btn, EmptyState, Equalizer, LoadingBlock, Pill, PriorityPill, ProgressRing, StatCounter, StatusPill } from "../../components/ui";
import { cn } from "../../utils/cn";
import { IDEA_TYPES, type Project, type Task } from "../../lib/types";

const BLOCK_DEFS: { key: string; title: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "favoris", title: "Favoris", icon: Star },
  { key: "retard", title: "Retards", icon: Clock },
  { key: "taches", title: "Tâches à faire", icon: CheckSquare },
  { key: "projets", title: "Projets en cours", icon: Clapperboard },
  { key: "agenda", title: "Prochains événements", icon: CalendarDays },
  { key: "idees", title: "Dernières idées", icon: Lightbulb },
  { key: "videos", title: "Dernières vidéos", icon: MonitorPlay },
  { key: "activite", title: "Activité récente", icon: Activity },
];

function useNow(stepMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), stepMs);
    return () => clearInterval(t);
  }, [stepMs]);
  return now;
}

export function Dashboard() {
  const { user } = useAuth();
  const { profile, workspace, statuses, dashboardLayout, saveDashboardLayout } = useWorkspace();
  const [customizing, setCustomizing] = useState(false);

  const wsId = workspace?.id ?? "";
  const enabled = !!user && !!wsId;

  const projectsQ = useQuery({ queryKey: ["projects", wsId], queryFn: () => db.listProjects(user!.id, wsId), enabled });
  const tasksQ = useQuery({ queryKey: ["tasks", wsId], queryFn: () => db.listTasks(user!.id, wsId), enabled });
  const ideasQ = useQuery({ queryKey: ["ideas", wsId], queryFn: () => db.listIdeas(user!.id, wsId), enabled });
  const eventsQ = useQuery({ queryKey: ["events", wsId], queryFn: () => db.listEvents(user!.id, wsId), enabled });
  const resourcesQ = useQuery({ queryKey: ["resources", wsId], queryFn: () => db.listResources(user!.id, wsId), enabled });
  const favoritesQ = useQuery({ queryKey: ["favorites", user?.id], queryFn: () => db.listFavorites(user!.id), enabled: !!user });
  const activityQ = useQuery({ queryKey: ["activity", user?.id], queryFn: () => db.listActivity(user!.id, 12), enabled: !!user });

  const projects = projectsQ.data ?? [];
  const tasks = tasksQ.data ?? [];
  const ideas = ideasQ.data ?? [];
  const events = eventsQ.data ?? [];
  const resources = resourcesQ.data ?? [];
  const favorites = favoritesQ.data ?? [];
  const activity = activityQ.data ?? [];

  const statusColor = (label: string | null) => statuses.find((s) => s.label === label)?.color ?? "#94A0AD";

  /* --- Prochaine publication --- */
  const nextPublication = useMemo(() => {
    const now = Date.now();
    const pubs = events
      .filter((e) => e.event_type === "publication" && new Date(e.starts_at).getTime() >= now - 86400000)
      .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
    if (pubs[0]) return { title: pubs[0].title, date: pubs[0].starts_at, kind: "event" as const, id: pubs[0].id };
    const due = projects
      .filter((p) => p.due_date && !p.completed_at && new Date(p.due_date).getTime() >= now - 86400000)
      .sort((a, b) => +new Date(a.due_date!) - +new Date(b.due_date!));
    if (due[0]) return { title: due[0].title, date: due[0].due_date!, kind: "project" as const, id: due[0].id };
    return null;
  }, [events, projects]);

  /* --- Compteurs --- */
  const counters = useMemo(() => {
    const inProgress = projects.filter((p) => !p.completed_at && !p.archived_at && (p.status === "En cours" || (p.progress > 0 && p.status !== "Terminé")));
    const todayTasks = tasks.filter((t) => t.status !== "done" && t.due_at && isToday(t.due_at));
    const lateTasks = tasks.filter((t) => t.status !== "done" && t.due_at && isOverdue(t.due_at));
    const activeIdeas = ideas.filter((i) => !i.archived_at);
    return { inProgress, todayTasks, lateTasks, activeIdeas };
  }, [projects, tasks, ideas]);

  /* --- Blocs --- */
  const layout = dashboardLayout?.layout ?? { order: BLOCK_DEFS.map((b) => b.key), hidden: [] as string[] };
  const order = layout.order.filter((k) => BLOCK_DEFS.some((b) => b.key === k));
  const fullOrder = [...order, ...BLOCK_DEFS.map((b) => b.key).filter((k) => !order.includes(k))];
  const hidden = layout.hidden ?? [];

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = fullOrder.indexOf(String(active.id));
    const to = fullOrder.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const next = [...fullOrder];
    next.splice(to, 0, next.splice(from, 1)[0]);
    try {
      await saveDashboardLayout({ order: next, hidden });
    } catch {
      /* silencieux : la disposition reste locale */
    }
  };

  const toggleHidden = async (key: string) => {
    const nextHidden = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
    await saveDashboardLayout({ order: fullOrder, hidden: nextHidden });
  };

  const loading = projectsQ.isLoading || tasksQ.isLoading || ideasQ.isLoading || eventsQ.isLoading;
  if (loading) return <LoadingBlock label="Ouverture du studio…" />;

  const name = profile?.display_name ?? user?.email?.split("@")[0] ?? "Studio";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Salut" : hour < 18 ? "Bon après-midi" : "Bonsoir";

  const blockContent: Record<string, React.ReactNode> = {
    favoris: <FavoritesBlock favorites={favorites} projects={projects} tasks={tasks} ideas={ideas} />,
    retard: <LateBlock tasks={counters.lateTasks} />,
    taches: <TasksBlock tasks={tasks} />,
    projets: <ProjectsBlock projects={counters.inProgress} statusColor={statusColor} />,
    agenda: <AgendaBlock events={events} />,
    idees: <IdeasBlock ideas={counters.activeIdeas} />,
    videos: <VideosBlock resources={resources} />,
    activite: <ActivityBlock activity={activity} />,
  };

  return (
    <div className="space-y-6">
      {/* ===== En-tête ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink2">{formatDayLong(new Date().toISOString())}</p>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none mt-1">
            {greeting}, <span className="text-accent">{name}</span>
          </h1>
        </div>
        <div className="flex gap-2">
          <Btn variant="subtle" size="sm" onClick={() => setCustomizing((c) => !c)}>
            {customizing ? "Terminer" : "Personnaliser"}
          </Btn>
          <Btn variant="primary" size="sm" onClick={() => navigate("/projets?nouveau=1")}>
            <Plus className="w-4 h-4" /> Nouveau projet
          </Btn>
        </div>
      </div>

      {/* ===== Prochaine publication ===== */}
      <NextPublication next={nextPublication} />

      {/* ===== Compteurs ===== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <CounterCard label="Projets en cours" value={counters.inProgress.length} icon={Clapperboard} color="#19E0D5" onClick={() => navigate("/projets")} />
        <CounterCard label="Tâches du jour" value={counters.todayTasks.length} icon={CheckSquare} color="#0ea5e9" onClick={() => navigate("/taches")} />
        <CounterCard label="Retards" value={counters.lateTasks.length} icon={Flame} color="#FF7A1A" onClick={() => navigate("/taches")} />
        <CounterCard label="Idées actives" value={counters.activeIdeas.length} icon={Lightbulb} color="#8b5cf6" onClick={() => navigate("/idees")} />
      </div>

      {/* ===== Blocs ===== */}
      {customizing && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-ink2 bg-surface2 border border-line rounded-xl px-4 py-3">
          Glissez les blocs pour les réordonner, ou masquez-les avec l'œil. La disposition est sauvegardée automatiquement.
        </motion.p>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={fullOrder} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fullOrder.map((key) => {
              const def = BLOCK_DEFS.find((b) => b.key === key)!;
              const isHidden = hidden.includes(key);
              return (
                <SortableBlock key={key} id={key} customizing={customizing} hiddenBlock={isHidden} title={def.title} icon={def.icon} onToggleHide={() => toggleHidden(key)}>
                  {blockContent[key]}
                </SortableBlock>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {hidden.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-ink3">Blocs masqués :</span>
          {hidden.map((k) => {
            const def = BLOCK_DEFS.find((b) => b.key === k);
            return def ? (
              <button key={k} onClick={() => toggleHidden(k)} className="inline-flex items-center gap-1.5 text-xs bg-surface2 border border-line rounded-full px-3 py-1.5 hover:border-accent/50">
                <EyeOff className="w-3.5 h-3.5" /> {def.title}
              </button>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

/* ================= Pièce maîtresse : prochaine publication ================= */

function NextPublication({ next }: { next: { title: string; date: string; kind: string; id: string } | null }) {
  const now = useNow(1000);
  void now;
  const parts = next ? countdownParts(next.date) : null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-surface2 via-surface to-night p-6 sm:p-8"
    >
      <div className="absolute inset-x-0 bottom-0 h-16 opacity-50 pointer-events-none">
        <Equalizer size={64} className="opacity-40" />
      </div>
      <div className="absolute -top-24 right-0 w-72 h-72 rounded-full bg-accent/10 blur-[80px] pointer-events-none" />

      <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="flex-1 min-w-0">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.25em] text-accent mb-2">
            <CalendarClock className="w-4 h-4" /> Prochaine publication
          </p>
          {next ? (
            <>
              <h2 className="font-display italic font-black uppercase text-3xl sm:text-4xl leading-[0.95] truncate">{next.title}</h2>
              <p className="text-sm text-ink2 mt-2">{formatDateFr(next.date)} · {parts?.passed ? "publiée" : "dans"}</p>
            </>
          ) : (
            <>
              <h2 className="font-display italic font-black uppercase text-3xl sm:text-4xl leading-[0.95]">Aucune publication planifiée</h2>
              <p className="text-sm text-ink2 mt-2">Planifiez une publication dans le calendrier pour la suivre ici.</p>
            </>
          )}
        </div>

        {next && parts && (
          <div className="flex items-center gap-2 sm:gap-3">
            {[
              { v: parts.days, l: "jours" },
              { v: parts.hours, l: "heures" },
              { v: parts.minutes, l: "min" },
              { v: parts.seconds, l: "sec" },
            ].map((u) => (
              <div key={u.l} className="w-[68px] sm:w-[76px] rounded-2xl bg-night/60 border border-line py-3 text-center backdrop-blur">
                <p className="font-display font-black text-3xl sm:text-4xl text-ink tabular-nums leading-none">{String(u.v).padStart(2, "0")}</p>
                <p className="text-[10px] uppercase tracking-widest text-ink2 mt-1">{u.l}</p>
              </div>
            ))}
          </div>
        )}

        <Btn variant="energy" onClick={() => navigate("/calendrier?nouveau=1")} className="shrink-0">
          Planifier <ArrowRight className="w-4 h-4" />
        </Btn>
      </div>
    </motion.section>
  );
}

/* ================= Compteur ================= */

function CounterCard({ label, value, icon: Icon, color, onClick }: {
  label: string; value: number; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string; onClick: () => void;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="relative overflow-hidden rounded-2xl bg-surface border border-line p-4 text-left hover:border-line2 transition-colors group"
    >
      <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full blur-2xl opacity-20 group-hover:opacity-35 transition-opacity" style={{ background: color }} />
      <Icon className="w-5 h-5 mb-3" style={{ color }} />
      <p className="font-display font-black text-4xl leading-none tabular-nums">
        <StatCounter value={value} />
      </p>
      <p className="text-xs text-ink2 mt-1.5 font-medium">{label}</p>
    </motion.button>
  );
}

/* ================= Bloc triable ================= */

function SortableBlock({ id, customizing, hiddenBlock, title, icon: Icon, onToggleHide, children }: {
  id: string; customizing: boolean; hiddenBlock: boolean; title: string;
  icon: React.ComponentType<{ className?: string }>; onToggleHide: () => void; children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !customizing });
  if (hiddenBlock && !customizing) return null;

  return (
    <motion.section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 20 : undefined }}
      layout
      className={cn(
        "rounded-3xl bg-surface border p-5 transition-shadow",
        isDragging ? "shadow-2xl border-accent/50 rotate-[0.5deg]" : "border-line",
        hiddenBlock && "opacity-40"
      )}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="flex items-center gap-2 font-display italic font-extrabold uppercase text-lg tracking-wide">
          <Icon className="w-4.5 h-4.5 text-accent w-[18px] h-[18px]" /> {title}
        </h3>
        {customizing && (
          <div className="flex items-center gap-1">
            <button {...attributes} {...listeners} aria-label="Glisser pour réordonner" className="w-10 h-10 flex items-center justify-center rounded-lg text-ink3 hover:text-ink hover:bg-surface2 cursor-grab active:cursor-grabbing touch-none">
              <GripVertical className="w-5 h-5" />
            </button>
            <button onClick={onToggleHide} aria-label={hiddenBlock ? "Afficher le bloc" : "Masquer le bloc"} className="w-10 h-10 flex items-center justify-center rounded-lg text-ink3 hover:text-ink hover:bg-surface2">
              {hiddenBlock ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
            </button>
          </div>
        )}
      </div>
      {children}
    </motion.section>
  );
}

/* ================= Contenus des blocs ================= */

function FavoritesBlock({ favorites, projects, tasks, ideas }: { favorites: { entity_type: string; entity_id: string }[]; projects: Project[]; tasks: Task[]; ideas: any[] }) {
  if (favorites.length === 0) {
    return <EmptyState title="Aucun favori" description="Ajoutez une étoile à vos projets, tâches et idées pour les retrouver ici." />;
  }
  const items = favorites.slice(0, 5).map((f) => {
    if (f.entity_type === "projects") {
      const p = projects.find((x) => x.id === f.entity_id);
      return p ? { label: p.title, route: "/projets", kind: "Projet", color: "#19E0D5" } : null;
    }
    if (f.entity_type === "tasks") {
      const t = tasks.find((x) => x.id === f.entity_id);
      return t ? { label: t.title, route: "/taches", kind: "Tâche", color: "#0ea5e9" } : null;
    }
    if (f.entity_type === "ideas") {
      const i = ideas.find((x) => x.id === f.entity_id);
      return i ? { label: i.title, route: "/idees", kind: "Idée", color: "#FF7A1A" } : null;
    }
    return null;
  }).filter(Boolean) as { label: string; route: string; kind: string; color: string }[];

  if (items.length === 0) return <EmptyState title="Aucun favori" description="Ajoutez une étoile à vos éléments pour les retrouver ici." />;
  return (
    <ul className="space-y-1">
      {items.map((it, i) => (
        <li key={i}>
          <button onClick={() => navigate(it.route)} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface2 transition-colors text-left min-h-[48px]">
            <Star className="w-4 h-4 shrink-0" style={{ color: it.color }} />
            <span className="flex-1 truncate text-sm font-medium">{it.label}</span>
            <Pill color={it.color}>{it.kind}</Pill>
          </button>
        </li>
      ))}
    </ul>
  );
}

function LateBlock({ tasks }: { tasks: Task[] }) {
  if (tasks.length === 0) {
    return (
      <div className="flex items-center gap-3 py-3">
        <CheckCircle2 className="w-8 h-8 text-ok shrink-0" />
        <p className="text-sm text-ink2">Aucun retard. Tout est à jour, continuez comme ça.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-1">
      {tasks.slice(0, 4).map((t) => (
        <li key={t.id}>
          <button onClick={() => navigate("/taches")} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface2 transition-colors text-left min-h-[48px]">
            <span className="w-2 h-2 rounded-full bg-energy shrink-0" />
            <span className="flex-1 truncate text-sm font-medium">{t.title}</span>
            <span className="text-xs text-energy shrink-0">{formatDateFr(t.due_at)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function TasksBlock({ tasks }: { tasks: Task[] }) {
  const open = tasks.filter((t) => t.status !== "done").slice(0, 5);
  if (open.length === 0) return <EmptyState title="Rien à faire" description="Toutes vos tâches sont terminées. Profitez-en pour planifier la suite." />;
  return (
    <ul className="space-y-1">
      {open.map((t) => (
        <li key={t.id}>
          <button onClick={() => navigate("/taches")} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface2 transition-colors text-left min-h-[48px]">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: t.status === "doing" ? "#f59e0b" : "#19E0D5" }} />
            <span className="flex-1 truncate text-sm font-medium">{t.title}</span>
            <PriorityPill priority={t.priority} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function ProjectsBlock({ projects, statusColor }: { projects: Project[]; statusColor: (l: string | null) => string }) {
  if (projects.length === 0) return <EmptyState title="Aucun projet en cours" description="Lancez votre première production." action={<Btn size="sm" onClick={() => navigate("/projets?nouveau=1")}>Créer un projet</Btn>} />;
  return (
    <ul className="space-y-2">
      {projects.slice(0, 4).map((p) => (
        <li key={p.id}>
          <button onClick={() => navigate("/projets")} className="w-full flex items-center gap-4 rounded-2xl bg-surface2 border border-line px-4 py-3 hover:border-accent/40 transition-colors text-left min-h-[64px]">
            <ProgressRing value={p.progress} size={48} color={statusColor(p.status)}>
              <span className="text-[11px] font-bold tabular-nums">{Math.round(p.progress)}%</span>
            </ProgressRing>
            <span className="flex-1 min-w-0">
              <span className="block truncate text-sm font-semibold">{p.title}</span>
              <span className="block mt-1"><StatusPill label={p.status ?? "Sans statut"} color={statusColor(p.status)} /></span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function AgendaBlock({ events }: { events: any[] }) {
  const upcoming = events.filter((e) => new Date(e.starts_at).getTime() >= Date.now() - 86400000).slice(0, 4);
  if (upcoming.length === 0) return <EmptyState title="Agenda vide" description="Planifiez vos publications et sessions." action={<Btn size="sm" onClick={() => navigate("/calendrier?nouveau=1")}>Planifier</Btn>} />;
  return (
    <ul className="space-y-1">
      {upcoming.map((e) => (
        <li key={e.id}>
          <button onClick={() => navigate("/calendrier")} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface2 transition-colors text-left min-h-[48px]">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: e.color ?? "#19E0D5" }} />
            <span className="flex-1 truncate text-sm font-medium">{e.title}</span>
            <span className="text-xs text-ink2 shrink-0">{formatDateFr(e.starts_at)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function IdeasBlock({ ideas }: { ideas: any[] }) {
  const recent = [...ideas].sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at)).slice(0, 4);
  if (recent.length === 0) return <EmptyState title="Aucune idée" description="Capturez votre prochaine vidéo en un geste." action={<Btn size="sm" onClick={() => navigate("/idees?nouveau=1")}>Nouvelle idée</Btn>} />;
  return (
    <ul className="space-y-1">
      {recent.map((i) => {
        const type = IDEA_TYPES.find((t) => t.key === i.idea_type);
        return (
          <li key={i.id}>
            <button onClick={() => navigate("/idees")} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-surface2 transition-colors text-left min-h-[48px]">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: type?.color ?? "#94A0AD" }} />
              <span className="flex-1 truncate text-sm font-medium">{i.title}</span>
              <span className="text-xs text-ink3 shrink-0">{relativeTime(i.updated_at)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function VideosBlock({ resources }: { resources: any[] }) {
  const videos = resources.filter((r) => r.resource_type === "youtube").slice(0, 3);
  if (videos.length === 0) return <EmptyState title="Aucune vidéo" description="Ajoutez vos vidéos YouTube pour les suivre ici." action={<Btn size="sm" onClick={() => navigate("/videos?nouveau=1")}>Ajouter une vidéo</Btn>} />;
  return (
    <ul className="space-y-2">
      {videos.map((v) => (
        <li key={v.id}>
          <button onClick={() => navigate("/videos")} className="w-full flex items-center gap-3 rounded-2xl bg-surface2 border border-line p-2.5 hover:border-accent/40 transition-colors text-left min-h-[64px]">
            {v.thumbnail_url ? (
              <img src={v.thumbnail_url} alt="" className="w-20 h-12 object-cover rounded-lg shrink-0" loading="lazy" />
            ) : (
              <span className="w-20 h-12 rounded-lg bg-surface3 flex items-center justify-center shrink-0"><MonitorPlay className="w-5 h-5 text-ink2" /></span>
            )}
            <span className="flex-1 min-w-0">
              <span className="block truncate text-sm font-semibold">{v.title}</span>
              <span className="block text-xs text-ink3 mt-0.5">{v.metadata?.channel ?? "YouTube"}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function ActivityBlock({ activity }: { activity: any[] }) {
  if (activity.length === 0) return <EmptyState title="Aucune activité" description="Vos actions récentes apparaîtront ici." />;
  return (
    <ul className="space-y-2.5">
      {activity.slice(0, 5).map((a) => (
        <li key={a.id} className="flex items-start gap-3">
          <span className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-sm text-ink truncate">{a.summary ?? a.action}</span>
            <span className="block text-[11px] text-ink3">{relativeTime(a.created_at)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}


