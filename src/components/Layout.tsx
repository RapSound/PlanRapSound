import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard, CalendarDays, Clapperboard, Lightbulb, CheckSquare, NotebookPen,
  MonitorPlay, Music, Mic2, FolderOpen, Search, Trash2, Settings, Plus, Home, Menu as MenuIcon,
  ChevronLeft, ChevronRight, LogOut, Command, X, WifiOff, LayoutGrid, FolderKanban,
  FileText, CalendarPlus, UserPlus, Sparkles,
} from "lucide-react";
import { cn } from "../utils/cn";
import { navigate, useRoute } from "../lib/router";
import { useAuth } from "../hooks/useAuth";
import { useWorkspace } from "../hooks/useWorkspace";
import { Avatar, Equalizer, IconBtn, Sheet } from "./ui";
import type { NavigationItem } from "../lib/types";

export const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, CalendarDays, Clapperboard, Lightbulb, CheckSquare, NotebookPen,
  MonitorPlay, Youtube: MonitorPlay, Music, Mic2, FolderOpen, Search, Trash2, Settings,
  LayoutGrid, FolderKanban, FileText, CalendarPlus, UserPlus, Sparkles,
};

export const ROUTES: Record<string, string> = {
  dashboard: "/",
  calendrier: "/calendrier",
  projets: "/projets",
  idees: "/idees",
  taches: "/taches",
  carnet: "/carnet",
  videos: "/videos",
  morceaux: "/morceaux",
  artistes: "/artistes",
  bibliotheque: "/bibliotheque",
  recherche: "/recherche",
  corbeille: "/corbeille",
  parametres: "/parametres",
  catalogue: "/catalogue",
};

const GROUPS: { title: string; keys: string[] }[] = [
  { title: "Piloter", keys: ["dashboard", "calendrier"] },
  { title: "Créer", keys: ["projets", "idees", "taches", "carnet"] },
  { title: "Catalogue", keys: ["videos", "morceaux", "artistes", "bibliotheque"] },
];

const CREATE_ACTIONS: { label: string; icon: React.ComponentType<{ className?: string }>; route: string; color: string }[] = [
  { label: "Projet", icon: Clapperboard, route: "/projets?nouveau=1", color: "#19E0D5" },
  { label: "Idée", icon: Lightbulb, route: "/idees?nouveau=1", color: "#FF7A1A" },
  { label: "Tâche", icon: CheckSquare, route: "/taches?nouveau=1", color: "#0ea5e9" },
  { label: "Vidéo YouTube", icon: MonitorPlay, route: "/videos?nouveau=1", color: "#FF4D5E" },
  { label: "Morceau", icon: Music, route: "/morceaux?nouveau=1", color: "#8b5cf6" },
  { label: "Ressource", icon: FolderOpen, route: "/bibliotheque?nouveau=1", color: "#f59e0b" },
  { label: "Artiste", icon: Mic2, route: "/artistes?nouveau=1", color: "#10b981" },
  { label: "Note", icon: NotebookPen, route: "/carnet?nouveau=1", color: "#e879f9" },
  { label: "Événement", icon: CalendarPlus, route: "/calendrier?nouveau=1", color: "#19E0D5" },
];

function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <button onClick={() => navigate("/")} className="flex items-center gap-3 px-2 py-1 text-left" aria-label="RapSound Studio — accueil">
      <div className="w-10 h-10 rounded-xl bg-surface2 border border-line flex items-center justify-center shrink-0 overflow-hidden">
        <Equalizer size={18} />
      </div>
      {!collapsed && (
        <div className="leading-none">
          <p className="font-display italic font-black uppercase text-[22px] tracking-wide text-ink">
            Rap<span className="text-accent">Sound</span>
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-ink2">Studio</p>
        </div>
      )}
    </button>
  );
}

