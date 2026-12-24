import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronRight,
  FileText,
  Film,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Music,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  ModuleHeader,
  Panel,
  Select,
} from "../../components/ui";
import { formatBytes, frShort, uid } from "../../lib/format";
import type { Folder as LibFolder, LibraryFile } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";
import { uploadAsset } from "../../services/storage";

const MAX_BYTES = 100 * 1024 * 1024;

function iconFor(mime: string | null) {
  if (!mime) return FileText;
  if (mime.startsWith("image/")) return ImageIcon;
  if (mime.startsWith("video/")) return Film;
  if (mime.startsWith("audio/")) return Music;
  return FileText;
}

export function LibraryView() {
  const { state, userId } = useWorkspace();
  const [folderId, setFolderId] = useState<string | null>(null);
  const [uploads, setUploads] = useState<{ id: string; name: string; pct: number; stage: string; error?: string }[]>([]);
  const [rename, setRename] = useState<LibraryFile | null>(null);
  const [move, setMove] = useState<LibraryFile | null>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const folders = useMemo(
    () => state.folders.filter((f) => f.module_key === "library"),
    [state.folders],
  );
  const files = useMemo(
    () => state.library.filter((f) => !workspaceStore.isTrashed("resources", f.id)),
    [state.library, state.trash],
  );

  const currentFolder = folders.find((f) => f.id === folderId) ?? null;
  const children = folders.filter((f) => f.parent_id === folderId);
  const visible = files.filter((f) => f.folder_id === folderId);

  const crumbs = (() => {
    const arr: LibFolder[] = [];
    let cur = currentFolder;
    while (cur) {
      arr.unshift(cur);
      cur = folders.find((f) => f.id === cur!.parent_id) ?? null;
    }
    return arr;
  })();

  const handleFiles = async (list: FileList | null) => {
    if (!list || !list.length) return;
    const target = userId ?? "local-user";
    for (const file of Array.from(list)) {
      const id = uid();
      setUploads((u) => [
        ...u,
        { id, name: file.name, pct: 0, stage: file.size > MAX_BYTES ? "error" : "sending" },
      ]);
      if (file.size > MAX_BYTES) {
        setUploads((u) =>
          u.map((x) => (x.id === id ? { ...x, stage: "error", error: "Dépasse la limite de 100 Mo" } : x)),
        );
        continue;
      }
      // Progression indiquée : Supabase renvoie la réponse en fin d'envoi.
      let pct = 10;
      const timer = setInterval(() => {
        pct = Math.min(90, pct + 12);
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, pct } : x)));
      }, 220);

      const res = await uploadAsset(target, file);
      clearInterval(timer);
      if (!res.ok) {
        setUploads((u) =>
          u.map((x) => (x.id === id ? { ...x, stage: "error", pct: 100, error: res.error } : x)),
        );
        continue;
      }
      setUploads((u) => u.map((x) => (x.id === id ? { ...x, pct: 100, stage: "done" } : x)));
      workspaceStore.insert<LibraryFile>("library", {
        folder_id: folderId,
        name: file.name,
        storage_path: res.path ?? "",
        mime_type: file.type || null,
        size_bytes: file.size,
        thumbnail_url: null,
      });
      setTimeout(() => setUploads((u) => u.filter((x) => x.id !== id)), 2600);
    }
  };

  return (
    <div>
      <ModuleHeader
        eyebrow={`${files.length} fichiers · 100 Mo max par fichier`}
        title="Bibliothèque"
        subtitle="Upload multi-fichiers vers le bucket privé rapsound-assets, chemins préfixés par ton identifiant."
        actions={
          <>
            <Button onClick={() => setNewFolder(true)}>
              <Folder size={16} /> Nouveau dossier
            </Button>
            <Button variant="primary" onClick={() => inputRef.current?.click()}>
              <Upload size={16} /> Importer
            </Button>
          </>
        }
      />

      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* File d'attente d'envoi */}
      <AnimatePresence>
        {uploads.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-line bg-surface"
          >
            <ul className="divide-y divide-line px-4 py-2 sm:px-6">
              {uploads.map((u) => (
                <li key={u.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-medium">{u.name}</span>
                      <span className="tnum text-[12.5px] text-ink2">
                        {u.stage === "error" ? "Échec" : u.stage === "done" ? "Enregistré" : `${u.pct}%`}
                      </span>
                    </span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface2">
                      <span
                        className="block h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${u.pct}%`,
                          background: u.stage === "error" ? "#D97706" : u.stage === "done" ? "#0D9488" : "#FF0033",
                        }}
                      />
                    </span>
                    {u.error && <span className="mt-1 block text-[12px] text-amber">{u.error}</span>}
                  </span>
                  {u.stage === "done" && <CheckCircle2 size={18} className="shrink-0 text-teal" />}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="border-b border-line px-4 py-2.5 sm:px-6">
        <nav className="flex flex-wrap items-center gap-1 text-[13px]" aria-label="Fil d'Ariane">
          <button onClick={() => setFolderId(null)} className="font-semibold text-ink2 hover:text-ink">
            Racine
          </button>
          {crumbs.map((c) => (
            <span key={c.id} className="flex items-center gap-1">
              <ChevronRight size={13} className="text-ink3" />
              <button onClick={() => setFolderId(c.id)} className="font-semibold text-ink2 hover:text-ink">
                {c.name}
              </button>
            </span>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-[240px_1fr]">
        {/* Dossiers */}
        <Panel className="h-max overflow-hidden">
          <div className="border-b border-line px-4 py-2.5">
            <h3 className="smallcaps text-[11px] text-ink2">Dossiers</h3>
          </div>
          {children.length === 0 ? (
            <div className="px-4 py-5 text-[13px] text-ink3">Aucun sous-dossier.</div>
          ) : (
            <ul className="py-1">
              {children.map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => setFolderId(f.id)}
                    className="flex h-11 w-full items-center gap-2.5 px-4 text-left text-[14px] text-ink2 hover:bg-surface2 hover:text-ink"
                  >
                    <Folder size={17} className="shrink-0 text-ink3" />
                    <span className="truncate">{f.name}</span>
                    <span className="tnum ml-auto text-[12px] text-ink3">
                      {files.filter((x) => x.folder_id === f.id).length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line px-3 py-2.5">
            <Button size="sm" variant="ghost" className="w-full justify-start" onClick={() => setNewFolder(true)}>
              <Plus size={14} /> Dossier ici
            </Button>
          </div>
        </Panel>

        {/* Fichiers */}
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              {currentFolder ? <FolderOpen size={16} /> : <Folder size={16} />}
              {currentFolder?.name ?? "Racine"}
            </h3>
            <span className="tnum text-[12.5px] text-ink3">{visible.length} fichier(s)</span>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="Dossier vide"
              description="Importe des images, vidéos, documents ou audio. Chaque fichier reste sous ton identifiant dans le bucket privé."
              action={
                <Button variant="primary" onClick={() => inputRef.current?.click()}>
                  <Upload size={15} /> Importer des fichiers
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {visible.map((f) => {
                const Icon = iconFor(f.mime_type);
                return (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface2 text-ink2">
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{f.name}</span>
                      <span className="block text-[12.5px] text-ink2">
                        {formatBytes(f.size_bytes)} · {f.mime_type ?? "type inconnu"} · {frShort(f.created_at)}
                      </span>
                    </span>
                    <button
                      onClick={() => setRename(f)}
                      aria-label={`Renommer ${f.name}`}
                      className="grid h-10 w-10 place-items-center rounded-full text-ink2 hover:bg-surface2"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => setMove(f)}
                      aria-label={`Déplacer ${f.name}`}
                      className="grid h-10 w-10 place-items-center rounded-full text-ink2 hover:bg-surface2"
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button
                      onClick={() => workspaceStore.softDelete("resources", f.id)}
                      aria-label={`Supprimer ${f.name}`}
                      className="grid h-10 w-10 place-items-center rounded-full text-ink2 hover:text-[#b91c1c]"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Modal
        open={newFolder}
        onClose={() => setNewFolder(false)}
        title="Nouveau dossier"
        footer={
          <>
            <Button onClick={() => setNewFolder(false)}>Annuler</Button>
            <Button
              variant="primary"
              disabled={!folderName.trim()}
              onClick={() => {
                workspaceStore.insert<LibFolder>("folders", {
                  parent_id: folderId,
                  name: folderName.trim(),
                  module_key: "library",
                  position: folders.length,
                });
                setFolderName("");
                setNewFolder(false);
              }}
            >
              Créer
            </Button>
          </>
        }
      >
        <Field label="Nom du dossier">
          <Input value={folderName} autoFocus onChange={(e) => setFolderName(e.target.value)} placeholder="Miniatures" />
        </Field>
      </Modal>

      <Modal
        open={!!rename}
        onClose={() => setRename(null)}
        title="Renommer le fichier"
        footer={
          <>
            <Button onClick={() => setRename(null)}>Annuler</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (rename) {
                  const name = (document.getElementById("rename-input") as HTMLInputElement)?.value ?? rename.name;
                  workspaceStore.update<LibraryFile>("library", rename.id, { name });
                }
                setRename(null);
              }}
            >
              Valider
            </Button>
          </>
        }
      >
        <Field label="Nouveau nom">
          <Input id="rename-input" defaultValue={rename?.name} autoFocus />
        </Field>
        <p className="mt-2 text-[12.5px] text-ink3">
          Le chemin de stockage d'origine reste inchangé pour ne pas casser les références.
        </p>
      </Modal>

      <Modal
        open={!!move}
        onClose={() => setMove(null)}
        title="Déplacer le fichier"
        footer={
          <>
            <Button onClick={() => setMove(null)}>Annuler</Button>
            <Button
              variant="primary"
              onClick={() => {
                const sel = document.getElementById("move-select") as HTMLSelectElement;
                if (move && sel) {
                  workspaceStore.update<LibraryFile>("library", move.id, { folder_id: sel.value || null });
                }
                setMove(null);
              }}
            >
              Déplacer
            </Button>
          </>
        }
      >
        <Field label="Destination">
          <Select id="move-select" defaultValue={move?.folder_id ?? ""}>
            <option value="">Racine</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
        </Field>
      </Modal>
    </div>
  );
}
