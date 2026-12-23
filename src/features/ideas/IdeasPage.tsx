import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Plus, Sparkles, Star, Trash2 } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Chip, Empty, Field, Input, Modal, Select, cx } from "../../components/ui";
import { RichEditor } from "../../components/editor";
import { SaveState } from "../../components/rack";
import { IDEA_TYPES, createIdea, loadIdeas, update as updateRow } from "../../services/domain";
import { createProject } from "../../services/domain";
import { softDelete, toggleFavorite, type Row } from "../../services/core";

const ALL = "all";

export function IdeasPage() {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const ideas = useRows("ideas", loadIdeas);
  const projects = useRows("projects", (c) => import("../../services/domain").then((d) => d.loadProjects(c)));

  const [filter, setFilter] = useState(ALL);
  const [quick, setQuick] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [fly, setFly] = useState(false);

  useEffect(() => {
    if (route.query.nouveau) {
      setEditing({ __new: true });
      navigate("/idees");
    }
  }, [route.query.nouveau]);

  const all = ideas.data ?? [];
  const list = filter === ALL ? all : all.filter((i) => i.idea_type === filter);

  const capture = async () => {
    const title = quick.trim();
    if (!title) return;
    setQuick("");
    const res = await save(
      () => createIdea(app.ctx, { title, idea_type: "libre", status: "new", content: { notes: "" } }),
      { success: "Idée capturée" },
    );
    if (res.ok) ideas.refetch();
  };

  const showFly = () => {
    setFly(true);
    ideas.refetch();
    projects.refetch();
    setTimeout(() => setFly(false), 1400);
  };

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.length} idée(s) · laboratoire`}
        title="Idées"
        actions={
          <Btn variant="signal" onClick={() => setEditing({ __new: true } as any)}>
            <Plus size={15} /> Nouvelle idée
          </Btn>
        }
      />

      <div className="mb-4 flex gap-2">
        <Input
          value={quick}
          onChange={(e) => setQuick(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && capture()}
          placeholder="Capture en un geste : une idée, Entrée…"
        />
        <Btn variant="signal" onClick={capture} disabled={!quick.trim()}>
          <Plus size={15} />
        </Btn>
      </div>

      <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <Chip active={filter === ALL} onClick={() => setFilter(ALL)}>
          Tout
        </Chip>
        {Object.entries(IDEA_TYPES).map(([k, v]) => (
          <Chip key={k} color={v.color} active={filter === k} onClick={() => setFilter(k)}>
            {v.label}
          </Chip>
        ))}
      </div>

      {ideas.isLoading ? (
        <div className="columns-1 gap-3 sm:columns-2 lg:columns-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rack mb-3 h-40 break-inside-avoid rounded-[6px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty art="bulb" title="Le mur est vide" action={<Btn variant="signal" onClick={() => setEditing({ __new: true } as any)}>Capturer une idée</Btn>}>
          Un short, un blind test, une collaboration : écris-la maintenant, structure-la plus tard.
        </Empty>
      ) : (
        <div className="columns-1 gap-3 sm:columns-2 lg:columns-3">
          {list.map((idea, idx) => {
            const type = IDEA_TYPES[idea.idea_type] ?? IDEA_TYPES.libre;
            const text = String(idea.content?.notes ?? "")
              .replace(/<[^>]+>/g, " ")
              .replace(/\s+/g, " ")
              .trim();
            return (
              <motion.button
                key={idea.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.3), duration: 0.28 }}
                whileHover={{ y: -3 }}
                onClick={() => setEditing(idea)}
                className="mb-3 block w-full break-inside-avoid overflow-hidden rounded-[6px] border border-engrave bg-rack p-4 text-left transition-colors hover:border-signal/40"
                style={{ background: `linear-gradient(180deg, ${type.bg}, #101317 70%)` }}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="scre" style={{ color: type.color }}>
                    {type.label}
                  </span>
                  {idea.is_favorite && <Star size={13} className="fill-signal text-signal" />}
                </span>
                <span className="mt-2 block font-display text-2xl leading-[1.02] font-extrabold text-chalk uppercase italic">
                  {idea.title}
                </span>
                {text && <span className="mt-2 line-clamp-4 block text-xs leading-relaxed text-screen">{text}</span>}
                <span className="mt-3 flex items-center justify-between border-t border-engrave pt-2.5">
                  <span className="scre">
                    {idea.converted_project_id ? "convertie en projet" : new Date(idea.updated_at).toLocaleDateString("fr-FR")}
                  </span>
                  {idea.converted_project_id && <Badge color="#10b981">projet</Badge>}
                </span>
              </motion.button>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {fly && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-void/85 backdrop-blur-sm"
          >
            <Sparkles size={40} className="text-signal" />
            <p className="display text-3xl text-chalk sm:text-5xl">Idée lancée en projet</p>
            <p className="scre">l'idée reste dans le mur</p>
          </motion.div>
        )}
      </AnimatePresence>

      <IdeaEditor
        row={editing}
        projects={projects.data ?? []}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          showFly();
        }}
      />
    </Page>
  );
}

