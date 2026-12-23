import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus, Search, MonitorPlay, Trash2, Pencil, Play, Music, Link2, ExternalLink,
  AlertTriangle, CheckCircle2, Loader2, Clapperboard, X,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { embedUrl, fetchOEmbed, isValidVideoId, parseYouTubeUrl, thumbnailUrl, watchUrl } from "../../lib/youtube";
import { relativeTime } from "../../lib/dates";
import type { Resource } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, Pill, Select, Sheet,
  TextArea, TextInput, useToast,
} from "../../components/ui";
import { ProjectPicker, TagPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

interface ParsedEntry {
  raw: string;
  id: string | null;
  title: string;
  channel: string;
  oembedOk: boolean;
  duplicate: boolean;
}

export function Videos() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [playing, setPlaying] = useState<Resource | null>(null);
  const [songFrom, setSongFrom] = useState<Resource | null>(null);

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
  const tagsMapQ = useQuery({
    queryKey: ["entity-tags", user?.id],
    queryFn: () => db.getEntityTags(user!.id),
    enabled: !!user,
  });

  const videos = useMemo(
    () => (resourcesQ.data ?? []).filter((r) => r.resource_type === "youtube"),
    [resourcesQ.data]
  );
  const projects = projectsQ.data ?? [];
  const tagsMap = tagsMapQ.data ?? {};

  useEffect(() => {
    if (route.params.get("nouveau") === "1") setAddOpen(true);
  }, [route.params]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["resources"] });

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (projectFilter !== "all" && v.metadata?.project !== projectFilter) return false;
      if (formatFilter === "shorts" && !v.source_url?.includes("shorts")) return false;
      if (formatFilter === "long" && v.source_url?.includes("shorts")) return false;
      if (query && !v.title.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [videos, query, projectFilter, formatFilter]);

  const handleDelete = async (v: Resource) => {
    if (!user) return;
    await db.moveToTrash(user.id, "resources", v);
    toast.ok("Vidéo déplacée dans la corbeille");
    invalidate();
  };

  if (resourcesQ.isLoading) return <LoadingBlock label="Chargement des vidéos…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Vidéos <span className="text-accent">· {videos.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Vos vidéos YouTube, liées à vos projets et morceaux.</p>
        </div>
        <Btn variant="primary" size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4" /> Ajouter une vidéo
        </Btn>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une vidéo…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <Select
          value={projectFilter}
          onChange={setProjectFilter}
          options={[{ value: "all", label: "Tous les projets" }, ...projects.map((p) => ({ value: p.id, label: p.title }))]}
        />
        <Select
          value={formatFilter}
          onChange={setFormatFilter}
          options={[
            { value: "all", label: "Tous formats" },
            { value: "long", label: "Vidéos longues" },
            { value: "shorts", label: "Shorts" },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={videos.length === 0 ? "Aucune vidéo" : "Aucun résultat"}
          description={videos.length === 0 ? "Collez une URL YouTube pour l'ajouter à votre catalogue." : "Essayez un autre filtre."}
          action={videos.length === 0 ? <Btn onClick={() => setAddOpen(true)}><Plus className="w-4 h-4" /> Ajouter une vidéo</Btn> : undefined}
          icon={<MonitorPlay className="w-4 h-4" />}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((v, i) => (
            <VideoCard
              key={v.id}
              video={v}
              index={i}
              projectTitle={projects.find((p) => p.id === v.metadata?.project)?.title ?? null}
              onPlay={() => setPlaying(v)}
              onEdit={() => setEditing(v)}
              onDelete={() => handleDelete(v)}
              onSong={() => setSongFrom(v)}
            />
          ))}
        </div>
      )}

      <AddVideosSheet
        open={addOpen}
        existingIds={videos.map((v) => v.metadata?.videoId).filter(Boolean) as string[]}
        projects={projects}
        onClose={() => setAddOpen(false)}
        onSaved={invalidate}
      />

      <VideoEditSheet
        video={editing}
        projects={projects}
        tagsMap={tagsMap}
        onClose={() => setEditing(null)}
        onSaved={invalidate}
      />

      <SongFromVideoSheet
        video={songFrom}
        projects={projects}
        onClose={() => setSongFrom(null)}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["songs"] });
          setSongFrom(null);
        }}
      />

      {/* ===== Lecteur officiel ===== */}
      <AnimatePresence>
        {playing && playing.metadata?.videoId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/85 backdrop-blur-md" onClick={() => setPlaying(null)} />
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="relative w-full max-w-3xl bg-surface border border-line rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-4">
                <div className="min-w-0">
                  <h3 className="font-display italic font-extrabold uppercase text-xl truncate">{playing.title}</h3>
                  <p className="text-xs text-ink3">{playing.metadata?.channel ?? "YouTube"}</p>
                </div>
                <IconBtn label="Fermer le lecteur" onClick={() => setPlaying(null)}><X className="w-5 h-5" /></IconBtn>
              </div>
              <div className="aspect-video bg-black">
                <iframe
                  src={embedUrl(playing.metadata.videoId)}
                  title={playing.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="flex flex-wrap gap-2 px-5 py-4">
                <Btn variant="subtle" size="sm" onClick={() => { setSongFrom(playing); setPlaying(null); }}>
                  <Music className="w-4 h-4" /> Créer un morceau
                </Btn>
                <a href={watchUrl(playing.metadata.videoId)} target="_blank" rel="noreferrer">
                  <Btn variant="ghost" size="sm"><ExternalLink className="w-4 h-4" /> Ouvrir sur YouTube</Btn>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ================= Carte vidéo ================= */

function VideoCard({ video, index, projectTitle, onPlay, onEdit, onDelete, onSong }: {
  video: Resource;
  index: number;
  projectTitle: string | null;
  onPlay: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSong: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isShort = video.source_url?.includes("shorts");
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.05, 0.3), duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="group relative rounded-3xl bg-surface border border-line overflow-hidden hover:border-line2 transition-colors"
    >
      <button onClick={onPlay} className="block w-full text-left" aria-label={`Lire ${video.title}`}>
        <div className="relative aspect-video bg-surface2 overflow-hidden">
          {video.thumbnail_url ? (
            <img src={video.thumbnail_url} alt="" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500" loading="lazy" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><MonitorPlay className="w-10 h-10 text-ink3" /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-night/80 via-transparent to-transparent" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-14 h-14 rounded-full bg-accent/90 text-night flex items-center justify-center shadow-[0_0_30px_rgba(25,224,213,0.5)] group-hover:scale-110 transition-transform">
              <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
            </span>
          </span>
          <div className="absolute top-3 left-3 flex gap-1.5">
            {isShort && <Pill color="#FF7A1A">Short</Pill>}
            {projectTitle && <Pill color="#19E0D5"><Clapperboard className="w-3 h-3" /> {projectTitle}</Pill>}
          </div>
          <span className="absolute bottom-3 right-3 text-[11px] text-ink2">{relativeTime(video.created_at)}</span>
        </div>
        <div className="p-4">
          <h3 className="text-[15px] font-semibold leading-snug line-clamp-2">{video.title}</h3>
          <p className="text-xs text-ink3 mt-1.5">{video.metadata?.channel ?? "Chaîne inconnue"}</p>
        </div>
      </button>
      <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <IconBtn label="Créer un morceau" onClick={onSong} className="w-9 h-9 bg-night/70 backdrop-blur"><Music className="w-4 h-4" /></IconBtn>
        <IconBtn label="Modifier" onClick={onEdit} className="w-9 h-9 bg-night/70 backdrop-blur"><Pencil className="w-4 h-4" /></IconBtn>
        <IconBtn label="Supprimer" onClick={() => setConfirmDelete(true)} className="w-9 h-9 bg-night/70 backdrop-blur hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>
      </div>
      <Confirm
        open={confirmDelete}
        title="Supprimer la vidéo ?"
        message={`« ${video.title} » sera déplacée dans la corbeille.`}
        confirmLabel="Mettre à la corbeille"
        onConfirm={async () => { await onDelete(); setConfirmDelete(false); }}
        onCancel={() => setConfirmDelete(false)}
      />
    </motion.article>
  );
}

/* ================= Ajout (multi-URL) ================= */

function AddVideosSheet({ open, existingIds, projects, onClose, onSaved }: {
  open: boolean;
  existingIds: string[];
  projects: any[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const toast = useToast();
  const [raw, setRaw] = useState("");
  const [entries, setEntries] = useState<ParsedEntry[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setRaw("");
      setEntries([]);
      setProjectId(null);
    }
  }, [open]);

  const analyze = async () => {
    const lines = raw.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) {
      toast.err("Collez au moins une URL YouTube.");
      return;
    }
    setAnalyzing(true);
    const parsed: ParsedEntry[] = [];
    for (const line of lines) {
      const result = parseYouTubeUrl(line);
      if (!result || !isValidVideoId(result.id)) {
        parsed.push({ raw: line, id: null, title: "", channel: "", oembedOk: false, duplicate: false });
        continue;
      }
      const duplicate = existingIds.includes(result.id) || parsed.some((p) => p.id === result.id);
      let title = "";
      let channel = "";
      let oembedOk = false;
      const meta = await fetchOEmbed(result.id);
      if (meta) {
        title = meta.title;
        channel = meta.author_name;
        oembedOk = true;
      }
      parsed.push({ raw: line, id: result.id, title, channel, oembedOk, duplicate });
    }
    setEntries(parsed);
    setAnalyzing(false);
    const valid = parsed.filter((p) => p.id && !p.duplicate).length;
    const invalid = parsed.filter((p) => !p.id).length;
    const dupes = parsed.filter((p) => p.id && p.duplicate).length;
    toast.info(`${valid} vidéo(s) valide(s)${invalid ? `, ${invalid} URL invalide(s)` : ""}${dupes ? `, ${dupes} doublon(s) ignoré(s)` : ""}`);
  };

  const saveAll = async () => {
    if (!user || !workspace) return;
    const toSave = entries.filter((e) => e.id && !e.duplicate);
    if (toSave.length === 0) {
      toast.err("Aucune vidéo valide à enregistrer.");
      return;
    }
    setSaving(true);
    try {
      for (const e of toSave) {
        await db.insertRow<Resource>("resources", {
          owner_id: user.id,
          workspace_id: workspace.id,
          title: e.title || `Vidéo ${e.id}`,
          description: null,
          resource_type: "youtube",
          source_url: watchUrl(e.id!),
          storage_path: null,
          mime_type: null,
          size_bytes: null,
          thumbnail_url: thumbnailUrl(e.id!),
          metadata: { videoId: e.id, channel: e.channel || null, project: projectId },
        });
      }
      await db.logActivity(user.id, "create", `${toSave.length} vidéo(s) YouTube ajoutée(s)`, "resources");
      toast.ok(`${toSave.length} vidéo(s) enregistrée(s)`);
      onSaved();
      onClose();
    } catch (err: any) {
      toast.err(err?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const updateEntry = (i: number, patch: Partial<ParsedEntry>) => {
    setEntries(entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  };

  const validCount = entries.filter((e) => e.id && !e.duplicate).length;

  return (
    <Sheet open={open} onClose={onClose} title="Ajouter des vidéos YouTube" wide>
      <Field label="URL YouTube (une par ligne)" hint="watch?v=, youtu.be, shorts, embed, live — plusieurs URL acceptées.">
        <TextArea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={"https://www.youtube.com/watch?v=…\nhttps://youtu.be/…"}
          className="font-mono text-[13px]"
        />
      </Field>

      <div className="flex gap-2 mb-4">
        <Btn variant="subtle" onClick={analyze} disabled={analyzing || !raw.trim()}>
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
          Analyser
        </Btn>
        <div className="flex-1">
          <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
        </div>
      </div>

      {entries.length > 0 && (
        <div className="space-y-2 mb-4">
          {entries.map((e, i) => (
            <div key={i} className={cn("rounded-2xl border p-3", e.id ? (e.duplicate ? "border-energy/40 bg-energy/5" : "border-line bg-surface2") : "border-danger/40 bg-danger/5")}>
              {!e.id ? (
                <p className="flex items-center gap-2 text-sm text-danger">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="truncate">URL invalide : {e.raw}</span>
                </p>
              ) : e.duplicate ? (
                <p className="flex items-center gap-2 text-sm text-energy">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="truncate">Doublon déjà présent ({e.id}) — ignorée.</span>
                </p>
              ) : (
                <div className="flex items-center gap-3">
                  <img src={thumbnailUrl(e.id)} alt="" className="w-24 h-14 object-cover rounded-lg shrink-0" loading="lazy" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <input
                      value={e.title}
                      onChange={(ev) => updateEntry(i, { title: ev.target.value })}
                      placeholder="Titre (saisie manuelle)"
                      className="w-full bg-surface border border-line rounded-lg px-2.5 py-2 text-sm outline-none focus:border-accent/60"
                    />
                    <input
                      value={e.channel}
                      onChange={(ev) => updateEntry(i, { channel: ev.target.value })}
                      placeholder="Chaîne (saisie manuelle)"
                      className="w-full bg-surface border border-line rounded-lg px-2.5 py-2 text-sm outline-none focus:border-accent/60"
                    />
                    {!e.oembedOk && (
                      <p className="text-[11px] text-ink3">oEmbed indisponible dans ce navigateur : titre et chaîne à saisir manuellement.</p>
                    )}
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-accent shrink-0" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-3 pt-2 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={saveAll} disabled={saving || validCount === 0}>
          {saving ? "Enregistrement…" : `Enregistrer (${validCount})`}
        </Btn>
      </div>
    </Sheet>
  );
}

/* ================= Édition d'une vidéo ================= */

function VideoEditSheet({ video, projects, tagsMap, onClose, onSaved }: {
  video: Resource | null;
  projects: any[];
  tagsMap: Record<string, string[]>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!video) return;
    setTitle(video.title);
    setChannel(video.metadata?.channel ?? "");
    setProjectId(video.metadata?.project ?? null);
    setTagIds(tagsMap[`resources:${video.id}`] ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video]);

  const submit = async () => {
    if (!video || !user) return;
    if (!title.trim()) {
      toast.err("Le titre est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await db.updateRow<Resource>("resources", video.id, {
        title: title.trim(),
        metadata: { ...(video.metadata ?? {}), channel: channel.trim() || null, project: projectId },
      }, video.updated_at);
      await db.setEntityTags(user.id, "resources", video.id, tagIds);
      toast.ok("Vidéo mise à jour");
      onSaved();
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={!!video} onClose={onClose} title="Modifier la vidéo">
      <Field label="Titre">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Chaîne">
        <TextInput value={channel} onChange={(e) => setChannel(e.target.value)} />
      </Field>
      <Field label="Projet lié">
        <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
      </Field>
      <Field label="Tags">
        <TagPicker selected={tagIds} onChange={setTagIds} />
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Btn>
      </div>
    </Sheet>
  );
}

/* ================= Morceau depuis une vidéo ================= */

function SongFromVideoSheet({ video, projects, onClose, onSaved }: {
  video: Resource | null;
  projects: any[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!video) return;
    setTitle(video.title);
    setProjectId(video.metadata?.project ?? null);
  }, [video]);

  const submit = async () => {
    if (!video || !user || !workspace) return;
    if (!title.trim()) {
      toast.err("Le titre du morceau est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await db.insertRow("songs", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: title.trim(),
        youtube_url: video.source_url,
        metadata: { project: projectId },
      });
      await db.logActivity(user.id, "create", `Morceau « ${title.trim()} » créé depuis une vidéo`, "songs");
      toast.ok("Morceau créé");
      onSaved();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de la création");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={!!video} onClose={onClose} title="Créer un morceau">
      {video?.thumbnail_url && <img src={video.thumbnail_url} alt="" className="w-full h-40 object-cover rounded-2xl mb-4" />}
      <Field label="Titre du morceau">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </Field>
      <Field label="Projet lié">
        <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
      </Field>
      <p className="text-xs text-ink3 mb-4">L'URL YouTube de la vidéo sera reliée au morceau. Aucun téléchargement ni extraction audio n'est effectué.</p>
      <div className="flex gap-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Création…" : "Créer le morceau"}</Btn>
      </div>
    </Sheet>
  );
}
