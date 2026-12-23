import { motion } from "framer-motion";
import {
  ArrowRight,
  Archive,
  Filter,
  FolderKanban,
  Lightbulb,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  ModuleHeader,
  Panel,
  Select,
  Textarea,
} from "../../components/ui";
import { frShort, relative } from "../../lib/format";
import { IDEA_TYPES, type Idea, type Project } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";

type FilterType = "tous" | Idea["idea_type"];

export function IdeasView() {
  const { state } = useWorkspace();
  const location = useLocation() as { state?: { quick?: string } };
  const navigate = useNavigate();
  const [filter, setFilter] = useState<FilterType>("tous");
  const [capture, setCapture] = useState("");
  const [captureType, setCaptureType] = useState<Idea["idea_type"]>("autre");
  const [editing, setEditing] = useState<Idea | null>(null);
  const [confirmConvert, setConfirmConvert] = useState<Idea | null>(null);

  const ideas = useMemo(
    () => state.ideas.filter((i) => !workspaceStore.isTrashed("ideas", i.id)),
    [state.ideas, state.trash],
  );

  useEffect(() => {
    if (location.state?.quick === "idea") setCapture("");
  }, [location.state]);

  const quickAdd = () => {
    if (!capture.trim()) return;
    workspaceStore.insert<Idea>("ideas", {
      title: capture.trim(),
      content: { notes: "", artist: null, project: null },
      idea_type: captureType,
      status: "inbox",
      is_favorite: false,
      archived_at: null,
      converted_project_id: null,
    });
    setCapture("");
  };

  const filtered = ideas.filter((i) => filter === "tous" || i.idea_type === filter);
  const open = filtered.filter((i) => i.status !== "archivee");

  const convert = (idea: Idea, presetLabel: string) => {
    const row = workspaceStore.insert<Project>("projects", {
      title: idea.title,
      description: idea.content?.notes ?? null,
      status: "Idée",
      priority: "normal",
      progress: 0,
      start_date: new Date().toISOString().slice(0, 10),
      due_date: null,
      folder_id: null,
      cover_path: null,
      completed_at: null,
      archived_at: null,
      metadata: { from_idea: idea.id, preset: presetLabel },
    });
    // L'idée n'est pas supprimée : elle devient « convertie » et reste consultable.
    workspaceStore.update<Idea>("ideas", idea.id, {
      status: "convertie",
      converted_project_id: row.id,
    });
    setConfirmConvert(null);
    setEditing(null);
    navigate(`/projets/${row.id}`);
  };

  return (
    <div>
      <ModuleHeader
        eyebrow={`${ideas.filter((i) => i.status === "inbox").length} à traiter`}
        title="Idées"
        subtitle="Capture instantanée, tri par type de format, conversion en projet sans perte."
        actions={
          <Button
            variant="ghost"
            onClick={() => setFilter("tous")}
            aria-pressed={filter === "tous"}
          >
            <Filter size={15} /> {filter === "tous" ? "Tous les types" : IDEA_TYPES.find((t) => t.value === filter)?.label}
          </Button>
        }
      />

      <div className="border-b border-line bg-surface px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Lightbulb size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
            <Input
              value={capture}
              onChange={(e) => setCapture(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && quickAdd()}
              placeholder="Capture rapide : une idée de format, un angle, une série…"
              className="h-12 pl-10"
              aria-label="Capture rapide d'idée"
            />
          </div>
          <Select
            value={captureType}
            onChange={(e) => setCaptureType(e.target.value as Idea["idea_type"])}
            className="h-12 sm:w-52"
            aria-label="Type d'idée"
          >
            {IDEA_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
          <Button variant="primary" size="lg" onClick={quickAdd} disabled={!capture.trim()}>
            <Plus size={16} /> Capturer
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(["tous", ...IDEA_TYPES.map((t) => t.value)] as FilterType[]).map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                filter === k
                  ? "border-studio bg-[rgba(255,0,51,0.08)] text-studio"
                  : "border-line bg-surface text-ink2 hover:border-linestrong"
              }`}
            >
              {k === "tous" ? "Tous" : IDEA_TYPES.find((t) => t.value === k)?.label}
            </button>
          ))}
        </div>
      </div>

      {open.length === 0 ? (
        <Panel className="m-4 sm:m-6">
          <EmptyState
            title="Aucune idée dans ce filtre"
            description="Écris une ligne dans le champ ci-dessus : elle sera sauvegardée immédiatement."
            icon={<Lightbulb size={44} strokeWidth={1.2} />}
          />
        </Panel>
      ) : (
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
          {open.map((idea, i) => {
            const typeLabel = IDEA_TYPES.find((t) => t.value === idea.idea_type)?.label ?? "Autre";
            const linked = state.projects.find((p) => p.id === idea.converted_project_id);
            return (
              <motion.div
                key={idea.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.2) }}
                className="flex flex-col rounded-xl border border-line bg-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <Badge tone={idea.idea_type === "blindtest" ? "red" : idea.idea_type === "karaoke" ? "teal" : "violet"}>
                    {typeLabel}
                  </Badge>
                  <button
                    onClick={() => workspaceStore.toggleFavorite("ideas", idea.id)}
                    aria-label="Favori"
                    className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:bg-surface2"
                  >
                    <Star size={16} className={idea.is_favorite ? "fill-[#D97706] text-[#D97706]" : ""} />
                  </button>
                </div>

                <h3 className="mt-2.5 line-clamp-2 text-[15px] font-semibold leading-5">{idea.title}</h3>
                <p className="mt-1.5 line-clamp-3 flex-1 text-[13px] leading-5 text-ink2">
                  {idea.content?.notes || "Sans note — ouvre l'idée pour la compléter."}
                </p>

                <div className="mt-3 flex items-center justify-between text-[12px] text-ink3">
                  <span>{relative(idea.updated_at)}</span>
                  {idea.status === "convertie" && linked && (
                    <Badge tone="green">Projet lié</Badge>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                  <Button size="sm" onClick={() => setEditing(idea)}>
                    <Pencil size={14} /> Ouvrir
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => setConfirmConvert(idea)}>
                    <FolderKanban size={14} /> Convertir
                  </Button>
                  <button
                    onClick={() => workspaceStore.update<Idea>("ideas", idea.id, { status: "archivee", archived_at: new Date().toISOString() })}
                    aria-label="Archiver"
                    className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink2 hover:bg-surface2"
                  >
                    <Archive size={15} />
                  </button>
                  <button
                    onClick={() => workspaceStore.softDelete("ideas", idea.id)}
                    aria-label="Envoyer à la corbeille"
                    className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink2 hover:border-[#f3b4b4] hover:text-[#b91c1c]"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <IdeaEditor idea={editing} onClose={() => setEditing(null)} />
      <Modal
        open={!!confirmConvert}
        onClose={() => setConfirmConvert(null)}
        title="Convertir en projet"
        footer={
          <>
            <Button onClick={() => setConfirmConvert(null)}>Annuler</Button>
            <Button variant="primary" onClick={() => confirmConvert && convert(confirmConvert, confirmConvert.idea_type)}>
              <ArrowRight size={16} /> Créer le projet
            </Button>
          </>
        }
      >
        <div className="text-[13.5px] leading-6 text-ink2">
          <p>
            L'idée <strong className="text-ink">« {confirmConvert?.title} »</strong> reste dans ta liste,
            marquée comme convertie. Un projet est créé avec la note comme description.
          </p>
          <p className="mt-2">Rien n'est supprimé : tu pourras revenir à l'idée à tout moment.</p>
        </div>
      </Modal>
    </div>
  );
}

function IdeaEditor({ idea, onClose }: { idea: Idea | null; onClose: () => void }) {
  const [draft, setDraft] = useState<Partial<Idea>>({});
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (idea) {
      setDraft({});
      setNotes(idea.content?.notes ?? "");
    }
  }, [idea?.id]);

  if (!idea) return null;
  const merged: Idea = { ...idea, ...draft, content: { ...idea.content, ...draft.content, notes } };

  const save = () => {
    workspaceStore.pushVersion("ideas", idea.id, { title: idea.title, content: idea.content }, "Édition de l'idée");
    workspaceStore.update<Idea>("ideas", idea.id, {
      ...draft,
      content: { ...idea.content, notes },
    }, idea.updated_at);
    onClose();
  };

  const bold = () => document.execCommand("bold");
  const italic = () => document.execCommand("italic");

  return (
    <Modal
      open={!!idea}
      onClose={onClose}
      title="Idée"
      wide
      footer={
        <>
          <Button onClick={onClose}>Fermer</Button>
          <Button variant="primary" onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Titre">
          <Input value={merged.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
        </Field>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Type">
            <Select
              value={merged.idea_type}
              onChange={(e) => setDraft((d) => ({ ...d, idea_type: e.target.value as Idea["idea_type"] }))}
            >
              {IDEA_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Statut">
            <Select
              value={merged.status}
              onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as Idea["status"] }))}
            >
              <option value="inbox">À traiter</option>
              <option value="en_cours">En cours</option>
              <option value="convertie">Convertie</option>
              <option value="archivee">Archivée</option>
            </Select>
          </Field>
          <Field label="Créée le">
            <Input value={frShort(idea.created_at)} readOnly className="text-ink2" />
          </Field>
        </div>

        <div>
          <span className="smallcaps mb-1.5 block text-[11px] text-ink2">Contenu</span>
          <div className="flex gap-1 rounded-t-lg border border-line bg-surface2 px-2 py-1.5">
            <button onClick={bold} className="h-8 rounded px-2 text-[13px] font-bold hover:bg-surface" aria-label="Gras">
              G
            </button>
            <button onClick={italic} className="h-8 rounded px-2 text-[13px] italic hover:bg-surface" aria-label="Italique">
              I
            </button>
          </div>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Angle, structure, références à vérifier…"
            className="min-h-40 rounded-t-none border-t-0"
          />
          <p className="mt-1.5 text-[12px] text-ink3">
            Stocké dans <code>ideas.content</code> : {"{ notes, artist, project }"}
          </p>
        </div>
      </div>
    </Modal>
  );
}
