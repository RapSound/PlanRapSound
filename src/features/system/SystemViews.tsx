import {
  Download,
  FileJson,
  HardDriveDownload,
  LogOut,
  RotateCcw,
  Search as SearchIcon,
  ShieldAlert,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import JSZip from "jszip";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  ModuleHeader,
  Panel,
  SaveChip,
  Select,
  Toggle,
} from "../../components/ui";
import { frDate, nowISO, relative } from "../../lib/format";
import type { EntityType, NavigationItem, WorkspaceState } from "../../lib/types";
import { useAuth } from "../../app/AuthContext";
import { useWorkspace, workspaceStore } from "../../services/workspace";
import {
  ASSETS_BUCKET,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_PROJECT_REF,
  SUPABASE_REGION,
  SUPABASE_URL,
} from "../../services/supabase";

const ENTITY_LABEL: Record<EntityType, string> = {
  projects: "Projets",
  tasks: "Tâches",
  ideas: "Idées",
  events: "Événements",
  resources: "Ressources",
  songs: "Morceaux",
  artists: "Artistes",
  notes: "Notes",
};

/* ------------------------------- Recherche ------------------------------- */

export function SearchView() {
  const { state } = useWorkspace();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [] as { type: EntityType; id: string; label: string; sub: string }[];
    const out: { type: EntityType; id: string; label: string; sub: string }[] = [];
    const push = (type: EntityType, id: string, label: string, sub: string) => {
      if (label.toLowerCase().includes(needle) || sub.toLowerCase().includes(needle))
        out.push({ type, id, label, sub });
    };
    state.projects.forEach((p) => push("projects", p.id, p.title, p.description ?? p.status));
    state.tasks.forEach((t) => push("tasks", t.id, t.title, t.description ?? "Tâche"));
    state.ideas.forEach((i) => push("ideas", i.id, i.title, i.content?.notes ?? ""));
    state.notes.forEach((n) => push("notes", n.id, n.title ?? "Note sans titre", n.content?.notes ?? ""));
    state.artists.forEach((a) => push("artists", a.id, a.name, a.biography ?? "Catalogue commun"));
    state.songs.forEach((s) => push("songs", s.id, s.title, s.album ?? "Morceau"));
    state.resources.forEach((r) => push("resources", r.id, r.title, r.description ?? ""));
    state.events.forEach((e) => push("events", e.id, e.title, e.description ?? ""));
    return out;
  }, [q, state]);

  const byType = results.reduce<Record<string, typeof results>>((acc, r) => {
    (acc[r.type] ??= []).push(r);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-[1000px]">
      <ModuleHeader
        eyebrow={`${results.length} résultat${results.length > 1 ? "s" : ""}`}
        title="Recherche"
        subtitle="Tous les projets, tâches, idées, notes, artistes, morceaux, ressources et événements."
      />
      <div className="p-4 sm:p-6">
        <div className="relative">
          <SearchIcon size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink3" />
          <Input
            value={q}
            autoFocus
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tape un titre, un artiste, un mot-clé…"
            className="h-14 pl-12 text-[16px]"
            aria-label="Recherche globale"
          />
        </div>

        {q.trim() === "" ? (
          <Panel className="mt-4">
            <EmptyState
              title="Cherche partout"
              description="La recherche parcourt l'intégralité de l'espace. Ctrl/Cmd + K ouvre la palette de commandes."
              icon={<SearchIcon size={44} strokeWidth={1.2} />}
            />
          </Panel>
        ) : results.length === 0 ? (
          <Panel className="mt-4">
            <EmptyState
              title="Aucun résultat"
              description={`Rien ne correspond à « ${q} ». Essaie un autre mot-clé.`}
            />
          </Panel>
        ) : (
          <div className="mt-4 space-y-5">
            {Object.entries(byType).map(([type, rows]) => (
              <Panel key={type} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                  <h3 className="smallcaps text-[11px] text-ink2">{ENTITY_LABEL[type as EntityType]}</h3>
                  <span className="tnum text-[12px] text-ink3">{rows.length}</span>
                </div>
                <ul className="divide-y divide-line">
                  {rows.map((r) => (
                    <li key={`${r.type}-${r.id}`}>
                      <Link
                        to={
                          r.type === "projects"
                            ? `/projets/${r.id}`
                            : r.type === "tasks"
                              ? "/taches"
                              : r.type === "ideas"
                                ? "/idees"
                                : r.type === "notes"
                                  ? "/carnet"
                                  : r.type === "artists" || r.type === "songs"
                                    ? "/catalogue?vue=artistes"
                                    : r.type === "events"
                                      ? "/calendrier"
                                      : "/bibliotheque"
                        }
                        className="flex items-center gap-3 px-4 py-3 hover:bg-surface2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium">{r.label}</span>
                          <span className="block truncate text-[12.5px] text-ink2">{r.sub || "—"}</span>
                        </span>
                        <Badge tone="slate">{ENTITY_LABEL[r.type]}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------- Corbeille -------------------------------- */

export function TrashView() {
  const { state } = useWorkspace();
  const [confirm, setConfirm] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-[900px]">
      <ModuleHeader
        eyebrow={`${state.trash.length} élément${state.trash.length > 1 ? "s" : ""}`}
        title="Corbeille"
        subtitle="La ligne source est conservée. Restaurer supprime l'entrée corbeille ; purger supprime définitivement la ligne, ses tags, favoris et versions."
      />
      {state.trash.length === 0 ? (
        <Panel className="m-4 sm:m-6">
          <EmptyState
            title="Corbeille vide"
            description="Les éléments supprimés apparaîtront ici avant une éventuelle purge définitive."
            icon={<Trash2 size={44} strokeWidth={1.2} />}
          />
        </Panel>
      ) : (
        <div className="p-4 sm:p-6">
          <Panel className="overflow-hidden">
            <ul className="divide-y divide-line">
              {state.trash.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium">{t.label}</span>
                    <span className="block text-[12.5px] text-ink2">
                      {ENTITY_LABEL[t.entity_type]} · supprimé {relative(t.deleted_at)}
                    </span>
                  </span>
                  <Badge tone="slate">{ENTITY_LABEL[t.entity_type]}</Badge>
                  <Button size="sm" onClick={() => workspaceStore.restore(t.id)}>
                    <RotateCcw size={14} /> Restaurer
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setConfirm(t.id)}>
                    <Trash2 size={14} /> Purger
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
          <div className="mt-3 flex items-start gap-2 text-[12.5px] leading-5 text-ink3">
            <ShieldAlert size={15} className="mt-0.5 shrink-0" />
            La purge est irréversible : ligne source, entrée corbeille, entity_tags, favorites et
            content_versions sont supprimés.
          </div>
        </div>
      )}

      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <Panel className="w-full max-w-md p-5">
            <h3 className="text-[16px] font-semibold">Purger définitivement ?</h3>
            <p className="mt-2 text-[13.5px] leading-6 text-ink2">
              Cette action supprime la ligne et toutes ses métadonnées associées. Elle ne peut pas être
              annulée.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button onClick={() => setConfirm(null)}>Annuler</Button>
              <Button variant="primary" onClick={() => { workspaceStore.purge(confirm); setConfirm(null); }}>
                Purger
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Paramètres -------------------------------- */

type ImportMode = "merge" | "replace" | "cancel";

export function SettingsView() {
  const { state, save, saveMessage, conn } = useWorkspace();
  const { signOut, session } = useAuth();
  const navigate = useNavigate();
  const [importOpen, setImportOpen] = useState(false);
  const [importData, setImportData] = useState<WorkspaceState | null>(null);
  const [importName, setImportName] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const zipRef = useRef<HTMLInputElement>(null);

  const counts: [string, number][] = [
    ["Projets", state.projects.length],
    ["Tâches", state.tasks.length],
    ["Idées", state.ideas.length],
    ["Notes", state.notes.length],
    ["Artistes", state.artists.length],
    ["Morceaux", state.songs.length],
    ["Événements", state.events.length],
    ["Ressources", state.resources.length],
  ];

  const exportJson = () => {
    const payload = JSON.stringify(workspaceStore.exportPayload(), null, 2);
    download(new Blob([payload], { type: "application/json" }), `rapsound-studio-${Date.now()}.json`);
    setResult("Export JSON généré.");
  };

  const exportZip = async () => {
    const zip = new JSZip();
    zip.file(
      "manifeste.json",
      JSON.stringify(
        {
          format: 1,
          produit: "RapSound Studio",
          exporte_le: nowISO(),
          supabase: { ref: SUPABASE_PROJECT_REF, region: SUPABASE_REGION, bucket: ASSETS_BUCKET },
          tables: counts.map(([k, v]) => ({ table: k, lignes: v })),
        },
        null,
        2,
      ),
    );
    zip.file("data.json", JSON.stringify(workspaceStore.exportPayload(), null, 2));
    zip.file(
      "README.txt",
      "Archive RapSound Studio\n\n- data.json : export complet au format { format: 1, data: {...} }.\n- manifeste.json : inventaire de l'export.\n- Réimportable depuis Paramètres > Importer.\n",
    );
    const blob = await zip.generateAsync({ type: "blob" });
    download(blob, `rapsound-studio-${Date.now()}.zip`);
    setResult("Archive ZIP générée (data.json + manifeste).");
  };

  const onImportFile = async (file: File) => {
    setImportName(file.name);
    try {
      if (file.name.toLowerCase().endsWith(".zip")) {
        const JSZipLib = new JSZip();
        const zip = await JSZipLib.loadAsync(file);
        const entry = zip.file("data.json") ?? zip.file(/data\.json$/)[0];
        if (!entry) {
          setResult("Archive invalide : data.json introuvable.");
          return;
        }
        const text = await entry.async("string");
        const parsed = JSON.parse(text);
        setImportData(parsed.data ?? parsed);
      } else {
        const text = await file.text();
        const parsed = JSON.parse(text);
        setImportData(parsed.data ?? parsed);
      }
      setImportOpen(true);
    } catch {
      setResult("Fichier illisible : JSON ou ZIP attendu.");
    }
  };

  const applyImport = (mode: ImportMode) => {
    if (mode === "cancel" || !importData) {
      setImportOpen(false);
      setImportData(null);
      setResult("Import annulé.");
      return;
    }
    if (mode === "merge") {
      const { added, skipped } = workspaceStore.importPayload(importData, "merge");
      setResult(`Import fusionné : ${added} ajoutés, ${skipped} doublons ignorés.`);
    } else {
      workspaceStore.importPayload(importData, "replace");
      setResult("Espace remplacé par l'import (confirmation reçue).");
    }
    setImportOpen(false);
    setImportData(null);
  };

  return (
    <div className="mx-auto max-w-[900px]">
      <ModuleHeader
        eyebrow="Espace RapSound Studio"
        title="Paramètres"
        subtitle="Profil, apparence, export/import et session Supabase."
        actions={<SaveChip save={save} message={saveMessage} />}
      />

      <div className="space-y-4 p-4 sm:p-6">
        {/* Profil */}
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-4 py-2.5">
            <h3 className="smallcaps text-[11px] text-ink2">Profil</h3>
          </div>
          <div className="flex flex-wrap items-center gap-4 p-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-ink text-lg font-bold text-surface">
              {(state.profile.display_name || "R").slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-[220px] flex-1">
              <Field label="Nom affiché">
                <Input
                  value={state.profile.display_name}
                  onChange={(e) => workspaceStore.setProfileName(e.target.value)}
                  className="h-11"
                />
              </Field>
            </div>
            <div className="text-[13px] text-ink2">
              <div>{session?.user.email ?? "Session locale (hors ligne)"}</div>
              <div className="text-ink3">
                Connexion :{" "}
                {conn === "remote" ? "Supabase actif" : conn === "offline" ? "Hors ligne" : "Locale"}
              </div>
            </div>
          </div>
        </Panel>

        {/* Apparence */}
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-4 py-2.5">
            <h3 className="smallcaps text-[11px] text-ink2">Apparence et confort</h3>
          </div>
          <div className="divide-y divide-line px-4">
            <Toggle
              label="Thème sombre studio"
              description="Bascule l'interface en thème sombre. Le thème clair reste la valeur par défaut."
              checked={state.settings.theme === "dark"}
              onChange={(v) => workspaceStore.setSettings({ theme: v ? "dark" : "light" })}
            />
            <div className="flex items-center justify-between gap-4 py-3">
              <div>
                <div className="text-sm font-medium">Densité</div>
                <div className="mt-0.5 text-[12.5px] text-ink2">Réduit la hauteur des lignes de tableau.</div>
              </div>
              <Select
                value={state.settings.density}
                onChange={(e) =>
                  workspaceStore.setSettings({ density: e.target.value as "comfortable" | "compact" })
                }
                className="h-11 w-auto"
                aria-label="Densité"
              >
                <option value="comfortable">Confortable</option>
                <option value="compact">Compacte</option>
              </Select>
            </div>
            <Toggle
              label="Animations"
              description="Animations d'interface sobres (150–250 ms). Désactivées automatiquement si le système le demande."
              checked={state.settings.animations}
              onChange={(v) => workspaceStore.setSettings({ animations: v })}
            />
          </div>
        </Panel>

        {/* Navigation */}
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-4 py-2.5">
            <h3 className="smallcaps text-[11px] text-ink2">Navigation</h3>
            <p className="mt-0.5 text-[12.5px] text-ink3">
              Ordre et visibilité enregistrés dans la table <code>navigation_items</code>.
            </p>
          </div>
          <div className="divide-y divide-line px-4">
            {[...state.navigation_items]
              .sort((a, b) => a.position - b.position)
              .map((item) => (
                <Toggle
                  key={item.id}
                  label={item.label}
                  description={`Module « ${item.label} » du rail et de la barre mobile`}
                  checked={item.is_visible}
                  onChange={(v) =>
                    workspaceStore.update<NavigationItem>("navigation_items", item.id, {
                      is_visible: v,
                    })
                  }
                />
              ))}
          </div>
        </Panel>

        {/* Données */}
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-4 py-2.5">
            <h3 className="smallcaps text-[11px] text-ink2">Données</h3>
          </div>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {counts.map(([label, n]) => (
              <div key={label} className="bg-surface px-4 py-3">
                <div className="smallcaps text-[10px] text-ink3">{label}</div>
                <div className="display text-[31px] tabular-nums">{n}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line p-4">
            <Button onClick={exportJson}>
              <FileJson size={16} /> Exporter en JSON
            </Button>
            <Button onClick={() => void exportZip()}>
              <HardDriveDownload size={16} /> Exporter en ZIP
            </Button>
            <Button variant="primary" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> Importer un export
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.zip,application/json,application/zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onImportFile(f);
                e.target.value = "";
              }}
            />
            <input ref={zipRef} type="file" className="hidden" />
          </div>
          {result && (
            <div className="border-t border-line bg-surface2 px-4 py-2.5 text-[13px] text-ink2">{result}</div>
          )}
        </Panel>

        {/* Configuration */}
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-4 py-2.5">
            <h3 className="smallcaps text-[11px] text-ink2">Configuration Supabase</h3>
          </div>
          <dl className="divide-y divide-line text-[13.5px]">
            {[
              ["Projet", SUPABASE_PROJECT_REF],
              ["Région", SUPABASE_REGION],
              ["URL", SUPABASE_URL],
              ["Clé publique", `${SUPABASE_PUBLISHABLE_KEY.slice(0, 24)}…`],
              ["Bucket", `${ASSETS_BUCKET} (privé, 100 Mo max)`],
              ["Auth", "e-mail + mot de passe · Site URL et Redirect URLs à régler sur l'URL GitHub Pages"],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
                <dt className="text-ink2">{k}</dt>
                <dd className="max-w-[60%] truncate font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line px-4 py-3 text-[12.5px] leading-5 text-ink3">
            Aucune clé service_role ni secret n'est stockée dans le dépôt. Les migrations SQL
            additionnelles éventuelles restent dans <code>supabase/migrations_additive.sql</code> et ne
            sont jamais exécutées automatiquement.
          </div>
        </Panel>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="danger"
            onClick={async () => {
              await signOut();
              navigate("/auth");
            }}
          >
            <LogOut size={16} /> Se déconnecter
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              workspaceStore.resetLocal();
              setResult("Espace local réinitialisé.");
            }}
          >
            <X size={16} /> Réinitialiser l'espace local
          </Button>
        </div>
      </div>

      {/* Aperçu d'import */}
      <div className={`fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 ${importOpen ? "" : "hidden"}`}>
        <Panel className="w-full max-w-lg p-5">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold">
            <Download size={17} /> Aperçu d'import
          </h3>
          <p className="mt-2 text-[13.5px] leading-6 text-ink2">
            Fichier <strong>{importName}</strong>
            {importData && (
              <>
                {" "}
                — {Object.keys(importData).length} tables détectées, dont{" "}
                {(importData.projects ?? []).length} projets et {(importData.tasks ?? []).length} tâches.
              </>
            )}
          </p>
          <ul className="mt-3 space-y-1.5 text-[13.5px] text-ink2">
            <li>· <strong>Fusionner</strong> : ajoute les lignes absentes, ignore les doublons d'identifiant.</li>
            <li>· <strong>Remplacer</strong> : écrase tout l'espace, après confirmation explicite.</li>
            <li>· <strong>Annuler</strong> : rien n'est écrit.</li>
          </ul>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button onClick={() => applyImport("cancel")}>Annuler</Button>
            <Button onClick={() => applyImport("merge")} disabled={!importData}>
              Fusionner (ignorer doublons)
            </Button>
            <Button variant="primary" onClick={() => applyImport("replace")} disabled={!importData}>
              Remplacer après confirmation
            </Button>
          </div>
        </Panel>
      </div>

      <div className="px-6 pb-4 text-[12.5px] text-ink3">
        <User size={13} className="mr-1 inline" />
        Connecté depuis le {frDate(new Date().toISOString(), { day: "numeric", month: "long", year: "numeric" })} ·
        dernière écriture : {saveMessage || "—"}
      </div>
    </div>
  );
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}


