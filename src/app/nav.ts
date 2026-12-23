import {
  CalendarDays,
  Clapperboard,
  LayoutDashboard,
  Library,
  Lightbulb,
  ListChecks,
  Music,
  PenLine,
  Search,
  Settings,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  key: string;
  moduleKey: string;
  label: string;
  href: string;
  icon: LucideIcon;
  group: string;
}

export const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", moduleKey: "dashboard", label: "Tableau de bord", href: "/", icon: LayoutDashboard, group: "Piloter" },
  { key: "calendrier", moduleKey: "calendar", label: "Calendrier", href: "/calendrier", icon: CalendarDays, group: "Piloter" },
  { key: "projets", moduleKey: "projects", label: "Projets", href: "/projets", icon: Clapperboard, group: "Créer" },
  { key: "idees", moduleKey: "ideas", label: "Idées", href: "/idees", icon: Lightbulb, group: "Créer" },
  { key: "taches", moduleKey: "tasks", label: "Tâches", href: "/taches", icon: ListChecks, group: "Créer" },
  { key: "carnet", moduleKey: "notes", label: "Carnet", href: "/carnet", icon: PenLine, group: "Créer" },
  { key: "videos", moduleKey: "videos", label: "Vidéos", href: "/videos", icon: Clapperboard, group: "Catalogue" },
  { key: "morceaux", moduleKey: "songs", label: "Morceaux", href: "/morceaux", icon: Music, group: "Catalogue" },
  { key: "artistes", moduleKey: "artists", label: "Artistes", href: "/artistes", icon: Users, group: "Catalogue" },
  { key: "bibliotheque", moduleKey: "library", label: "Bibliothèque", href: "/bibliotheque", icon: Library, group: "Catalogue" },
  { key: "recherche", moduleKey: "search", label: "Recherche", href: "/recherche", icon: Search, group: "" },
  { key: "corbeille", moduleKey: "trash", label: "Corbeille", href: "/corbeille", icon: Trash2, group: "" },
  { key: "parametres", moduleKey: "settings", label: "Paramètres", href: "/parametres", icon: Settings, group: "" },
];

export const GROUP_ORDER = ["Piloter", "Créer", "Catalogue", ""];

export const GROUP_LABEL: Record<string, string> = {
  Piloter: "Piloter",
  Créer: "Créer",
  Catalogue: "Catalogue",
  "": "Système",
};

export const MODULE_KEYS = NAV_ITEMS.map((i) => i.moduleKey);

const ICONS: Record<string, LucideIcon> = Object.fromEntries(
  NAV_ITEMS.map((i) => [i.moduleKey, i.icon]),
);

export function iconFor(key?: string | null): LucideIcon {
  return (key && ICONS[key]) || LayoutDashboard;
}

/** Applique l'ordre, la visibilité et les libellés de `navigation_items`. */
export function mergeNav(rows: { module_key?: string; label?: string; icon?: string; position?: number; is_visible?: boolean }[]): NavItem[] {
  const byKey = new Map(rows.filter((r) => r.module_key).map((r) => [r.module_key!, r]));
  return NAV_ITEMS.map((item) => {
    const custom = byKey.get(item.moduleKey);
    if (!custom) return item;
    return {
      ...item,
      label: custom.label || item.label,
      position: custom.position ?? 0,
      is_visible: custom.is_visible !== false,
      icon: custom.icon ? (iconFor(custom.icon) as LucideIcon) : item.icon,
    } as NavItem & { position: number; is_visible: boolean };
  })
    .sort((a, b) => ((a as any).position ?? 99) - ((b as any).position ?? 99))
    .filter((i) => (i as any).is_visible !== false);
}

export function visibleGroups(items: NavItem[]): { group: string; items: NavItem[] }[] {
  const out: { group: string; items: NavItem[] }[] = [];
  for (const g of GROUP_ORDER) {
    const list = items.filter((i) => i.group === g);
    if (list.length) out.push({ group: g, items: list });
  }
  return out;
}

export function isActive(item: NavItem, key: string): boolean {
  if (item.key === key) return true;
  if (item.key === "projets" && key === "projet") return true;
  if (item.key === "carnet" && key === "note") return true;
  if (item.key === "artistes" && key === "artiste") return true;
  return false;
}
