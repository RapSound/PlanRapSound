import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Search as SearchIcon, Clapperboard, CheckSquare, Lightbulb, NotebookPen, Music,
  Mic2, MonitorPlay, CalendarDays, Tag as TagIcon, ArrowRight,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { navigate } from "../../lib/router";
import { stripHtml } from "../../lib/format";
import { EmptyState, LoadingBlock } from "../../components/ui";

interface Result {
  kind: string;
  label: string;
  title: string;
  subtitle?: string;
  route: string;
  color: string;
}

const KIND_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; color: string; route: string }> = {
  projects: { label: "Projets", icon: Clapperboard, color: "#19E0D5", route: "/projets" },
  tasks: { label: "Tâches", icon: CheckSquare, color: "#0ea5e9", route: "/taches" },
  ideas: { label: "Idées", icon: Lightbulb, color: "#FF7A1A", route: "/idees" },
  notes: { label: "Notes", icon: NotebookPen, color: "#e879f9", route: "/carnet" },
  songs: { label: "Morceaux", icon: Music, color: "#8b5cf6", route: "/morceaux" },
  artists: { label: "Artistes", icon: Mic2, color: "#10b981", route: "/artistes" },
  resources: { label: "Vidéos & fichiers", icon: MonitorPlay, color: "#FF4D5E", route: "/videos" },
  events: { label: "Événements", icon: CalendarDays, color: "#f59e0b", route: "/calendrier" },
  tags: { label: "Tags", icon: TagIcon, color: "#94A0AD", route: "/parametres" },
};

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function Search() {
  const { user } = useAuth();
  const { workspace, tags } = useWorkspace();
  const [query, setQuery] = useState("");

  const wsId = workspace?.id ?? "";
  const enabled = !!user && !!wsId;

  const projectsQ = useQuery({ queryKey: ["projects", wsId], queryFn: () => db.listProjects(user!.id, wsId), enabled });
  const tasksQ = useQuery({ queryKey: ["tasks", wsId], queryFn: () => db.listTasks(user!.id, wsId), enabled });
  const ideasQ = useQuery({ queryKey: ["ideas", wsId], queryFn: () => db.listIdeas(user!.id, wsId), enabled });
  const notesQ = useQuery({ queryKey: ["notes", wsId], queryFn: () => db.listNotes(user!.id, wsId), enabled });
  const songsQ = useQuery({ queryKey: ["songs", wsId], queryFn: () => db.listSongs(user!.id, wsId), enabled });
  const artistsQ = useQuery({ queryKey: ["artists", wsId], queryFn: () => db.listArtists(user!.id, wsId), enabled });
  const resourcesQ = useQuery({ queryKey: ["resources", wsId], queryFn: () => db.listResources(user!.id, wsId), enabled });
  const eventsQ = useQuery({ queryKey: ["events", wsId], queryFn: () => db.listEvents(user!.id, wsId), enabled });

  const loading = projectsQ.isLoading || tasksQ.isLoading || ideasQ.isLoading || notesQ.isLoading || songsQ.isLoading || artistsQ.isLoading || resourcesQ.isLoading || eventsQ.isLoading;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [] as Result[];
    const out: Result[] = [];
    const match = (...texts: (string | null | undefined)[]) => texts.some((t) => t && t.toLowerCase().includes(q));

    (projectsQ.data ?? []).forEach((p) => {
      if (match(p.title, p.description)) out.push({ kind: "projects", label: "Projet", title: p.title, subtitle: p.status ?? undefined, route: "/projets", color: "#19E0D5" });
    });
    (tasksQ.data ?? []).forEach((t) => {
      if (match(t.title, t.description)) out.push({ kind: "tasks", label: "Tâche", title: t.title, subtitle: t.status === "done" ? "Terminée" : "À faire", route: "/taches", color: "#0ea5e9" });
    });
    (ideasQ.data ?? []).forEach((i) => {
      if (match(i.title, stripHtml(i.content?.notes ?? ""))) out.push({ kind: "ideas", label: "Idée", title: i.title, route: "/idees", color: "#FF7A1A" });
    });
    (notesQ.data ?? []).forEach((n) => {
      if (match(n.title, stripHtml(n.content?.notes ?? ""))) out.push({ kind: "notes", label: "Note", title: n.title ?? "Sans titre", route: "/carnet", color: "#e879f9" });
    });
    (songsQ.data ?? []).forEach((s) => {
      if (match(s.title, s.album, s.notes)) out.push({ kind: "songs", label: "Morceau", title: s.title, subtitle: s.album ?? undefined, route: "/morceaux", color: "#8b5cf6" });
    });
    (artistsQ.data ?? []).forEach((a) => {
      if (match(a.name, a.biography)) out.push({ kind: "artists", label: "Artiste", title: a.name, route: "/artistes", color: "#10b981" });
    });
    (resourcesQ.data ?? []).forEach((r) => {
      if (match(r.title, r.description)) out.push({ kind: "resources", label: r.resource_type === "youtube" ? "Vidéo" : "Fichier", title: r.title, route: r.resource_type === "youtube" ? "/videos" : "/bibliotheque", color: "#FF4D5E" });
    });
    (eventsQ.data ?? []).forEach((e) => {
      if (match(e.title, e.description)) out.push({ kind: "events", label: "Événement", title: e.title, route: "/calendrier", color: "#f59e0b" });
    });
    tags.forEach((t) => {
      if (match(t.name)) out.push({ kind: "tags", label: "Tag", title: t.name, route: "/parametres", color: "#94A0AD" });
    });
    return out;
  }, [query, projectsQ.data, tasksQ.data, ideasQ.data, notesQ.data, songsQ.data, artistsQ.data, resourcesQ.data, eventsQ.data, tags]);

  const grouped = useMemo(() => {
    const map = new Map<string, Result[]>();
    results.forEach((r) => {
      if (!map.has(r.kind)) map.set(r.kind, []);
      map.get(r.kind)!.push(r);
    });
    return [...map.entries()];
  }, [results]);

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">Recherche</h1>
        <p className="text-sm text-ink2 mt-1.5">Titres, contenus, descriptions et tags — dans tous les modules.</p>
      </div>

      <div className="relative">
        <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un projet, une tâche, un morceau…"
          autoFocus
          className="w-full bg-surface border border-line rounded-2xl pl-12 pr-4 py-4 text-base placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[56px]"
        />
      </div>

      {loading ? (
        <LoadingBlock label="Indexation en cours…" />
      ) : query.trim().length < 2 ? (
        <EmptyState
          title="Que recherchez-vous ?"
          description="Tapez au moins 2 caractères pour fouiller tout le studio."
          icon={<SearchIcon className="w-4 h-4" />}
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="Aucun résultat"
          description={`Rien ne correspond à « ${query} ». Vérifiez l'orthographe ou élargissez.`}
          icon={<SearchIcon className="w-4 h-4" />}
        />
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-ink2">{results.length} résultat(s) pour « <span className="text-ink font-semibold">{query}</span> »</p>
          {grouped.map(([kind, items]) => {
            const meta = KIND_META[kind];
            const Icon = meta.icon;
            return (
              <section key={kind}>
                <h2 className="flex items-center gap-2 font-display italic font-extrabold uppercase text-lg mb-2.5">
                  <Icon className="w-4 h-4" style={{ color: meta.color }} /> {meta.label}
                  <span className="text-sm text-ink3 font-sans font-semibold">· {items.length}</span>
                </h2>
                <div className="rounded-2xl bg-surface border border-line overflow-hidden">
                  {items.slice(0, 8).map((r, i) => (
                    <motion.button
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                      onClick={() => navigate(r.route)}
                      className="w-full flex items-center gap-3 px-4 py-3 border-b border-line last:border-0 hover:bg-surface2 transition-colors text-left min-h-[52px]"
                    >
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: r.color }} />
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-sm font-semibold"><Highlight text={r.title} query={query} /></span>
                        {r.subtitle && <span className="block text-xs text-ink3 mt-0.5">{r.subtitle}</span>}
                      </span>
                      <ArrowRight className="w-4 h-4 text-ink3 shrink-0" />
                    </motion.button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
