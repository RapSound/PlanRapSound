import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, ExternalLink, Music, Plus, Search, Trash2, X } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Empty, Field, Input, Modal, Select, TextArea, cx } from "../../components/ui";
import { createArtist, createSong, loadAllArtists, loadProjects, loadSongs, update as updateRow } from "../../services/domain";
import { signedUrl, softDelete, type Row } from "../../services/core";
import { durationLabel, minutesLabel } from "../../lib/dates";

const YEARS = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() - i));

export function SongsPage() {
  const route = useRoute();
  const songs = useRows("songs", loadSongs);
  const artists = useRows("artists-all", loadAllArtists);
  const projects = useRows("projects", loadProjects);

  const [q, setQ] = useState("");
  const [artist, setArtist] = useState("");
  const [year, setYear] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);

  useEffect(() => {
    if (route.query.nouveau) {
      setEditing({ __new: true } as any);
      navigate("/morceaux");
    }
  }, [route.query.nouveau]);

  const all = songs.data ?? [];
  const A = artists.data ?? [];

  const list = all.filter((s) => {
    if (artist && s.artist_id !== artist) return false;
    if (year && String(s.release_year) !== year) return false;
    if (q && !`${s.title} ${s.album ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const artistName = (id?: string | null) => A.find((a) => a.id === id)?.name ?? "";

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.length} morceau(x) · bibliothèque`}
        title="Morceaux"
        actions={
          <Btn variant="signal" onClick={() => setEditing({ __new: true } as any)}>
            <Plus size={15} /> Nouveau
          </Btn>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-screen" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre ou album…" className="pl-9" />
        </div>
        <Select value={artist} onChange={setArtist} placeholder="Tous les artistes" options={A.map((a) => ({ value: a.id, label: a.name }))} className="w-auto min-w-[170px]" />
        <Select value={year} onChange={setYear} placeholder="Toutes les années" options={YEARS.map((y) => ({ value: y, label: y }))} className="w-auto min-w-[150px]" />
        {(artist || year || q) && (
          <Btn size="sm" variant="ghost" onClick={() => { setArtist(""); setYear(""); setQ(""); }}>
            <X size={13} /> Réinitialiser
          </Btn>
        )}
      </div>

      {songs.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="rack rounded-[6px] p-3">
              <div className="aspect-square w-full animate-pulse rounded bg-[#15191f]" />
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty art="cassette" title="Bibliothèque vide" action={<Btn variant="signal" onClick={() => setEditing({ __new: true } as any)}>Ajouter un morceau</Btn>}>
          Titre, artiste, album, année, liens YouTube et Spotify, pochette et statut de vérification.
        </Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((s, i) => (
            <SongCard key={s.id} row={s} index={i} artistName={artistName(s.artist_id)} onOpen={() => setEditing(s)} />
          ))}
        </div>
      )}

      <SongForm
        row={editing}
        artists={A}
        projects={projects.data ?? []}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          songs.refetch();
          artists.refetch();
        }}
      />
    </Page>
  );
}

function SongCard({ row, index, artistName, onOpen }: { row: Row; index: number; artistName: string; onOpen: () => void }) {
  const [cover, setCover] = useState<string | null>(null);
  const ytId = useMemo(() => {
    const m = /(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/.exec(row.youtube_url || "");
    return m?.[1] ?? null;
  }, [row.youtube_url]);

  useEffect(() => {
    let alive = true;
    if (row.cover_path) signedUrl(row.cover_path).then((u) => alive && setCover(u));
    else setCover(null);
    return () => {
      alive = false;
    };
  }, [row.cover_path]);

  const src = cover || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null);

  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.02, 0.3) }}
      onClick={onOpen}
      className="group overflow-hidden rounded-[6px] border border-engrave bg-rack p-3 text-left transition-colors hover:border-signal/50"
    >
      <span className="relative block aspect-square overflow-hidden rounded-[4px] bg-[#0b0e12]">
        {src ? (
          <img src={src} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2">
            <span className="font-display text-5xl font-extrabold text-engrave uppercase italic">
              {(artistName || row.title || "?")[0]}
            </span>
            <Music size={20} className="text-engrave" />
          </span>
        )}
        {row.verification_status === "verified" && (
          <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-signal text-void">
            <Check size={13} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="mt-2.5 block truncate font-display text-lg leading-tight font-extrabold text-chalk uppercase italic">
        {row.title}
      </span>
      <span className="mt-0.5 block truncate text-xs text-screen">{artistName || "Artiste non lié"}</span>
      <span className="mt-1.5 flex items-center justify-between">
        <span className="scre">{row.release_year || row.album || "—"}</span>
        <span className="tnum scre">{durationLabel(row.duration_seconds)}</span>
      </span>
    </motion.button>
  );
}