function NavRow({ item, active, collapsed, onClick }: { item: NavigationItem; active: boolean; collapsed?: boolean; onClick?: () => void }) {
  const Icon = ICONS[item.icon ?? "LayoutGrid"] ?? LayoutGrid;
  const route = ROUTES[item.module_key] ?? "/";
  return (
    <button
      onClick={() => { navigate(route); onClick?.(); }}
      className={cn(
        "relative w-full flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors",
        active ? "text-ink bg-surface2" : "text-ink2 hover:text-ink hover:bg-surface",
        collapsed && "justify-center px-0"
      )}
      aria-current={active ? "page" : undefined}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-full bg-accent"
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
      )}
      <Icon className={cn("w-5 h-5 shrink-0", active && "text-accent")} />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </button>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const route = useRoute();
  const { user, signOut } = useAuth();
  const { profile, navItems } = useWorkspace();
  const [collapsed, setCollapsed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(() => navItems.filter((n) => n.is_visible), [navItems]);
  const byKey = useMemo(() => new Map(visible.map((n) => [n.module_key, n])), [visible]);
  const currentKey = useMemo(() => {
    const entry = Object.entries(ROUTES).find(([, v]) => v === route.path);
    return entry ? entry[0] : "dashboard";
  }, [route.path]);

  const displayName = profile?.display_name ?? user?.email?.split("@")[0] ?? "Studio";

  const goCreate = (r: string) => {
    setCreateOpen(false);
    navigate(r);
  };

  return (
    <div className="min-h-dvh bg-night text-ink grain">
      {/* ===== Barre latérale desktop ===== */}
      <aside
        className={cn(
          "hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col border-r border-line bg-surface/60 backdrop-blur-xl transition-[width] duration-300",
          collapsed ? "w-[76px]" : "w-[248px]"
        )}
      >
        <div className="flex items-center justify-between px-4 pt-5 pb-4">
          <Logo collapsed={collapsed} />
          {!collapsed && (
            <IconBtn label={collapsed ? "Déplier" : "Replier"} onClick={() => setCollapsed(true)} className="w-9 h-9">
              <ChevronLeft className="w-4 h-4" />
            </IconBtn>
          )}
        </div>
        {collapsed && (
          <div className="flex justify-center pb-2">
            <IconBtn label="Déplier" onClick={() => setCollapsed(false)} className="w-9 h-9">
              <ChevronRight className="w-4 h-4" />
            </IconBtn>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
          {GROUPS.map((g) => {
            const items = g.keys.map((k) => byKey.get(k)).filter(Boolean) as NavigationItem[];
            if (items.length === 0) return null;
            return (
              <div key={g.title}>
                {!collapsed && <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-ink3">{g.title}</p>}
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavRow key={item.id} item={item} active={currentKey === item.module_key} collapsed={collapsed} />
                  ))}
                </div>
              </div>
            );
          })}
          <div className="space-y-0.5 pt-1 border-t border-line">
            {["recherche", "corbeille", "parametres"].map((k) => {
              const item = byKey.get(k);
              return item ? <NavRow key={item.id} item={item} active={currentKey === k} collapsed={collapsed} /> : null;
            })}
          </div>
        </nav>

        <div className="p-3 border-t border-line">
          <div className={cn("flex items-center gap-3 rounded-xl px-2 py-2", collapsed && "justify-center")}>
            <Avatar name={displayName} size={36} />
            {!collapsed && (
              <div className="flex-1 min-w-0 leading-tight">
                <p className="text-sm font-semibold truncate">{displayName}</p>
                <p className="text-[11px] text-ink3 truncate">{user?.email}</p>
              </div>
            )}
            {!collapsed && (
              <IconBtn label="Se déconnecter" onClick={signOut} className="w-9 h-9">
                <LogOut className="w-4 h-4" />
              </IconBtn>
            )}
          </div>
        </div>
      </aside>

      {/* ===== Barre supérieure mobile ===== */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 glass border-b border-line pt-safe">
        <div className="flex items-center justify-between px-4 h-16">
          <Logo />
          <div className="flex items-center gap-1">
            <IconBtn label="Rechercher (Ctrl+K)" onClick={() => setPaletteOpen(true)}>
              <Search className="w-5 h-5" />
            </IconBtn>
            <button onClick={() => navigate("/parametres")} aria-label="Profil">
              <Avatar name={displayName} size={36} />
            </button>
          </div>
        </div>
      </header>

      {/* ===== Bannière hors-ligne ===== */}
      <AnimatePresence>
        {!online && (
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="fixed top-16 lg:top-0 inset-x-0 z-50 flex items-center justify-center gap-2 bg-energy/15 border-b border-energy/30 text-energy text-xs font-semibold py-2"
          >
            <WifiOff className="w-4 h-4" /> Hors ligne — les modifications seront synchronisées à la reconnexion.
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== Contenu ===== */}
      <main className={cn("pt-16 lg:pt-0 pb-28 lg:pb-10", collapsed ? "lg:pl-[76px]" : "lg:pl-[248px]")}>
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={route.path}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* ===== Barre du bas mobile ===== */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass border-t border-line pb-safe">
        <div className="grid grid-cols-5 items-end px-2 h-[68px]">
          <BottomItem icon={Home} label="Accueil" active={currentKey === "dashboard"} onClick={() => navigate("/")} />
          <BottomItem icon={Clapperboard} label="Projets" active={currentKey === "projets"} onClick={() => navigate("/projets")} />
          <div className="flex justify-center">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setCreateOpen(true)}
              aria-label="Créer"
              className="w-14 h-14 -mt-6 rounded-2xl bg-accent text-night flex items-center justify-center shadow-[0_8px_28px_rgba(25,224,213,0.45)] border-4 border-night"
            >
              <Plus className="w-7 h-7" strokeWidth={2.5} />
            </motion.button>
          </div>
          <BottomItem icon={LayoutGrid} label="Catalogue" active={currentKey === "catalogue"} onClick={() => navigate("/catalogue")} />
          <BottomItem icon={MenuIcon} label="Menu" active={menuOpen} onClick={() => setMenuOpen(true)} />
        </div>
      </nav>

      {/* ===== Panneau de création ===== */}
      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="Créer">
        <div className="grid grid-cols-3 gap-2.5 pb-2">
          {CREATE_ACTIONS.map((a, i) => (
            <motion.button
              key={a.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.25 }}
              onClick={() => goCreate(a.route)}
              className="flex flex-col items-center gap-2.5 rounded-2xl bg-surface2 border border-line py-5 px-2 hover:border-accent/50 transition-colors min-h-[96px]"
            >
              <span className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: `${a.color}1f`, color: a.color }}>
                <a.icon className="w-5 h-5" />
              </span>
              <span className="text-[12px] font-semibold text-ink text-center leading-tight">{a.label}</span>
            </motion.button>
          ))}
        </div>
      </Sheet>

      {/* ===== Menu complet ===== */}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
        <div className="space-y-5 pb-2">
          {GROUPS.map((g) => {
            const items = g.keys.map((k) => byKey.get(k)).filter(Boolean) as NavigationItem[];
            if (items.length === 0) return null;
            return (
              <div key={g.title}>
                <p className="px-1 mb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-ink3">{g.title}</p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavRow key={item.id} item={item} active={currentKey === item.module_key} onClick={() => setMenuOpen(false)} />
                  ))}
                </div>
              </div>
            );
          })}
          <div className="space-y-0.5 pt-3 border-t border-line">
            {["recherche", "corbeille", "parametres"].map((k) => {
              const item = byKey.get(k);
              return item ? <NavRow key={item.id} item={item} active={currentKey === k} onClick={() => setMenuOpen(false)} /> : null;
            })}
          </div>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 rounded-xl px-3 min-h-[48px] text-sm font-medium text-danger hover:bg-danger/10 transition-colors"
          >
            <LogOut className="w-5 h-5" /> Se déconnecter
          </button>
        </div>
      </Sheet>

      {/* ===== Palette de commandes ===== */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={visible} />
    </div>
  );
}

