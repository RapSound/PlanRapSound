import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, ExternalLink, Link2, Music, Play, Plus, Search, Trash2, TriangleAlert, X } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { navigate, useRoute } from "../../app/router";
import { Badge, Btn, Chip, Empty, Field, Input, Modal, Select, TextArea, cx } from "../../components/ui";
import { createSong, createVideo, loadProjects, loadResources } from "../../services/domain";
import { softDelete, type Row } from "../../services/core";
import { fetchOembed, parseVideoBatch, ytEmbed, ytThumb, ytWatch } from "../../lib/youtube";

export function VideosPage() {
  const app = useApp();
  const save = useSave();
  const route = useRoute();
  const resources = useRows("resources", loadResources);
  const projects = useRows("projects", loadProjects);

  const [raw, setRaw] = useState("");
  const [projectId, setProjectId] = useState("");
  const [notes, setNotes] = useState("");
  const [fetching, setFetching] = useState(false);
  const [meta, setMeta] = useState<Record<string, { title: string; channel: string; manual: boolean }>>({});
  const [playing, setPlaying] = useState<Row | null>(null);
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("tous");
  const [q, setQ] = useState("");

  useEffect(() => {
    if (route.query.nouveau) {
      setAdding(true);
      navigate("/videos");
    }
  }, [route.query.nouveau]);

  const all = (resources.data ?? []).filter((r) => r.resource_type === "youtube");
  const existingIds = useMemo(
    () => all.map((r) => r.metadata?.videoId).filter(Boolean) as string[],
    [all],
  );

  const preview = useMemo(() => {
    if (!raw.trim()) return null;
    const batch = parseVideoBatch(raw, existingIds);
    return {
      ...batch,
      rows: batch.ids.map((id) => ({ id, dup: existingIds.includes(id), info: meta[id] })),
    };
  }, [raw, meta, existingIds]);

  useEffect(() => {
    if (!preview || preview.ids.length === 0) return;
    let alive = true;
    setFetching(true);
    const missing = preview.ids.filter((id) => !meta[id]);
    if (!missing.length) {
      setFetching(false);
      return;
    }
    Promise.all(
      missing.map(async (id) => {
        const o = await fetchOembed(id);
        return [id, o ? { title: o.title, channel: o.channel, manual: false } : { title: "", channel: "", manual: true }] as const;
      }),
    ).then((pairs) => {
      if (!alive) return;
      setMeta((m) => ({ ...m, ...Object.fromEntries(pairs) }));
      setFetching(false);
    });
    return () => {
      alive = false;
    };
  }, [preview?.ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!preview?.ids.length) return;
    let created = 0;
    for (const id of preview.ids) {
      const info = meta[id];
      const res = await save(
        () =>
          createVideo(app.ctx, {
            videoId: id,
            title: info?.title || `Vidéo ${id}`,
            channel: info?.channel || "",
            source_url: ytWatch(id),
            project: projectId || null,
            notes: notes || undefined,
          }),
        {},
      );
      if (res.ok) created++;
    }
    if (created) {
      save(() => Promise.resolve(), { success: `${created} vidéo(s) enregistrée(s)` });
      setRaw("");
      setNotes("");
      setMeta({});
      setAdding(false);
      resources.refetch();
    }
  };

  const list = all.filter((r) => {
    if (q && !`${r.title} ${r.description ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === "shorts" && !String(r.source_url).includes("/shorts/")) return false;
    if (filter === "longs" && String(r.source_url).includes("/shorts/")) return false;
    if (filter.startsWith("projet:") && r.metadata?.project !== filter.slice(7)) return false;
    return true;
  });

  const P = projects.data ?? [];

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.length} vidéo(s) · YouTube uniquement (lecture, pas de téléchargement)`}
        title="Vidéos"
        actions={
          <Btn variant="signal" onClick={() => setAdding((v) => !v)}>
            {adding ? <X size={15} /> : <Plus size={15} />} {adding ? "Fermer" : "Coller une URL"}
          </Btn>
        }
      />

      {adding && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="rack mb-4 overflow-hidden rounded-[6px]"
        >
          <div className="p-4 sm:p-5">
            <p className="scre mb-2">Une ou plusieurs URL · watch?v= · youtu.be · shorts · embed · live</p>
            <TextArea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={"https://www.youtube.com/watch?v=...\nhttps://youtu.be/..."}
              className="min-h-[86px] font-mono text-xs"
            />

            {preview && (
              <div className="mt-4 rounded-[5px] border border-engrave bg-[#0b0e12] p-3">
                <div className="mb-2 flex flex-wrap items-center gap-3">
                  <span className="scre text-signal">{preview.ids.length} valide(s)</span>
                  {!!preview.doublons.length && <span className="scre text-clip">{preview.doublons.length} doublon(s)</span>}
                  {!!preview.invalid.length && <span className="scre text-clip">{preview.invalid.length} URL illisible(s)</span>}
                  {fetching && <span className="scre">récupération du titre…</span>}
                </div>
                {!!preview.invalid.length && (
                  <p className="mb-2 text-xs text-clip">Non reconnues : {preview.invalid.join(" · ")}</p>
                )}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                  {preview.rows.map((r) => (
                    <div key={r.id} className={cx("overflow-hidden rounded-[4px] border", r.dup ? "border-clip/50" : "border-engrave")}>
                      <span className="block aspect-video bg-[#0b0e12]">
                        <img src={ytThumb(r.id)} alt="" className="h-full w-full object-cover" loading="lazy" />
                      </span>
                      <span className="block px-2 py-1.5">
                        <span className="block truncate text-[11px] text-chalk">
                          {r.info?.manual ? "Titre à saisir" : r.info?.title || "…"}
                        </span>
                        <span className="scre block truncate text-[9px]">
                          {r.dup ? "déjà enregistrée" : r.info?.channel || r.id}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
                {preview && preview.rows.some((r) => r.info?.manual) && (
                  <p className="mt-2 flex items-start gap-2 text-xs text-screen">
                    <TriangleAlert size={13} className="mt-0.5 shrink-0 text-clip" />
                    oEmbed YouTube indisponible depuis ce navigateur : le titre sera saisi automatiquement
                    « Vidéo {idLabel(preview)} », modifiable ensuite dans la fiche.
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Rattacher à un projet">
                <Select value={projectId} onChange={setProjectId} placeholder="Aucun projet" options={P.map((p) => ({ value: p.id, label: p.title }))} />
              </Field>
              <Field label="Note facultative">
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contexte, idée de montage…" />
              </Field>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setRaw("")}>
                Effacer
              </Btn>
              <Btn variant="signal" onClick={submit} disabled={!preview?.ids.length} loading={fetching}>
                <Link2 size={15} /> Enregistrer {preview?.ids.length || ""}
              </Btn>
            </div>
          </div>
        </motion.div>
      )}

      {/* ------------------------------------------------------- filtres */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-screen" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une vidéo…" className="pl-9" />
        </div>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <Chip active={filter === "tous"} onClick={() => setFilter("tous")}>Toutes</Chip>
          <Chip active={filter === "shorts"} onClick={() => setFilter("shorts")}>Shorts</Chip>
          <Chip active={filter === "longs"} onClick={() => setFilter("longs")}>Format long</Chip>
          {P.slice(0, 4).map((p) => (
            <Chip key={p.id} active={filter === `projet:${p.id}`} onClick={() => setFilter(`projet:${p.id}`)}>
              {p.title}
            </Chip>
          ))}
        </div>
      </div>

      {resources.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rack aspect-video rounded-[6px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty
          art="wave"
          title={all.length ? "Aucune vidéo pour ce filtre" : "Aucune vidéo enregistrée"}
          action={
            <Btn variant="signal" onClick={() => setAdding(true)}>
              <Plus size={15} /> Coller une URL YouTube
            </Btn>
          }
        >
          Colle une URL YouTube : l'identifiant est validé (11 caractères), les doublons détectés, la miniature
          récupérée. Aucun téléchargement, aucune extraction d'audio.
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((r, i) => (
            <motion.button
              key={r.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.3) }}
              onClick={() => setPlaying(r)}
              className="group overflow-hidden rounded-[6px] border border-engrave bg-rack text-left transition-colors hover:border-signal/50"
            >
              <span className="relative block aspect-video overflow-hidden bg-[#0b0e12]">
                <img src={r.thumbnail_url || ytThumb(r.metadata?.videoId || "")} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center bg-void/0 transition group-hover:bg-void/45">
                  <span className="flex h-12 w-12 scale-75 items-center justify-center rounded-full border border-signal/60 bg-void/70 text-signal opacity-0 transition group-hover:scale-100 group-hover:opacity-100">
                    <Play size={20} fill="currentColor" />
                  </span>
                </span>
                {String(r.source_url).includes("/shorts/") && (
                  <span className="absolute top-2 left-2">
                    <Badge color="#FF7A1A">Short</Badge>
                  </span>
                )}
              </span>
              <span className="block p-3">
                <span className="line-clamp-2 block text-sm leading-snug text-chalk">{r.title}</span>
                <span className="mt-2 flex items-center justify-between">
                  <span className="scre truncate">{r.description || "chaîne inconnue"}</span>
                  {r.metadata?.project && (
                    <span className="scre shrink-0 text-signal">
                      {P.find((p) => p.id === r.metadata.project)?.title ?? "projet"}
                    </span>
                  )}
                </span>
              </span>
            </motion.button>
          ))}
        </div>
      )}

      <PlayerModal
        row={playing}
        projects={P}
        onClose={() => setPlaying(null)}
        onSaved={() => {
          setPlaying(null);
          resources.refetch();
        }}
      />
    </Page>
  );
}

function idLabel(preview: { ids: string[] }) {
  return preview.ids.slice(0, 3).join(", ");
}

function PlayerModal({
  row,
  projects,
  onClose,
  onSaved,
}: {
  row: Row | null;
  projects: Row[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const app = useApp();
  const save = useSave();
  const [projectId, setProjectId] = useState("");
  const [song, setSong] = useState(false);
  const [songTitle, setSongTitle] = useState("");

  useEffect(() => {
    if (row) {
      setProjectId(row.metadata?.project || "");
      setSongTitle(String(row.title || "").slice(0, 80));
      setSong(false);
    }
  }, [row]);

  const videoId = row?.metadata?.videoId as string | undefined;

  const linkProject = async (pid: string) => {
    if (!row) return;
    setProjectId(pid);
    const ok = await save(
      () =>
        import("../../services/core").then((c) =>
          c.updateRow(
            "resources",
            row.id,
            { metadata: { ...(row.metadata || {}), project: pid || null } },
            row.updated_at,
          ),
        ),
      { success: pid ? "Vidéo rattachée au projet" : "Lien retiré" },
    );
    if (ok.ok) onSaved();
  };

  const makeSong = async () => {
    if (!row || !songTitle.trim()) return;
    const ok = await save(
      () =>
        createSong(app.ctx, {
          title: songTitle.trim(),
          youtube_url: videoId ? ytWatch(videoId) : row.source_url,
          metadata: { project: row.metadata?.project || null, video: row.id },
          verification_status: "unverified",
        }),
      { success: "Morceau créé depuis la vidéo" },
    );
    if (ok.ok) {
      setSong(false);
      onSaved();
      navigate("/morceaux");
    }
  };

  const remove = async () => {
    if (!row) return;
    const ok = await save(() => softDelete("resources", row), { success: "Vidéo envoyée à la corbeille" });
    if (ok.ok) onSaved();
  };

  return (
    <Modal open={!!row} onClose={onClose} wide title={row?.title} subtitle={row?.description || undefined}>
      {row && (
        <div className="flex flex-col gap-4">
          <div className="aspect-video w-full overflow-hidden rounded-[5px] border border-engrave bg-black">
            {videoId ? (
              <iframe
                key={videoId}
                src={ytEmbed(videoId)}
                title={row.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-screen">Identifiant vidéo introuvable.</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Rattacher à un projet">
              <Select value={projectId} onChange={linkProject} placeholder="Aucun" options={projects.map((p) => ({ value: p.id, label: p.title }))} />
            </Field>
            <div className="flex items-end gap-2">
              <a
                href={row.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[4px] border border-engrave bg-plate text-sm text-chalk hover:border-signal/50"
              >
                <ExternalLink size={15} /> Ouvrir sur YouTube
              </a>
            </div>
          </div>

          <div className="rounded-[5px] border border-engrave bg-[#0b0e12] p-3">
            {!song ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-screen">Réutiliser la fiche comme morceau du catalogue.</p>
                <Btn size="sm" onClick={() => setSong(true)}>
                  <Music size={14} /> Créer un morceau depuis cette vidéo
                </Btn>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Field label="Titre du morceau">
                  <Input value={songTitle} onChange={(e) => setSongTitle(e.target.value)} autoFocus />
                </Field>
                <div className="flex justify-end gap-2">
                  <Btn size="sm" variant="ghost" onClick={() => setSong(false)}>Annuler</Btn>
                  <Btn size="sm" variant="signal" onClick={makeSong}>
                    <Check size={14} /> Créer
                  </Btn>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between border-t border-engrave pt-3">
            <Btn size="sm" variant="danger" onClick={remove}>
              <Trash2 size={14} /> Corbeille
            </Btn>
            <span className="scre self-center">{row.metadata?.videoId}</span>
          </div>
        </div>
      )}
    </Modal>
  );
}


