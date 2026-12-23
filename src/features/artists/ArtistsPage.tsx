import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Check, ExternalLink, Music, Pencil, Plus, Search, ShieldCheck, StickyNote, Trash2 } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Empty, Field, Input, Modal, TextArea } from "../../components/ui";
import {
  createArtist,
  loadAllArtists,
  loadNotes,
  loadProjects,
  loadResources,
  loadSongs,
  update as updateRow,
} from "../../services/domain";
import { signedUrl, softDelete, type Row } from "../../services/core";

const ACCENTS = ["#19E0D5", "#FF7A1A", "#8b5cf6", "#0ea5e9", "#ec4899", "#f59e0b", "#10b981"];

function accentFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return ACCENTS[h % ACCENTS.length];
}

export function ArtistTile({ row, onOpen }: { row: Row; onOpen: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (row.image_path) signedUrl(row.image_path).then((u) => alive && setUrl(u));
    else setUrl(null);
    return () => {
      alive = false;
    };
  }, [row.image_path]);
  const accent = accentFor(row.name || "?");
  const initials = String(row.name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <motion.button
      whileHover={{ y: -4 }}
      onClick={onOpen}
      className="group overflow-hidden rounded-[6px] border border-engrave bg-rack text-left transition-colors hover:border-signal/50"
    >
      <span className="relative block aspect-[4/5] overflow-hidden bg-[#0b0e12]">
        {url ? (
          <img src={url} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.04]" />
        ) : (
          <span
            className="flex h-full w-full items-center justify-center"
            style={{ background: `radial-gradient(120% 100% at 50% 0%, ${accent}22, #0b0e12 70%)` }}
          >
            <span className="font-display text-[4.5rem] leading-none font-extrabold italic" style={{ color: accent, opacity: 0.9 }}>
              {initials}
            </span>
          </span>
        )}
        {row.owner_id == null && (
          <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full border border-engrave bg-void/80 text-signal" title="Catalogue commun">
            <ShieldCheck size={13} />
          </span>
        )}
      </span>
      <span className="flex items-center justify-between gap-2 p-3">
        <span className="truncate font-display text-xl leading-tight font-extrabold text-chalk uppercase italic">{row.name}</span>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} />
      </span>
    </motion.button>
  );
}

