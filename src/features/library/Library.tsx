import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Search, FolderOpen, FolderPlus, Trash2, Pencil, Download, FileText, FileImage,
  FileVideo, FileAudio, File, ChevronRight, UploadCloud, Loader2, X,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { useSignedUrls } from "../../hooks/useSignedUrl";
import { formatBytes } from "../../lib/format";
import type { Folder, Resource } from "../../lib/types";
import {
  Btn, EmptyState, Field, IconBtn, LoadingBlock, Pill, Sheet,
  TextInput, useToast,
} from "../../components/ui";
import { FolderPicker, ProjectPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

const TYPE_FILTERS = [
  { key: "all", label: "Tout" },
  { key: "image", label: "Images" },
  { key: "video", label: "Vidéos" },
  { key: "audio", label: "Audio" },
  { key: "document", label: "Documents" },
  { key: "other", label: "Autres" },
];

function resourceKind(r: Resource): string {
  const mime = r.mime_type ?? "";
  const type = r.resource_type ?? "";
  if (mime.startsWith("image/") || type === "image") return "image";
  if (mime.startsWith("video/") || type === "video") return "video";
  if (mime.startsWith("audio/") || type === "audio") return "audio";
  if (mime.includes("pdf") || mime.includes("text") || mime.includes("word") || type === "document") return "document";
  return "other";
}

function KindIcon({ kind, className }: { kind: string; className?: string }) {
  switch (kind) {
    case "image": return <FileImage className={className} />;
    case "video": return <FileVideo className={className} />;
    case "audio": return <FileAudio className={className} />;
    case "document": return <FileText className={className} />;
    default: return <File className={className} />;
  }
}

export function Library() {
  const { user } = useAuth();
  const { workspace, folders } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [preview, setPreview] = useState<Resource | null>(null);
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [uploads, setUploads] = useState<{ name: string; progress: number; done: boolean }[]>([]);

  const wsId = workspace?.id ?? "";
  const resourcesQ = useQuery({
    queryKey: ["resources", wsId],
    queryFn: () => db.listResources(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const projectsQ = useQuery({
    queryKey: ["projects", wsId],
    queryFn: () => db.listProjects(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const files = useMemo(
    () => (resourcesQ.data ?? []).filter((r) => r.resource_type !== "youtube"),
    [resourcesQ.data]
  );
  const projects = projectsQ.data ?? [];
  const signedMap = useSignedUrls(files.map((f) => f.storage_path));

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      document.getElementById("library-upload")?.click();
    }
  }, [route.params]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["resources"] });

  const filtered = useMemo(() => {
    return files.filter((f) => {
      if (folderId && f.folder_id !== folderId) return false;
      if (kindFilter !== "all" && resourceKind(f) !== kindFilter) return false;
      if (query && !f.title.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [files, query, kindFilter, folderId]);

  const currentFolder = folders.find((f) => f.id === folderId) ?? null;
  const childFolders = folders.filter((f) => f.parent_id === folderId);

  const handleUpload = async (fileList: FileList) => {
    if (!user || !workspace) return;
    const list = [...fileList];
    if (list.length === 0) return;
    setUploads(list.map((f) => ({ name: f.name, progress: 0, done: false })));
    for (const [idx, file] of list.entries()) {
      try {
        const path = await db.uploadAsset(file, user.id);
        await db.insertRow<Resource>("resources", {
          owner_id: user.id,
          workspace_id: workspace.id,
          folder_id: folderId,
          title: file.name.replace(/\.[^.]+$/, ""),
          resource_type: resourceKind({ mime_type: file.type, resource_type: "" } as Resource),
          storage_path: path,
          mime_type: file.type || null,
          size_bytes: file.size,
        });
        setUploads((u) => u.map((x, j) => (j === idx ? { ...x, progress: 100, done: true } : x)));
      } catch (e: any) {
        toast.err(`Échec pour ${file.name} : ${e?.message ?? "erreur"}`);
        setUploads((u) => u.map((x, j) => (j === idx ? { ...x, progress: -1, done: true } : x)));
      }
    }
    await db.logActivity(user.id, "create", `${list.length} fichier(s) importé(s)`, "resources");
    toast.ok("Import terminé");
    invalidate();
    setTimeout(() => setUploads([]), 2500);
  };

  const handleDelete = async (r: Resource) => {
    if (!user) return;
    await db.moveToTrash(user.id, "resources", r);
    toast.ok("Fichier déplacé dans la corbeille");
    invalidate();
  };

  const handleDownload = async (r: Resource) => {
    if (!r.storage_path) return;
    try {
      await db.downloadAsset(r.storage_path, r.title);
    } catch (e: any) {
      toast.err(e?.message ?? "Échec du téléchargement");
    }
  };

  if (resourcesQ.isLoading) return <LoadingBlock label="Chargement de la bibliothèque…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Bibliothèque <span className="text-accent">· {files.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Images, audio, vidéos et documents — réutilisables dans vos projets.</p>
        </div>
        <div className="flex gap-2">
          <Btn variant="subtle" size="sm" onClick={() => setFolderFormOpen(true)}>
            <FolderPlus className="w-4 h-4" /> Dossier
          </Btn>
          <label className="inline-flex items-center gap-2 bg-accent text-night font-semibold rounded-xl px-4 py-2.5 text-sm cursor-pointer hover:bg-[#3fe9df] min-h-[40px] shadow-[0_0_24px_rgba(25,224,213,0.25)]">
            <UploadCloud className="w-4 h-4" /> Importer
            <input
              id="library-upload"
              type="file"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleUpload(e.target.files)}
            />
          </label>
        </div>
      </div>

      {/* Progression des uploads */}
      {uploads.length > 0 && (
        <div className="rounded-2xl bg-surface border border-line p-4 space-y-2">
          {uploads.map((u, i) => (
            <div key={i} className="flex items-center gap-3 text-sm">
              {u.done ? (
                u.progress === -1 ? <X className="w-4 h-4 text-danger shrink-0" /> : <Loader2 className="w-4 h-4 text-accent shrink-0 animate-spin" />
              ) : (
                <Loader2 className="w-4 h-4 text-accent shrink-0 animate-spin" />
              )}
              <span className="flex-1 truncate">{u.name}</span>
              <span className="text-xs text-ink3">{u.done ? (u.progress === -1 ? "Échec" : "Terminé") : "Envoi…"}</span>
            </div>
          ))}
        </div>
      )}

      {/* Fil d'Ariane dossiers */}
      <div className="flex items-center gap-1.5 text-sm flex-wrap">
        <button onClick={() => setFolderId(null)} className={cn("px-2.5 py-1.5 rounded-lg font-semibold", !folderId ? "text-accent" : "text-ink2 hover:text-ink")}>
          Racine
        </button>
        {currentFolder && (
          <>
            <ChevronRight className="w-4 h-4 text-ink3" />
            <span className="px-2.5 py-1.5 text-ink font-semibold">{currentFolder.name}</span>
          </>
        )}
      </div>

      {/* Sous-dossiers */}
      {childFolders.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {childFolders.map((f) => (
            <motion.button
              key={f.id}
              whileTap={{ scale: 0.98 }}
              onClick={() => setFolderId(f.id)}
              className="flex items-center gap-3 rounded-2xl bg-surface border border-line p-4 text-left hover:border-accent/40 transition-colors min-h-[64px]"
            >
              <FolderOpen className="w-6 h-6 text-accent shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-sm font-semibold">{f.name}</span>
                <span className="block text-xs text-ink3">{files.filter((x) => x.folder_id === f.id).length} fichier(s)</span>
              </span>
            </motion.button>
          ))}
        </div>
      )}

      {/* Barre d'outils */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un fichier…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t.key}
              onClick={() => setKindFilter(t.key)}
              className={cn(
                "px-3.5 py-2 rounded-full text-[13px] font-semibold border whitespace-nowrap min-h-[40px] transition-colors",
                kindFilter === t.key ? "bg-accent text-night border-accent" : "bg-surface border-line text-ink2 hover:text-ink"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grille de fichiers */}
      {filtered.length === 0 ? (
        <EmptyState
          title={files.length === 0 ? "Bibliothèque vide" : "Aucun fichier"}
          description={files.length === 0 ? "Importez vos images, audios, vidéos et documents." : "Essayez un autre filtre."}
          icon={<FolderOpen className="w-4 h-4" />}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map((f, i) => {
            const kind = resourceKind(f);
            const url = signedMap[f.storage_path ?? ""];
            return (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3) }}
                className="group relative rounded-2xl bg-surface border border-line overflow-hidden hover:border-line2 transition-colors"
              >
                <button onClick={() => setPreview(f)} className="block w-full text-left" aria-label={`Aperçu de ${f.title}`}>
                  <div className="relative h-32 bg-surface2 flex items-center justify-center overflow-hidden">
                    {kind === "image" && url ? (
                      <img src={url} alt="" className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-500" loading="lazy" />
                    ) : (
                      <KindIcon kind={kind} className="w-10 h-10 text-ink3" />
                    )}
                    <span className="absolute top-2 left-2"><Pill>{kind}</Pill></span>
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-semibold">{f.title}</p>
                    <p className="text-[11px] text-ink3 mt-0.5">{formatBytes(f.size_bytes)}</p>
                  </div>
                </button>
                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <IconBtn label="Télécharger" onClick={() => handleDownload(f)} className="w-9 h-9 bg-night/70 backdrop-blur"><Download className="w-4 h-4" /></IconBtn>
                  <IconBtn label="Renommer / déplacer" onClick={() => setEditing(f)} className="w-9 h-9 bg-night/70 backdrop-blur"><Pencil className="w-4 h-4" /></IconBtn>
                  <IconBtn label="Supprimer" onClick={() => handleDelete(f)} className="w-9 h-9 bg-night/70 backdrop-blur hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <FolderForm open={folderFormOpen} parentId={folderId} onClose={() => setFolderFormOpen(false)} />
      <ResourceEditSheet resource={editing} projects={projects} onClose={() => setEditing(null)} onSaved={invalidate} />
      <PreviewSheet resource={preview} url={preview ? signedMap[preview.storage_path ?? ""] ?? null : null} onClose={() => setPreview(null)} onDownload={preview ? () => handleDownload(preview) : undefined} />
    </div>
  );
}

/* ================= Formulaire dossier ================= */

function FolderForm({ open, parentId, onClose }: { open: boolean; parentId: string | null; onClose: () => void }) {
  const { user } = useAuth();
  const { workspace, refresh } = useWorkspace();
  const toast = useToast();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) setName(""); }, [open]);

  const submit = async () => {
    if (!name.trim() || !user || !workspace) return;
    setSaving(true);
    try {
      await db.insertRow<Folder>("folders", {
        owner_id: user.id,
        workspace_id: workspace.id,
        parent_id: parentId,
        name: name.trim(),
        module_key: "resources",
        position: 0,
      });
      toast.ok("Dossier créé");
      refresh();
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Nouveau dossier">
      <Field label="Nom du dossier">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Instrumentaux" autoFocus />
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving || !name.trim()}>{saving ? "Création…" : "Créer"}</Btn>
      </div>
    </Sheet>
  );
}

/* ================= Édition ressource ================= */

function ResourceEditSheet({ resource, projects, onClose, onSaved }: {
  resource: Resource | null;
  projects: any[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { folders } = useWorkspace();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!resource) return;
    setTitle(resource.title);
    setFolderId(resource.folder_id);
    setProjectId(resource.metadata?.project ?? null);
  }, [resource]);

  const submit = async () => {
    if (!resource) return;
    if (!title.trim()) {
      toast.err("Le titre est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await db.updateRow<Resource>("resources", resource.id, {
        title: title.trim(),
        folder_id: folderId,
        metadata: { ...(resource.metadata ?? {}), project: projectId },
      }, resource.updated_at);
      toast.ok("Fichier mis à jour");
      onSaved();
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={!!resource} onClose={onClose} title="Renommer / déplacer">
      <Field label="Nom">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </Field>
      <Field label="Dossier">
        <FolderPicker value={folderId} onChange={setFolderId} moduleKey="resources" />
      </Field>
      <Field label="Projet lié (réutilisation)">
        <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Btn>
      </div>
    </Sheet>
  );
}

/* ================= Aperçu ================= */

function PreviewSheet({ resource, url, onClose, onDownload }: {
  resource: Resource | null;
  url: string | null;
  onClose: () => void;
  onDownload?: () => void;
}) {
  if (!resource) return null;
  const kind = resourceKind(resource);
  return (
    <Sheet open={!!resource} onClose={onClose} title={resource.title} wide>
      <div className="flex flex-col items-center gap-4">
        {kind === "image" && url && <img src={url} alt="" className="max-h-[50vh] rounded-2xl object-contain" />}
        {kind === "video" && url && <video src={url} controls className="w-full max-h-[50vh] rounded-2xl bg-black" />}
        {kind === "audio" && url && <audio src={url} controls className="w-full" />}
        {kind === "document" && url && (
          <a href={url} target="_blank" rel="noreferrer" className="text-accent underline text-sm">Ouvrir le document</a>
        )}
        {kind === "other" && <KindIcon kind={kind} className="w-16 h-16 text-ink3" />}
        <div className="flex items-center gap-3 text-xs text-ink3">
          <Pill>{kind}</Pill>
          <span>{formatBytes(resource.size_bytes)}</span>
          <span>{resource.mime_type ?? "—"}</span>
        </div>
        {onDownload && <Btn variant="subtle" onClick={onDownload}><Download className="w-4 h-4" /> Télécharger</Btn>}
      </div>
    </Sheet>
  );
}
