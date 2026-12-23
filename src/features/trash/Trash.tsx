import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Trash2, RotateCcw, Flame, Clock } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import * as db from "../../services/db";
import { formatDateTimeFr } from "../../lib/dates";
import type { TrashEntry } from "../../lib/types";
import { Btn, Confirm, EmptyState, LoadingBlock, Pill, useToast } from "../../components/ui";

const ENTITY_LABELS: Record<string, string> = {
  projects: "Projet",
  tasks: "Tâche",
  ideas: "Idée",
  events: "Événement",
  resources: "Ressource",
  songs: "Morceau",
  artists: "Artiste",
  notes: "Note",
};

const ENTITY_COLORS: Record<string, string> = {
  projects: "#19E0D5",
  tasks: "#0ea5e9",
  ideas: "#FF7A1A",
  events: "#f59e0b",
  resources: "#FF4D5E",
  songs: "#8b5cf6",
  artists: "#10b981",
  notes: "#e879f9",
};

export function Trash() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [purging, setPurging] = useState<TrashEntry | null>(null);
  const [emptying, setEmptying] = useState(false);
  const [busy, setBusy] = useState(false);

  const trashQ = useQuery({
    queryKey: ["trash", user?.id],
    queryFn: () => db.listTrash(user!.id),
    enabled: !!user,
  });

  const entries = trashQ.data ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ["trash"] });

  const restore = async (entry: TrashEntry) => {
    try {
      await db.restoreFromTrash(entry.id);
      toast.ok("Élément restauré");
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de la restauration");
    }
  };

  const purge = async (entry: TrashEntry) => {
    setBusy(true);
    try {
      await db.purgeFromTrash(entry);
      toast.ok("Suppression définitive effectuée");
      setPurging(null);
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec de la suppression");
    } finally {
      setBusy(false);
    }
  };

  const emptyAll = async () => {
    setBusy(true);
    try {
      for (const entry of entries) {
        await db.purgeFromTrash(entry);
      }
      toast.ok("Corbeille vidée");
      setEmptying(false);
      invalidate();
    } catch (e: any) {
      toast.err(e?.message ?? "Échec");
    } finally {
      setBusy(false);
    }
  };

  if (trashQ.isLoading) return <LoadingBlock label="Chargement de la corbeille…" />;

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">
            Corbeille <span className="text-accent">· {entries.length}</span>
          </h1>
          <p className="text-sm text-ink2 mt-1.5">Les éléments supprimés sont conservés 30 jours avant purge automatique.</p>
        </div>
        {entries.length > 0 && (
          <Btn variant="danger" size="sm" onClick={() => setEmptying(true)}>
            <Flame className="w-4 h-4" /> Vider la corbeille
          </Btn>
        )}
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="Corbeille vide"
          description="Les éléments supprimés apparaîtront ici, restaurables pendant 30 jours."
          icon={<Trash2 className="w-4 h-4" />}
        />
      ) : (
        <div className="rounded-3xl bg-surface border border-line overflow-hidden">
          {entries.map((entry, i) => {
            const label = ENTITY_LABELS[entry.entity_type] ?? entry.entity_type;
            const color = ENTITY_COLORS[entry.entity_type] ?? "#94A0AD";
            const title = entry.snapshot?.title ?? entry.snapshot?.name ?? "Élément sans nom";
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: Math.min(i * 0.02, 0.25) }}
                className="flex items-center gap-3 px-4 py-3.5 border-b border-line last:border-0"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-semibold">{title}</p>
                  <p className="flex items-center gap-1.5 text-xs text-ink3 mt-0.5">
                    <Clock className="w-3 h-3" /> Supprimé le {formatDateTimeFr(entry.deleted_at)}
                  </p>
                </div>
                <Pill color={color}>{label}</Pill>
                <div className="flex items-center gap-1 shrink-0">
                  <Btn variant="subtle" size="sm" onClick={() => restore(entry)}>
                    <RotateCcw className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Restaurer</span>
                  </Btn>
                  <Btn variant="danger" size="sm" onClick={() => setPurging(entry)}>
                    <Trash2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Supprimer</span>
                  </Btn>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <Confirm
        open={!!purging}
        title="Suppression définitive ?"
        message={`« ${purging?.snapshot?.title ?? purging?.snapshot?.name ?? "Cet élément"} » et toutes ses versions seront supprimés définitivement. Cette action est irréversible.`}
        confirmLabel="Supprimer définitivement"
        onConfirm={() => purging && purge(purging)}
        onCancel={() => setPurging(null)}
        loading={busy}
      />
      <Confirm
        open={emptying}
        title="Vider la corbeille ?"
        message={`Les ${entries.length} élément(s) de la corbeille seront supprimés définitivement, avec leurs versions. Cette action est irréversible.`}
        confirmLabel="Tout supprimer"
        onConfirm={emptyAll}
        onCancel={() => setEmptying(false)}
        loading={busy}
      />
    </div>
  );
}