function IdeaEditor({
  row,
  projects,
  onClose,
  onSaved,
}: {
  row: Row | null;
  projects: Row[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const app = useApp();
  const isNew = !!row?.__new;
  const [title, setTitle] = useState("");
  const [type, setType] = useState("libre");
  const [html, setHtml] = useState("");
  const [state, setState] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  const rowRef = useRef<Row | null>(null);

  useEffect(() => {
    if (!row) return;
    if (isNew) {
      setTitle("");
      setType("libre");
      setHtml("");
      rowRef.current = null;
    } else {
      setTitle(row.title || "");
      setType(row.idea_type || "libre");
      setHtml(row.content?.notes || "");
      rowRef.current = row;
    }
    setState("idle");
  }, [row, isNew]);

  const persist = async (patch: { title?: string; idea_type?: string; content?: any }) => {
    if (isNew) return;
    const current = rowRef.current;
    if (!current) return;
    setState("saving");
    const res = await saveIdea(app, patch, current);
    if (res) {
      rowRef.current = res;
      setState("saved");
      setTimeout(() => setState((s) => (s === "saved" ? "idle" : s)), 2200);
    } else setState("error");
  };

  const onEdit = (nextHtml: string) => {
    setHtml(nextHtml);
    setState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void persist({ content: { notes: nextHtml, artist: rowRef.current?.content?.artist ?? null, project: rowRef.current?.content?.project ?? null } });
    }, 900);
  };

  const create = async () => {
    if (!title.trim()) return;
    setBusy(true);
    const res = await saveIdeaObj(app, { title: title.trim(), idea_type: type, content: { notes: html } });
    setBusy(false);
    if (res) onSaved();
  };

  const transform = async () => {
    if (!rowRef.current || isNew) return;
    setBusy(true);
    const created = await createProject(app.ctx, {
      title: rowRef.current.title,
      description: String(rowRef.current.content?.notes ?? "").replace(/<[^>]+>/g, " ").slice(0, 400) || null,
      status: null,
      priority: "normal",
      progress: 0,
      metadata: { idea: rowRef.current.id, subtasks: [] },
    }).catch(() => null);
    setBusy(false);
    if (created) {
      await updateRow(
        app.ctx,
        "ideas",
        rowRef.current.id,
        { converted_project_id: created.id, status: "converted" },
        rowRef.current.updated_at,
        "ideas",
        rowRef.current,
      );
      onSaved();
      navigate(`/projets/${created.id}`);
    }
  };

  return (
    <Modal
      open={!!row}
      onClose={onClose}
      wide
      title={isNew ? "Nouvelle idée" : "Idée"}
      subtitle={isNew ? "Écris, structure, convertis plus tard" : undefined}
      footer={
        <>
          {!isNew && (
            <>
              <Btn
                variant="danger"
                onClick={async () => {
                  const ok = await deleteIdea(app, rowRef.current!);
                  if (ok) onSaved();
                }}
              >
                <Trash2 size={14} />
              </Btn>
              <Btn variant="ghost" onClick={transform} loading={busy}>
                <ArrowUpRight size={14} /> Transformer en projet
              </Btn>
            </>
          )}
          <div className="flex-1" />
          {isNew ? (
            <Btn variant="signal" loading={busy} onClick={create} disabled={!title.trim()}>
              Capturer
            </Btn>
          ) : (
            <SaveState state={state} />
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Titre">
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!isNew) {
                setState("dirty");
                if (timer.current) window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => void persist({ title: e.target.value }), 900);
              }
            }}
            placeholder="Ex. Blind Test — classiques 2000"
            autoFocus={isNew}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">
            <Select
              value={type}
              onChange={(v) => {
                setType(v);
                if (!isNew) void persist({ idea_type: v });
              }}
              options={Object.entries(IDEA_TYPES).map(([k, v]) => ({ value: k, label: v.label, color: v.color }))}
            />
          </Field>
          <Field label="Rattachée à un projet" hint="Facultatif — conservée dans content.project">
            <Select
              value={rowRef.current?.content?.project ?? ""}
              onChange={(v) => {
                if (!rowRef.current || isNew) return;
                void persist({ content: { ...rowRef.current.content, project: v || null, notes: html } });
              }}
              placeholder="Aucun"
              options={projects.map((p) => ({ value: p.id, label: p.title }))}
            />
          </Field>
        </div>
        <Field label="Contenu">
          <RichEditor value={html} onChange={onEdit} placeholder="Le fil, les pistes, les liens…" minHeight={220} />
        </Field>
        {!isNew && (
          <div className="flex items-center justify-between border-t border-engrave pt-3">
            <span className="scre">Sauvegarde automatique</span>
            <div className="flex items-center gap-3">
              <SaveState state={state} />
              <Btn size="sm" variant="ghost" onClick={() => void persist({ content: { notes: html } })}>
                Enregistrer maintenant
              </Btn>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

async function saveIdea(app: any, patch: any, current: Row): Promise<Row | null> {
  try {
    const { update } = await import("../../services/domain");
    const res = await update(app.ctx, "ideas", current.id, patch, current.updated_at, "ideas", current);
    return res;
  } catch {
    return null;
  }
}

async function saveIdeaObj(app: any, payload: any): Promise<Row | null> {
  try {
    const { createIdea } = await import("../../services/domain");
    return await createIdea(app.ctx, payload);
  } catch {
    return null;
  }
}

async function deleteIdea(_app: any, row: Row): Promise<boolean> {
  try {
    await softDelete("ideas", row);
    await toggleFavorite("ideas", row.id, false);
    return true;
  } catch {
    return false;
  }
}

export { cx };
