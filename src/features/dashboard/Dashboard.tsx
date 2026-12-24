import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Eye,
  EyeOff,
  FolderKanban,
  GripVertical,
  Lightbulb,
  Pencil,
  Plus,
  Star,
  Timer,
  X,
} from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Badge, Button, EmptyState, Kpi, Modal, Panel, ProgressBar } from "../../components/ui";
import { countdown, frDate, frShort, frTime, isLate, pad2, todayISO } from "../../lib/format";
import {
  DASHBOARD_WIDGETS,
  EVENT_COLORS,
  type CalendarEvent,
  type DashboardLayout,
  type Favorite,
  type Idea,
  type Project,
  type Task,
} from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";
import coverDefault from "../../assets/cover-default.jpg";
import bandImage from "../../assets/deadline-band.jpg";

const WIDGET_LABEL: Record<string, string> = Object.fromEntries(
  DASHBOARD_WIDGETS.map((w) => [w.key, w.label]),
);

function useTick(ms = 1000) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

export function Dashboard() {
  const { state } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { quick?: string } };
  const [customizing, setCustomizing] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  useTick(1000);

  const { settings, tasks, projects, ideas, events, favorites } = state;
  const visibleTasks = useMemo(
    () => tasks.filter((t) => !workspaceStore.isTrashed("tasks", t.id)),
    [tasks],
  );
  const visibleProjects = useMemo(
    () => projects.filter((p) => !workspaceStore.isTrashed("projects", p.id)),
    [projects],
  );

  const activeProjects = visibleProjects.filter((p) => p.status !== "Terminé" && p.status !== "Archivé");
  const lateTasks = visibleTasks.filter((t) => t.status !== "done" && isLate(t.due_at));
  const todayTasks = visibleTasks.filter(
    (t) => t.status !== "done" && (t.due_at ?? "").slice(0, 10) === todayISO(),
  );
  const openIdeas = ideas.filter((i) => i.status !== "convertie" && i.status !== "archivee");
  const upcoming = events
    .filter((e) => new Date(e.starts_at).getTime() > Date.now())
    .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));

  const layout = state.dashboard_layouts[0]?.layout ?? {
    order: DASHBOARD_WIDGETS.map((w) => w.key),
    hidden: [],
  };
  const ordered = layout.order.filter((k) => !layout.hidden.includes(k));

  const cd = countdown(settings.next_publication_at);
  const parts: [number, string][] = [
    [cd.d, "Jours"],
    [cd.h, "Heures"],
    [cd.m, "Min"],
    [cd.s, "Sec"],
  ];

  useEffect(() => {
    if (location.state?.quick === "project") navigate("/projets", { replace: true, state: { quick: "project" } });
  }, [location.state, navigate]);

  const toggleWidget = (key: string) => {
    const row = state.dashboard_layouts[0];
    if (!row) return;
    const hidden = layout.hidden.includes(key)
      ? layout.hidden.filter((k) => k !== key)
      : [...layout.hidden, key];
    workspaceStore.pushVersion("dashboard_layouts", row.id, { layout }, "Disposition du tableau de bord");
    workspaceStore.update<DashboardLayout>("dashboard_layouts", row.id, {
      layout: { ...layout, hidden },
    });
  };

  const move = (key: string, dir: -1 | 1) => {
    const row = state.dashboard_layouts[0];
    if (!row) return;
    const arr = [...layout.order];
    const i = arr.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    workspaceStore.update<DashboardLayout>("dashboard_layouts", row.id, {
      layout: { ...layout, order: arr },
    });
  };

  const widgets: Record<string, React.ReactNode> = {
    projets: <WidgetProjects projects={activeProjects.slice(0, 5)} />,
    taches: <WidgetTasks tasks={todayTasks} />,
    agenda: <WidgetAgenda events={upcoming.slice(0, 5)} />,
    retard: <WidgetLate tasks={lateTasks} />,
    idees: <WidgetIdeas ideas={openIdeas.slice(0, 4)} />,
    favoris: <WidgetFavorites favorites={favorites} />,
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      {/* ------------------------- Bandeau échéance ------------------------- */}
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <img
          src={bandImage}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-[0.10] grayscale"
        />
        <div className="relative flex flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:py-7">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-studio opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-studio" />
              </span>
              <span className="smallcaps text-[11px] text-studio">Prochaine publication</span>
            </div>
            <h1 className="display mt-2 max-w-2xl text-[31px] uppercase leading-[0.95] sm:text-[43px]">
              {settings.next_publication_title ?? "Aucune publication planifiée"}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-ink2">
              <span className="font-medium text-ink">
                {settings.next_publication_at ? frDate(settings.next_publication_at) : "—"}
              </span>
              <span className="tnum">
                {settings.next_publication_at ? frTime(settings.next_publication_at) : ""}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setEditingDate(true)}>
                <Pencil size={14} /> Modifier
              </Button>
            </div>
          </div>

          <div className="shrink-0">
            <div className="smallcaps mb-1.5 text-[10px] text-ink3">
              {cd.over ? "En retard de" : "Compte à rebours"}
            </div>
            <div
              className={`display flex items-start tabular-nums ${cd.over ? "text-amber" : "text-studio"}`}
              aria-live="off"
            >
              {parts.map(([v, label], i) => (
                <Fragment key={label}>
                  {i > 0 && (
                    <div className="flex flex-col items-center">
                      <span className="text-ink3 text-[44px] leading-[0.85] sm:text-[64px] lg:text-[80px]">
                        :
                      </span>
                      <span aria-hidden="true" className="mt-2 block h-[13px] sm:h-[15px]" />
                    </div>
                  )}
                  <div className="flex flex-col items-center">
                    <span className="text-[44px] leading-[0.85] sm:text-[64px] lg:text-[80px]">
                      {label === "Jours" ? v : pad2(v)}
                    </span>
                    <span className="smallcaps mt-2 text-[9.5px] text-ink3 sm:text-[10px]">{label}</span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------- Bonjour + KPI -------------------------------- */}
      <section className="px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="smallcaps text-[10.5px] text-ink3">Tableau de bord</div>
            <h2 className="display text-[31px] uppercase sm:text-[39px]">
              Bonjour {state.profile.display_name}
            </h2>
            <p className="mt-1 text-[13.5px] capitalize text-ink2">{frDate(new Date().toISOString())}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => navigate("/taches", { state: { quick: "task" } })}>
              <Plus size={15} /> Tâche
            </Button>
            <Button size="sm" onClick={() => navigate("/idees", { state: { quick: "idea" } })}>
              <Lightbulb size={15} /> Idée
            </Button>
            <Button size="sm" variant="primary" onClick={() => navigate("/projets", { state: { quick: "project" } })}>
              <FolderKanban size={15} /> Nouveau projet
            </Button>
          </div>
        </div>

        <Panel className="mt-4 grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0 lg:grid-cols-4">
          <Kpi
            label="Projets actifs"
            value={activeProjects.length}
            hint={`${visibleProjects.length} au total`}
          />
          <Kpi
            label="Tâches en retard"
            value={lateTasks.length}
            tone={lateTasks.length ? "red" : "teal"}
            hint="À traiter en priorité"
          />
          <Kpi label="À faire aujourd'hui" value={todayTasks.length} tone="amber" hint="Échéance du jour" />
          <Kpi label="Idées ouvertes" value={openIdeas.length} hint="Dans le bac à idées" />
        </Panel>
      </section>

      {/* -------------------------------- Widgets -------------------------------- */}
      <section className="px-4 py-6 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="smallcaps text-[11px] text-ink3">Vue d'ensemble</h3>
          <Button size="sm" variant="ghost" onClick={() => setCustomizing((v) => !v)}>
            {customizing ? <X size={15} /> : <GripVertical size={15} />}
            {customizing ? "Terminer" : "Personnaliser"}
          </Button>
        </div>

        <AnimatePresence>
          {customizing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="mb-4 overflow-hidden"
            >
              <Panel className="p-3">
                <div className="smallcaps mb-2 text-[10px] text-ink3">Ordre et visibilité</div>
                <ul className="space-y-1.5">
                  {layout.order.map((key) => {
                    const hidden = layout.hidden.includes(key);
                    return (
                      <li
                        key={key}
                        className="flex items-center gap-2 rounded-lg border border-line bg-surface2 px-2.5 py-2"
                      >
                        <GripVertical size={15} className="text-ink3" />
                        <span className="flex-1 truncate text-sm font-medium">{WIDGET_LABEL[key]}</span>
                        <button
                          onClick={() => move(key, -1)}
                          aria-label={`Monter ${WIDGET_LABEL[key]}`}
                          className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:bg-surface"
                        >
                          <ChevronDown size={15} className="rotate-180" />
                        </button>
                        <button
                          onClick={() => move(key, 1)}
                          aria-label={`Descendre ${WIDGET_LABEL[key]}`}
                          className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:bg-surface"
                        >
                          <ChevronDown size={15} />
                        </button>
                        <button
                          onClick={() => toggleWidget(key)}
                          aria-label={hidden ? `Afficher ${WIDGET_LABEL[key]}` : `Masquer ${WIDGET_LABEL[key]}`}
                          className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:bg-surface"
                        >
                          {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            </motion.div>
          )}
        </AnimatePresence>

        {ordered.length === 0 ? (
          <Panel>
            <EmptyState
              title="Tous les widgets sont masqués"
              description="Active au moins un widget pour retrouver ta vue d'ensemble."
              action={<Button onClick={() => setCustomizing(true)}>Personnaliser</Button>}
            />
          </Panel>
        ) : (
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              {ordered.slice(0, 3).map((key) => (
                <WidgetCard key={key} title={WIDGET_LABEL[key]}>
                  {widgets[key]}
                </WidgetCard>
              ))}
            </div>
            <div className="space-y-4 lg:col-span-5">
              {ordered.slice(3).map((key) => (
                <WidgetCard key={key} title={WIDGET_LABEL[key]}>
                  {widgets[key]}
                </WidgetCard>
              ))}
              <WidgetCard title="Activité récente">
                <ul className="divide-y divide-line">
                  {state.activity_log.slice(0, 5).map((a) => (
                    <li key={a.id} className="px-4 py-2.5 text-[13px] leading-5 text-ink2">
                      <span className="text-ink">{a.summary}</span>
                      <span className="ml-2 text-[11.5px] text-ink3">{frTime(a.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </WidgetCard>
            </div>
          </div>
        )}
      </section>

      <EditPublication open={editingDate} onClose={() => setEditingDate(false)} />
    </div>
  );
}

function WidgetCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Panel className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h4 className="smallcaps text-[11px] text-ink2">{title}</h4>
        <ArrowUpRight size={15} className="text-ink3" />
      </div>
      {children}
    </Panel>
  );
}

function WidgetProjects({ projects }: { projects: Project[] }) {
  if (!projects.length)
    return (
      <EmptyState
        title="Aucun projet en cours"
        description="Crée un projet pour lancer un blind test, un karaoké ou une série de shorts."
        action={
          <Link to="/projets">
            <Button variant="primary" size="sm">
              <Plus size={15} /> Nouveau projet
            </Button>
          </Link>
        }
      />
    );
  return (
    <ul className="divide-y divide-line">
      {projects.map((p) => (
        <li key={p.id}>
          <Link to={`/projets/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface2">
            <img
              src={coverDefault}
              alt=""
              aria-hidden="true"
              className="h-11 w-16 shrink-0 rounded-md border border-line object-cover"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{p.title}</span>
              <span className="mt-1.5 block">
                <ProgressBar value={p.progress} />
              </span>
            </span>
            <span className="tnum shrink-0 text-[13px] font-semibold text-ink2">{p.progress}%</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function WidgetTasks({ tasks }: { tasks: Task[] }) {
  const [local, setLocal] = useState<string[]>([]);
  if (!tasks.length)
    return (
      <EmptyState
        title="Rien à faire aujourd'hui"
        description="Aucune tâche n'est échue à ce jour. Ajoute une tâche pour garder le rythme."
        icon={<CheckSquare size={44} strokeWidth={1.2} />}
      />
    );
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => {
        const done = local.includes(t.id) || t.status === "done";
        return (
          <li key={t.id} className="flex items-center gap-3 px-4 py-3">
            <button
              aria-label={done ? `Réouvrir ${t.title}` : `Valider ${t.title}`}
              onClick={() => {
                setLocal((l) => (l.includes(t.id) ? l.filter((x) => x !== t.id) : [...l, t.id]));
                workspaceStore.pushVersion("tasks", t.id, { status: t.status }, "Validation rapide");
                workspaceStore.update<Task>("tasks", t.id, {
                  status: done ? "todo" : "done",
                  completed_at: done ? null : new Date().toISOString(),
                });
              }}
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border transition-colors ${
                done ? "border-teal bg-teal text-white" : "border-linestrong bg-surface hover:border-ink3"
              }`}
            >
              {done && (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
                  <path d="M4 12.5l5.5 5.5L20 6.5" />
                </svg>
              )}
            </button>
            <span className={`min-w-0 flex-1 truncate text-[14px] ${done ? "text-ink3 line-through" : "text-ink"}`}>
              {t.title}
            </span>
            {t.priority === "urgent" && <Badge tone="red">Urgent</Badge>}
          </li>
        );
      })}
    </ul>
  );
}

function WidgetAgenda({ events }: { events: CalendarEvent[] }) {
  if (!events.length)
    return (
      <EmptyState
        title="Agenda vide"
        description="Aucune échéance à venir. Planifie une publication depuis le calendrier."
        icon={<CalendarDays size={44} strokeWidth={1.2} />}
      />
    );
  return (
    <ul className="divide-y divide-line">
      {events.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-4 py-3">
          <span
            className="h-8 w-1 shrink-0 rounded-full"
            style={{ background: e.color ?? EVENT_COLORS[e.event_type] }}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium">{e.title}</span>
            <span className="block text-[12.5px] text-ink2">
              {frShort(e.starts_at)} · {e.all_day ? "journée" : frTime(e.starts_at)}
            </span>
          </span>
          <Badge tone="slate">{e.event_type}</Badge>
        </li>
      ))}
    </ul>
  );
}

function WidgetLate({ tasks }: { tasks: Task[] }) {
  if (!tasks.length)
    return (
      <div className="flex items-center gap-3 px-4 py-6">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e6f5f3] text-teal">
          <Timer size={17} />
        </span>
        <div className="text-[13.5px] leading-5 text-ink2">
          Aucune tâche en retard.
          <span className="block text-ink3">Tout est à jour.</span>
        </div>
      </div>
    );
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-3 px-4 py-3">
          <span className="h-2 w-2 shrink-0 rounded-full bg-studio" />
          <span className="min-w-0 flex-1 truncate text-[14px]">{t.title}</span>
          <span className="shrink-0 text-[12.5px] font-semibold text-studio">{frShort(t.due_at)}</span>
        </li>
      ))}
    </ul>
  );
}