export function ArtistsPage() {
  const route = useRoute();
  const artists = useRows("artists-all", loadAllArtists);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (route.query.nouveau) {
      setCreating(true);
      navigate("/artistes");
    }
  }, [route.query.nouveau]);

  const all = artists.data ?? [];
  const list = all.filter((a) => a.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.length} artiste(s) · catalogue commun en lecture seule`}
        title="Artistes"
        actions={
          <Btn variant="signal" onClick={() => setCreating(true)}>
            <Plus size={15} /> Nouvel artiste
          </Btn>
        }
      >
        <p className="mt-1 max-w-xl text-sm text-screen">
          Les 41 noms du catalogue sont déjà en base : on ne les réinsère jamais. Les doublons sont refusés à la
          création.
        </p>
      </PageHeader>

      <div className="relative mb-4 max-w-md">
        <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-screen" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un artiste…" className="pl-9" />
      </div>

      {artists.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="rack aspect-[4/5] rounded-[6px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty art="cassette" title="Aucun résultat" action={<Btn variant="signal" onClick={() => setCreating(true)}>Créer un artiste</Btn>}>
          Essaie une autre orthographe ou crée la fiche — le contrôle de doublon t'y aide.
        </Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((a) => (
            <ArtistTile key={a.id} row={a} onOpen={() => navigate(`/artistes/${a.id}`)} />
          ))}
        </div>
      )}

      <ArtistForm open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); artists.refetch(); }} />
    </Page>
  );
}

function ArtistForm({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const save = useSave();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const res = await save(() => createArtist(app.ctx, { name: name.trim(), biography: bio.trim() || null, url: url.trim() || null }), {
      success: "Artiste créé",
    });
    setBusy(false);
    if (res.ok) {
      setName(""); setBio(""); setUrl("");
      onSaved();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nouvel artiste"
      subtitle="Le nom est vérifié dans tout le catalogue"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
          <div className="flex-1" />
          <Btn variant="signal" loading={busy} onClick={submit} disabled={!name.trim()}>
            <Check size={15} /> Créer
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nom *">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom de l'artiste" autoFocus />
        </Field>
        <Field label="Biographie" hint="Facultative — aucune donnée n'est inventée">
          <TextArea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Ce que tu en sais, tes sources…" />
        </Field>
        <Field label="Lien">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </Field>
      </div>
    </Modal>
  );
}

export function ArtistDetail({ id }: { id: string }) {
  const app = useApp();
  const save = useSave();
  const artists = useRows("artists-all", loadAllArtists);
  const songs = useRows("songs", loadSongs);
  const projects = useRows("projects", loadProjects);
  const resources = useRows("resources", loadResources);
  const notes = useRows("notes", loadNotes);

  const [edit, setEdit] = useState(false);
  const [note, setNote] = useState("");

  const artist = (artists.data ?? []).find((a) => a.id === id);
  const readOnly = artist?.owner_id == null;
  const mine = artist?.owner_id != null;

  const artistSongs = (songs.data ?? []).filter((s) => s.artist_id === id);
  const artistProjects = (projects.data ?? []).filter((p) => p.metadata?.artist === id);
  const artistVideos = (resources.data ?? []).filter((r) => r.metadata?.artist === id || r.metadata?.channel === artist?.name);
  const artistNotes = (notes.data ?? []).filter((n) => n.content?.artist === id);

  if (artists.isLoading)
    return (
      <Page>
        <div className="rack aspect-[4/5] max-w-sm rounded-[6px]" />
      </Page>
    );
  if (!artist)
    return (
      <Page>
        <Empty art="folder" title="Artiste introuvable" action={<Btn onClick={() => navigate("/artistes")}>Retour au catalogue</Btn>} />
      </Page>
    );

  const addNote = async () => {
    if (!note.trim()) return;
    const { createNote } = await import("../../services/domain");
    const res = await save(
      () => createNote(app.ctx, { title: `Note — ${artist.name}`, content: { notes: note, artist: artist.id, project: null } }),
      { success: "Note personnelle enregistrée" },
    );
    if (res.ok) {
      setNote("");
      notes.refetch();
    }
  };

  const accent = accentFor(artist.name);

  return (
    <div>
      <section className="relative isolate overflow-hidden border-b border-engrave">
        <div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(90% 120% at 80% 0%, ${accent}55, transparent 65%)` }} />
        <div className="grain-layer" />
        <div className="relative mx-auto w-full max-w-[1440px] px-4 pt-4 pb-6 sm:px-6 sm:pt-6">
          <button onClick={() => navigate("/artistes")} className="scre flex items-center gap-1.5 hover:text-chalk">
            <ArrowLeft size={13} /> Artistes
          </button>
          <div className="mt-4 flex flex-wrap items-end gap-5">
            <span className="h-28 w-28 shrink-0 overflow-hidden rounded-[6px] border border-engrave">
              <ArtistTile row={artist} onOpen={() => {}} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge color={readOnly ? "#19E0D5" : "#FF7A1A"}>
                  {readOnly ? "Catalogue commun · lecture seule" : "Fiche personnelle"}
                </Badge>
                <span className="scre">{artistSongs.length} morceau(x)</span>
              </div>
              <h1 className="display mt-2 text-[clamp(2.2rem,9vw,4.4rem)] text-chalk">{artist.name}</h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-screen">
                {artist.biography || "Aucune biographie renseignée."}
              </p>
            </div>
            <div className="flex gap-2">
              {mine && (
                <Btn onClick={() => setEdit(true)}>
                  <Pencil size={14} /> Modifier
                </Btn>
              )}
              {artist.url && (
                <a
                  href={artist.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-[4px] border border-engrave bg-plate px-4 text-sm text-chalk hover:border-signal/50"
                >
                  <ExternalLink size={15} /> Lien
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <Page className="pt-5">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="rack rounded-[6px] p-5 lg:col-span-5">
            <p className="scre mb-3 flex items-center gap-2">
              <Music size={13} /> Morceaux
            </p>
            {artistSongs.length === 0 ? (
              <p className="text-sm text-screen">Aucun morceau rattaché.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {artistSongs.map((s) => (
                  <li key={s.id}>
                    <button onClick={() => navigate("/morceaux")} className="flex w-full items-center gap-3 rounded-[4px] px-2 py-2 text-left hover:bg-[#0e1218]">
                      <span className="flex-1 truncate text-sm text-chalk">{s.title}</span>
                      <span className="scre">{s.release_year || ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <p className="scre mt-5 mb-3 flex items-center gap-2">
              <StickyNote size={13} /> Projets
            </p>
            {artistProjects.length === 0 ? (
              <p className="text-sm text-screen">Aucun projet lié.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {artistProjects.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => navigate(`/projets/${p.id}`)} className="w-full truncate rounded-[4px] px-2 py-2 text-left text-sm text-chalk hover:bg-[#0e1218]">
                      {p.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rack rounded-[6px] p-5 lg:col-span-7">
            <p className="scre mb-3">Note personnelle</p>
            <p className="mb-3 text-xs leading-relaxed text-screen">
              La fiche du catalogue commun reste intacte : ton texte part dans ton carnet, rattaché à l'artiste.
            </p>
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Concept de blind test, anecdotes à vérifier, angles…" />
            <div className="mt-2 flex justify-end">
              <Btn variant="signal" size="sm" onClick={addNote} disabled={!note.trim()}>
                Enregistrer la note
              </Btn>
            </div>

            <ul className="mt-4 flex flex-col gap-2">
              {artistNotes.map((n) => (
                <li key={n.id}>
                  <button onClick={() => navigate(`/carnet/${n.id}`)} className="w-full rounded-[5px] border border-engrave px-3 py-2.5 text-left hover:border-signal/50">
                    <span className="block truncate text-sm text-chalk">{n.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-screen">
                      {String(n.content?.notes ?? "").replace(/<[^>]+>/g, " ").slice(0, 110)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <p className="scre mt-5 mb-3">Vidéos liées</p>
            {artistVideos.length === 0 ? (
              <p className="text-sm text-screen">Aucune vidéo rattachée. Ajoute la chaîne ou le projet depuis le module Vidéos.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {artistVideos.map((v) => (
                  <button key={v.id} onClick={() => navigate("/videos")} className="overflow-hidden rounded-[5px] border border-engrave hover:border-signal/50">
                    <span className="block aspect-video bg-[#0b0e12]">
                      {v.thumbnail_url && <img src={v.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </span>
                    <span className="block truncate px-2 py-1.5 text-[11px] text-chalk">{v.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Page>

      <ArtistEdit open={edit} row={artist} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); artists.refetch(); }} />
    </div>
  );
}

function ArtistEdit({ open, row, onClose, onSaved }: { open: boolean; row: Row; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const save = useSave();
  const [name, setName] = useState(row.name || "");
  const [bio, setBio] = useState(row.biography || "");
  const [url, setUrl] = useState(row.url || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(row.name || "");
      setBio(row.biography || "");
      setUrl(row.url || "");
    }
  }, [open, row]);

  const submit = async () => {
    setBusy(true);
    const res = await save(
      () => updateRow(app.ctx, "artists", row.id, { name: name.trim(), biography: bio.trim() || null, url: url.trim() || null }, row.updated_at, "artists", row),
      { success: "Artiste mis à jour" },
    );
    setBusy(false);
    if (res.ok) onSaved();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Modifier l'artiste"
      footer={
        <>
          <Btn variant="danger" onClick={async () => { const ok = await save(() => softDelete("artists", row), { success: "Artiste envoyé à la corbeille" }); if (ok.ok) onSaved(); }}>
            <Trash2 size={14} />
          </Btn>
          <div className="flex-1" />
          <Btn variant="signal" loading={busy} onClick={submit}>
            <Check size={15} /> Enregistrer
          </Btn>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nom">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Biographie">
          <TextArea value={bio} onChange={(e) => setBio(e.target.value)} />
        </Field>
        <Field label="Lien">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </Field>
      </div>
    </Modal>
  );
}
