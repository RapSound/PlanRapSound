import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  User, Palette, LayoutGrid, ListChecks, Tag as TagIcon, Wifi, Download, Upload,
  LogOut, Plus, Trash2, Pencil, ChevronUp, ChevronDown, ImagePlus, Loader2, Check,
  FileJson, FileArchive, AlertTriangle,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWorkspace } from "../../hooks/useWorkspace";
import * as db from "../../services/db";
import { supabase } from "../../lib/supabaseClient";
import { exportJson, exportZip, importData, parseImportFile, previewImport, type ImportMode } from "../../lib/exportImport";
import { relativeTime } from "../../lib/dates";
import { ICONS } from "../../components/Layout";
import {
  Avatar, Btn, ColorSwatches, Confirm, Field, IconBtn, LoadingBlock,
  Select, TextInput, Toggle, useToast,
} from "../../components/ui";
import { cn } from "../../utils/cn";

const ACCENTS = ["#19E0D5", "#FF7A1A", "#8b5cf6", "#0ea5e9", "#f59e0b", "#10b981", "#FF4D5E", "#e879f9"];
const ICON_CHOICES = Object.keys(ICONS);

export function Settings() {
  const { user, signOut } = useAuth();
  const { profile, workspace, settings, navItems, saveSettings, saveNavItems, refresh } = useWorkspace();
  const qc = useQueryClient();
  const toast = useToast();

  const [displayName, setDisplayName] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [accent, setAccent] = useState("#19E0D5");
  const [density, setDensity] = useState("comfortable");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [savingAppearance, setSavingAppearance] = useState(false);

  const [exporting, setExporting] = useState<"json" | "zip" | null>(null);
  const [importParsed, setImportParsed] = useState<any | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [importing, setImporting] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const activityQ = useQuery({
    queryKey: ["activity", user?.id],
    queryFn: () => db.listActivity(user!.id, 1),
    enabled: !!user,
  });

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
    setAvatarPath(profile?.avatar_path ?? null);
  }, [profile]);

  useEffect(() => {
    const s = settings?.settings ?? {};
    setAccent(s.accent ?? "#19E0D5");
    setDensity(s.density ?? "comfortable");
    setReducedMotion(s.reducedMotion ?? false);
  }, [settings]);

  useEffect(() => {
    let cancelled = false;
    if (avatarPath) db.signedUrl(avatarPath).then((u) => { if (!cancelled) setAvatarUrl(u); });
    else setAvatarUrl(null);
    return () => { cancelled = true; };
  }, [avatarPath]);

  const lastWrite = activityQ.data?.[0];

  const saveProfile = async () => {
    if (!user) return;
    setSavingProfile(true);
    try {
      await db.upsertProfile(user.id, { display_name: displayName.trim() || null, avatar_path: avatarPath });
      toast.ok("Profil mis à jour");
      refresh();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatar = async (file: File) => {
    if (!user) return;
    setUploading(true);
    try {
      setAvatarPath(await db.uploadAsset(file, user.id));
      toast.ok("Avatar téléversé — enregistrez le profil");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec du téléversement");
    } finally {
      setUploading(false);
    }
  };

  const saveAppearance = async () => {
    setSavingAppearance(true);
    try {
      await saveSettings({ accent, density, reducedMotion });
      document.documentElement.style.setProperty("--accent", accent);
      toast.ok("Apparence enregistrée");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setSavingAppearance(false);
    }
  };

  const doExport = async (kind: "json" | "zip") => {
    if (!user || !workspace) return;
    setExporting(kind);
    try {
      if (kind === "json") await exportJson(user.id, workspace.id);
      else await exportZip(user.id, workspace.id);
      toast.ok(kind === "json" ? "Export JSON téléchargé" : "Export ZIP téléchargé");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'export");
    } finally {
      setExporting(null);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const parsed = await parseImportFile(file);
      if (parsed?.format !== 1) throw new Error("Format d'export non reconnu (format 1 attendu).");
      setImportParsed(parsed);
    } catch (e: any) {
      toast.err(e?.message ?? "Fichier illisible");
    }
  };

  const doImport = async () => {
    if (!user || !workspace || !importParsed) return;
    if (importMode === "replace" && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    setImporting(true);
    try {
      const result = await importData(user.id, workspace.id, importParsed, importMode);
      const total = Object.values(result).reduce((a, b) => a + b, 0);
      toast.ok(`Import terminé : ${total} élément(s)`);
      setImportParsed(null);
      setConfirmReplace(false);
      qc.invalidateQueries();
      refresh();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de l'import");
    } finally {
      setImporting(false);
    }
  };

  if (!user || !workspace) return <LoadingBlock label="Chargement des paramètres…" />;

  const preview = importParsed ? previewImport(importParsed) : null;

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div>
        <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">Paramètres</h1>
        <p className="text-sm text-ink2 mt-1.5">Profil, apparence, navigation, données et connexion.</p>
      </div>

      {/* ===== Profil ===== */}
      <Section title="Profil" icon={User}>
        <div className="flex items-center gap-4 mb-4">
          <Avatar name={displayName || user.email || "Studio"} size={64} imageUrl={avatarUrl} />
          <div>
            <label className={cn("inline-flex items-center gap-2 bg-surface2 border border-line rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-accent/50 min-h-[44px]", uploading && "opacity-50 pointer-events-none")}>
              <ImagePlus className="w-4 h-4" /> {uploading ? "Envoi…" : "Changer l'avatar"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleAvatar(e.target.files[0])} />
            </label>
            <p className="text-xs text-ink3 mt-2">{user.email}</p>
          </div>
        </div>
        <Field label="Nom affiché">
          <TextInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Votre nom de studio" />
        </Field>
        <Btn onClick={saveProfile} disabled={savingProfile}>{savingProfile ? "Enregistrement…" : "Enregistrer le profil"}</Btn>
      </Section>

      {/* ===== Apparence ===== */}
      <Section title="Apparence" icon={Palette}>
        <Field label="Couleur d'accent">
          <ColorSwatches value={accent} onChange={setAccent} colors={ACCENTS} />
        </Field>
        <Field label="Densité">
          <Select value={density} onChange={setDensity} options={[
            { value: "comfortable", label: "Confortable" },
            { value: "compact", label: "Compacte" },
          ]} />
        </Field>
        <Toggle checked={reducedMotion} onChange={setReducedMotion} label="Réduire les animations" />
        <div className="pt-2">
          <Btn onClick={saveAppearance} disabled={savingAppearance}>{savingAppearance ? "Enregistrement…" : "Enregistrer l'apparence"}</Btn>
        </div>
      </Section>

      {/* ===== Navigation ===== */}
      <Section title="Navigation" icon={LayoutGrid}>
        <p className="text-sm text-ink2 mb-3">Ordre, visibilité et icônes des menus (barre latérale et menu mobile).</p>
        <NavEditor items={navItems} onSave={saveNavItems} />
      </Section>

      {/* ===== Statuts de projet ===== */}
      <Section title="Statuts de projet" icon={ListChecks}>
        <StatusEditor />
      </Section>

      {/* ===== Tags ===== */}
      <Section title="Tags" icon={TagIcon}>
        <TagEditor />
      </Section>

      {/* ===== Connexion ===== */}
      <Section title="Connexion" icon={Wifi}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InfoCell label="État" value={navigator.onLine ? "En ligne" : "Hors ligne"} />
          <InfoCell label="Dernière écriture" value={lastWrite ? `${lastWrite.summary ?? lastWrite.action} · ${relativeTime(lastWrite.created_at)}` : "—"} />
          <InfoCell label="Espace" value={workspace.name ?? "RapSound Studio"} />
          <InfoCell label="Région" value="Irlande (PostgreSQL 17)" />
        </div>
      </Section>

      {/* ===== Export ===== */}
      <Section title="Export" icon={Download}>
        <p className="text-sm text-ink2 mb-3">Export complet au format v1 : données + fichiers + manifeste versionné.</p>
        <div className="flex flex-wrap gap-2">
          <Btn variant="subtle" onClick={() => doExport("json")} disabled={exporting !== null}>
            {exporting === "json" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileJson className="w-4 h-4" />} Export JSON
          </Btn>
          <Btn variant="subtle" onClick={() => doExport("zip")} disabled={exporting !== null}>
            {exporting === "zip" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileArchive className="w-4 h-4" />} Export ZIP complet
          </Btn>
        </div>
      </Section>

      {/* ===== Import ===== */}
      <Section title="Import" icon={Upload}>
        <p className="text-sm text-ink2 mb-3">Importez un ancien export (data.json format 1 ou ZIP). Aperçu avant application.</p>
        <label className="inline-flex items-center gap-2 bg-surface2 border border-line rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer hover:border-accent/50 min-h-[44px]">
          <Upload className="w-4 h-4" /> Choisir un fichier
          <input type="file" accept=".json,.zip" className="hidden" onChange={(e) => e.target.files?.[0] && handleImportFile(e.target.files[0])} />
        </label>

        {preview && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-surface2 border border-line p-4">
            <h3 className="font-display italic font-extrabold uppercase text-lg mb-3">Aperçu de l'import</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {Object.entries(preview.counts).map(([k, v]) => (
                <div key={k} className="bg-surface border border-line rounded-xl px-3 py-2.5">
                  <p className="font-display font-black text-2xl leading-none">{v}</p>
                  <p className="text-[11px] text-ink3 uppercase tracking-wider mt-1">{k}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-ink2 mb-3">Total : <strong className="text-ink">{preview.total} élément(s)</strong></p>
            <div className="flex flex-wrap gap-2 mb-4">
              <button
                onClick={() => setImportMode("merge")}
                className={cn("px-4 py-2.5 rounded-xl text-sm font-semibold border min-h-[44px]", importMode === "merge" ? "bg-accent text-night border-accent" : "bg-surface border-line text-ink2")}
              >
                Fusionner (ignorer les doublons)
              </button>
              <button
                onClick={() => setImportMode("replace")}
                className={cn("px-4 py-2.5 rounded-xl text-sm font-semibold border min-h-[44px]", importMode === "replace" ? "bg-energy text-night border-energy" : "bg-surface border-line text-ink2")}
              >
                Remplacer l'existant
              </button>
            </div>
            {importMode === "replace" && !confirmReplace && (
              <p className="flex items-start gap-2 text-sm text-energy mb-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                Le remplacement supprime vos données actuelles (projets, tâches, idées, événements, ressources, morceaux, notes, artistes personnels). Le catalogue commun reste intact.
              </p>
            )}
            <div className="flex gap-2">
              <Btn variant="subtle" onClick={() => { setImportParsed(null); setConfirmReplace(false); }}>Annuler</Btn>
              <Btn
                variant={importMode === "replace" ? "energy" : "primary"}
                onClick={doImport}
                disabled={importing}
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : confirmReplace && importMode === "replace" ? <Check className="w-4 h-4" /> : null}
                {importMode === "replace" && !confirmReplace ? "Confirmer le remplacement" : "Lancer l'import"}
              </Btn>
            </div>
          </motion.div>
        )}
      </Section>

      {/* ===== Déconnexion ===== */}
      <Section title="Session" icon={LogOut}>
        <Btn variant="danger" onClick={signOut}>
          <LogOut className="w-4 h-4" /> Se déconnecter
        </Btn>
      </Section>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface border border-line p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display italic font-extrabold uppercase text-2xl mb-4">
        <Icon className="w-5 h-5 text-accent" /> {title}
      </h2>
      {children}
    </section>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface2 border border-line rounded-2xl p-3.5">
      <p className="text-[11px] uppercase tracking-wider text-ink3 font-semibold">{label}</p>
      <p className="text-sm font-semibold mt-1 truncate">{value}</p>
    </div>
  );
}

