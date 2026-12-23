import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Plus, Star, Trash2 } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Btn, Empty, cx } from "../../components/ui";
import { RichEditor } from "../../components/editor";
import { SaveState } from "../../components/rack";
import { createNote, loadNotes, update as updateRow } from "../../services/domain";
import { softDelete, toggleFavorite, type Row } from "../../services/core";

type State = "idle" | "dirty" | "saving" | "saved" | "error";

export function NotesPage({ id }: { id?: string }) {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const notes = useRows("notes", loadNotes);

  const list = notes.data ?? [];
  const [selected, setSelected] = useState<string | null>(id ?? null);
  const [title, setTitle] = useState("");
  const [html, setHtml] = useState("");
  const [state, setState] = useState<State>("idle");
  const rowRef = useRef<Row | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (route.query.nouveau) {
      void create();
      navigate("/carnet");
    }
  }, [route.query.nouveau]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = useMemo(() => list.find((n) => n.id === selected) ?? null, [list, selected]);

  useEffect(() => {
    if (!current) return;
    rowRef.current = current;
    setTitle(current.title || "");
    setHtml(current.content?.notes || "");
    setState("idle");
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    const res = await save(() => createNote(app.ctx, { title: "Note sans titre", content: { notes: "" } }), {
      success: "Note créée",
    });
    if (res.ok) {
      notes.refetch();
      const created = res.data as Row;
      setSelected(created.id);
      navigate(`/carnet/${created.id}`);
    }
  }

  const persist = async (patch: { title?: string; content?: any }) => {
    const cur = rowRef.current;
    if (!cur) return;
    setState("saving");
    const res = await save(
      () => updateRow(app.ctx, "notes", cur.id, patch, cur.updated_at, "notes", cur),
      {},
    );
    if (res.ok) {
      rowRef.current = res.data as Row;
      setState("saved");
      setTimeout(() => setState((s) => (s === "saved" ? "idle" : s)), 2400);
      notes.refetch();
    } else setState("error");
  };

  const onEdit = (next: string) => {
    setHtml(next);
    setState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void persist({ content: { notes: next, artist: null, project: rowRef.current?.content?.project ?? null } });
    }, 900);
  };

  const onTitle = (v: string) => {
    setTitle(v);
    setState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist({ title: v || "Note sans titre" }), 900);
  };

  return (
    <Page>
      <PageHeader
        eyebrow={`${list.length} note(s) · sauvegarde automatique`}
        title="Carnet"
        actions={
          <Btn variant="signal" onClick={create}>
            <Plus size={15} /> Nouvelle note
          </Btn>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[300px_1fr]">
        {/* colonne listes */}
        <aside className="rack max-h-[70vh] overflow-y-auto rounded-[6px] p-2.5">
          {list.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-screen">Aucune page pour l'instant.</p>
          )}
          <ul className="flex flex-col gap-1">
            {list.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => {
                    setSelected(n.id);
                    navigate(`/carnet/${n.id}`);
                  }}
                  className={cx(
                    "flex w-full items-center gap-2 rounded-[4px] px-3 py-2.5 text-left transition-colors",
                    selected === n.id ? "bg-[#161b21] text-chalk" : "text-screen hover:bg-[#12161b] hover:text-chalk",
                  )}
                >
                  {n.is_favorite && <Star size={12} className="shrink-0 fill-signal text-signal" />}
                  <span className="flex-1 truncate text-sm">{n.title || "Sans titre"}</span>
                  <span className="scre shrink-0">
                    {new Date(n.updated_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* éditeur */}
        <div className="rack rounded-[6px] p-4 sm:p-5">
          {!current ? (
            <Empty art="bulb" title="Ouvre ou crée une note" action={<Btn variant="signal" onClick={create}><Plus size={15} /> Nouvelle note</Btn>}>
              Le carnet accepte les pages longues, les listes et les tableaux — avec enregistrement automatique.
            </Empty>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setSelected(null);
                    navigate("/carnet");
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-engrave text-screen lg:hidden"
                  aria-label="Retour à la liste"
                >
                  <ArrowLeft size={16} />
                </button>
                <input
                  value={title}
                  onChange={(e) => onTitle(e.target.value)}
                  placeholder="Titre de la note"
                  className="w-full bg-transparent font-display text-3xl font-extrabold text-chalk uppercase italic outline-none placeholder:text-[#3a424c]"
                />
                <SaveState state={state} className="shrink-0" />
              </div>

              <RichEditor value={html} onChange={onEdit} placeholder="Écris ici. Titres, listes, liens, images, tableaux…" minHeight={340} />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-engrave pt-3">
                <span className="scre">
                  {current.updated_at ? `Dernière écriture ${new Date(current.updated_at).toLocaleTimeString("fr-FR")}` : ""}
                </span>
                <div className="flex gap-2">
                  <Btn
                    size="sm"
                    onClick={async () => {
                      await save(() => toggleFavorite("notes", current.id, !current.is_favorite), {});
                      notes.refetch();
                    }}
                  >
                    <Star size={14} className={current.is_favorite ? "fill-signal text-signal" : ""} /> Favori
                  </Btn>
                  <Btn
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      const ok = await save(() => softDelete("notes", current), { success: "Note envoyée à la corbeille" });
                      if (ok.ok) {
                        setSelected(null);
                        navigate("/carnet");
                        notes.refetch();
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </Btn>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {state === "saving" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed bottom-[calc(96px+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full border border-signal/40 bg-[#0b0e12] px-4 py-2 sm:bottom-6"
          >
            <SaveState state="saving" />
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
}
