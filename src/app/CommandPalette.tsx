import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CornerDownLeft, Search as SearchIcon } from "lucide-react";
import { Modal, cx, useToast } from "../components/ui";
import { navigate } from "./router";
import { NAV_ITEMS, type NavItem } from "./nav";
import { globalSearch } from "../services/domain";
import { useApp } from "./providers";

const ACTIONS: { label: string; hint: string; run: () => void }[] = [
  { label: "Nouveau projet", hint: "Créer", run: () => navigate("/projets?nouveau=1") },
  { label: "Nouvelle idée", hint: "Créer", run: () => navigate("/idees?nouveau=1") },
  { label: "Nouvelle tâche", hint: "Créer", run: () => navigate("/taches?nouveau=1") },
  { label: "Ajouter une vidéo YouTube", hint: "Créer", run: () => navigate("/videos?nouveau=1") },
  { label: "Nouveau morceau", hint: "Créer", run: () => navigate("/morceaux?nouveau=1") },
  { label: "Nouvel artiste", hint: "Créer", run: () => navigate("/artistes?nouveau=1") },
  { label: "Nouvelle note", hint: "Créer", run: () => navigate("/carnet?nouveau=1") },
  { label: "Nouvel événement", hint: "Créer", run: () => navigate("/calendrier?nouveau=1") },
  { label: "Importer un export", hint: "Paramètres", run: () => navigate("/parametres?tab=import") },
];

interface Entry {
  id: string;
  title: string;
  sub?: string;
  group: string;
  run: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(0);
  const app = useApp();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (open) {
      setQ("");
      setHits([]);
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const n = ++seq.current;
    if (!q.trim()) {
      setHits([]);
      setBusy(false);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      const navHits: Entry[] = NAV_ITEMS.filter((i) =>
        i.label.toLowerCase().includes(q.trim().toLowerCase()),
      ).map((i) => ({
        id: `nav-${i.key}`,
        title: i.label,
        group: "Aller à",
        run: () => navigate(i.href),
      }));
      const actionHits: Entry[] = ACTIONS.filter((a) =>
        a.label.toLowerCase().includes(q.trim().toLowerCase()),
      ).map((a) => ({ id: `act-${a.label}`, title: a.label, group: "Action", run: a.run }));
      let dataHits: Entry[] = [];
      if (q.trim().length >= 2 && app.uid) {
        try {
          const res = await globalSearch(app.ctx, q.trim());
          dataHits = res.slice(0, 8).map((h) => ({
            id: `${h.entity}-${h.id}`,
            title: h.title,
            sub: h.sub,
            group: "Données",
            run: () => navigate(hrefFor(h.entity, h.id)),
          }));
        } catch {
          toast({ title: "Recherche impossible", msg: "Réseau indisponible.", tone: "error" });
        }
      }
      if (n !== seq.current) return;
      setHits([...navHits, ...actionHits, ...dataHits]);
      setSel(0);
      setBusy(false);
    }, 260);
    return () => clearTimeout(t);
  }, [q, open, app, toast]);

  const entries = hits;
  const move = (d: number) => setSel((s) => (entries.length ? (s + d + entries.length) % entries.length : 0));
  const run = (e: Entry) => {
    onClose();
    e.run();
  };

  return (
    <Modal open={open} onClose={onClose} title="Palette de commandes" subtitle="Ctrl / Cmd + K">
      <div className="flex items-center gap-2 border-b border-engrave pb-3">
        <SearchIcon size={16} className="shrink-0 text-signal" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            } else if (e.key === "Enter" && entries[sel]) {
              e.preventDefault();
              run(entries[sel]);
            }
          }}
          placeholder="Chercher une page, une action, un projet…"
          className="w-full bg-transparent text-base text-chalk outline-none placeholder:text-[#5c6673]"
        />
        {busy && <span className="scre text-signal">…</span>}
      </div>
      <ul className="mt-2 max-h-[52vh] overflow-y-auto">
        {entries.map((e, i) => (
          <li key={e.id}>
            <button
              onMouseEnter={() => setSel(i)}
              onClick={() => run(e)}
              className={cx(
                "flex min-h-[46px] w-full items-center gap-3 rounded-[4px] px-2 text-left transition-colors",
                i === sel ? "bg-signal/12 text-chalk" : "text-screen hover:text-chalk",
              )}
            >
              <span className="scre w-20 shrink-0 truncate">{e.group}</span>
              <span className="flex-1 truncate text-sm">{e.title}</span>
              {e.sub && <span className="hidden truncate text-xs text-screen sm:block">{e.sub}</span>}
              {i === sel && <CornerDownLeft size={14} className="shrink-0 text-signal" />}
            </button>
          </li>
        ))}
        {!entries.length && !busy && (
          <li className="py-8 text-center text-sm text-screen">
            {q ? "Aucun résultat." : "Tape pour chercher dans tous les modules."}
          </li>
        )}
      </ul>
      <AnimatePresence>
        {busy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-2 h-0.5 overflow-hidden rounded bg-engrave"
          >
            <motion.div
              className="h-full w-1/3 bg-signal"
              animate={{ x: ["-100%", "300%"] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-3 flex items-center gap-2 text-xs text-screen">
        <ArrowRight size={12} className="text-signal" /> Entrée pour ouvrir, Échap pour fermer
      </p>
    </Modal>
  );
}

export function hrefFor(entity: string, id: string): string {
  switch (entity) {
    case "projects":
      return `/projets/${id}`;
    case "tasks":
      return "/taches";
    case "ideas":
      return "/idees";
    case "notes":
      return `/carnet/${id}`;
    case "events":
      return "/calendrier";
    case "resources":
      return "/videos";
    case "songs":
      return "/morceaux";
    case "artists":
      return `/artistes/${id}`;
    default:
      return "/";
  }
}

export function useShortcut(handler: () => void, keys = "k") {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === keys) {
        e.preventDefault();
        ref.current();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [keys]);
}

export const NAV_ENTRIES: NavItem[] = NAV_ITEMS;
