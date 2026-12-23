import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Plus, Search, NotebookPen, Trash2, Star, Bold, Italic, List, ListOrdered,
  Link2, ImagePlus, Table2, Heading2, Quote, ArrowLeft,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import Placeholder from "@tiptap/extension-placeholder";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { relativeTime } from "../../lib/dates";
import { stripHtml, truncate } from "../../lib/format";
import type { Note } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, IconBtn, LoadingBlock, SaveState, useToast,
} from "../../components/ui";
import { ArtistPicker, ProjectPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

type SaveStateKind = "idle" | "dirty" | "saving" | "saved" | "error";

export function Notes() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const wsId = workspace?.id ?? "";
  const notesQ = useQuery({
    queryKey: ["notes", wsId],
    queryFn: () => db.listNotes(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const artistsQ = useQuery({
    queryKey: ["artists", wsId],
    queryFn: () => db.listArtists(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const projectsQ = useQuery({
    queryKey: ["projects", wsId],
    queryFn: () => db.listProjects(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const notes = notesQ.data ?? [];
  const artists = artistsQ.data ?? [];
  const projects = projectsQ.data ?? [];

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      createNote();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params]);

  const filtered = useMemo(() => {
    return notes.filter((n) => {
      if (!n.archived_at && query && !((n.title ?? "").toLowerCase().includes(query.toLowerCase()) || stripHtml(n.content?.notes ?? "").toLowerCase().includes(query.toLowerCase()))) return false;
      return true;
    });
  }, [notes, query]);

  const createNote = async () => {
    if (!user || !workspace) return;
    const created = await db.insertRow<Note>("notes", {
      owner_id: user.id,
      workspace_id: workspace.id,
      title: "Note sans titre",
      content: { notes: "" },
    });
    qc.invalidateQueries({ queryKey: ["notes"] });
    setOpenId(created.id);
  };

  const openNote = openId ? notes.find((n) => n.id === openId) ?? null : null;

  if (notesQ.isLoading) return <LoadingBlock label="Ouverture du carnet…" />;

  /* ===== Vue édition ===== */
  if (openNote) {
    return (
      <NoteEditor
        note={openNote}
        artists={artists}
        projects={projects}
        onBack={() => {
          setOpenId(null);
          qc.invalidateQueries({ queryKey: ["notes"] });
        }}
        onDeleted={() => {
          setOpenId(null);
          qc.invalidateQueries({ queryKey: ["notes"] });
        }}
      />
    );
  }

  /* ===== Vue liste ===== */
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Carnet <span className="text-accent">· {notes.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Notes et pages longues, sauvegardées automatiquement.</p>
        </div>
        <Btn variant="primary" size="sm" onClick={createNote}>
          <Plus className="w-4 h-4" /> Nouvelle note
        </Btn>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher dans le carnet…"
          className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={notes.length === 0 ? "Carnet vide" : "Aucun résultat"}
          description={notes.length === 0 ? "Écrivez vos premières notes, listes et pages longues." : "Essayez un autre mot-clé."}
          action={notes.length === 0 ? <Btn onClick={createNote}><Plus className="w-4 h-4" /> Nouvelle note</Btn> : undefined}
          icon={<NotebookPen className="w-4 h-4" />}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((n, i) => (
            <motion.button
              key={n.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.3) }}
              onClick={() => setOpenId(n.id)}
              className="text-left rounded-3xl bg-surface border border-line p-5 hover:border-line2 transition-colors min-h-[150px] flex flex-col"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display italic font-extrabold uppercase text-[22px] leading-tight flex-1">{n.title ?? "Sans titre"}</h3>
                {n.is_favorite && <Star className="w-4 h-4 text-energy shrink-0 mt-1" fill="currentColor" />}
              </div>
              <p className="text-sm text-ink2 mt-2 line-clamp-3 flex-1">{truncate(stripHtml(n.content?.notes ?? ""), 160) || "Note vide…"}</p>
              <p className="text-[11px] text-ink3 mt-3">{relativeTime(n.updated_at)}</p>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================= Éditeur de note (sauvegarde auto) ================= */

function NoteEditor({ note, artists, projects, onBack, onDeleted }: {
  note: Note;
  artists: any[];
  projects: any[];
  onBack: () => void;
  onDeleted: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState(note.title ?? "");
  const [saveState, setSaveState] = useState<SaveStateKind>("idle");
  const [artistId, setArtistId] = useState<string | null>(note.content?.artist ?? null);
  const [projectId, setProjectId] = useState<string | null>(note.content?.project ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteRef = useRef(note);
  noteRef.current = note;

  const editor = useEditor(
    {
      extensions: [
        StarterKit,
        Image.configure({ inline: false }),
        Link.configure({ openOnClick: false }),
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        Placeholder.configure({ placeholder: "Écrivez librement…" }),
      ],
      content: note.content?.notes ?? "",
      editorProps: { attributes: { class: "tiptap" } },
      onUpdate: () => scheduleSave(),
    },
    []
  );

  const save = async (nextTitle: string, nextArtist: string | null, nextProject: string | null) => {
    const current = noteRef.current;
    if (!user) return;
    setSaveState("saving");
    try {
      await db.updateRow<Note>("notes", current.id, {
        title: nextTitle || "Sans titre",
        content: {
          notes: editor?.getHTML() ?? "",
          artist: nextArtist,
          project: nextProject,
        },
      }, current.updated_at);
      setSaveState("saved");
    } catch (e: any) {
      setSaveState("error");
      toast.err(e?.message ?? "Échec de la sauvegarde");
    }
  };

  const scheduleSave = () => {
    setSaveState("dirty");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => save(title, artistId, projectId), 1200);
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const toggleFavorite = async () => {
    if (!user) return;
    await db.toggleFavorite(user.id, "notes", note.id);
    toast.ok(note.is_favorite ? "Retiré des favoris" : "Ajouté aux favoris");
  };

  const insertImage = async () => {
    if (!user) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const path = await db.uploadAsset(file, user.id);
        const url = await db.signedUrl(path);
        if (url) editor?.chain().focus().setImage({ src: url }).run();
      } catch (e: any) {
        toast.err(e?.message ?? "Échec de l'insertion");
      }
    };
    input.click();
  };

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center gap-2">
        <IconBtn label="Retour au carnet" onClick={onBack}><ArrowLeft className="w-5 h-5" /></IconBtn>
        <SaveState state={saveState} />
        <span className="flex-1" />
        <IconBtn label={note.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"} onClick={toggleFavorite} className={cn(note.is_favorite && "text-energy")}>
          <Star className="w-5 h-5" fill={note.is_favorite ? "currentColor" : "none"} />
        </IconBtn>
        <IconBtn label="Supprimer" onClick={() => setConfirmDelete(true)} className="hover:text-danger"><Trash2 className="w-5 h-5" /></IconBtn>
      </div>

      <input
        value={title}
        onChange={(e) => { setTitle(e.target.value); scheduleSave(); }}
        placeholder="Titre de la note"
        className="w-full bg-transparent font-display italic font-black uppercase text-4xl sm:text-5xl leading-none outline-none placeholder:text-ink3 border-b border-transparent focus:border-line pb-2"
      />

      <div className="bg-surface border border-line rounded-3xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-0.5 px-2 py-2 border-b border-line bg-surface2">
          <ToolBtn active={editor?.isActive("bold")} onClick={() => editor?.chain().focus().toggleBold().run()} label="Gras"><Bold className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("italic")} onClick={() => editor?.chain().focus().toggleItalic().run()} label="Italique"><Italic className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("heading", { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} label="Titre"><Heading2 className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("bulletList")} onClick={() => editor?.chain().focus().toggleBulletList().run()} label="Liste"><List className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("orderedList")} onClick={() => editor?.chain().focus().toggleOrderedList().run()} label="Liste numérotée"><ListOrdered className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("blockquote")} onClick={() => editor?.chain().focus().toggleBlockquote().run()} label="Citation"><Quote className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("link")} onClick={() => {
            const url = window.prompt("URL du lien :");
            if (url) editor?.chain().focus().setLink({ href: url }).run();
          }} label="Lien"><Link2 className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={false} onClick={insertImage} label="Image"><ImagePlus className="w-4 h-4" /></ToolBtn>
          <ToolBtn active={editor?.isActive("table")} onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} label="Tableau"><Table2 className="w-4 h-4" /></ToolBtn>
        </div>
        <div className="px-5 py-4 min-h-[300px]">
          <EditorContent editor={editor} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wider text-ink2 mb-1.5">Artiste lié</p>
          <ArtistPicker value={artistId} onChange={(v) => { setArtistId(v); scheduleSave(); }} artists={artists} />
        </div>
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wider text-ink2 mb-1.5">Projet lié</p>
          <ProjectPicker value={projectId} onChange={(v) => { setProjectId(v); scheduleSave(); }} projects={projects} />
        </div>
      </div>

      <Confirm
        open={confirmDelete}
        title="Supprimer la note ?"
        message="La note sera déplacée dans la corbeille."
        confirmLabel="Mettre à la corbeille"
        onConfirm={async () => {
          if (!user) return;
          await db.moveToTrash(user.id, "notes", note);
          setConfirmDelete(false);
          toast.ok("Note déplacée dans la corbeille");
          onDeleted();
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function ToolBtn({ active, onClick, label, children }: {
  active?: boolean; onClick: () => void; label: string; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
        active ? "bg-accent/20 text-accent" : "text-ink2 hover:text-ink hover:bg-surface2"
      )}
    >
      {children}
    </button>
  );
}
