import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Library,
  Lightbulb,
  ListChecks,
  LogOut,
  CalendarDays,
  Menu as MenuIcon,
  Music,
  Paperclip,
  PenLine,
  Plus,
  Search as SearchIcon,
  Users,
  Video,
  X,
} from "lucide-react";
import { Btn, IconBtn, Modal, cx, SPRING, useReducedMotion } from "../components/ui";
import { EqMark, Wordmark } from "../components/rack";
import { GROUP_LABEL, isActive, mergeNav, visibleGroups, type NavItem } from "./nav";
import { navigate, type Resolved } from "./router";
import { CommandPalette, useShortcut } from "./CommandPalette";
import { useApp } from "./providers";
import { signedUrl } from "../services/core";

const QUICK: { label: string; href: string; icon: ReactNode; hint: string }[] = [
  { label: "Projet", href: "/projets?nouveau=1", icon: <Clapperboard size={18} />, hint: "Blind test, karaoké, série…" },
  { label: "Idée", href: "/idees?nouveau=1", icon: <Lightbulb size={18} />, hint: "Capture en un geste" },
  { label: "Tâche", href: "/taches?nouveau=1", icon: <ListChecks size={18} />, hint: "À faire, en cours" },
  { label: "Vidéo YouTube", href: "/videos?nouveau=1", icon: <Video size={18} />, hint: "Coller une ou plusieurs URL" },
  { label: "Morceau", href: "/morceaux?nouveau=1", icon: <Music size={18} />, hint: "Titre, artiste, album" },
  { label: "Ressource", href: "/bibliotheque?nouveau=1", icon: <Paperclip size={18} />, hint: "Image, audio, PDF" },
  { label: "Artiste", href: "/artistes?nouveau=1", icon: <Users size={18} />, hint: "Fiche au catalogue" },
  { label: "Note", href: "/carnet?nouveau=1", icon: <PenLine size={18} />, hint: "Page longue" },
  { label: "Événement", href: "/calendrier?nouveau=1", icon: <CalendarDays size={18} />, hint: "Publication, montage…" },
];

export function Avatar({ size = 34, path, name }: { size?: number; path?: string | null; name?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (path) signedUrl(path).then((u) => alive && setUrl(u));
    else setUrl(null);
    return () => {
      alive = false;
    };
  }, [path]);
  const initials = (name || "RS")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-engrave bg-[#1b2027] font-display font-extrabold text-signal"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="pt-[2px]">{initials}</span>
      )}
    </span>
  );
}

function NavButton({
  item,
  active,
  collapsed,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cx(
        "group relative flex h-11 w-full items-center gap-3 rounded-[4px] pr-3 pl-3 text-left transition-colors duration-150",
        collapsed && "justify-center px-0",
        active ? "bg-[#161b21] text-chalk" : "text-screen hover:bg-[#12161b] hover:text-chalk",
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-marker"
          className="absolute inset-y-1 left-0 w-[3px] rounded-full bg-signal"
          transition={SPRING}
        />
      )}
      <Icon size={17} className={cx("shrink-0", active && "text-signal")} />
      {!collapsed && <span className="truncate text-sm font-medium">{item.label}</span>}
    </button>
  );
}

