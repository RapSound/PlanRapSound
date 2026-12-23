import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus, Search, Lightbulb, Trash2, Pencil, Star, ArrowRight, Check,
  Bold, Italic, List, ListOrdered, Link2, ImagePlus, Table2, Heading2, Quote,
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
import { stripHtml } from "../../lib/format";
import { IDEA_TYPES, type Idea } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, Pill, Select, Sheet,
  TextInput, useToast,
} from "../../components/ui";
import { ArtistPicker, ProjectPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

export function Ideas() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [quickTitle, setQuickTitle] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Idea | null>(null);
  const [converting, setConverting] = useState<Idea | null>(null);

  const wsId = workspace?.id ?? "";
  const ideasQ = useQuery({
    queryKey: ["ideas", wsId],
    queryFn: () => db.listIdeas(user!.id, wsId),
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

  const ideas = ideasQ.data ?? [];
  const artists = artistsQ.data ?? [];
  const projects = projectsQ.data ?? [];

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      setEditing(null);
      setFormOpen(true);
    }
  }, [route.params]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["ideas"] });

  const filtered = useMemo(() => {
    return ideas.filter((i) => {
      if (i.archived_at) return false;
      if (typeFilter !== "all" && i.idea_type !== typeFilter) return false;
      if (query && !i.title.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [ideas, query, typeFilter]);

  const quickCapture = async () => {
    if (!quickTitle.trim() || !user || !workspace) return;
    await db.insertRow<Idea>("ideas", {
      owner_id: user.id,
      workspace_id: workspace.id,
      title: quickTitle.trim(),
      idea_type: "libre",
      content: { notes: "" },
    });
    setQuickTitle("");
    toast.ok("Idée capturée");
    invalidate();
  };

  const handleSave = async (data: Partial<Idea>) => {
    if (!user || !workspace) throw new Error("Espace non prêt");
    if (editing) {
      const updated = await db.updateRow<Idea>("ideas", editing.id, data, editing.updated_at);
      await db.logActivity(user.id, "update", `Idée « ${updated.title} » modifiée`, "ideas", updated.id);
      toast.ok("Idée mise à jour");
    } else {
      const created = await db.insertRow<Idea>("ideas", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: data.title!,
        idea_type: data.idea_type ?? "libre",
        content: data.content ?? { notes: "" },
      });
      await db.logActivity(user.id, "create", `Idée « ${created.title} » capturée`, "ideas", created.id);
      toast.ok("Idée créée");
    }
    invalidate();
  };

  const handleDelete = async (i: Idea) => {
    if (!user) return;
    await db.moveToTrash(user.id, "ideas", i);
    toast.ok("Idée déplacée dans la corbeille");
    invalidate();
  };

  const toggleFavorite = async (i: Idea) => {
    if (!user) return;
    await db.toggleFavorite(user.id, "ideas", i.id);
    qc.invalidateQueries({ queryKey: ["favorites"] });
  };

  const convertToProject = async (idea: Idea) => {
    if (!user || !workspace) return;
    const created = await db.insertRow("projects", {
      owner_id: user.id,
      workspace_id: workspace.id,
      title: idea.title,
      description: stripHtml(idea.content?.notes ?? ""),
      status: "Idée",
      priority: "normal",
      progress: 0,
      metadata: { artist: idea.content?.artist ?? null, fromIdea: idea.id },
    });
    await db.updateRow<Idea>("ideas", idea.id, { converted_project_id: created.id }, idea.updated_at);
    await db.logActivity(user.id, "convert", `Idée « ${idea.title} » transformée en projet`, "ideas", idea.id);
    toast.ok("Projet créé — l'idée est conservée");
    invalidate();
    qc.invalidateQueries({ queryKey: ["projects"] });
    setConverting(null);
  };

  if (ideasQ.isLoading) return <LoadingBlock label="Ouverture du laboratoire…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Idées <span className="text-accent">· {filtered.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Le laboratoire : capturez, affinez, transformez en projet.</p>
        </div>
        <Btn variant="primary" size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="w-4 h-4" /> Nouvelle idée
        </Btn>
      </div>

      {/* Capture en 1 geste */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Lightbulb className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-energy" />
          <input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && quickCapture()}
            placeholder="Une idée fulgurante ? Capturez-la ici…"
            className="w-full bg-surface border border-energy/30 rounded-2xl pl-10 pr-3.5 py-3.5 text-[15px] placeholder:text-ink3 focus:border-energy/70 outline-none min-h-[52px]"
          />
        </div>
        <Btn variant="energy" onClick={quickCapture} disabled={!quickTitle.trim()}>
          <Plus className="w-5 h-5" />
        </Btn>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une idée…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <FilterPill active={typeFilter === "all"} onClick={() => setTypeFilter("all")} label="Toutes" />
          {IDEA_TYPES.map((t) => (
            <FilterPill key={t.key} active={typeFilter === t.key} onClick={() => setTypeFilter(t.key)} label={t.label} color={t.color} />
          ))}
        </div>
      </div>

      {/* Mur de cartes */}
      {filtered.length === 0 ? (
        <EmptyState
          title={ideas.length === 0 ? "Aucune idée" : "Aucun résultat"}
          description={ideas.length === 0 ? "Capturez votre prochaine vidéo en un geste ci-dessus." : "Essayez un autre filtre."}
          icon={<Lightbulb className="w-4 h-4" />}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((idea, i) => {
            const type = IDEA_TYPES.find((t) => t.key === idea.idea_type) ?? IDEA_TYPES[IDEA_TYPES.length - 1];
            const converted = !!idea.converted_project_id;
            return (
              <motion.article
                key={idea.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.3), duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="group relative rounded-3xl bg-surface border border-line overflow-hidden hover:border-line2 transition-colors flex flex-col"
              >
                <div className="h-1.5" style={{ background: type.color }} />
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Pill color={type.color}>{type.label}</Pill>
                    <div className="flex gap-0.5">
                      <IconBtn label={idea.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"} onClick={() => toggleFavorite(idea)} className={cn("w-9 h-9", idea.is_favorite && "text-energy")}>
                        <Star className="w-4 h-4" fill={idea.is_favorite ? "currentColor" : "none"} />
                      </IconBtn>
                      <IconBtn label="Modifier" onClick={() => { setEditing(idea); setFormOpen(true); }} className="w-9 h-9"><Pencil className="w-4 h-4" /></IconBtn>
                      <DeleteIdeaButton idea={idea} onDelete={handleDelete} />
                    </div>
                  </div>
                  <h3 className="font-display italic font-extrabold uppercase text-[24px] leading-tight">{idea.title}</h3>
                  {idea.content?.notes && (
                    <p className="text-sm text-ink2 mt-2 line-clamp-3 flex-1">{stripHtml(idea.content.notes)}</p>
                  )}
                  <div className="flex items-center gap-2 mt-4">
                    <span className="text-[11px] text-ink3">{relativeTime(idea.updated_at)}</span>
                    {converted && <Pill color="#2ee6a8"><Check className="w-3 h-3" /> Convertie</Pill>}
                    <span className="flex-1" />
                    <Btn variant="energy" size="sm" onClick={() => setConverting(idea)}>
                      Transformer <ArrowRight className="w-3.5 h-3.5" />
                    </Btn>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <IdeaForm
        open={formOpen}
        idea={editing}
        artists={artists}
        projects={projects}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      {/* ===== Conversion animée ===== */}
      <AnimatePresence>
        {converting && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setConverting(null)} />
            <motion.div
              initial={{ scale: 0.9, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              transition={{ type: "spring", stiffness: 280, damping: 26 }}
              className="relative w-full max-w-md bg-surface border border-line rounded-3xl p-6 shadow-2xl text-center"
            >
              <motion.div
                initial={{ rotate: -8, scale: 0.8 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                className="w-16 h-16 mx-auto rounded-2xl bg-energy/15 text-energy flex items-center justify-center mb-4"
              >
                <Lightbulb className="w-8 h-8" />
              </motion.div>
              <h3 className="font-display italic font-extrabold uppercase text-2xl mb-2">Transformer en projet ?</h3>
              <p className="text-sm text-ink2 mb-6">
                « {converting.title} » deviendra un projet. L'idée elle-même est conservée dans le laboratoire.
              </p>
              <div className="flex gap-3">
                <Btn variant="subtle" className="flex-1" onClick={() => setConverting(null)}>Annuler</Btn>
                <Btn variant="energy" className="flex-1" onClick={() => convertToProject(converting)}>Créer le projet</Btn>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FilterPill({ active, onClick, label, color }: { active: boolean; onClick: () => void; label: string; color?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3.5 py-2 rounded-full text-[13px] font-semibold border whitespace-nowrap min-h-[40px] transition-colors",
        active ? "bg-accent text-night border-accent" : "bg-surface border-line text-ink2 hover:text-ink"
      )}
      style={active && color ? { background: color, borderColor: color } : undefined}
    >
      {label}
    </button>
  );
}

function DeleteIdeaButton({ idea, onDelete }: { idea: Idea; onDelete: (i: Idea) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconBtn label="Supprimer" onClick={() => setOpen(true)} className="w-9 h-9 hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>
      <Confirm
        open={open}
        title="Supprimer l'idée ?"
        message={`« ${idea.title} » sera déplacée dans la corbeille.`}
        confirmLabel="Mettre à la corbeille"
        onConfirm={async () => { await onDelete(idea); setOpen(false); }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

/* ================= Formulaire idée (éditeur riche) ================= */

function IdeaForm({ open, idea, artists, projects, onClose, onSave }: {
  open: boolean;
  idea: Idea | null;
  artists: any[];
  projects: any[];
  onClose: () => void;
  onSave: (data: Partial<Idea>) => Promise<void>;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [ideaType, setIdeaType] = useState("libre");
  const [artistId, setArtistId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
        Placeholder.configure({ placeholder: "Développez votre idée : concept, structure, extraits, liens…" }),
      ],
      editorProps: {
        attributes: { class: "tiptap" },
      },
    },
    []
  );

  useEffect(() => {
    if (!open) return;
    if (idea) {
      setTitle(idea.title);
      setIdeaType(idea.idea_type ?? "libre");
      setArtistId(idea.content?.artist ?? null);
      setProjectId(idea.content?.project ?? null);
      editor?.commands.setContent(idea.content?.notes ?? "");
    } else {
      setTitle("");
      setIdeaType("libre");
      setArtistId(null);
      setProjectId(null);
      editor?.commands.setContent("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, idea]);

  const submit = async () => {
    if (!title.trim()) {
      toast.err("Le titre est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        idea_type: ideaType,
        content: {
          notes: editor?.getHTML() ?? "",
          artist: artistId,
          project: projectId,
        },
      });
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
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
    <Sheet open={open} onClose={onClose} title={idea ? "Modifier l'idée" : "Nouvelle idée"} wide>
      <Field label="Titre">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Blind Test : les feats de Ninho" autoFocus />
      </Field>
      <Field label="Type">
        <Select value={ideaType} onChange={setIdeaType} options={IDEA_TYPES.map((t) => ({ value: t.key, label: t.label, color: t.color }))} />
      </Field>

      <Field label="Contenu">
        <div className="bg-surface2 border border-line rounded-2xl overflow-hidden">
          {/* Barre d'outils */}
          <div className="flex flex-wrap items-center gap-0.5 px-2 py-2 border-b border-line bg-surface">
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
          <div className="px-4 py-3">
            <EditorContent editor={editor} />
          </div>
        </div>
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Artiste lié">
          <ArtistPicker value={artistId} onChange={setArtistId} artists={artists} />
        </Field>
        <Field label="Projet lié">
          <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
        </Field>
      </div>

      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : idea ? "Enregistrer" : "Créer l'idée"}</Btn>
      </div>
    </Sheet>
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
