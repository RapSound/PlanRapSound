import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Plus, Search, Music, Trash2, Pencil, ExternalLink, ImagePlus, BadgeCheck, Clock,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { useSignedUrls } from "../../hooks/useSignedUrl";
import { formatDuration } from "../../lib/format";
import type { Song } from "../../lib/types";
import {
  Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, Pill, Select, Sheet,
  TextArea, TextInput, useToast,
} from "../../components/ui";
import { ArtistPicker, ProjectPicker, TagPicker } from "../../components/pickers";
import { cn } from "../../utils/cn";

export function Songs() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [artistFilter, setArtistFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Song | null>(null);

  const wsId = workspace?.id ?? "";
  const songsQ = useQuery({
    queryKey: ["songs", wsId],
    queryFn: () => db.listSongs(user!.id, wsId),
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
  const tagsMapQ = useQuery({
    queryKey: ["entity-tags", user?.id],
    queryFn: () => db.getEntityTags(user!.id),
    enabled: !!user,
  });

  const songs = songsQ.data ?? [];
  const artists = artistsQ.data ?? [];
  const projects = projectsQ.data ?? [];
  const tagsMap = tagsMapQ.data ?? {};

  const coverUrls = useSignedUrls(songs.map((s) => s.cover_path));

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      setEditing(null);
      setFormOpen(true);
    }
  }, [route.params]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["songs"] });

  const years = useMemo(() => {
    const set = new Set<number>();
    songs.forEach((s) => s.release_year && set.add(s.release_year));
    return [...set].sort((a, b) => b - a);
  }, [songs]);

  const filtered = useMemo(() => {
    return songs.filter((s) => {
      if (artistFilter !== "all" && s.artist_id !== artistFilter) return false;
      if (yearFilter !== "all" && String(s.release_year ?? "") !== yearFilter) return false;
      if (query && !s.title.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [songs, query, artistFilter, yearFilter]);

  const handleSave = async (data: Partial<Song>, tagIds: string[]) => {
    if (!user || !workspace) throw new Error("Espace non prêt");
    if (editing) {
      const updated = await db.updateRow<Song>("songs", editing.id, data, editing.updated_at);
      await db.setEntityTags(user.id, "songs", updated.id, tagIds);
      await db.logActivity(user.id, "update", `Morceau « ${updated.title} » modifié`, "songs", updated.id);
      toast.ok("Morceau mis à jour");
    } else {
      const created = await db.insertRow<Song>("songs", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: data.title!,
        artist_id: data.artist_id ?? null,
        album: data.album ?? null,
        release_year: data.release_year ?? null,
        duration_seconds: data.duration_seconds ?? null,
        youtube_url: data.youtube_url ?? null,
        spotify_url: data.spotify_url ?? null,
        cover_path: data.cover_path ?? null,
        notes: data.notes ?? null,
        verification_status: data.verification_status ?? null,
        metadata: data.metadata ?? null,
      });
      await db.setEntityTags(user.id, "songs", created.id, tagIds);
      await db.logActivity(user.id, "create", `Morceau « ${created.title} » ajouté`, "songs", created.id);
      toast.ok("Morceau ajouté");
    }
    invalidate();
  };

  const handleDelete = async (s: Song) => {
    if (!user) return;
    await db.moveToTrash(user.id, "songs", s);
    toast.ok("Morceau déplacé dans la corbeille");
    invalidate();
  };

  if (songsQ.isLoading) return <LoadingBlock label="Chargement des morceaux…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Morceaux <span className="text-accent">· {songs.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Votre bibliothèque musicale pour karaokés, paroles et Blind Tests.</p>
        </div>
        <Btn variant="primary" size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="w-4 h-4" /> Nouveau morceau
        </Btn>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un morceau…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <Select
          value={artistFilter}
          onChange={setArtistFilter}
          options={[{ value: "all", label: "Tous les artistes" }, ...artists.map((a) => ({ value: a.id, label: a.name }))]}
        />
        <Select
          value={yearFilter}
          onChange={setYearFilter}
          options={[{ value: "all", label: "Toutes les années" }, ...years.map((y) => ({ value: String(y), label: String(y) }))]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={songs.length === 0 ? "Aucun morceau" : "Aucun résultat"}
          description={songs.length === 0 ? "Ajoutez vos morceaux de référence pour vos contenus." : "Essayez un autre filtre."}
          action={songs.length === 0 ? <Btn onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="w-4 h-4" /> Nouveau morceau</Btn> : undefined}
          icon={<Music className="w-4 h-4" />}
        />
      ) : (
        <div className="rounded-3xl bg-surface border border-line overflow-hidden">
          {filtered.map((s, i) => {
            const artist = artists.find((a) => a.id === s.artist_id);
            const cover = coverUrls[s.cover_path ?? ""];
            return (
              <motion.div
                key={s.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: Math.min(i * 0.02, 0.25) }}
                className="flex items-center gap-3 px-4 py-3 border-b border-line last:border-0 hover:bg-surface2/60 transition-colors"
              >
                {cover ? (
                  <img src={cover} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" loading="lazy" />
                ) : (
                  <span className="w-12 h-12 rounded-xl bg-surface2 border border-line flex items-center justify-center shrink-0">
                    <Music className="w-5 h-5 text-ink3" />
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[15px] font-semibold">{s.title}</p>
                  <p className="truncate text-xs text-ink3 mt-0.5">
                    {artist?.name ?? "Artiste inconnu"}
                    {s.album ? ` · ${s.album}` : ""}
                    {s.release_year ? ` · ${s.release_year}` : ""}
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                  {s.verification_status === "verified" && <Pill color="#2ee6a8"><BadgeCheck className="w-3 h-3" /> Vérifié</Pill>}
                  {s.duration_seconds && (
                    <span className="inline-flex items-center gap-1 text-xs text-ink2"><Clock className="w-3.5 h-3.5" /> {formatDuration(s.duration_seconds)}</span>
                  )}
                </div>
                <div className="flex items-center shrink-0">
                  {s.youtube_url && (
                    <a href={s.youtube_url} target="_blank" rel="noreferrer" aria-label="Ouvrir sur YouTube">
                      <IconBtn label="YouTube" className="w-10 h-10"><ExternalLink className="w-4 h-4" /></IconBtn>
                    </a>
                  )}
                  <IconBtn label="Modifier" onClick={() => { setEditing(s); setFormOpen(true); }} className="w-10 h-10"><Pencil className="w-4 h-4" /></IconBtn>
                  <DeleteSongButton song={s} onDelete={handleDelete} />
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <SongForm
        open={formOpen}
        song={editing}
        artists={artists}
        projects={projects}
        tagsMap={tagsMap}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}

function DeleteSongButton({ song, onDelete }: { song: Song; onDelete: (s: Song) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconBtn label="Supprimer" onClick={() => setOpen(true)} className="w-10 h-10 hover:text-danger"><Trash2 className="w-4 h-4" /></IconBtn>
      <Confirm
        open={open}
        title="Supprimer le morceau ?"
        message={`« ${song.title} » sera déplacé dans la corbeille.`}
        confirmLabel="Mettre à la corbeille"
        onConfirm={async () => { await onDelete(song); setOpen(false); }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

function SongForm({ open, song, artists, projects, tagsMap, onClose, onSave }: {
  open: boolean;
  song: Song | null;
  artists: any[];
  projects: any[];
  tagsMap: Record<string, string[]>;
  onClose: () => void;
  onSave: (data: Partial<Song>, tagIds: string[]) => Promise<void>;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [artistId, setArtistId] = useState<string | null>(null);
  const [album, setAlbum] = useState("");
  const [year, setYear] = useState("");
  const [duration, setDuration] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [spotifyUrl, setSpotifyUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [verification, setVerification] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (song) {
      setTitle(song.title);
      setArtistId(song.artist_id);
      setAlbum(song.album ?? "");
      setYear(song.release_year ? String(song.release_year) : "");
      setDuration(song.duration_seconds ? String(song.duration_seconds) : "");
      setYoutubeUrl(song.youtube_url ?? "");
      setSpotifyUrl(song.spotify_url ?? "");
      setNotes(song.notes ?? "");
      setVerification(song.verification_status ?? "");
      setProjectId(song.metadata?.project ?? null);
      setTagIds(tagsMap[`songs:${song.id}`] ?? []);
      setCoverPath(song.cover_path);
    } else {
      setTitle("");
      setArtistId(null);
      setAlbum("");
      setYear("");
      setDuration("");
      setYoutubeUrl("");
      setSpotifyUrl("");
      setNotes("");
      setVerification("");
      setProjectId(null);
      setTagIds([]);
      setCoverPath(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, song]);

  useEffect(() => {
    let cancelled = false;
    if (coverPath) db.signedUrl(coverPath).then((u) => { if (!cancelled) setCoverUrl(u); });
    else setCoverUrl(null);
    return () => { cancelled = true; };
  }, [coverPath]);

  const handleCover = async (file: File) => {
    if (!user) return;
    setUploading(true);
    try {
      setCoverPath(await db.uploadAsset(file, user.id));
      toast.ok("Pochette téléversée");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec du téléversement");
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!title.trim()) {
      toast.err("Le titre est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          artist_id: artistId,
          album: album.trim() || null,
          release_year: year ? Number(year) : null,
          duration_seconds: duration ? Number(duration) : null,
          youtube_url: youtubeUrl.trim() || null,
          spotify_url: spotifyUrl.trim() || null,
          cover_path: coverPath,
          notes: notes.trim() || null,
          verification_status: verification || null,
          metadata: { project: projectId },
        },
        tagIds
      );
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={song ? "Modifier le morceau" : "Nouveau morceau"} wide>
      <Field label="Titre">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Ninho — Destin" autoFocus />
      </Field>
      <Field label="Artiste">
        <ArtistPicker value={artistId} onChange={setArtistId} artists={artists} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Album">
          <TextInput value={album} onChange={(e) => setAlbum(e.target.value)} placeholder="Nom de l'album" />
        </Field>
        <Field label="Année">
          <TextInput type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2024" />
        </Field>
      </div>
      <Field label="Durée (secondes)">
        <TextInput type="number" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Ex. 214 pour 3:34" />
      </Field>
      <Field label="URL YouTube">
        <TextInput value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
      </Field>
      <Field label="URL Spotify">
        <TextInput value={spotifyUrl} onChange={(e) => setSpotifyUrl(e.target.value)} placeholder="https://open.spotify.com/track/…" />
      </Field>
      <Field label="Pochette">
        <div className="flex items-center gap-3">
          {coverUrl ? (
            <img src={coverUrl} alt="" className="w-14 h-14 rounded-xl object-cover border border-line" />
          ) : (
            <span className="w-14 h-14 rounded-xl bg-surface2 border border-line flex items-center justify-center"><ImagePlus className="w-5 h-5 text-ink3" /></span>
          )}
          <label className={cn("inline-flex items-center gap-2 bg-surface2 border border-line rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-accent/50 min-h-[44px]", uploading && "opacity-50 pointer-events-none")}>
            <ImagePlus className="w-4 h-4" /> {uploading ? "Envoi…" : "Choisir"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleCover(e.target.files[0])} />
          </label>
          {coverPath && <button type="button" onClick={() => setCoverPath(null)} className="text-sm text-danger font-medium">Retirer</button>}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Statut de vérification">
          <Select
            value={verification}
            onChange={setVerification}
            options={[
              { value: "", label: "Non défini" },
              { value: "verified", label: "Vérifié" },
              { value: "to_verify", label: "À vérifier" },
            ]}
          />
        </Field>
        <Field label="Projet lié">
          <ProjectPicker value={projectId} onChange={setProjectId} projects={projects} />
        </Field>
      </div>
      <Field label="Tags">
        <TagPicker selected={tagIds} onChange={setTagIds} />
      </Field>
      <Field label="Notes">
        <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contexte, anecdotes, points à vérifier…" />
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : song ? "Enregistrer" : "Ajouter"}</Btn>
      </div>
    </Sheet>
  );
}
