import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  Library,
  Lightbulb,
  ListChecks,
  LogOut,
  Menu,
  Mic2,
  Moon,
  NotebookPen,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../app/AuthContext";
import type { ModuleKey } from "../lib/types";
import { useWorkspace, workspaceStore } from "../services/workspace";
import { Button, cn, Modal, Panel, SaveChip } from "./ui";

export function Logo({ size = 30, showWord = true }: { size?: number; showWord?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M8 2H24A6 6 0 0 1 30 8V24A6 6 0 0 1 24 30H8A6 6 0 0 1 2 24V8A6 6 0 0 1 8 2Z"
          fill="currentColor"
        />
        <path
          d="M12.6 10.2C12.6 9.35 13.53 8.83 14.28 9.28L23.4 14.7C24.12 15.13 24.12 16.17 23.4 16.6L14.28 22.02C13.53 22.47 12.6 21.95 12.6 21.1V10.2Z"
          fill="#FFFFFF"
        />
        <circle cx="26.5" cy="5.5" r="5" fill="#FF0033" stroke="var(--c-canvas, #F9F9F9)" strokeWidth="2.4" />
      </svg>
      {showWord && (
        <span className="flex flex-col leading-none">
          <span className="display text-[19px] uppercase tracking-tight">RapSound</span>
          <span className="smallcaps text-[9px] text-ink3">Studio</span>
        </span>
      )}
    </span>
  );
}

interface NavEntry {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  key: ModuleKey;
  end?: boolean;
}

const NAV: Record<string, NavEntry[]> = {
  piloter: [
    { to: "/", label: "Accueil", icon: LayoutDashboard, key: "dashboard", end: true },
    { to: "/projets", label: "Projets", icon: FolderKanban, key: "projects" },
    { to: "/taches", label: "Tâches", icon: ListChecks, key: "tasks" },
    { to: "/calendrier", label: "Calendrier", icon: CalendarDays, key: "calendar" },
  ],
  creer: [
    { to: "/idees", label: "Idées", icon: Lightbulb, key: "ideas" },
    { to: "/carnet", label: "Carnet", icon: NotebookPen, key: "notes" },
    { to: "/bibliotheque", label: "Bibliothèque", icon: Library, key: "library" },
  ],
  catalogue: [
    { to: "/catalogue?vue=artistes", label: "Artistes", icon: Mic2, key: "catalog" },
    { to: "/catalogue?vue=morceaux", label: "Morceaux", icon: Mic2, key: "catalog" },
  ],
};

const GROUPS: { id: string; label: string; entries: NavEntry[] }[] = [
  { id: "piloter", label: "Piloter", entries: NAV.piloter },
  { id: "creer", label: "Créer", entries: NAV.creer },
  { id: "catalogue", label: "Catalogue", entries: NAV.catalogue },
];

const UTIL: NavEntry[] = [
  { to: "/recherche", label: "Recherche", icon: Search, key: "search" },
  { to: "/corbeille", label: "Corbeille", icon: Trash2, key: "trash" },
  { to: "/parametres", label: "Paramètres", icon: Settings, key: "settings" },
];

function NavItem({
  entry,
  collapsed,
  onNavigate,
  markerId = "nav-marker",
}: {
  entry: NavEntry;
  collapsed: boolean;
  onNavigate?: () => void;
  markerId?: string;
}) {
  const Icon = entry.icon;
  return (
    <NavLink
      to={entry.to}
      end={entry.end}
      onClick={onNavigate}
      title={collapsed ? entry.label : undefined}
      className={({ isActive }) =>
        cn(
          "group relative flex h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors duration-150",
          isActive
            ? "bg-[rgba(255,0,51,0.08)] text-ink dark:bg-[rgba(255,46,85,0.16)]"
            : "text-ink2 hover:bg-surface2 hover:text-ink",
          collapsed && "justify-center px-0",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={markerId}
              className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-studio"
            />
          )}
          <Icon size={19} className={cn("shrink-0", isActive && "text-studio")} strokeWidth={isActive ? 2.2 : 1.8} />
          {!collapsed && <span className="truncate">{entry.label}</span>}
        </>
      )}
    </NavLink>
  );
}

