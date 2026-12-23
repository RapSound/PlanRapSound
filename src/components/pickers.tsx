import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Folder, Plus, Tag as TagIcon, X } from "lucide-react";
import { useWorkspace } from "../hooks/useWorkspace";
import { Avatar, Pill } from "./ui";
import { cn } from "../utils/cn";

/* Sélecteurs réutilisables : tags, dossiers, artistes, projets. */

export function TagPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const { tags } = useWorkspace();
  const [open, setOpen] = useState(false);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((t) => t !== id) : [...selected, id]);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full bg-surface2 border border-line rounded-xl px-3.5 py-3 text-[15px] flex items-center gap-2 min-h-[48px] text-left"
      >
        <TagIcon className="w-4 h-4 text-ink2 shrink-0" />
        <span className="flex-1 flex flex-wrap gap-1.5">
          {selected.length === 0 && <span className="text-ink3">Aucun tag</span>}
          {selected.map((id) => {
            const tag = tags.find((t) => t.id === id);
            return tag ? <Pill key={id} color={tag.color ?? "#94A0AD"}>{tag.name}</Pill> : null;
          })}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-ink2 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="absolute z-20 mt-1.5 w-full max-h-64 overflow-y-auto bg-surface2 border border-line rounded-xl shadow-2xl py-1"
            >
              {tags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggle(tag.id)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px]"
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: tag.color ?? "#94A0AD" }} />
                  <span className="flex-1 text-left">{tag.name}</span>
                  {selected.includes(tag.id) && <Check className="w-4 h-4 text-accent" />}
                </button>
              ))}
              {tags.length === 0 && <p className="px-3.5 py-3 text-sm text-ink3">Créez des tags dans Paramètres.</p>}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FolderPicker({ value, onChange, moduleKey }: { value: string | null; onChange: (id: string | null) => void; moduleKey?: string }) {
  const { folders } = useWorkspace();
  const [open, setOpen] = useState(false);
  const list = folders.filter((f) => !moduleKey || !f.module_key || f.module_key === moduleKey);
  const selected = folders.find((f) => f.id === value);

  const label = (f: (typeof folders)[number]): string => {
    const parts: string[] = [f.name];
    let parent = folders.find((x) => x.id === f.parent_id);
    while (parent) {
      parts.unshift(parent.name);
      parent = folders.find((x) => x.id === parent!.parent_id);
    }
    return parts.join(" / ");
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full bg-surface2 border border-line rounded-xl px-3.5 py-3 text-[15px] flex items-center gap-2 min-h-[48px]"
      >
        <Folder className="w-4 h-4 text-ink2 shrink-0" />
        <span className={cn("flex-1 text-left truncate", !selected && "text-ink3")}>{selected ? label(selected) : "Aucun dossier"}</span>
        <ChevronDown className={cn("w-4 h-4 text-ink2 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="absolute z-20 mt-1.5 w-full max-h-64 overflow-y-auto bg-surface2 border border-line rounded-xl shadow-2xl py-1"
            >
              <button
                type="button"
                onClick={() => { onChange(null); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px] text-ink2"
              >
                <X className="w-4 h-4" /> Sans dossier
              </button>
              {list.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { onChange(f.id); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px]"
                >
                  <Folder className="w-4 h-4 text-ink2 shrink-0" />
                  <span className="flex-1 text-left truncate">{label(f)}</span>
                  {value === f.id && <Check className="w-4 h-4 text-accent" />}
                </button>
              ))}
              {list.length === 0 && <p className="px-3.5 py-3 text-sm text-ink3">Aucun dossier. Créez-en dans la Bibliothèque.</p>}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ArtistPicker({ value, onChange, artists }: { value: string | null; onChange: (id: string | null) => void; artists: any[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = artists.find((a) => a.id === value);
  const filtered = artists.filter((a) => a.name.toLowerCase().includes(query.toLowerCase())).slice(0, 30);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full bg-surface2 border border-line rounded-xl px-3.5 py-3 text-[15px] flex items-center gap-2 min-h-[48px]"
      >
        {selected ? <Avatar name={selected.name} size={26} /> : <span className="w-[26px] h-[26px] rounded-full bg-surface3 flex items-center justify-center text-ink3 text-xs">?</span>}
        <span className={cn("flex-1 text-left truncate", !selected && "text-ink3")}>{selected ? selected.name : "Aucun artiste"}</span>
        <ChevronDown className={cn("w-4 h-4 text-ink2 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="absolute z-20 mt-1.5 w-full bg-surface2 border border-line rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="p-2 border-b border-line">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un artiste…"
                  className="w-full bg-surface border border-line rounded-lg px-3 py-2.5 text-sm outline-none focus:border-accent/60"
                  autoFocus
                />
              </div>
              <div className="max-h-64 overflow-y-auto py-1">
                <button
                  type="button"
                  onClick={() => { onChange(null); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px] text-ink2"
                >
                  <X className="w-4 h-4" /> Sans artiste
                </button>
                {filtered.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => { onChange(a.id); setOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px]"
                  >
                    <Avatar name={a.name} size={26} />
                    <span className="flex-1 text-left truncate">{a.name}</span>
                    {value === a.id && <Check className="w-4 h-4 text-accent" />}
                  </button>
                ))}
                {filtered.length === 0 && <p className="px-3.5 py-3 text-sm text-ink3">Aucun artiste trouvé.</p>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ProjectPicker({ value, onChange, projects }: { value: string | null; onChange: (id: string | null) => void; projects: any[] }) {
  const [open, setOpen] = useState(false);
  const selected = projects.find((p) => p.id === value);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full bg-surface2 border border-line rounded-xl px-3.5 py-3 text-[15px] flex items-center gap-2 min-h-[48px]"
      >
        <span className={cn("flex-1 text-left truncate", !selected && "text-ink3")}>{selected ? selected.title : "Aucun projet"}</span>
        <ChevronDown className={cn("w-4 h-4 text-ink2 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="absolute z-20 mt-1.5 w-full max-h-64 overflow-y-auto bg-surface2 border border-line rounded-xl shadow-2xl py-1"
            >
              <button
                type="button"
                onClick={() => { onChange(null); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px] text-ink2"
              >
                <X className="w-4 h-4" /> Sans projet
              </button>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { onChange(p.id); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm hover:bg-surface3 min-h-[44px]"
                >
                  <span className="flex-1 text-left truncate">{p.title}</span>
                  {value === p.id && <Check className="w-4 h-4 text-accent" />}
                </button>
              ))}
              {projects.length === 0 && <p className="px-3.5 py-3 text-sm text-ink3">Aucun projet.</p>}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function NewTagInline({ onCreated }: { onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="flex gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nouveau tag…"
        className="flex-1 bg-surface2 border border-line rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-accent/60 min-h-[44px]"
      />
      <button
        type="button"
        disabled={!name.trim()}
        onClick={async () => {
          const { user } = (await import("../hooks/useAuth")).useAuth as any;
          void user;
        }}
        className="hidden"
      />
      <CreateTagButton name={name} onCreated={(id) => { onCreated(id); setName(""); }} />
    </div>
  );
}

function CreateTagButton({ name, onCreated }: { name: string; onCreated: (id: string) => void }) {
  const { tags, refresh } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = tags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      onCreated(existing.id);
      return;
    }
    setBusy(true);
    try {
      const { supabase } = await import("../lib/supabaseClient");
      const { data: { user } } = await supabase.auth.getUser();
      const { data: ws } = await supabase.from("workspaces").select("id").eq("owner_id", user!.id).limit(1).single();
      if (!ws) throw new Error("Espace introuvable");
      const { data, error } = await supabase.from("tags").insert({ owner_id: user!.id, workspace_id: ws.id, name: trimmed }).select().single();
      if (error) throw error;
      refresh();
      onCreated(data.id);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      disabled={!name.trim() || busy}
      onClick={create}
      className="inline-flex items-center gap-1.5 bg-surface2 border border-line rounded-xl px-3.5 text-sm font-semibold hover:border-accent/50 disabled:opacity-40 min-h-[44px]"
    >
      <Plus className="w-4 h-4" /> Tag
    </button>
  );
}
