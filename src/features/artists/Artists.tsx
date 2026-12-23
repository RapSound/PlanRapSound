import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus, Search, Mic2, Trash2, Pencil, Lock, ImagePlus, ExternalLink, Music,
  MonitorPlay, Clapperboard, NotebookPen, Lightbulb, AlertTriangle,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { useRoute } from "../../lib/router";
import { useSignedUrls } from "../../hooks/useSignedUrl";
import { stripHtml, truncate } from "../../lib/format";
import type { Artist } from "../../lib/types";
import {
  Avatar, Btn, Confirm, EmptyState, Field, IconBtn, LoadingBlock, Pill, Sheet,
  TextArea, TextInput, useToast,
} from "../../components/ui";
import { cn } from "../../utils/cn";

export function Artists() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const route = useRoute();
  const qc = useQueryClient();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "mine" | "shared">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Artist | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const wsId = workspace?.id ?? "";
  const artistsQ = useQuery({
    queryKey: ["artists", wsId],
    queryFn: () => db.listArtists(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const artists = artistsQ.data ?? [];
  const imageUrls = useSignedUrls(artists.map((a) => a.image_path));

  useEffect(() => {
    if (route.params.get("nouveau") === "1") {
      setEditing(null);
      setFormOpen(true);
    }
  }, [route.params]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["artists"] });

  const filtered = useMemo(() => {
    return artists.filter((a) => {
      if (scope === "mine" && a.owner_id !== user?.id) return false;
      if (scope === "shared" && a.owner_id !== null) return false;
      if (query && !a.name.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [artists, query, scope, user]);

  const handleSave = async (data: Partial<Artist>) => {
    if (!user || !workspace) throw new Error("Espace non prêt");
    if (editing) {
      if (editing.owner_id === null) throw new Error("Les artistes du catalogue commun sont en lecture seule.");
      const updated = await db.updateRow<Artist>("artists", editing.id, data, editing.updated_at);
      await db.logActivity(user.id, "update", `Artiste « ${updated.name} » modifié`, "artists", updated.id);
      toast.ok("Artiste mis à jour");
    } else {
      /* Détection de doublon */
      const dupe = artists.find((a) => a.name.toLowerCase() === (data.name ?? "").toLowerCase());
      if (dupe) {
        throw new Error(`« ${dupe.name} » existe déjà dans le catalogue. Ouvrez sa fiche pour l'utiliser.`);
      }
      const created = await db.insertRow<Artist>("artists", {
        owner_id: user.id,
        workspace_id: workspace.id,
        name: data.name!,
        image_path: data.image_path ?? null,
        biography: data.biography ?? null,
        notes: data.notes ?? null,
        metadata: data.metadata ?? null,
      });
      await db.logActivity(user.id, "create", `Artiste « ${created.name} » ajouté`, "artists", created.id);
      toast.ok("Artiste ajouté");
    }
    invalidate();
  };

  if (artistsQ.isLoading) return <LoadingBlock label="Chargement des artistes…" />;

  const detailArtist = detailId ? artists.find((a) => a.id === detailId) ?? null : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Artistes <span className="text-accent">· {artists.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Catalogue commun (lecture seule) et vos artistes personnels.</p>
        </div>
        <Btn variant="primary" size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="w-4 h-4" /> Nouvel artiste
        </Btn>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un artiste…"
            className="w-full bg-surface border border-line rounded-xl pl-10 pr-3.5 py-3 text-sm placeholder:text-ink3 focus:border-accent/60 outline-none min-h-[48px]"
          />
        </div>
        <div className="flex bg-surface border border-line rounded-xl p-1">
          {([
            { key: "all", label: "Tous" },
            { key: "mine", label: "Les miens" },
            { key: "shared", label: "Catalogue" },
          ] as const).map((s) => (
            <button
              key={s.key}
              onClick={() => setScope(s.key)}
              className={cn(
                "px-3.5 h-10 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap",
                scope === s.key ? "bg-accent text-night" : "text-ink2 hover:text-ink"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Aucun artiste"
          description="Le catalogue commun contient 41 artistes. Ajoutez les vôtres si besoin."
          action={<Btn onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="w-4 h-4" /> Nouvel artiste</Btn>}
          icon={<Mic2 className="w-4 h-4" />}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((a, i) => {
            const img = imageUrls[a.image_path ?? ""];
            const shared = a.owner_id === null;
            return (
              <motion.button
                key={a.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3), duration: 0.3 }}
                onClick={() => setDetailId(a.id)}
                className="group relative rounded-3xl bg-surface border border-line overflow-hidden text-left hover:border-line2 transition-colors"
              >
                <div className="relative aspect-[4/5] bg-gradient-to-br from-surface2 to-surface3 overflow-hidden">
                  {img ? (
                    <img src={img} alt={a.name} className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-500" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="font-display italic font-black text-6xl text-ink3/60 uppercase">{a.name.slice(0, 2)}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-night/90 via-transparent to-transparent" />
                  {shared && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-night/70 backdrop-blur border border-line rounded-full px-2 py-1 text-ink2">
                      <Lock className="w-3 h-3" /> Catalogue
                    </span>
                  )}
                  <div className="absolute bottom-0 inset-x-0 p-3.5">
                    <p className="font-display italic font-extrabold uppercase text-xl leading-tight truncate">{a.name}</p>
                    {a.biography && <p className="text-xs text-ink2 line-clamp-2 mt-0.5">{truncate(stripHtml(a.biography), 90)}</p>}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      <ArtistForm
        open={formOpen}
        artist={editing}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      <AnimatePresence>
        {detailArtist && (
          <ArtistDetail
            artist={detailArtist}
            imageUrl={imageUrls[detailArtist.image_path ?? ""] ?? null}
            onClose={() => setDetailId(null)}
            onEdit={() => { setDetailId(null); setEditing(detailArtist); setFormOpen(true); }}
            onDeleted={() => { setDetailId(null); invalidate(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ================= Formulaire artiste ================= */

function ArtistForm({ open, artist, onClose, onSave }: {
  open: boolean;
  artist: Artist | null;
  onClose: () => void;
  onSave: (data: Partial<Artist>) => Promise<void>;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [name, setName] = useState("");
  const [biography, setBiography] = useState("");
  const [url, setUrl] = useState("");
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (artist) {
      setName(artist.name);
      setBiography(artist.biography ?? "");
      setUrl(artist.metadata?.url ?? "");
      setImagePath(artist.image_path);
    } else {
      setName("");
      setBiography("");
      setUrl("");
      setImagePath(null);
    }
  }, [open, artist]);

  useEffect(() => {
    let cancelled = false;
    if (imagePath) db.signedUrl(imagePath).then((u) => { if (!cancelled) setImageUrl(u); });
    else setImageUrl(null);
    return () => { cancelled = true; };
  }, [imagePath]);

  const handleImage = async (file: File) => {
    if (!user) return;
    setUploading(true);
    try {
      setImagePath(await db.uploadAsset(file, user.id));
      toast.ok("Image téléversée");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec du téléversement");
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!name.trim()) {
      toast.err("Le nom est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        biography: biography.trim() || null,
        image_path: imagePath,
        metadata: { url: url.trim() || null },
      });
      onClose();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={artist ? "Modifier l'artiste" : "Nouvel artiste"}>
      <Field label="Nom">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Ninho" autoFocus />
      </Field>
      <Field label="Image">
        <div className="flex items-center gap-3">
          {imageUrl ? (
            <img src={imageUrl} alt="" className="w-16 h-16 rounded-2xl object-cover border border-line" />
          ) : (
            <span className="w-16 h-16 rounded-2xl bg-surface2 border border-line flex items-center justify-center"><Mic2 className="w-6 h-6 text-ink3" /></span>
          )}
          <label className={cn("inline-flex items-center gap-2 bg-surface2 border border-line rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-accent/50 min-h-[44px]", uploading && "opacity-50 pointer-events-none")}>
            <ImagePlus className="w-4 h-4" /> {uploading ? "Envoi…" : "Choisir"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleImage(e.target.files[0])} />
          </label>
          {imagePath && <button type="button" onClick={() => setImagePath(null)} className="text-sm text-danger font-medium">Retirer</button>}
        </div>
      </Field>
      <Field label="Biographie (facultatif)">
        <TextArea value={biography} onChange={(e) => setBiography(e.target.value)} placeholder="Parcours, style, anecdotes…" />
      </Field>
      <Field label="Lien (site, réseaux…)">
        <TextInput value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </Field>
      <div className="flex gap-3 pt-3 pb-2">
        <Btn variant="subtle" className="flex-1" onClick={onClose}>Annuler</Btn>
        <Btn className="flex-1" onClick={submit} disabled={saving}>{saving ? "Enregistrement…" : artist ? "Enregistrer" : "Ajouter"}</Btn>
      </div>
    </Sheet>
  );
}

/* ================= Fiche artiste ================= */

function ArtistDetail({ artist, imageUrl, onClose, onEdit, onDeleted }: {
  artist: Artist;
  imageUrl: string | null;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [personalNote, setPersonalNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const wsId = workspace?.id ?? "";
  const shared = artist.owner_id === null;

  const songsQ = useQuery({
    queryKey: ["songs", wsId],
    queryFn: () => db.listSongs(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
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
  const ideasQ = useQuery({
    queryKey: ["ideas", wsId],
    queryFn: () => db.listIdeas(user!.id, wsId),
    enabled: !!user && !!wsId,
  });
  const notesQ = useQuery({
    queryKey: ["notes", wsId],
    queryFn: () => db.listNotes(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const artistSongs = (songsQ.data ?? []).filter((s) => s.artist_id === artist.id);
  const artistVideos = (resourcesQ.data ?? []).filter((r) => r.resource_type === "youtube" && r.title.toLowerCase().includes(artist.name.toLowerCase()));
  const artistProjects = (projectsQ.data ?? []).filter((p) => p.metadata?.artist === artist.id);
  const artistIdeas = (ideasQ.data ?? []).filter((i) => i.content?.artist === artist.id);
  const artistNotes = (notesQ.data ?? []).filter((n) => n.content?.artist === artist.id);

  const savePersonalNote = async () => {
    if (!user || !workspace || !personalNote.trim()) return;
    setSavingNote(true);
    try {
      await db.insertRow("notes", {
        owner_id: user.id,
        workspace_id: workspace.id,
        title: `Note — ${artist.name}`,
        content: { notes: personalNote.trim(), artist: artist.id },
      });
      setPersonalNote("");
      toast.ok("Note personnelle enregistrée");
      qc.invalidateQueries({ queryKey: ["notes"] });
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setSavingNote(false);
    }
  };

  const remove = async () => {
    if (!user) return;
    await db.moveToTrash(user.id, "artists", artist);
    toast.ok("Artiste déplacé dans la corbeille");
    setConfirmDelete(false);
    onDeleted();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] flex items-end lg:items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 34 }}
        className="relative w-full lg:max-w-3xl bg-surface border border-line rounded-t-3xl lg:rounded-3xl max-h-[94dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex-1 overflow-y-auto overscroll-contain pb-safe">
          {/* En-tête */}
          <div className="relative h-52 bg-gradient-to-br from-surface2 to-surface3 overflow-hidden">
            {imageUrl && <img src={imageUrl} alt="" className="w-full h-full object-cover opacity-70" />}
            <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent" />
            <div className="absolute top-3 right-3 flex gap-1.5">
              {!shared && <IconBtn label="Modifier" onClick={onEdit} className="w-10 h-10 bg-night/60 backdrop-blur"><Pencil className="w-4 h-4" /></IconBtn>}
              <IconBtn label="Fermer" onClick={onClose} className="w-10 h-10 bg-night/60 backdrop-blur"><XIcon /></IconBtn>
            </div>
            <div className="absolute bottom-4 left-5 right-5 flex items-end gap-4">
              <Avatar name={artist.name} size={72} imageUrl={imageUrl} />
              <div className="min-w-0 pb-1">
                <h2 className="font-display italic font-black uppercase text-4xl leading-none truncate">{artist.name}</h2>
                <div className="flex gap-1.5 mt-2">
                  {shared && <Pill color="#94A0AD"><Lock className="w-3 h-3" /> Catalogue commun — lecture seule</Pill>}
                  {artist.metadata?.url && (
                    <a href={artist.metadata.url} target="_blank" rel="noreferrer">
                      <Pill color="#19E0D5"><ExternalLink className="w-3 h-3" /> Lien</Pill>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-5 py-5 space-y-6">
            {artist.biography && (
              <p className="text-[15px] text-ink2 leading-relaxed">{artist.biography}</p>
            )}

            <DetailSection title="Morceaux" icon={Music} count={artistSongs.length}>
              {artistSongs.length === 0 ? <p className="text-sm text-ink3">Aucun morceau relié.</p> : (
                <ul className="space-y-1.5">
                  {artistSongs.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                      <Music className="w-4 h-4 text-ink2 shrink-0" />
                      <span className="flex-1 truncate text-sm font-medium">{s.title}</span>
                      <span className="text-xs text-ink3">{s.release_year ?? ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </DetailSection>

            <DetailSection title="Vidéos" icon={MonitorPlay} count={artistVideos.length}>
              {artistVideos.length === 0 ? <p className="text-sm text-ink3">Aucune vidéo trouvée avec ce nom.</p> : (
                <ul className="space-y-1.5">
                  {artistVideos.map((v) => (
                    <li key={v.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                      <MonitorPlay className="w-4 h-4 text-ink2 shrink-0" />
                      <span className="flex-1 truncate text-sm font-medium">{v.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </DetailSection>

            <DetailSection title="Projets" icon={Clapperboard} count={artistProjects.length}>
              {artistProjects.length === 0 ? <p className="text-sm text-ink3">Aucun projet relié.</p> : (
                <ul className="space-y-1.5">
                  {artistProjects.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                      <Clapperboard className="w-4 h-4 text-ink2 shrink-0" />
                      <span className="flex-1 truncate text-sm font-medium">{p.title}</span>
                      <Pill>{p.status ?? "—"}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </DetailSection>

            <DetailSection title="Concepts de Blind Test" icon={Lightbulb} count={artistIdeas.length}>
              {artistIdeas.length === 0 ? <p className="text-sm text-ink3">Aucun concept lié à cet artiste.</p> : (
                <ul className="space-y-1.5">
                  {artistIdeas.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-xl px-3.5 py-3">
                      <Lightbulb className="w-4 h-4 text-ink2 shrink-0" />
                      <span className="flex-1 truncate text-sm font-medium">{i.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </DetailSection>

            <DetailSection title="Notes personnelles" icon={NotebookPen} count={artistNotes.length}>
              {shared && (
                <p className="text-xs text-ink3 mb-3 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  Artiste du catalogue commun : vos notes personnelles sont enregistrées séparément, sans modifier l'artiste.
                </p>
              )}
              <div className="flex gap-2 mb-3">
                <TextInput
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  placeholder="Votre note sur cet artiste…"
                  onKeyDown={(e) => e.key === "Enter" && savePersonalNote()}
                />
                <Btn onClick={savePersonalNote} disabled={savingNote || !personalNote.trim()}>Ajouter</Btn>
              </div>
              {artistNotes.length === 0 ? <p className="text-sm text-ink3">Aucune note personnelle.</p> : (
                <ul className="space-y-1.5">
                  {artistNotes.map((n) => (
                    <li key={n.id} className="bg-surface2 border border-line rounded-xl px-3.5 py-3 text-sm">
                      {n.content?.notes ?? "—"}
                    </li>
                  ))}
                </ul>
              )}
            </DetailSection>

            {!shared && (
              <Btn variant="danger" onClick={() => setConfirmDelete(true)} className="w-full">
                <Trash2 className="w-4 h-4" /> Mettre à la corbeille
              </Btn>
            )}
          </div>
        </div>

        <Confirm
          open={confirmDelete}
          title="Supprimer l'artiste ?"
          message={`« ${artist.name} » sera déplacé dans la corbeille.`}
          confirmLabel="Mettre à la corbeille"
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      </motion.div>
    </motion.div>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function DetailSection({ title, icon: Icon, count, children }: {
  title: string; icon: React.ComponentType<{ className?: string }>; count: number; children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="flex items-center gap-2 font-display italic font-extrabold uppercase text-lg mb-3">
        <Icon className="w-4 h-4 text-accent" /> {title}
        <span className="text-sm text-ink3 font-sans font-semibold">· {count}</span>
      </h3>
      {children}
    </section>
  );
}
