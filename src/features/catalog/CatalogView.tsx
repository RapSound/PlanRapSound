import { motion } from "framer-motion";
import {
  AlertTriangle,
  Disc3,
  ExternalLink,
  Link2,
  Mic2,
  Music2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
  Tabs,
} from "../../components/ui";
import { extractYouTubeId, frShort, initials, slugify, ytThumbnail, ytWatch } from "../../lib/format";
import type { Artist, Song } from "../../lib/types";
import { useWorkspace, workspaceStore } from "../../services/workspace";

const STATUS_LABEL: Record<Artist["verification_status"], string> = {
  unverified: "À vérifier",
  verified: "Vérifié",
  disputed: "À contester",
};

export function CatalogView() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("vue") === "morceaux" ? "morceaux" : "artistes";
  const { state } = useWorkspace();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [selected, setSelected] = useState<Artist | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  useEffect(() => {
    const q = params.get("q");
    if (q) setQuery(q);
  }, [params]);

  const artists = useMemo(
    () => state.artists.filter((a) => !workspaceStore.isTrashed("artists", a.id)),
    [state.artists, state.trash],
  );
  const songs = useMemo(
    () => state.songs.filter((s) => !workspaceStore.isTrashed("songs", s.id)),
    [state.songs, state.trash],
  );

  const norm = (s: string) => slugify(s);
  const duplicates = useMemo(() => {
    const map = new Map<string, Artist[]>();
    artists.forEach((a) => {
      const k = norm(a.name);
      map.set(k, [...(map.get(k) ?? []), a]);
    });
    return [...map.values()].filter((g) => g.length > 1);
  }, [artists]);

  const filtered = artists.filter((a) => a.name.toLowerCase().includes(query.trim().toLowerCase()));

  const setTab = (k: string) => setParams({ vue: k });

  return (
    <div>
      <ModuleHeader
        eyebrow={`${artists.length} artistes · ${songs.length} morceaux`}
        title="Catalogue"
        subtitle="Catalogue commun en lecture seule, fiches vérifiables et bibliothèque de morceaux."
        actions={
          <Button variant="primary" onClick={() => setNewOpen(true)}>
            <UserPlus size={16} /> Nouvel artiste
          </Button>
        }
      />

      <Tabs
        tabs={[
          { key: "artistes", label: "Artistes", count: artists.length },
          { key: "morceaux", label: "Morceaux", count: songs.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "artistes" ? (
        <>
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un artiste…"
                className="h-10 pl-9"
                aria-label="Rechercher un artiste"
              />
            </div>
            <Badge tone="slate">Catalogue commun · lecture seule</Badge>
          </div>

          {duplicates.length > 0 && (
            <div className="mx-4 mt-4 flex gap-2.5 rounded-xl border border-[#f6ddb8] bg-[#fdf7ec] px-4 py-3 text-[13px] leading-5 text-[#8a5205] sm:mx-6 dark:border-[#4d320f] dark:bg-[#241a08] dark:text-[#fbbf24]">
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              <div>
                <strong className="font-semibold">{duplicates.length} doublon(s) potentiel(s)</strong> détecté(s)
                dans le catalogue :{" "}
                {duplicates.map((g) => g.map((a) => a.name).join(" / ")).join(" · ")}. Vérifie avant toute
                nouvelle entrée.
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <Panel className="m-4 sm:m-6">
              <EmptyState
                title="Aucun artiste trouvé"
                description="Le catalogue est composé des artistes déjà présents. Aucun n'est réinséré automatiquement."
                icon={<Mic2 size={44} strokeWidth={1.2} />}
              />
            </Panel>
          ) : (
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((a, i) => (
                <motion.button
                  key={a.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(i * 0.02, 0.2) }}
                  onClick={() => setSelected(a)}
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left transition-colors hover:border-linestrong hover:bg-surface2"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-[15px] font-bold text-surface">
                    {initials(a.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold">{a.name}</span>
                    <span className="mt-0.5 block text-[12px] text-ink2">
                      {songs.filter((s) => s.artist_id === a.id).length} morceau(x)
                    </span>
                  </span>
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      a.verification_status === "verified"
                        ? "bg-teal"
                        : a.verification_status === "disputed"
                          ? "bg-amber"
                          : "bg-[#cbd2d9]"
                    }`}
                    title={STATUS_LABEL[a.verification_status]}
                  />
                </motion.button>
              ))}
            </div>
          )}
        </>
      ) : (
        <SongsTab songs={songs} artists={artists} />
      )}

      <ArtistDetail artist={selected} onClose={() => setSelected(null)} songs={songs} />
      <NewArtist open={newOpen} onClose={() => setNewOpen(false)} existing={artists} />
    </div>
  );
}

function SongsTab({ songs, artists }: { songs: Song[]; artists: Artist[] }) {
  const [q, setQ] = useState("");
  const [artist, setArtist] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);

  const years = [...new Set(songs.map((s) => s.release_year).filter(Boolean) as number[])].sort((a, b) => b - a);

  const filtered = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(q.toLowerCase()) &&
      (!artist || s.artist_id === artist) &&
      (!year || String(s.release_year) === year) &&
      (!status || s.verification_status === status),
  );

  return (
    <>
      <div className="flex flex-wrap gap-2 border-b border-line px-4 py-3 sm:px-6">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre…" className="h-10 min-w-[160px] flex-1 sm:max-w-[240px]" aria-label="Filtrer par titre" />
        <Select value={artist} onChange={(e) => setArtist(e.target.value)} className="h-10 w-auto min-w-[150px]" aria-label="Filtrer par artiste">
          <option value="">Tous les artistes</option>
          {artists.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <Select value={year} onChange={(e) => setYear(e.target.value)} className="h-10 w-auto" aria-label="Filtrer par année">
          <option value="">Toutes les années</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-auto" aria-label="Filtrer par statut">
          <option value="">Tous les statuts</option>
          <option value="unverified">À vérifier</option>
          <option value="verified">Vérifié</option>
          <option value="disputed">À contester</option>
        </Select>
        <Button variant="primary" size="sm" className="ml-auto" onClick={() => setOpen(true)}>
          <Plus size={15} /> Morceau
        </Button>
      </div>

      {filtered.length === 0 ? (
        <Panel className="m-4 sm:m-6">
          <EmptyState
            title="Aucun morceau"
            description="Aucun titre n'est pré-rempli pour éviter les discographies inventées. Ajoute un morceau avec ses sources, ou crée-le depuis une vidéo YouTube."
            icon={<Disc3 size={44} strokeWidth={1.2} />}
          />
        </Panel>
      ) : (
        <Panel className="m-4 overflow-hidden sm:m-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-line bg-surface2">
                  {["Morceau", "Artiste", "Année", "Statut", "Liens", ""].map((h) => (
                    <th key={h} className="smallcaps px-4 py-2.5 text-[10px] text-ink2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => {
                  const a = artists.find((x) => x.id === s.artist_id);
                  return (
                    <tr key={s.id} className="hover:bg-surface2">
                      <td className="px-4 py-3">
                        <div className="text-[14px] font-semibold">{s.title}</div>
                        <div className="text-[12.5px] text-ink2">{s.album ?? "Album non renseigné"}</div>
                      </td>
                      <td className="px-4 py-3 text-[13.5px]">{a?.name ?? "—"}</td>
                      <td className="tnum px-4 py-3 text-[13.5px] text-ink2">{s.release_year ?? "—"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={s.verification_status === "verified" ? "teal" : s.verification_status === "disputed" ? "amber" : "neutral"}>
                          {STATUS_LABEL[s.verification_status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          {s.youtube_url && (
                            <a href={s.youtube_url} target="_blank" rel="noreferrer noopener" aria-label="YouTube" className="grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-surface">
                              <Link2 size={15} />
                            </a>
                          )}
                          {s.spotify_url && (
                            <a href={s.spotify_url} target="_blank" rel="noreferrer noopener" aria-label="Spotify" className="grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-surface">
                              <Music2 size={15} />
                            </a>
                          )}
                          {!s.youtube_url && !s.spotify_url && <span className="text-[12.5px] text-ink3">Aucun lien</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => workspaceStore.softDelete("songs", s.id)}
                          aria-label={`Supprimer ${s.title}`}
                          className="grid h-9 w-9 place-items-center rounded-full text-ink2 hover:text-[#b91c1c]"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <NewSong open={open} onClose={() => setOpen(false)} artists={artists} songs={songs} />
    </>
  );
}

function ArtistDetail({
  artist,
  onClose,
  songs,
}: {
  artist: Artist | null;
  onClose: () => void;
  songs: Song[];
}) {
  const [newSong, setNewSong] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!artist) return null;
  const owned = artist.owner_id !== null;
  const artistSongs = songs.filter((s) => s.artist_id === artist.id);
  const video = artistSongs.map((s) => extractYouTubeId(s.youtube_url ?? "")).find(Boolean);

  const addSong = () => {
    const id = extractYouTubeId(url);
    if (url.trim() && !id) {
      setError("Lien YouTube invalide : identifiant de 11 caractères attendu.");
      return;
    }
    if (artistSongs.some((s) => s.youtube_url && extractYouTubeId(s.youtube_url) === id)) {
      setError("Ce morceau est déjà présent dans la fiche.");
      return;
    }
    workspaceStore.insert<Song>("songs", {
      artist_id: artist.id,
      title: title.trim(),
      album: null,
      release_year: null,
      duration_seconds: null,
      youtube_url: id ? ytWatch(id) : null,
      spotify_url: null,
      cover_path: null,
      notes: null,
      verification_status: "unverified",
      metadata: {},
    });
    setTitle("");
    setUrl("");
    setError(null);
  };

  return (
    <Modal
      open={!!artist}
      onClose={onClose}
      title={artist.name}
      wide
      footer={<Button onClick={onClose}>Fermer</Button>}
    >
      <div className="space-y-5">
        <div className="flex items-start gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-ink text-xl font-bold text-surface">
            {initials(artist.name)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={artist.verification_status === "verified" ? "teal" : artist.verification_status === "disputed" ? "amber" : "neutral"}>
                {STATUS_LABEL[artist.verification_status]}
              </Badge>
              {!owned && <Badge tone="slate">Catalogue commun · lecture seule</Badge>}
            </div>
            <p className="mt-2 text-[13px] text-ink2">
              Fiche créée le {frShort(artist.created_at)} · {artistSongs.length} morceau(x) lié(s)
            </p>
          </div>
        </div>

        <div>
          <h3 className="smallcaps mb-1.5 text-[11px] text-ink2">Biographie</h3>
          {artist.biography ? (
            <p className="text-[14px] leading-6 text-ink2">{artist.biography}</p>
          ) : (
            <div className="rounded-lg border border-dashed border-line px-4 py-5 text-[13px] leading-5 text-ink3">
              Aucune biographie enregistrée. Aucune information n'est inventée : ajoute uniquement des
              contenus sourcés et vérifiables.
            </div>
          )}
        </div>

        <div>
          <h3 className="smallcaps mb-1.5 text-[11px] text-ink2">Notes internes</h3>
          <p className="text-[14px] leading-6 text-ink2">{artist.notes || "Aucune note."}</p>
        </div>

        {video && (
          <div>
            <h3 className="smallcaps mb-1.5 text-[11px] text-ink2">Aperçu vidéo</h3>
            <div className="relative aspect-video overflow-hidden rounded-lg border border-line bg-surface2">
              <img src={ytThumbnail(video)} alt="" className="h-full w-full object-cover" />
            </div>
          </div>
        )}

        <div className="border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="smallcaps text-[11px] text-ink2">Morceaux</h3>
            <Button size="sm" onClick={() => setNewSong((v) => !v)}>
              <Plus size={14} /> Ajouter
            </Button>
          </div>
          {artistSongs.length === 0 ? (
            <p className="text-[13px] text-ink3">Aucun morceau enregistré pour cet artiste.</p>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {artistSongs.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Music2 size={15} className="shrink-0 text-ink3" />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{s.title}</span>
                  <span className="text-[12.5px] text-ink2">{s.release_year ?? "—"}</span>
                  {s.youtube_url && (
                    <a href={s.youtube_url} target="_blank" rel="noreferrer noopener" aria-label="Ouvrir sur YouTube" className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface2">
                      <ExternalLink size={15} />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}

          {newSong && (
            <div className="mt-3 space-y-3 rounded-lg border border-line bg-surface2 p-3">
              <Field label="Titre du morceau">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre exact" className="h-10" />
              </Field>
              <Field label="Lien YouTube (facultatif)">
                <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/…" className="h-10" />
              </Field>
              {error && <p className="text-[13px] text-[#b00020] dark:text-[#ff9db1]">{error}</p>}
              <div className="flex gap-2">
                <Button size="sm" variant="primary" onClick={addSong} disabled={!title.trim()}>
                  Ajouter le morceau
                </Button>
                <Button size="sm" onClick={() => setNewSong(false)}>
                  Annuler
                </Button>
              </div>
            </div>
          )}
        </div>

        {!owned && (
          <p className="flex gap-2 rounded-lg bg-surface2 px-3 py-2.5 text-[12.5px] leading-5 text-ink2">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-teal" />
            Ce artiste appartient au catalogue commun : la fiche est en lecture seule. Tu peux y lier tes
            propres morceaux, mais pas modifier la ligne partagée.
          </p>
        )}
      </div>
    </Modal>
  );
}

function NewArtist({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: Artist[] }) {
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const dup = existing.find((a) => slugify(a.name) === slugify(name.trim()) && name.trim().length > 1);

  const submit = () => {
    if (!name.trim() || dup) return;
    workspaceStore.insert<Artist>("artists", {
      name: name.trim(),
      image_path: null,
      biography: null,
      notes: notes.trim() || null,
      verification_status: "unverified",
      metadata: {},
    });
    setName("");
    setNotes("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouvel artiste"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={submit} disabled={!name.trim() || !!dup}>
            Créer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nom" hint="Vérifie qu'il n'existe pas déjà dans le catalogue.">
          <Input value={name} autoFocus onChange={(e) => setName(e.target.value)} placeholder="Nom de l'artiste" />
        </Field>
        {dup && (
          <p className="flex gap-2 rounded-lg border border-[#f6c9c9] bg-[#fff2f2] px-3 py-2.5 text-[13px] text-[#b00020] dark:border-[#5c1226] dark:bg-[#2a0d14] dark:text-[#ff9db1]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            Doublon détecté : « {dup.name} » existe déjà (statut {STATUS_LABEL[dup.verification_status]}).
          </p>
        )}
        <Field label="Notes internes">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contexte, liens à vérifier…" />
        </Field>
        <p className="text-[12.5px] leading-5 text-ink3">
          La biographie reste vide tant qu'elle n'est pas vérifiée : aucune donnée n'est inventée.
        </p>
      </div>
    </Modal>
  );
}

function NewSong({
  open,
  onClose,
  artists,
  songs,
}: {
  open: boolean;
  onClose: () => void;
  artists: Artist[];
  songs: Song[];
}) {
  const [title, setTitle] = useState("");
  const [artistId, setArtistId] = useState("");
  const [year, setYear] = useState("");
  const [album, setAlbum] = useState("");
  const [youtube, setYoutube] = useState("");
  const [spotify, setSpotify] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const id = extractYouTubeId(youtube);
    if (youtube.trim() && !id) {
      setError("Lien YouTube invalide : identifiant de 11 caractères attendu.");
      return;
    }
    if (id && songs.some((s) => s.youtube_url && extractYouTubeId(s.youtube_url) === id)) {
      setError("Ce morceau est déjà enregistré avec cette vidéo.");
      return;
    }
    workspaceStore.insert<Song>("songs", {
      artist_id: artistId || null,
      title: title.trim(),
      album: album.trim() || null,
      release_year: year ? Number(year) : null,
      duration_seconds: null,
      youtube_url: id ? ytWatch(id) : null,
      spotify_url: spotify.trim() || null,
      cover_path: null,
      notes: null,
      verification_status: "unverified",
      metadata: {},
    });
    setTitle("");
    setAlbum("");
    setYear("");
    setYoutube("");
    setSpotify("");
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouveau morceau"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" onClick={submit} disabled={!title.trim()}>
            Ajouter
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Titre">
          <Input value={title} autoFocus onChange={(e) => setTitle(e.target.value)} placeholder="Titre du morceau" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Artiste">
            <Select value={artistId} onChange={(e) => setArtistId(e.target.value)}>
              <option value="">— Non renseigné —</option>
              {artists.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Année">
            <Input type="number" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2024" />
          </Field>
          <Field label="Album / projet">
            <Input value={album} onChange={(e) => setAlbum(e.target.value)} placeholder="Facultatif" />
          </Field>
          <Field label="Lien Spotify">
            <Input value={spotify} onChange={(e) => setSpotify(e.target.value)} placeholder="https://open.spotify.com/…" />
          </Field>
        </div>
        <Field label="Lien YouTube" hint="watch, youtu.be, shorts, embed ou live — 11 caractères.">
          <Input value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
        </Field>
        {error && (
          <p className="flex gap-2 rounded-lg border border-[#f6c9c9] bg-[#fff2f2] px-3 py-2.5 text-[13px] text-[#b00020] dark:border-[#5c1226] dark:bg-[#2a0d14] dark:text-[#ff9db1]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
