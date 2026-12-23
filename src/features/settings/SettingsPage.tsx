import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Database,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Palette,
  ShieldCheck,
  Upload,
  User,
  X,
} from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { Avatar } from "../../app/Shell";
import { NAV_ITEMS, GROUP_LABEL, iconFor } from "../../app/nav";
import { Badge, Btn, Chip, ConfirmBtn, Empty, Field, Input, Seg, cx } from "../../components/ui";
import { Waveform } from "../../components/rack";
import {
  createStatus,
  createTag,
  deleteStatus,
  deleteTag,
  loadTags,
  reorderStatuses,
  saveNavigation,
  updateProfile,
  updateSettings,
} from "../../services/domain";
import { fetchAll, errText, type Row } from "../../services/core";
import { exportJSON, exportZIP, parseImportFile, planImport, runImport, KEY_LABEL, type ImportPlan } from "../../lib/io";
import { supabase, BUCKET, SUPABASE_URL } from "../../lib/supabase";

type Tab = "profil" | "apparence" | "navigation" | "statuts" | "tags" | "session" | "donnees";

const TABS: { key: Tab; label: string }[] = [
  { key: "profil", label: "Profil" },
  { key: "apparence", label: "Apparence" },
  { key: "navigation", label: "Navigation" },
  { key: "statuts", label: "Statuts" },
  { key: "tags", label: "Tags" },
  { key: "session", label: "Session" },
  { key: "donnees", label: "Données" },
];

const ACCENTS = ["#19E0D5", "#FF7A1A", "#8b5cf6", "#10b981", "#ec4899", "#0ea5e9"];

export function SettingsPage({ tab }: { tab?: string }) {
  const [active, setActive] = useState<Tab>((tab as Tab) || "profil");
  useEffect(() => {
    if (tab && TABS.some((t) => t.key === tab)) setActive(tab as Tab);
  }, [tab]);

  return (
    <Page>
      <PageHeader eyebrow="Réglages du studio" title="Paramètres">
        <p className="mt-1 max-w-2xl text-sm text-screen">
          Profil, apparence, navigation, statuts de projet, tags, état de connexion et gestion des données.
        </p>
      </PageHeader>

      <div className="mb-5">
        <Seg<Tab>
          value={active}
          onChange={setActive}
          options={TABS.map((t) => ({ value: t.key, label: t.label }))}
        />
      </div>

      <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {active === "profil" && <ProfilTab />}
        {active === "apparence" && <ApparenceTab />}
        {active === "navigation" && <NavigationTab />}
        {active === "statuts" && <StatutsTab />}
        {active === "tags" && <TagsTab />}
        {active === "session" && <SessionTab />}
        {active === "donnees" && <DonneesTab />}
      </motion.div>
    </Page>
  );
}

/* ------------------------------------------------------------------ profil */

function ProfilTab() {
  const app = useApp();
  const save = useSave();
  const [name, setName] = useState(app.profile?.display_name ?? "");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = async () => {
    setBusy(true);
    const ok = await save(() => updateProfile(app.uid, { display_name: name.trim() || "RapSound" }), {
      success: "Profil enregistré",
    });
    setBusy(false);
    if (ok.ok) app.refresh();
  };

  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    try {
      const { uploadFile } = await import("../../services/core");
      const path = await uploadFile(app.uid, file);
      const ok = await save(() => updateProfile(app.uid, { avatar_path: path }), { success: "Avatar enregistré" });
      if (ok.ok) app.refresh();
    } catch (e) {
      save(() => Promise.reject(e), { errorTitle: "Upload impossible" });
    }
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4 flex items-center gap-2">
          <User size={13} /> Identité
        </p>
        <div className="mb-4 flex items-center gap-4">
          <Avatar size={64} path={app.profile?.avatar_path} name={app.profile?.display_name} />
          <div className="flex flex-col gap-2">
            <Btn size="sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Changer la photo
            </Btn>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void uploadAvatar(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <span className="scre">chemin : {app.uid.slice(0, 8)}…/…</span>
          </div>
        </div>
        <Field label="Nom affiché">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="RapSound" />
        </Field>
        <div className="mt-4 flex justify-end">
          <Btn variant="signal" loading={busy} onClick={submit}>
            <Check size={15} /> Enregistrer
          </Btn>
        </div>
      </div>

      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Espace de travail</p>
        <dl className="flex flex-col gap-3 text-sm">
          <Line k="Nom" v={app.workspace?.name || "—"} />
          <Line k="Identifiant" v={app.workspaceId.slice(0, 8) + "…"} />
          <Line k="Utilisateur" v={app.uid.slice(0, 8) + "…"} />
          <Line k="Région" v="Irlande · PostgreSQL 17" />
        </dl>
        <p className="mt-4 border-t border-engrave pt-3 text-xs leading-relaxed text-screen">
          Le workspace, ses réglages et les statuts ont été créés par le trigger à l'inscription. Aucune table,
          politique RLS ou donnée n'est modifiée par l'application.
        </p>
      </div>
    </div>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-engrave/70 pb-2">
      <dt className="scre">{k}</dt>
      <dd className="truncate text-chalk">{v}</dd>
    </div>
  );
}