export function Shell({ route, children }: { route: Resolved; children: ReactNode }) {
  const app = useApp();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("rs-sidebar") === "collapsed",
  );
  const [plus, setPlus] = useState(false);
  const [menu, setMenu] = useState(false);
  const [catalogue, setCatalogue] = useState(false);
  const [palette, setPalette] = useState(false);
  const reduce = useReducedMotion();

  useShortcut(() => setPalette((v) => !v));

  const toggleCollapse = () => {
    setCollapsed((c) => {
      localStorage.setItem("rs-sidebar", c ? "expanded" : "collapsed");
      return !c;
    });
  };

  const items = mergeNav(app.nav);
  const groups = visibleGroups(items);
  const closeAndGo = (href: string) => {
    setPlus(false);
    setMenu(false);
    setCatalogue(false);
    navigate(href);
  };

  return (
    <div className="min-h-screen bg-void">
      {/* ---------------------------------------------------- rail desktop */}
      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-engrave bg-[#0a0c0f] transition-[width] duration-200 sm:flex",
          collapsed ? "w-[72px]" : "w-[236px]",
        )}
      >
        <div className={cx("flex h-16 items-center gap-2.5 border-b border-engrave", collapsed ? "justify-center px-0" : "px-4")}>
          <EqMark size={26} animate={!reduce} />
          {!collapsed && <Wordmark className="text-[15px]" />}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4">
          {groups.map((g) => (
            <div key={g.group} className="mb-5">
              {!collapsed && <p className="scre mb-2 px-3">{GROUP_LABEL[g.group]}</p>}
              <div className="flex flex-col gap-0.5">
                {g.items.map((item) => (
                  <NavButton
                    key={item.key}
                    item={item}
                    collapsed={collapsed}
                    active={isActive(item, route.key)}
                    onClick={() => navigate(item.href)}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-engrave p-2.5">
          <div className={cx("mb-2 flex items-center gap-2.5", collapsed && "justify-center")}>
            <Avatar size={30} path={app.profile?.avatar_path} name={app.profile?.display_name} />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-chalk">
                  {app.profile?.display_name || "RapSound"}
                </span>
                <span className="scre block truncate text-[9px]">Studio · {app.status === "ready" ? "en ligne" : "…"}</span>
              </span>
            )}
          </div>
          <button
            onClick={toggleCollapse}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-[4px] border border-engrave bg-plate text-screen transition-colors hover:text-chalk"
            aria-label={collapsed ? "Déplier le menu" : "Replier le menu"}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            {!collapsed && <span className="text-xs">Replier</span>}
          </button>
        </div>
      </aside>

      <div className={cx("transition-[padding] duration-200", collapsed ? "sm:pl-[72px]" : "sm:pl-[236px]")}>
        {/* --------------------------------------------------- barre mobile */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-engrave/70 bg-void/85 px-4 backdrop-blur-md sm:hidden">
          <button onClick={() => navigate("/")} className="flex items-center gap-2">
            <EqMark size={24} animate={!reduce} />
            <Wordmark className="text-[14px]" />
          </button>
          <div className="flex items-center gap-2">
            <IconBtn label="Rechercher" onClick={() => setPalette(true)}>
              <SearchIcon size={17} />
            </IconBtn>
            <Avatar size={32} path={app.profile?.avatar_path} name={app.profile?.display_name} />
          </div>
        </header>

        {/* -------------------------------------------------- barre desktop */}
        <header className="sticky top-0 z-30 hidden h-16 items-center gap-3 border-b border-engrave/70 bg-void/85 px-6 backdrop-blur-md sm:flex">
          <button
            onClick={() => setPalette(true)}
            className="flex h-10 max-w-md flex-1 items-center gap-2.5 rounded-[4px] border border-engrave bg-[#0b0e12] px-3 text-sm text-screen transition-colors hover:border-screen/40"
          >
            <SearchIcon size={15} className="text-signal" />
            <span className="flex-1 text-left">Rechercher partout…</span>
            <kbd className="scre rounded border border-engrave px-1.5 py-0.5 text-[9px]">Ctrl K</kbd>
          </button>
          <div className="flex-1" />
          <Btn variant="signal" onClick={() => setPlus(true)}>
            <Plus size={16} /> Nouveau
          </Btn>
          <Avatar size={34} path={app.profile?.avatar_path} name={app.profile?.display_name} />
        </header>

        <main className="pb-[calc(88px+env(safe-area-inset-bottom))] sm:pb-12">{children}</main>
      </div>

      {/* --------------------------------------------------- barre du bas */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-engrave bg-[#0a0c0f]/95 backdrop-blur-md sm:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end pb-[env(safe-area-inset-bottom)]">
          <BottomItem label="Accueil" active={route.key === "dashboard"} onClick={() => navigate("/")} icon={<EqMark size={20} animate={false} />} />
          <BottomItem label="Projets" active={route.key === "projets" || route.key === "projet"} onClick={() => navigate("/projets")} icon={<Clapperboard size={20} />} />
          <div className="flex justify-center">
            <motion.button
              whileTap={reduce ? undefined : { scale: 0.92 }}
              onClick={() => setPlus(true)}
              aria-label="Créer"
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full border border-signal/40 bg-signal text-void shadow-[0_12px_34px_-10px_#19e0d5]"
            >
              <Plus size={26} strokeWidth={2.6} />
            </motion.button>
          </div>
          <BottomItem label="Catalogue" active={["videos", "morceaux", "artistes", "bibliotheque", "artiste"].includes(route.key)} onClick={() => setCatalogue(true)} icon={<Library size={20} />} />
          <BottomItem label="Menu" active={menu} onClick={() => setMenu(true)} icon={<MenuIcon size={20} />} />
        </div>
      </nav>

      {/* -------------------------------------------------- panneau créer */}
      <Modal open={plus} onClose={() => setPlus(false)} title="Créer" subtitle="Une action, un geste" sheet>
        <div className="grid grid-cols-2 gap-2.5 pb-4 sm:grid-cols-3">
          {QUICK.map((a) => (
            <motion.button
              key={a.label}
              whileTap={{ scale: 0.97 }}
              onClick={() => closeAndGo(a.href)}
              className="group flex min-h-[92px] flex-col items-start justify-between rounded-[6px] border border-engrave bg-[#0e1218] p-3.5 text-left transition-colors hover:border-signal/50"
            >
              <span className="text-signal">{a.icon}</span>
              <span>
                <span className="block font-display text-lg font-extrabold tracking-wide text-chalk uppercase italic">
                  {a.label}
                </span>
                <span className="mt-0.5 block text-[11px] leading-tight text-screen">{a.hint}</span>
              </span>
            </motion.button>
          ))}
        </div>
      </Modal>

      {/* ---------------------------------------------------- panneau menu */}
      <Modal open={menu} onClose={() => setMenu(false)} title="Menu" sheet>
        <div className="pb-4">
          <div className="mb-4 flex items-center gap-3 rounded-[6px] border border-engrave bg-[#0e1218] p-3">
            <Avatar size={40} path={app.profile?.avatar_path} name={app.profile?.display_name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-chalk">
                {app.profile?.display_name || "RapSound"}
              </p>
              <p className="truncate text-xs text-screen">{app.workspace?.name || "RapSound Studio"}</p>
            </div>
          </div>
          {groups.map((g) => (
            <div key={g.group} className="mb-4">
              <p className="scre mb-2">{GROUP_LABEL[g.group]}</p>
              <div className="flex flex-col gap-0.5">
                {g.items.map((item) => (
                  <NavButton
                    key={item.key}
                    item={item}
                    collapsed={false}
                    active={isActive(item, route.key)}
                    onClick={() => closeAndGo(item.href)}
                  />
                ))}
              </div>
            </div>
          ))}
          <Btn
            variant="danger"
            block
            onClick={async () => {
              setMenu(false);
              await app.signOut();
            }}
          >
            <LogOut size={15} /> Se déconnecter
          </Btn>
        </div>
      </Modal>

      {/* ------------------------------------------------ panneau catalogue */}
      <Modal open={catalogue} onClose={() => setCatalogue(false)} title="Catalogue" sheet>
        <div className="grid grid-cols-2 gap-2.5 pb-4">
          {[
            { label: "Vidéos", href: "/videos", icon: <Video size={20} /> },
            { label: "Morceaux", href: "/morceaux", icon: <Music size={20} /> },
            { label: "Artistes", href: "/artistes", icon: <Users size={20} /> },
            { label: "Bibliothèque", href: "/bibliotheque", icon: <Library size={20} /> },
          ].map((a) => (
            <button
              key={a.label}
              onClick={() => closeAndGo(a.href)}
              className="flex min-h-[86px] flex-col items-start justify-between rounded-[6px] border border-engrave bg-[#0e1218] p-3.5 text-left transition-colors hover:border-signal/50"
            >
              <span className="text-signal">{a.icon}</span>
              <span className="font-display text-lg font-extrabold text-chalk uppercase italic">{a.label}</span>
            </button>
          ))}
        </div>
      </Modal>

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}

function BottomItem({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex min-h-[56px] flex-col items-center justify-center gap-1 pt-1.5 transition-colors",
        active ? "text-signal" : "text-screen",
      )}
    >
      <span className="relative">
        {icon}
        {active && (
          <motion.span
            layoutId="bottom-marker"
            className="absolute -top-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-signal"
          />
        )}
      </span>
      <span className="text-[10px] font-medium tracking-wide">{label}</span>
    </button>
  );
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("mx-auto w-full max-w-[1440px] px-4 pt-4 sm:px-6 sm:pt-6", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-engrave pb-4">
      <div className="min-w-0">
        {eyebrow && <p className="scre mb-1.5">{eyebrow}</p>}
        <h1 className="display text-[clamp(2rem,7vw,3.4rem)] text-chalk">{title}</h1>
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CloseBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Fermer"
      className="flex h-9 w-9 items-center justify-center rounded-[4px] text-screen hover:bg-plate hover:text-chalk"
    >
      <X size={17} />
    </button>
  );
}