/* ================= Éditeur de navigation ================= */

function NavEditor({ items, onSave }: { items: any[]; onSave: (items: any[]) => Promise<void> }) {
  const toast = useToast();
  const [local, setLocal] = useState<any[]>(items);
  const [saving, setSaving] = useState(false);

  useEffect(() => setLocal(items), [items]);

  const move = (i: number, dir: -1 | 1) => {
    const next = [...local];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    next.forEach((item, idx) => (item.position = idx));
    setLocal(next);
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave(local);
      toast.ok("Navigation enregistrée");
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <ul className="space-y-1.5 mb-4">
        {local.map((item, i) => {
          const Icon = ICONS[item.icon ?? ""] ?? LayoutGrid;
          return (
            <li key={item.id} className="flex items-center gap-2 bg-surface2 border border-line rounded-xl px-3 py-2 min-h-[52px]">
              <Icon className="w-5 h-5 text-ink2 shrink-0" />
              <input
                value={item.label}
                onChange={(e) => setLocal(local.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                className="flex-1 min-w-0 bg-transparent text-sm font-semibold outline-none"
                aria-label={`Libellé de ${item.module_key}`}
              />
              <select
                value={item.icon ?? ""}
                onChange={(e) => setLocal(local.map((x, j) => (j === i ? { ...x, icon: e.target.value } : x)))}
                className="bg-surface border border-line rounded-lg px-2 py-1.5 text-xs outline-none max-w-[110px]"
                aria-label="Icône"
              >
                {ICON_CHOICES.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <div className="flex flex-col">
                <button onClick={() => move(i, -1)} aria-label="Monter" className="w-8 h-6 flex items-center justify-center text-ink3 hover:text-ink"><ChevronUp className="w-4 h-4" /></button>
                <button onClick={() => move(i, 1)} aria-label="Descendre" className="w-8 h-6 flex items-center justify-center text-ink3 hover:text-ink"><ChevronDown className="w-4 h-4" /></button>
              </div>
              <Toggle checked={item.is_visible} onChange={(v) => setLocal(local.map((x, j) => (j === i ? { ...x, is_visible: v } : x)))} label="" />
            </li>
          );
        })}
      </ul>
      <Btn onClick={save} disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer la navigation"}</Btn>
    </div>
  );
}

/* ================= Éditeur de statuts ================= */

function StatusEditor() {
  const { user } = useAuth();
  const { workspace, statuses, refresh } = useWorkspace();
  const toast = useToast();
  const [label, setLabel] = useState("");
  const [color, setColor] = useState("#19E0D5");
  const [editing, setEditing] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<any | null>(null);

  const submit = async () => {
    if (!label.trim() || !user || !workspace) return;
    try {
      if (editing) {
        await supabase.from("project_statuses").update({ label: label.trim(), color }).eq("id", editing.id);
        toast.ok("Statut mis à jour");
      } else {
        await supabase.from("project_statuses").insert({
          owner_id: user.id,
          workspace_id: workspace.id,
          label: label.trim(),
          color,
          position: statuses.length,
        });
        toast.ok("Statut créé");
      }
      setLabel("");
      setEditing(null);
      refresh();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    }
  };

  const remove = async (s: any) => {
    await supabase.from("project_statuses").delete().eq("id", s.id);
    toast.ok("Statut supprimé");
    setConfirmDelete(null);
    refresh();
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {statuses.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-2 bg-surface2 border border-line rounded-full pl-3 pr-1.5 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color ?? "#94A0AD" }} />
            <span className="text-sm font-semibold">{s.label}</span>
            <IconBtn label="Modifier" onClick={() => { setEditing(s); setLabel(s.label); setColor(s.color ?? "#19E0D5"); }} className="w-8 h-8"><Pencil className="w-3.5 h-3.5" /></IconBtn>
            <IconBtn label="Supprimer" onClick={() => setConfirmDelete(s)} className="w-8 h-8 hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></IconBtn>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[160px]">
          <TextInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nouveau statut…" />
        </div>
        <ColorSwatches value={color} onChange={setColor} colors={["#19E0D5", "#FF7A1A", "#8b5cf6", "#0ea5e9", "#f59e0b", "#10b981", "#FF4D5E", "#64748b"]} />
        <Btn onClick={submit} disabled={!label.trim()}>
          <Plus className="w-4 h-4" /> {editing ? "Enregistrer" : "Ajouter"}
        </Btn>
        {editing && <Btn variant="ghost" onClick={() => { setEditing(null); setLabel(""); }}>Annuler</Btn>}
      </div>
      <Confirm
        open={!!confirmDelete}
        title="Supprimer le statut ?"
        message={`Le statut « ${confirmDelete?.label ?? ""} » sera supprimé. Les projets qui l'utilisent garderont leur statut affiché.`}
        confirmLabel="Supprimer"
        onConfirm={() => confirmDelete && remove(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

/* ================= Éditeur de tags ================= */

function TagEditor() {
  const { user } = useAuth();
  const { workspace, tags, refresh } = useWorkspace();
  const toast = useToast();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#19E0D5");
  const [editing, setEditing] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<any | null>(null);

  const submit = async () => {
    if (!name.trim() || !user || !workspace) return;
    try {
      if (editing) {
        await supabase.from("tags").update({ name: name.trim(), color }).eq("id", editing.id);
        toast.ok("Tag mis à jour");
      } else {
        await supabase.from("tags").insert({ owner_id: user.id, workspace_id: workspace.id, name: name.trim(), color });
        toast.ok("Tag créé");
      }
      setName("");
      setEditing(null);
      refresh();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    }
  };

  const remove = async (t: any) => {
    await supabase.from("tags").delete().eq("id", t.id);
    toast.ok("Tag supprimé");
    setConfirmDelete(null);
    refresh();
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {tags.map((t) => (
          <span key={t.id} className="inline-flex items-center gap-2 bg-surface2 border border-line rounded-full pl-3 pr-1.5 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: t.color ?? "#94A0AD" }} />
            <span className="text-sm font-semibold">{t.name}</span>
            <IconBtn label="Modifier" onClick={() => { setEditing(t); setName(t.name); setColor(t.color ?? "#19E0D5"); }} className="w-8 h-8"><Pencil className="w-3.5 h-3.5" /></IconBtn>
            <IconBtn label="Supprimer" onClick={() => setConfirmDelete(t)} className="w-8 h-8 hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></IconBtn>
          </span>
        ))}
        {tags.length === 0 && <p className="text-sm text-ink3">Aucun tag pour le moment.</p>}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[160px]">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouveau tag…" />
        </div>
        <ColorSwatches value={color} onChange={setColor} colors={["#19E0D5", "#FF7A1A", "#8b5cf6", "#0ea5e9", "#f59e0b", "#10b981", "#FF4D5E", "#64748b"]} />
        <Btn onClick={submit} disabled={!name.trim()}>
          <Plus className="w-4 h-4" /> {editing ? "Enregistrer" : "Ajouter"}
        </Btn>
        {editing && <Btn variant="ghost" onClick={() => { setEditing(null); setName(""); }}>Annuler</Btn>}
      </div>
      <Confirm
        open={!!confirmDelete}
        title="Supprimer le tag ?"
        message={`Le tag « ${confirmDelete?.name ?? ""} » sera supprimé de tous les éléments.`}
        confirmLabel="Supprimer"
        onConfirm={() => confirmDelete && remove(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