function WidgetIdeas({ ideas }: { ideas: Idea[] }) {
  if (!ideas.length)
    return (
      <EmptyState
        title="Bac à idées vide"
        description="Note une idée de format dès qu'elle arrive, elle sera convertie plus tard."
        icon={<Lightbulb size={44} strokeWidth={1.2} />}
      />
    );
  return (
    <ul className="divide-y divide-line">
      {ideas.map((i) => (
        <li key={i.id} className="px-4 py-3">
          <Link to="/idees" className="block hover:bg-surface2">
            <span className="block truncate text-[14px] font-medium">{i.title}</span>
            <span className="mt-1 block truncate text-[12.5px] text-ink2">
              {i.content.notes ?? "Sans note"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function WidgetFavorites({ favorites }: { favorites: Favorite[] }) {
  const { state } = useWorkspace();
  const label = (f: Favorite) => {
    const table = state[f.entity_type] as { id: string; title?: string; name?: string }[];
    const row = table?.find((r) => r.id === f.entity_id);
    return row ? (row.title ?? row.name ?? row.id) : "Élément supprimé";
  };
  if (!favorites.length)
    return (
      <div className="px-4 py-6 text-[13.5px] text-ink2">
        Aucun favori. Touche l'icône <Star size={13} className="inline" /> sur un projet, une idée ou une
        note pour l'épingler ici.
      </div>
    );
  return (
    <ul className="divide-y divide-line">
      {favorites.slice(0, 6).map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-4 py-3">
          <Star size={15} className="shrink-0 fill-[#D97706] text-[#D97706]" />
          <span className="min-w-0 flex-1 truncate text-[14px]">{label(f)}</span>
          <span className="shrink-0 text-[11.5px] uppercase tracking-wide text-ink3">
            {f.entity_type === "projects" ? "projet" : f.entity_type === "ideas" ? "idée" : f.entity_type}
          </span>
        </li>
      ))}
    </ul>
  );
}

function EditPublication({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useWorkspace();
  const [title, setTitle] = useState(state.settings.next_publication_title ?? "");
  const [date, setDate] = useState((state.settings.next_publication_at ?? "").slice(0, 10));
  const [time, setTime] = useState(
    state.settings.next_publication_at ? state.settings.next_publication_at.slice(11, 16) : "18:00",
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(state.settings.next_publication_title ?? "");
      setDate((state.settings.next_publication_at ?? "").slice(0, 10));
      setTime(state.settings.next_publication_at ? state.settings.next_publication_at.slice(11, 16) : "18:00");
    }
  }, [open, state.settings]);

  const save = () => {
    setSaving(true);
    const iso = date ? `${date}T${time || "18:00"}:00Z` : null;
    workspaceStore.setSettings({ next_publication_title: title || null, next_publication_at: iso });
    setTimeout(() => {
      setSaving(false);
      onClose();
    }, 200);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Prochaine publication"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={save} disabled={!date || saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className="smallcaps mb-1.5 block text-[11px] text-ink2">Titre du contenu</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Blind Test #15 — édition 2000s"
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-linestrong"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="smallcaps mb-1.5 block text-[11px] text-ink2">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-linestrong"
            />
          </label>
          <label className="block">
            <span className="smallcaps mb-1.5 block text-[11px] text-ink2">Heure (UTC)</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-linestrong"
            />
          </label>
        </div>
        <p className="rounded-lg bg-surface2 px-3 py-2.5 text-[12.5px] leading-5 text-ink2">
          Enregistrement envoyé à Supabase (table workspace_settings). Le statut « Enregistré »
          n'apparaît qu'après réponse du serveur.
        </p>
      </div>
    </Modal>
  );
}
