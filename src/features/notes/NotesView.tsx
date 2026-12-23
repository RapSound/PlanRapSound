import { Loader2, NotebookPen, Plus, Search, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  ModuleHeader,
} from "../../components/ui";
import { frShort, frTime, relative } from "../../lib/format";
import type { Note } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";

export function NotesView() {
  const { state, save, saveMessage } = useWorkspace();
  const location = useLocation() as { state?: { quick?: string } };
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(state.notes[0]?.id ?? null);
  const [draft, setDraft] = useState<{ title: string; notes: string } | null>(null);
  const [editorState, setEditorState] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");

  const notes = useMemo(
    () => state.notes.filter((n) => !workspaceStore.isTrashed("notes", n.id)),
    [state.notes, state.trash],
  );

  const selected = notes.find((n) => n.id === selectedId) ?? null;

  useEffect(() => {
    if (location.state?.quick === "note") {
      createNote();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  useEffect(() => {
    if (!selected) {
      setDraft(null);
      setEditorState("idle");
      return;
    }
    setDraft({ title: selected.title ?? "", notes: selected.content?.notes ?? "" });
    setEditorState("idle");
  }, [selectedId, selected?.updated_at]);

  // Autosave : 900 ms après la dernière frappe, puis écriture réelle.
  useEffect(() => {
    if (!selected || !draft) return;
    const unchanged =
      draft.title === (selected.title ?? "") && draft.notes === (selected.content?.notes ?? "");
    if (unchanged) {
      setEditorState("idle");
      return;
    }
    setEditorState("dirty");
    const timer = setTimeout(() => {
      setEditorState("saving");
      const res = workspaceStore.update<Note>(
        "notes",
        selected.id,
        {
          title: draft.title || null,
          content: { ...selected.content, notes: draft.notes },
        },
        selected.updated_at,
      );
      if (res.ok) {
        setEditorState("saved");
        setTimeout(() => setEditorState((s) => (s === "saved" ? "idle" : s)), 2500);
      } else {
        setEditorState("error");
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [draft, selected]);

  const filtered = notes.filter(
    (n) =>
      (n.title ?? "").toLowerCase().includes(query.toLowerCase()) ||
      (n.content?.notes ?? "").toLowerCase().includes(query.toLowerCase()),
  );

  function createNote() {
    const row = workspaceStore.insert<Note>("notes", {
      title: "Nouvelle note",
      content: { notes: "", artist: null, project: null },
      is_favorite: false,
      archived_at: null,
    });
    setSelectedId(row.id);
  }

  const statusChip = () => {
    switch (editorState) {
      case "dirty":
        return <span className="text-[12px] text-amber">Modifié</span>;
      case "saving":
        return (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-ink2">
            <Loader2 size={12} className="animate-spin" /> Envoi
          </span>
        );
      case "saved":
        return <span className="text-[12px] text-teal">Enregistré</span>;
      case "error":
        return <span className="text-[12px] text-[#b00020] dark:text-[#ff9db1]">Échec — non enregistré</span>;
      default:
        return (
          <span className="text-[12px] text-ink3">
            {selected ? `Modifié ${relative(selected.updated_at)}` : "Aucune note"}
          </span>
        );
    }
  };

  return (
    <div>
      <ModuleHeader
        eyebrow={`${notes.length} notes`}
        title="Carnet"
        subtitle="Éditeur riche avec enregistrement automatique : le statut affiché reflète la réponse réelle."
        actions={
          <Button variant="primary" onClick={createNote}>
            <Plus size={16} /> Nouvelle note
          </Button>
        }
      />

      <div className="grid gap-0 lg:grid-cols-[320px_1fr]">
        {/* Colonne liste */}
        <div className="border-b border-line lg:border-b-0 lg:border-r">
          <div className="p-3">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher…"
                className="h-10 pl-9"
                aria-label="Rechercher une note"
              />
            </div>
          </div>
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-ink3">Aucune note trouvée.</div>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto border-t border-line lg:max-h-[calc(100dvh-260px)]">
              {filtered.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => setSelectedId(n.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      selectedId === n.id ? "bg-[rgba(255,0,51,0.06)]" : "hover:bg-surface2"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
                        {n.title ?? "Note sans titre"}
                      </span>
                      {n.is_favorite && <Star size={13} className="shrink-0 fill-[#D97706] text-[#D97706]" />}
                    </div>
                    <span className="mt-0.5 block truncate text-[12.5px] text-ink2">
                      {n.content?.notes || "Note vide"}
                    </span>
                    <span className="mt-1 block text-[11.5px] text-ink3">{frShort(n.updated_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Éditeur */}
        <div className="min-w-0">
          {!selected || !draft ? (
            <EmptyState
              title="Aucune note ouverte"
              description="Sélectionne une note dans la liste ou crée une nouvelle page de carnet."
              icon={<NotebookPen size={44} strokeWidth={1.2} />}
              action={
                <Button variant="primary" onClick={createNote}>
                  <Plus size={15} /> Nouvelle note
                </Button>
              }
            />
          ) : (
            <div className="flex h-full flex-col">
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 sm:px-6">
                {statusChip()}
                <span className="text-[12px] text-ink3">
                  {save === "saved" ? saveMessage : save === "error" ? saveMessage : ""}
                </span>
                <div className="ml-auto flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      workspaceStore.update<Note>("notes", selected.id, {
                        is_favorite: !selected.is_favorite,
                      })
                    }
                  >
                    <Star
                      size={15}
                      className={selected.is_favorite ? "fill-[#D97706] text-[#D97706]" : ""}
                    />
                    Favori
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      workspaceStore.softDelete("notes", selected.id);
                      setSelectedId(notes.find((n) => n.id !== selected.id)?.id ?? null);
                    }}
                  >
                    <Trash2 size={15} /> Corbeille
                  </Button>
                </div>
              </div>

              <div className="px-4 pt-4 sm:px-6">
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  aria-label="Titre de la note"
                  className="display w-full bg-transparent text-[31px] uppercase outline-none placeholder:text-ink3 sm:text-[39px]"
                  placeholder="Titre de la note"
                />
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <Badge tone="slate">{frShort(selected.created_at)}</Badge>
                  {selected.content?.project && <Badge tone="blue">Liée à un projet</Badge>}
                  {selected.content?.artist && <Badge tone="violet">Liée à un artiste</Badge>}
                </div>
              </div>

              <textarea
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                aria-label="Contenu de la note"
                placeholder="Écris ici. Enregistrement automatique après une seconde d'inactivité."
                className="min-h-[45vh] w-full flex-1 resize-none bg-transparent px-4 py-4 text-[15px] leading-7 text-ink outline-none placeholder:text-ink3 sm:px-6"
              />

              <div className="border-t border-line px-4 py-2.5 text-[12px] text-ink3 sm:px-6">
                Dernière écriture : {frTime(selected.updated_at)} · stockage dans{" "}
                <code>notes.content = {"{ notes, artist, project }"}</code>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