/* --------------------------------------------------------------- apparence */

function ApparenceTab() {
  const app = useApp();
  const save = useSave();
  const current = (app.settings?.settings ?? {}) as Record<string, any>;
  const accent = (current.accent as string) || "#19E0D5";
  const density = (current.density as string) || "normal";
  const reduced = !!current.reducedMotion;

  const persist = async (patch: Record<string, any>, message: string) => {
    const ok = await save(() => updateSettings(app.ctx, { settings: { ...current, ...patch } }), { success: message });
    if (ok.ok) app.refresh();
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4 flex items-center gap-2">
          <Palette size={13} /> Couleur d'accent
        </p>
        <div className="flex flex-wrap gap-2.5">
          {ACCENTS.map((c) => (
            <button
              key={c}
              onClick={() => void persist({ accent: c }, "Accent enregistré")}
              aria-label={`Accent ${c}`}
              className={cx(
                "flex h-12 w-12 items-center justify-center rounded-[6px] border-2 transition-transform active:scale-95",
                accent === c ? "border-chalk" : "border-transparent",
              )}
              style={{ background: c }}
            >
              {accent === c && <Check size={18} className="text-void" />}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-screen">
          Le signal turquoise par défaut vient des LED d'une table de mixage. L'orange reste la couleur d'alerte.
        </p>

        <div className="mt-5 border-t border-engrave pt-4">
          <p className="scre mb-3">Densité</p>
          <div className="flex gap-2">
            <Chip active={density === "normal"} onClick={() => void persist({ density: "normal" }, "Densité enregistrée")}>
              Confortable
            </Chip>
            <Chip active={density === "compact"} onClick={() => void persist({ density: "compact" }, "Densité enregistrée")}>
              Compacte
            </Chip>
          </div>
        </div>

        <div className="mt-5 border-t border-engrave pt-4">
          <p className="scre mb-3">Animations</p>
          <Chip active={reduced} onClick={() => void persist({ reducedMotion: !reduced }, "Préférence enregistrée")}>
            {reduced ? "Animations réduites : activées" : "Animations réduites : désactivées"}
          </Chip>
        </div>
      </div>

      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Aperçu</p>
        <div className="rounded-[5px] border border-engrave bg-[#0b0e12] p-4">
          <Waveform bars={30} level={0.7} height={38} color={accent} />
          <h3 className="display mt-3 text-3xl text-chalk">Blind Test 2015</h3>
          <p className="mt-1 text-sm text-screen">Titre condensé italique, texte Inter, chiffres tabulaires.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex h-9 items-center rounded-[4px] px-3 text-sm font-semibold text-void" style={{ background: accent }}>
              Action
            </span>
            <span className="inline-flex h-9 items-center rounded-[4px] border border-engrave bg-plate px-3 text-sm text-chalk">
              Secondaire
            </span>
            <Badge color="#FF7A1A">Alerte</Badge>
          </div>
        </div>
        <p className="tnum mt-4 text-xs text-screen">0123456789 · timecode et durées en chiffres tabulaires.</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- navigation */

function NavigationTab() {
  const app = useApp();
  const save = useSave();
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    setRows(app.nav);
  }, [app.nav]);

  const merged = useMemo(() => {
    const custom = new Map(rows.filter((r) => r.module_key).map((r) => [r.module_key!, r]));
    return NAV_ITEMS.map((item, i) => {
      const c = custom.get(item.moduleKey);
      return {
        ...item,
        position: (c?.position ?? i) as number,
        visible: c?.is_visible !== false,
      };
    }).sort((a, b) => a.position - b.position);
  }, [rows]);

  const commit = async (next: typeof merged) => {
    setRows((r) => {
      const map = new Map(r.map((x) => [x.module_key, x]));
      next.forEach((n, i) => {
        const prev = map.get(n.moduleKey) ?? { owner_id: app.uid, module_key: n.moduleKey, label: n.label, icon: n.moduleKey, position: i, is_visible: true, parent_id: null };
        map.set(n.moduleKey, { ...prev, position: i, is_visible: n.visible, label: n.label, icon: n.moduleKey });
      });
      return [...map.values()];
    });
    const payload = next.map((n, i) => ({
      owner_id: app.uid,
      module_key: n.moduleKey,
      label: n.label,
      icon: n.moduleKey,
      position: i,
      is_visible: n.visible,
      parent_id: null,
    }));
    const ok = await save(() => saveNavigation(app.ctx, payload), { success: "Navigation enregistrée" });
    if (ok.ok) app.refresh();
  };

  const move = (index: number, dir: -1 | 1) => {
    const next = [...merged];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    void commit(next);
  };

  return (
    <div className="rack rounded-[6px] p-5">
      <p className="scre mb-1">Ordre, visibilité et libellés</p>
      <p className="mb-4 text-xs text-screen">
        Enregistré dans <code className="text-signal">navigation_items</code> — la barre latérale, le menu mobile et
        la palette de commandes suivent ce réglage.
      </p>
      <ul className="flex flex-col gap-1.5">
        {merged.map((item, i) => {
          const Icon = iconFor(item.moduleKey);
          return (
            <li key={item.moduleKey} className="flex items-center gap-2.5 rounded-[5px] border border-engrave bg-[#0e1218] px-3 py-2.5">
              <Icon size={16} className={cx("shrink-0", item.visible ? "text-signal" : "text-screen")} />
              <span className="flex-1 truncate text-sm text-chalk">{item.label}</span>
              <span className="scre hidden sm:block">{GROUP_LABEL[item.group] ?? ""}</span>
              <button
                onClick={() => void commit(merged.map((n, j) => (j === i ? { ...n, visible: !n.visible } : n)))}
                className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-engrave text-screen hover:text-chalk"
                aria-label={item.visible ? "Masquer" : "Afficher"}
              >
                {item.visible ? <Eye size={15} /> : <EyeOff size={15} />}
              </button>
              <button
                onClick={() => move(i, -1)}
                className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-engrave text-screen hover:text-chalk"
                aria-label="Monter"
              >
                ↑
              </button>
              <button
                onClick={() => move(i, 1)}
                className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-engrave text-screen hover:text-chalk"
                aria-label="Descendre"
              >
                ↓
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ----------------------------------------------------------------- statuts */

function StatutsTab() {
  const app = useApp();
  const save = useSave();
  const [label, setLabel] = useState("");
  const [color, setColor] = useState("#8b5cf6");

  const list = [...app.statuses].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  const add = async () => {
    if (!label.trim()) return;
    const ok = await save(
      () => createStatus(app.ctx, { label: label.trim(), color, position: list.length, is_default: false }),
      { success: "Statut ajouté" },
    );
    if (ok.ok) {
      setLabel("");
      app.reloadStatuses();
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...list];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    const ok = await save(
      () => reorderStatuses(next.map((s, i) => ({ ...s, position: i }))),
      { success: "Ordre enregistré" },
    );
    if (ok.ok) app.reloadStatuses();
  };

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Statuts de projet</p>
        <ul className="flex flex-col gap-1.5">
          {list.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 rounded-[5px] border border-engrave px-3 py-2.5">
              <i className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: s.color || "#94A0AD" }} />
              <span className="flex-1 truncate text-sm text-chalk">{s.label}</span>
              {s.is_default && <Badge color="#19E0D5">défaut</Badge>}
              <button onClick={() => void move(i, -1)} className="h-9 w-9 rounded-[4px] border border-engrave text-screen" aria-label="Monter">↑</button>
              <button onClick={() => void move(i, 1)} className="h-9 w-9 rounded-[4px] border border-engrave text-screen" aria-label="Descendre">↓</button>
              <ConfirmBtn
                label={<X size={14} />}
                confirmLabel="Supprimer"
                onConfirm={async () => {
                  const ok = await save(() => deleteStatus(s.id), { success: "Statut supprimé" });
                  if (ok.ok) app.reloadStatuses();
                }}
              />
            </li>
          ))}
          {!list.length && <li className="text-sm text-screen">Aucun statut (le trigger en crée cinq).</li>}
        </ul>
      </div>

      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Nouveau statut</p>
        <div className="flex flex-col gap-3">
          <Field label="Libellé" hint="Unique par espace de travail">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="À publier" />
          </Field>
          <Field label="Couleur">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-11 w-full cursor-pointer rounded-[4px] border border-engrave bg-[#0b0e12] p-1"
            />
          </Field>
          <Btn variant="signal" onClick={add} disabled={!label.trim()}>
            Ajouter le statut
          </Btn>
        </div>
        <p className="mt-4 border-t border-engrave pt-3 text-xs leading-relaxed text-screen">
          Les statuts hors base restent visibles dans les filtres : « En attente », « À vérifier », « Archivé ».
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- tags */

function TagsTab() {
  const app = useApp();
  const save = useSave();
  const tags = useRows("tags", loadTags);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#19E0D5");

  const add = async () => {
    if (!name.trim()) return;
    const ok = await save(() => createTag(app.ctx, name, color), { success: "Tag créé" });
    if (ok.ok) {
      setName("");
      tags.refetch();
    }
  };

  const list = tags.data ?? [];

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Tags ({list.length})</p>
        <div className="flex flex-wrap gap-2">
          {list.map((t) => (
            <span key={t.id} className="inline-flex h-9 items-center gap-2 rounded-full border border-engrave bg-plate pl-3 pr-1.5 text-xs text-chalk">
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: t.color || "#94A0AD" }} />
              {t.name}
              <button
                onClick={async () => {
                  const ok = await save(() => deleteTag(t.id), { success: "Tag supprimé" });
                  if (ok.ok) tags.refetch();
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-screen hover:text-clip"
                aria-label={`Supprimer ${t.name}`}
              >
                <X size={13} />
              </button>
            </span>
          ))}
          {!list.length && <span className="text-sm text-screen">Aucun tag pour l'instant.</span>}
        </div>
      </div>

      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Nouveau tag</p>
        <div className="flex flex-col gap-3">
          <Field label="Nom" hint="Unique par espace de travail">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="montage" />
          </Field>
          <Field label="Couleur">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-full cursor-pointer rounded-[4px] border border-engrave bg-[#0b0e12] p-1" />
          </Field>
          <Btn variant="signal" onClick={add} disabled={!name.trim()}>
            Créer le tag
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- session */

function SessionTab() {
  const app = useApp();
  const [email, setEmail] = useState("");
  const [last, setLast] = useState<string | null>(null);
  const [lastErr, setLastErr] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? ""));
    fetchAll<Row>("activity_log", {
      eq: { owner_id: app.uid },
      order: { column: "created_at", asc: false },
      limit: 1,
    })
      .then((r) => setLast(r[0]?.created_at ?? null))
      .catch((e) => setLastErr(errText(e)));
  }, [app.uid]);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4 flex items-center gap-2">
          <ShieldCheck size={13} /> État de connexion
        </p>
        <div className="mb-4 flex items-center gap-3 rounded-[5px] border border-signal/35 bg-signal/[0.07] px-3.5 py-3">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-signal" />
          <span className="text-sm text-chalk">Session active</span>
          <span className="scre ml-auto">{app.status}</span>
        </div>
        <dl className="flex flex-col gap-3 text-sm">
          <Line k="E-mail" v={email || "—"} />
          <Line k="Dernière écriture" v={last ? new Date(last).toLocaleString("fr-FR") : lastErr || "aucune"} />
          <Line k="Utilisateur" v={app.uid || "—"} />
        </dl>
        <div className="mt-4 flex justify-end">
          <Btn variant="danger" onClick={() => void app.signOut()}>
            <LogOut size={15} /> Se déconnecter
          </Btn>
        </div>
      </div>

      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-4">Connexion Supabase</p>
        <dl className="flex flex-col gap-3 text-sm">
          <Line k="Projet" v="dznuysfbyaxubhdtnoiw" />
          <Line k="Région" v="Irlande" />
          <Line k="PostgreSQL" v="17" />
          <Line k="Bucket" v={`${BUCKET} · 100 Mo max`} />
          <Line k="Clé" v="publishable uniquement (aucun service_role)" />
        </dl>
        <p className="mt-4 break-all border-t border-engrave pt-3 text-xs text-screen">{SUPABASE_URL}</p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- données */

function DonneesTab() {
  const app = useApp();
  const save = useSave();
  const [busy, setBusy] = useState<string | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [parsed, setParsed] = useState<Awaited<ReturnType<typeof parseImportFile>> | null>(null);
  const [mode, setMode] = useState<"fusionner" | "ignorer" | "remplacer">("fusionner");
  const [result, setResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const choose = async (file?: File) => {
    if (!file) return;
    setBusy("analyse");
    setResult(null);
    try {
      const p = await parseImportFile(file);
      setParsed(p);
      setPlan(await planImport(p, mode));
    } catch (e) {
      save(() => Promise.reject(e), { errorTitle: "Lecture du fichier impossible" });
    } finally {
      setBusy(null);
    }
  };

  const changeMode = async (m: typeof mode) => {
    setMode(m);
    if (!parsed) return;
    setBusy("analyse");
    try {
      setPlan(await planImport(parsed, m));
    } finally {
      setBusy(null);
    }
  };

  const execute = async () => {
    if (!plan) return;
    setBusy("import");
    try {
      const res = await runImport(plan);
      setResult(
        `${res.created} créée(s) · ${res.updated} mise(s) à jour · ${res.skipped} ignorée(s)` +
          (res.errors.length ? ` · ${res.errors.length} erreur(s)` : ""),
      );
      if (res.errors.length) setResult((r) => `${r}\n${res.errors.slice(0, 5).join("\n")}`);
      setPlan(null);
      await app.refresh();
    } catch (e) {
      save(() => Promise.reject(e), { errorTitle: "Import impossible" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rack rounded-[6px] p-5">
          <p className="scre mb-1 flex items-center gap-2">
            <Download size={13} /> Exporter
          </p>
          <p className="mb-4 text-xs text-screen">
            JSON au format <code className="text-signal">{"{ format: 1, data: { … } }"}</code>, ou ZIP complet
            (données + fichiers sous leur chemin + manifeste versionné).
          </p>
          <div className="flex flex-wrap gap-2">
            <Btn
              loading={busy === "json"}
              onClick={async () => {
                setBusy("json");
                try {
                  await exportJSON(app.uid);
                } catch (e) {
                  save(() => Promise.reject(e), { errorTitle: "Export impossible" });
                } finally {
                  setBusy(null);
                }
              }}
            >
              <Download size={15} /> Export JSON
            </Btn>
            <Btn
              variant="signal"
              loading={busy === "zip"}
              onClick={async () => {
                setBusy("zip");
                try {
                  const r = await exportZIP(app.uid);
                  save(() => Promise.resolve(), {
                    success: `ZIP généré (${r.ok} fichier(s), ${r.failed} absent(s))`,
                  });
                } catch (e) {
                  save(() => Promise.reject(e), { errorTitle: "Export ZIP impossible" });
                } finally {
                  setBusy(null);
                }
              }}
            >
              <Database size={15} /> Export ZIP complet
            </Btn>
          </div>
        </div>

        <div className="rack rounded-[6px] p-5">
          <p className="scre mb-1 flex items-center gap-2">
            <Upload size={13} /> Importer
          </p>
          <p className="mb-4 text-xs text-screen">
            JSON ou ZIP. L'ancien format (<code className="text-signal">name/title, notes, due, date, type, tags,
            folder « A/B », subtasks</code>) est traduit automatiquement.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.zip"
            className="hidden"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Btn variant="signal" loading={busy === "analyse"} onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> Choisir un fichier
          </Btn>
        </div>
      </div>

      {plan && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rack rounded-[6px] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="scre">Aperçu de l'import</p>
              <p className="mt-1 text-sm text-chalk">
                {plan.rows.length} ligne(s) analysée(s) · {plan.warnings.length} avertissement(s)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip active={mode === "fusionner"} onClick={() => void changeMode("fusionner")}>Fusionner</Chip>
              <Chip active={mode === "ignorer"} onClick={() => void changeMode("ignorer")}>Ignorer les doublons</Chip>
              <Chip active={mode === "remplacer"} onClick={() => void changeMode("remplacer")}>Remplacer</Chip>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-engrave">
                  <th className="scre py-2 text-left">Table</th>
                  <th className="scre py-2 text-right">Total</th>
                  <th className="scre py-2 text-right">Créer</th>
                  <th className="scre py-2 text-right">Mettre à jour</th>
                  <th className="scre py-2 text-right">Ignorer</th>
                </tr>
              </thead>
              <tbody className="tnum">
                {Object.entries(plan.counts)
                  .filter(([, v]) => v.total > 0)
                  .map(([k, v]) => (
                    <tr key={k} className="border-b border-engrave/50">
                      <td className="py-2 text-chalk">{KEY_LABEL[k as keyof typeof KEY_LABEL] ?? k}</td>
                      <td className="py-2 text-right text-screen">{v.total}</td>
                      <td className="py-2 text-right text-signal">{v.insert}</td>
                      <td className="py-2 text-right text-clip">{v.update}</td>
                      <td className="py-2 text-right text-screen">{v.skip}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {plan.warnings.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1">
              {plan.warnings.map((w) => (
                <li key={w} className="text-xs text-clip">• {w}</li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setPlan(null)}>Annuler</Btn>
            <Btn variant="signal" loading={busy === "import"} onClick={execute}>
              {mode === "remplacer" ? "Remplacer après confirmation" : "Lancer l'import"}
            </Btn>
          </div>
        </motion.div>
      )}

      {result && (
        <div className="rack rounded-[6px] border-signal/40 p-5">
          <p className="scre mb-2 text-signal">Résultat de l'import</p>
          <pre className="whitespace-pre-wrap font-sans text-sm text-chalk">{result}</pre>
        </div>
      )}

      <div className="rack rounded-[6px] p-5">
        <p className="scre mb-3">Rappels de publication</p>
        <ul className="flex flex-col gap-2 text-xs leading-relaxed text-screen">
          <li>
            • Avant de pousser : <strong className="text-chalk">sauvegarde du dossier <code>data/</code></strong> du
            dépôt — il peut contenir d'anciennes données.
          </li>
          <li>
            • Dans Supabase → Authentication → URL Configuration : renseigner l'adresse GitHub Pages en{" "}
            <strong className="text-chalk">Site URL</strong> et en <strong className="text-chalk">Redirect URLs</strong>{" "}
            (sinon la confirmation d'e-mail et le lien « mot de passe oublié » échoueront).
          </li>
          <li>• Aucun secret n'est stocké côté client : uniquement la clé publishable.</li>
        </ul>
      </div>

      <Empty art="folder" title="Aucune migration n'est exécutée">
        L'application ne crée, ne supprime ni ne réinitialise aucune table, politique RLS, trigger ou donnée.
      </Empty>
    </div>
  );
}