export function AppShell() {
  const { state, save, saveMessage, conn } = useWorkspace();
  const { signOut, session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("rapsound.collapsed") === "1");
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const visibleKeys = useMemo(() => {
    const map = new Map<ModuleKey, boolean>();
    state.navigation_items.forEach((n) => map.set(n.module_key, n.is_visible));
    return map;
  }, [state.navigation_items]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem("rapsound.collapsed", c ? "0" : "1");
      return !c;
    });
  };

  const dark = state.settings.theme === "dark";

  const quickActions = [
    { label: "Nouveau projet", desc: "Blind test, karaoké, paroles…", to: "/projets", quick: "project" },
    { label: "Nouvelle tâche", desc: "À faire aujourd'hui", to: "/taches", quick: "task" },
    { label: "Nouvelle idée", desc: "Capture rapide", to: "/idees", quick: "idea" },
    { label: "Nouvelle note", desc: "Carnet de production", to: "/carnet", quick: "note" },
    { label: "Nouvel événement", desc: "Calendrier de publication", to: "/calendrier", quick: "event" },
  ];

  return (
    <div className="flex min-h-dvh bg-canvas">
      {/* ------------------------- Rail desktop ------------------------- */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-side transition-[width] duration-200 lg:flex",
          collapsed ? "w-[76px]" : "w-[244px]",
        )}
      >
        <div className={cn("flex h-16 items-center border-b border-line", collapsed ? "justify-center px-2" : "px-4")}>
          <Link to="/" aria-label="RapSound Studio — accueil">
            <Logo showWord={!collapsed} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3">
          {GROUPS.map((g) => {
            const entries = g.entries.filter((e) => visibleKeys.get(e.key) !== false);
            if (!entries.length) return null;
            return (
              <div key={g.id} className="mb-4">
                {!collapsed && <div className="smallcaps mb-1.5 px-3 text-[10px] text-ink3">{g.label}</div>}
                <div className="space-y-0.5">
                  {entries.map((e, i) => (
                    <NavItem key={`${e.to}-${i}`} entry={e} collapsed={collapsed} />
                  ))}
                </div>
              </div>
            );
          })}
          <div className="my-3 border-t border-line" />
          {UTIL.filter((e) => visibleKeys.get(e.key) !== false).map((e) => (
            <NavItem key={e.to} entry={e} collapsed={collapsed} />
          ))}
        </nav>

        <div className="border-t border-line px-3 py-3">
          {!collapsed && (
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <SaveChip save={save} message={saveMessage} />
              <span className="text-[11px] text-ink3">
                {conn === "remote" ? "Supabase" : conn === "offline" ? "Hors ligne" : "Local"}
              </span>
            </div>
          )}
          <button
            onClick={toggleCollapsed}
            className="flex h-10 w-full items-center gap-2 rounded-lg px-2 text-[13px] text-ink2 hover:bg-surface2"
            aria-label={collapsed ? "Déplier le menu" : "Replier le menu"}
          >
            {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            {!collapsed && <span>Replier</span>}
          </button>
        </div>
      </aside>

      {/* --------------------------- Colonne --------------------------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur pt-safe">
          <div className="flex h-16 items-center gap-2 px-3 sm:px-5">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="grid h-11 w-11 place-items-center rounded-full text-ink2 hover:bg-surface2 lg:hidden"
            >
              <Menu size={21} />
            </button>
            <Link to="/" className="lg:hidden">
              <Logo />
            </Link>

            <button
              onClick={() => setPaletteOpen(true)}
              className="ml-auto hidden h-11 flex-1 items-center gap-2 rounded-full border border-line bg-surface2 px-4 text-left text-[14px] text-ink3 transition-colors hover:border-linestrong hover:bg-surface sm:flex sm:max-w-md"
            >
              <Search size={17} />
              <span className="flex-1">Rechercher un projet, une tâche, un artiste…</span>
              <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-ink3">
                Ctrl K
              </kbd>
            </button>

            <button
              onClick={() => setPaletteOpen(true)}
              aria-label="Rechercher"
              className="grid h-11 w-11 place-items-center rounded-full text-ink2 hover:bg-surface2 sm:hidden"
            >
              <Search size={20} />
            </button>

            <button
              onClick={() => {
                workspaceStore.setSettings({ theme: dark ? "light" : "dark" });
              }}
              aria-label={dark ? "Passer en thème clair" : "Passer en thème sombre"}
              className="grid h-11 w-11 place-items-center rounded-full text-ink2 hover:bg-surface2"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <div className="hidden md:block">
              <SaveChip save={save} message={saveMessage} />
            </div>

            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Menu du compte"
                className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface2 text-[13px] font-bold text-ink hover:border-linestrong"
              >
                {(state.profile.display_name || "R").slice(0, 2).toUpperCase()}
              </button>
              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-12 z-40 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
                  >
                    <div className="border-b border-line px-4 py-3">
                      <div className="truncate text-sm font-semibold">{state.profile.display_name}</div>
                      <div className="truncate text-[12px] text-ink2">{session?.user.email ?? "Session locale"}</div>
                    </div>
                    <Link to="/parametres" className="flex h-11 items-center gap-2.5 px-4 text-sm text-ink2 hover:bg-surface2">
                      <User size={16} /> Profil et paramètres
                    </Link>
                    <button
                      onClick={() => signOut()}
                      className="flex h-11 w-full items-center gap-2.5 px-4 text-left text-sm text-ink2 hover:bg-surface2"
                    >
                      <LogOut size={16} /> Se déconnecter
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 pb-24 lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* ------------------------ Barre mobile ------------------------ */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/97 backdrop-blur lg:hidden pb-safe">
        <div className="grid h-16 grid-cols-5 items-center">
          <MobileTab to="/" label="Accueil" icon={LayoutDashboard} end />
          <MobileTab to="/projets" label="Projets" icon={FolderKanban} />
          <div className="flex justify-center">
            <button
              onClick={() => setQuickOpen(true)}
              aria-label="Création rapide"
              className="grid h-13 w-13 -translate-y-3 place-items-center rounded-full bg-studio text-white shadow-lg shadow-black/20 transition-transform active:scale-95"
              style={{ height: 54, width: 54 }}
            >
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>
          <MobileTab to="/catalogue?vue=artistes" label="Catalogue" icon={Mic2} />
          <button
            onClick={() => setMenuOpen(true)}
            className="flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-medium text-ink2"
          >
            <Menu size={20} />
            Menu
          </button>
        </div>
      </nav>

      {/* ------------------------ Menu mobile ------------------------ */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden"
          >
            <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              className="absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col border-r border-line bg-surface"
            >
              <div className="flex h-16 items-center justify-between border-b border-line px-4">
                <Logo />
                <button
                  onClick={() => setMenuOpen(false)}
                  aria-label="Fermer le menu"
                  className="grid h-10 w-10 place-items-center rounded-full text-ink2 hover:bg-surface2"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-4">
                {GROUPS.map((g) => (
                  <div key={g.id} className="mb-5">
                    <div className="smallcaps mb-1.5 px-2 text-[10px] text-ink3">{g.label}</div>
                    <div className="space-y-0.5">
                      {g.entries.map((e, i) => (
                        <NavItem
                          key={`${e.to}-m-${i}`}
                          entry={e}
                          collapsed={false}
                          markerId="nav-marker-mobile"
                          onNavigate={() => setMenuOpen(false)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <div className="my-3 border-t border-line" />
                <div className="space-y-0.5">
                  {UTIL.map((e) => (
                    <NavItem
                      key={e.to}
                      entry={e}
                      collapsed={false}
                      markerId="nav-marker-mobile"
                      onNavigate={() => setMenuOpen(false)}
                    />
                  ))}
                </div>
              </div>
              <div className="border-t border-line px-4 py-4 pb-safe">
                <SaveChip save={save} message={saveMessage} />
                <div className="mt-2 text-[12px] text-ink2">{state.profile.display_name}</div>
                <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={() => signOut()}>
                  <LogOut size={15} /> Se déconnecter
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------------------- Sheet création rapide ---------------------- */}
      <Modal open={quickOpen} onClose={() => setQuickOpen(false)} title="Création rapide">
        <div className="space-y-1.5">
          {quickActions.map((a) => (
            <button
              key={a.label}
              onClick={() => {
                setQuickOpen(false);
                navigate(a.to, { state: { quick: a.quick } });
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left transition-colors hover:border-linestrong hover:bg-surface2"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[rgba(255,0,51,0.08)] text-studio">
                <Plus size={17} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">{a.label}</span>
                <span className="block truncate text-[12.5px] text-ink2">{a.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </Modal>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

function MobileTab({
  to,
  label,
  icon: Icon,
  end,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors",
          isActive ? "text-studio" : "text-ink2",
        )
      }
    >
      <Icon size={20} strokeWidth={2} />
      {label}
    </NavLink>
  );
}

/* ----------------------- Palette de commandes Ctrl/Cmd+K ----------------------- */

interface PaletteItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  run: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useWorkspace();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (to: string) => () => {
      onClose();
      navigate(to);
    };
    const base: PaletteItem[] = [
      ...GROUPS.flatMap((g) => g.entries).map((e) => ({
        id: `nav-${e.to}`,
        label: e.label,
        hint: "Navigation",
        group: "Aller à",
        run: go(e.to),
      })),
      ...UTIL.map((e) => ({
        id: `nav-${e.to}`,
        label: e.label,
        hint: "Navigation",
        group: "Aller à",
        run: go(e.to),
      })),
      { id: "act-project", label: "Créer un projet", hint: "Action", group: "Actions", run: () => { onClose(); navigate("/projets", { state: { quick: "project" } }); } },
      { id: "act-task", label: "Créer une tâche", hint: "Action", group: "Actions", run: () => { onClose(); navigate("/taches", { state: { quick: "task" } }); } },
      { id: "act-idea", label: "Capturer une idée", hint: "Action", group: "Actions", run: () => { onClose(); navigate("/idees", { state: { quick: "idea" } }); } },
      { id: "act-export", label: "Exporter l'espace (JSON / ZIP)", hint: "Action", group: "Actions", run: go("/parametres") },
    ];
    const projects: PaletteItem[] = state.projects.map((p) => ({
      id: `prj-${p.id}`,
      label: p.title,
      hint: `Projet · ${p.status}`,
      group: "Projets",
      run: go(`/projets/${p.id}`),
    }));
    const tasks: PaletteItem[] = state.tasks
      .filter((t) => t.status !== "done")
      .slice(0, 20)
      .map((t) => ({ id: `tsk-${t.id}`, label: t.title, hint: "Tâche", group: "Tâches", run: go("/taches") }));
    const ideas: PaletteItem[] = state.ideas.map((i) => ({
      id: `ide-${i.id}`,
      label: i.title,
      hint: "Idée",
      group: "Idées",
      run: go("/idees"),
    }));
    const artists: PaletteItem[] = state.artists.map((a) => ({
      id: `art-${a.id}`,
      label: a.name,
      hint: "Artiste",
      group: "Catalogue",
      run: go(`/catalogue?vue=artistes&q=${encodeURIComponent(a.name)}`),
    }));
    const notes: PaletteItem[] = state.notes.map((n) => ({
      id: `not-${n.id}`,
      label: n.title ?? "Note sans titre",
      hint: "Note",
      group: "Carnet",
      run: go("/carnet"),
    }));
    return [...base, ...projects, ...tasks, ...ideas, ...artists, ...notes];
  }, [state, navigate, onClose]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return items.slice(0, 40);
    return items
      .filter((i) => `${i.label} ${i.hint} ${i.group}`.toLowerCase().includes(needle))
      .slice(0, 40);
  }, [q, items]);

  useEffect(() => {
    if (open) {
      setQ("");
      setIndex(0);
    }
  }, [open]);

  useEffect(() => setIndex(0), [q]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      filtered[index]?.run();
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = "";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[10vh]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <Panel className="relative w-full max-w-xl overflow-hidden shadow-2xl">
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search size={18} className="text-ink3" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Rechercher ou taper une commande…"
            aria-label="Palette de commandes"
            className="h-13 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink3"
            style={{ height: 52 }}
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[11px] font-semibold text-ink3">Esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto py-2">
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-ink2">
              Aucun résultat pour « {q} ». Essaie un titre, un artiste ou un module.
            </div>
          )}
          {filtered.map((item, i) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            return (
              <div key={item.id}>
                {showGroup && (
                  <div className="smallcaps px-4 pb-1 pt-3 text-[10px] text-ink3">{item.group}</div>
                )}
                <button
                  onMouseEnter={() => setIndex(i)}
                  onClick={item.run}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-2.5 text-left",
                    i === index ? "bg-surface2" : "hover:bg-surface2",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{item.label}</span>
                  </span>
                  <span className="shrink-0 text-[11.5px] text-ink3">{item.hint}</span>
                </button>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