function BottomItem({ icon: Icon, label, active, onClick }: {
  icon: React.ComponentType<{ className?: string }>; label: string; active: boolean; onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center justify-center gap-1 min-h-[56px] relative" aria-current={active ? "page" : undefined}>
      <Icon className={cn("w-6 h-6", active ? "text-accent" : "text-ink2")} />
      <span className={cn("text-[10px] font-semibold", active ? "text-accent" : "text-ink2")}>{label}</span>
      {active && <motion.span layoutId="bottom-active" className="absolute top-0 w-6 h-0.5 rounded-full bg-accent" />}
    </button>
  );
}

function CommandPalette({ open, onClose, items }: { open: boolean; onClose: () => void; items: NavigationItem[] }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [
      ...items.map((n) => ({ label: n.label, icon: n.icon, route: ROUTES[n.module_key] ?? "/", hint: "Module" })),
      ...CREATE_ACTIONS.map((a) => ({ label: `Créer : ${a.label}`, icon: "Plus", route: a.route, hint: "Création" })),
    ];
    if (!q) return all;
    return all.filter((r) => r.label.toLowerCase().includes(q));
  }, [query, items]);

  useEffect(() => setIndex(0), [query]);

  const choose = (r: { route: string }) => {
    onClose();
    navigate(r.route);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center px-4 pt-[10vh]">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-lg bg-surface border border-line rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 border-b border-line">
              <Search className="w-5 h-5 text-ink2 shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
                  if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
                  if (e.key === "Enter" && results[index]) choose(results[index]);
                }}
                placeholder="Aller à un module, créer…"
                className="flex-1 bg-transparent py-4 text-[15px] outline-none placeholder:text-ink3"
              />
              <span className="hidden sm:flex items-center gap-1 text-[10px] text-ink3 border border-line rounded px-1.5 py-0.5">
                <Command className="w-3 h-3" />K
              </span>
              <IconBtn label="Fermer" onClick={onClose} className="w-9 h-9"><X className="w-4 h-4" /></IconBtn>
            </div>
            <div className="max-h-[50vh] overflow-y-auto py-2">
              {results.map((r, i) => {
                const Icon = (r.icon ? ICONS[r.icon] : undefined) ?? LayoutGrid;
                return (
                  <button
                    key={r.label + r.route}
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => choose(r)}
                    className={cn("w-full flex items-center gap-3 px-4 min-h-[48px] text-left text-sm", i === index ? "bg-surface2 text-ink" : "text-ink2")}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="flex-1">{r.label}</span>
                    <span className="text-[11px] text-ink3">{r.hint}</span>
                  </button>
                );
              })}
              {results.length === 0 && <p className="px-4 py-6 text-sm text-ink3 text-center">Aucun résultat pour « {query} ».</p>}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
