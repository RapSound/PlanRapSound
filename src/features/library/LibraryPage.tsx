import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Download,
  FileText,
  FolderClosed,
  Image as ImageIcon,
  Music,
  Pencil,
  Trash2,
  Upload,
  Video as VideoIcon,
  X,
} from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Empty, Field, Input, Modal, Select, Skeleton, cx } from "../../components/ui";
import { loadFolders, loadResources, createFolder } from "../../services/domain";
import { deleteRow, removeFile, signedUrl, softDelete, uploadFile, type Row } from "../../services/core";

function kindOf(mime?: string | null, name?: string | null) {
  const m = (mime || "").toLowerCase();
  const n = (name || "").toLowerCase();
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("audio/") || /\.(mp3|wav|flac|ogg|m4a)$/.test(n)) return "audio";
  if (m.startsWith("video/") || /\.(mp4|mov|webm)$/.test(n)) return "video";
  if (m === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (/\.(txt|md)$/.test(n) || m.startsWith("text/")) return "texte";
  if (n.endsWith(".docx") || m.includes("word")) return "docx";
  return "fichier";
}

const KIND_LABEL: Record<string, string> = {
  image: "Image",
  audio: "Audio",
  video: "Vidéo",
  pdf: "PDF",
  texte: "Texte",
  docx: "Document",
  fichier: "Fichier",
};

function KindIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  if (kind === "image") return <ImageIcon size={size} />;
  if (kind === "audio") return <Music size={size} />;
  if (kind === "video") return <VideoIcon size={size} />;
  return <FileText size={size} />;
}