function SongForm({
  row,
  artists,
  projects,
  onClose,
  onSaved,
}: {
  row: Row | null;
  artists: Row[];
  projects: Row[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const app = useApp();
  const save = useSave();
  const isNew = !!row?.__new;
  const [title, setTitle] = useState("");
  const [artistId, setArtistId] = useState("");
  const [newArtist, setNewArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [year, setYear] = useState("");
  const [duration, setDuration] = useState("");
  const [youtube, setYoutube] = useState("");
  const [spotify, setSpotify] = useState("");
  const [notes, setNotes] = useState("");
  const [verify, setVerify] = useState("unverified");
  const [projectId, setProjectId] = useState("");
  const [cover, setCover] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!row) return;
    if (isNew) {
      setTitle(""); setArtistId(""); setAlbum(""); setYear(""); setDuration("");
      setYoutube(""); setSpotify(""); setNotes(""); setVerify("unverified"); setProjectId(""); setCover(null); setNewArtist("");
    } else {
      setTitle(row.title || "");
      setArtistId(row.artist_id || "");
      setAlbum(row.album || "");
      setYear(row.release_year ? String(row.release_year) : "");
      setDuration(row.duration_seconds ? `${Math.floor(row.duration_seconds / 60)}:${String(row.duration_seconds % 60).padStart(2, "0")}` : "");
      setYoutube(row.youtube_url || "");
      setSpotify(row.spotify_url || "");
      setNotes(row.notes || "");
      setVerify(row.verification_status || "unverified");
      setProjectId(row.metadata?.project || "");
      setCover(null);
    }
  }, [row, isNew]);

  const submit = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      let aid = artistId || null;
      if (!aid && newArtist.trim()) {
        try {
          const a = await createArtist(app.ctx, { name: newArtist.trim() });
          aid = a.id;
        } catch {
          const found = artists.find((x) => x.name.toLowerCase() === newArtist.trim().toLowerCase());
          aid = found?.id ?? null;
        }
      }
      let coverPath = row?.cover_path ?? null;
      if (cover) {
        const { uploadFile } = await import("../../services/core");
        coverPath = await uploadFile(app.uid, cover);
      }
      const [m, s] = duration.split(":").map(Number);
      const seconds = duration ? (isNaN(m) ? null : m * 60 + (s || 0)) : null;
      const payload = {
        title: title.trim(),
        artist_id: aid,
        album: album.trim() || null,
        release_year: year ? Number(year) : null,
        duration_seconds: seconds,
        youtube_url: youtube.trim() || null,
        spotify_url: spotify.trim() || null,
        cover_path: coverPath,
        notes: notes.trim() || null,
        verification_status: verify,
        metadata: { project: projectId || null },
      };
      const res = row && !isNew
        ? await save(() => updateRow(app.ctx, "songs", row.id, payload, row.updated_at, "songs", row), { success: "Morceau mis à jour" })
        : await save(() => createSong(app.ctx, payload), { success: "Morceau ajouté" });
      if (res.ok) onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!row}
      onClose={onClose}
      wide
      title={isNew ? "Nouveau morceau" : "Modifier le morceau"}
      footer={
        <>
          {row && !isNew && (
            <Btn variant="danger" onClick={async () => { const ok = await save(() => softDelete("songs", row), { success: "Morceau envoyé à la corbeille" }); if (ok.ok) onSaved(); }}>
              <Trash2 size={14} />
            </Btn>
          )}
          <div className="flex-1" />
          <Btn variant="signal" loading={busy} onClick={submit} disabled={!title.trim()}>
            <Check size={15} /> Enregistrer
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Titre *">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du morceau" autoFocus />
          </Field>
          <Field label="Artiste">
            <Select value={artistId} onChange={setArtistId} placeholder="Choisir…" options={artists.map((a) => ({ value: a.id, label: a.name }))} />
          </Field>
          {!artistId && (
            <Field label="…ou nouvel artiste" hint="Refusé si déjà présent au catalogue">
              <Input value={newArtist} onChange={(e) => setNewArtist(e.target.value)} placeholder="Nom de l'artiste" />
            </Field>
          )}
          <Field label="Album">
            <Input value={album} onChange={(e) => setAlbum(e.target.value)} placeholder="Album ou compilation" />
          </Field>
          <Field label="Année">
            <Select value={year} onChange={setYear} placeholder="—" options={YEARS.map((y) => ({ value: y, label: y }))} />
          </Field>
          <Field label="Durée" hint="mm:ss">
            <Input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="3:42" inputMode="numeric" />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="URL YouTube">
            <Input value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="https://youtube.com/watch?v=…" />
          </Field>
          <Field label="URL Spotify">
            <Input value={spotify} onChange={(e) => setSpotify(e.target.value)} placeholder="https://open.spotify.com/…" />
          </Field>
          <Field label="Pochette">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCover(e.target.files?.[0] ?? null)}
              className="h-11 w-full rounded-[4px] border border-engrave bg-[#0b0e12] px-3 text-xs text-screen file:mr-3 file:rounded-[3px] file:border-0 file:bg-plate file:px-3 file:py-1.5 file:text-xs file:text-chalk"
            />
          </Field>
          <Field label="Vérification">
            <Select
              value={verify}
              onChange={setVerify}
              options={[
                { value: "unverified", label: "Non vérifié" },
                { value: "verified", label: "Vérifié" },
                { value: "disputed", label: "À revoir" },
              ]}
            />
          </Field>
          <Field label="Projet lié">
            <Select value={projectId} onChange={setProjectId} placeholder="Aucun" options={projects.map((p) => ({ value: p.id, label: p.title }))} />
          </Field>
        </div>

        <Field label="Notes">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Versions, samples, intentions…" />
        </Field>

        <div className="flex flex-wrap gap-2">
          {youtube && (
            <a href={youtube} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-engrave px-3 text-xs text-screen hover:text-chalk">
              <ExternalLink size={13} /> YouTube
            </a>
          )}
          {spotify && (
            <a href={spotify} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-engrave px-3 text-xs text-screen hover:text-chalk">
              <ExternalLink size={13} /> Spotify
            </a>
          )}
          <Badge color="#94A0AD">{minutesLabel(null) || "fiche morceau"}</Badge>
        </div>
      </div>
    </Modal>
  );
}

export { cx, navigate };