export function LibraryPage() {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const resources = useRows("resources", loadResources);
  const folders = useRows("folders", loadFolders);

  const [folder, setFolder] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState<{ name: string; pct: number }[]>([]);
  const [preview, setPreview] = useState<Row | null>(null);
  const [renaming, setRenaming] = useState<Row | null>(null);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [folderName, setFolderName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (route.query.nouveau) {
      fileRef.current?.click();
      navigate("/bibliotheque");
    }
  }, [route.query.nouveau]);

  const all = (resources.data ?? []).filter((r) => r.resource_type !== "youtube");
  const F = folders.data ?? [];

  const files = all.filter((r) => (r.folder_id || null) === folder);
  const list = files.filter((f) => (q ? f.title.toLowerCase().includes(q.toLowerCase()) : true));

  const crumbs: { id: string | null; name: string }[] = [{ id: null, name: "Racine" }];
  let cursor = folder;
  while (cursor) {
    const f = F.find((x) => x.id === cursor);
    if (!f) break;
    crumbs.unshift({ id: f.id, name: f.name });
    cursor = f.parent_id ?? null;
  }

  const upload = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const filesArr = Array.from(fileList);
    setUploading(filesArr.map((f) => ({ name: f.name, pct: 0 })));
    let ok = 0;
    for (let i = 0; i < filesArr.length; i++) {
      const f = filesArr[i];
      try {
        const path = await uploadFile(app.uid, f, (pct) =>
          setUploading((u) => u.map((x, j) => (j === i ? { ...x, pct } : x))),
        );
        await save(
          () =>
            import("../../services/core").then((c) =>
              c.insertRow("resources", {
                owner_id: app.uid,
                workspace_id: app.workspaceId,
                title: f.name,
                resource_type: kindOf(f.type, f.name),
                storage_path: path,
                mime_type: f.type || null,
                size_bytes: f.size,
                folder_id: folder,
                metadata: {},
              }),
            ),
          {},
        );
        ok++;
      } catch {
        /* l'erreur est remontée par save */
      }
    }
    setUploading([]);
    if (ok) save(() => Promise.resolve(), { success: `${ok} fichier(s) importé(s)` });
    resources.refetch();
  };

  const rename = async () => {
    if (!renaming || !newName.trim()) return;
    const ok = await save(
      () =>
        import("../../services/core").then((c) =>
          c.updateRow("resources", renaming.id, { title: newName.trim() }, renaming.updated_at),
        ),
      { success: "Fichier renommé" },
    );
    if (ok.ok) {
      setRenaming(null);
      resources.refetch();
    }
  };

  const move = async (row: Row, target: string | null) => {
    const ok = await save(
      () =>
        import("../../services/core").then((c) =>
          c.updateRow("resources", row.id, { folder_id: target }, row.updated_at),
        ),
      { success: "Fichier déplacé" },
    );
    if (ok.ok) resources.refetch();
  };

  const totalSize = list.reduce((s, f) => s + (f.size_bytes || 0), 0);

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.length} fichier(s) · ${(totalSize / 1048576).toFixed(1)} Mo affichés · 100 Mo max par fichier`}
        title="Bibliothèque"
        actions={
          <>
            <Btn onClick={() => setCreating(true)}>
              <FolderClosed size={15} /> Dossier
            </Btn>
            <Btn variant="signal" onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> Importer
            </Btn>
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                void upload(e.target.files);
                e.target.value = "";
              }}
            />
          </>
        }
      />

      {uploading.length > 0 && (
        <div className="rack mb-4 rounded-[6px] p-4">
          <p className="scre mb-2">Import en cours</p>
          <ul className="flex flex-col gap-2">
            {uploading.map((u) => (
              <li key={u.name} className="flex items-center gap-3">
                <span className="w-40 truncate text-xs text-chalk">{u.name}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-engrave">
                  <motion.span
                    className="block h-full rounded-full bg-signal"
                    animate={{ width: `${u.pct}%` }}
                    transition={{ duration: 0.25 }}
                  />
                </span>
                <span className="tnum scre w-10 text-right">{u.pct}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* fil d'Ariane */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {crumbs.map((c, i) => (
          <span key={c.id ?? "root"} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={13} className="text-screen" />}
            <button
              onClick={() => setFolder(c.id)}
              className={cx("text-sm", folder === c.id ? "text-signal" : "text-screen hover:text-chalk")}
            >
              {c.name}
            </button>
          </span>
        ))}
        <div className="relative ml-auto min-w-[170px] max-w-[240px]">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer…" className="h-10 pl-3" />
        </div>
      </div>

      {/* dossiers */}
      {F.filter((f) => (f.parent_id ?? null) === folder).length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {F.filter((f) => (f.parent_id ?? null) === folder).map((f) => (
            <button
              key={f.id}
              onClick={() => setFolder(f.id)}
              className="flex items-center gap-2.5 rounded-[6px] border border-engrave bg-rack px-3.5 py-3 text-left transition-colors hover:border-signal/50"
            >
              <FolderClosed size={18} className="shrink-0 text-signal" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-chalk">{f.name}</span>
                <span className="scre">{all.filter((r) => r.folder_id === f.id).length} élément(s)</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {resources.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="rack aspect-square rounded-[6px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty
          art="folder"
          title={q ? "Rien à ce nom" : "Dossier vide"}
          action={
            <Btn variant="signal" onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> Importer des fichiers
            </Btn>
          }
        >
          Images, vidéos, MP3/WAV, MP4, PDF, TXT et DOCX. Import multiple avec barre de progression et aperçu
          par URL signée.
        </Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {list.map((r) => {
            const kind = kindOf(r.mime_type, r.title);
            return (
              <div key={r.id} className="group overflow-hidden rounded-[6px] border border-engrave bg-rack">
                <button onClick={() => setPreview(r)} className="relative block aspect-square w-full bg-[#0b0e12]">
                  {kind === "image" ? (
                    <FileThumb row={r} />
                  ) : (
                    <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-screen">
                      <KindIcon kind={kind} size={26} />
                      <span className="scre">{KIND_LABEL[kind]}</span>
                    </span>
                  )}
                </button>
                <div className="p-2.5">
                  <p className="truncate text-xs text-chalk" title={r.title}>
                    {r.title}
                  </p>
                  <p className="scre mt-0.5">
                    {r.size_bytes ? `${(r.size_bytes / 1048576).toFixed(1)} Mo` : KIND_LABEL[kind]}
                  </p>
                  <div className="mt-2 flex gap-1">
                    <button
                      onClick={() => {
                        setRenaming(r);
                        setNewName(r.title);
                      }}
                      className="flex h-8 flex-1 items-center justify-center rounded-[3px] border border-engrave text-screen hover:text-chalk"
                      aria-label="Renommer"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => setPreview(r)}
                      className="flex h-8 flex-1 items-center justify-center rounded-[3px] border border-engrave text-screen hover:text-chalk"
                      aria-label="Aperçu"
                    >
                      <ChevronRight size={13} />
                    </button>
                    <button
                      onClick={async () => {
                        const ok = await save(() => softDelete("resources", r), { success: "Envoyé à la corbeille" });
                        if (ok.ok) resources.refetch();
                      }}
                      className="flex h-8 flex-1 items-center justify-center rounded-[3px] border border-engrave text-screen hover:text-clip"
                      aria-label="Supprimer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* aperçu */}
      <PreviewModal
        row={preview}
        folders={F}
        onClose={() => setPreview(null)}
        onMove={(target) => {
          if (preview) void move(preview, target);
          setPreview(null);
        }}
        onDeleted={async () => {
          if (!preview) return;
          await removeFile(preview.storage_path);
          await deleteRow("resources", preview.id);
          setPreview(null);
          resources.refetch();
        }}
      />

      {/* renommage */}
      <Modal
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Renommer"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setRenaming(null)}>Annuler</Btn>
            <div className="flex-1" />
            <Btn variant="signal" onClick={rename}>Enregistrer</Btn>
          </>
        }
      >
        <Field label="Nouveau nom">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
        </Field>
      </Modal>

      {/* nouveau dossier */}
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Nouveau dossier"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setCreating(false)}>Annuler</Btn>
            <div className="flex-1" />
            <Btn
              variant="signal"
              onClick={async () => {
                if (!folderName.trim()) return;
                const ok = await save(() => createFolder(app.ctx, folderName.trim(), folder, "library"), {
                  success: "Dossier créé",
                });
                if (ok.ok) {
                  setFolderName("");
                  setCreating(false);
                  folders.refetch();
                }
              }}
            >
              Créer
            </Btn>
          </>
        }
      >
        <Field label="Nom du dossier" hint="Créé dans le dossier courant">
          <Input value={folderName} onChange={(e) => setFolderName(e.target.value)} autoFocus placeholder="Montage, miniatures…" />
        </Field>
      </Modal>
    </Page>
  );
}

function FileThumb({ row }: { row: Row }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (row.storage_path) signedUrl(row.storage_path).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [row.storage_path]);
  if (!url)
    return (
      <span className="flex h-full w-full items-center justify-center text-screen">
        <Skeleton className="h-full w-full" />
      </span>
    );
  return <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />;
}

function PreviewModal({
  row,
  folders,
  onClose,
  onMove,
  onDeleted,
}: {
  row: Row | null;
  folders: Row[];
  onClose: () => void;
  onMove: (target: string | null) => void;
  onDeleted: () => void | Promise<void>;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (row?.storage_path) signedUrl(row.storage_path, 3600).then((u) => alive && setUrl(u));
    else setUrl(null);
    return () => {
      alive = false;
    };
  }, [row?.storage_path]);

  if (!row) return null;
  const kind = kindOf(row.mime_type, row.title);

  return (
    <Modal open={!!row} onClose={onClose} wide title={row.title} subtitle={`${KIND_LABEL[kind]}${row.size_bytes ? ` · ${(row.size_bytes / 1048576).toFixed(1)} Mo` : ""}`}>
      <div className="flex flex-col gap-4">
        <div className="flex min-h-[180px] items-center justify-center overflow-hidden rounded-[5px] border border-engrave bg-[#0b0e12]">
          {!url ? (
            <span className="scre">Génération de l'URL signée…</span>
          ) : kind === "image" ? (
            <img src={url} alt={row.title} className="max-h-[52vh] w-auto object-contain" />
          ) : kind === "video" ? (
            <video src={url} controls className="max-h-[52vh] w-full" />
          ) : kind === "audio" ? (
            <audio src={url} controls className="w-full p-6" />
          ) : kind === "pdf" ? (
            <iframe src={url} title={row.title} className="h-[52vh] w-full bg-white" />
          ) : (
            <pre className="max-h-[52vh] w-full overflow-auto p-4 text-xs text-screen">{row.title}</pre>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Déplacer vers">
            <Select
              value={row.folder_id || ""}
              onChange={(v) => onMove(v || null)}
              placeholder="Racine"
              options={folders.map((f) => ({ value: f.id, label: f.name }))}
            />
          </Field>
          <Field label="Type">
            <div className="flex h-11 items-center gap-2 rounded-[4px] border border-engrave bg-[#0b0e12] px-3">
              <KindIcon kind={kind} size={15} />
              <span className="text-sm text-chalk">{KIND_LABEL[kind]}</span>
              {row.mime_type && <Badge color="#94A0AD">{String(row.mime_type).split("/").pop()}</Badge>}
            </div>
          </Field>
        </div>

        <div className="flex flex-wrap justify-between gap-2 border-t border-engrave pt-3">
          <Btn variant="danger" onClick={onDeleted}>
            <Trash2 size={14} /> Supprimer définitivement
          </Btn>
          <div className="flex gap-2">
            {url && (
              <a
                href={url}
                download={row.title}
                className="inline-flex h-11 items-center gap-2 rounded-[4px] border border-engrave bg-plate px-4 text-sm text-chalk hover:border-signal/50"
              >
                <Download size={15} /> Télécharger
              </a>
            )}
            <Btn variant="ghost" onClick={onClose}>
              <X size={14} /> Fermer
            </Btn>
          </div>
        </div>
      </div>
    </Modal>
  );
}
