import { useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Trash2 } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { useRows, useSave } from "../../app/useData";
import { Badge, Btn, Chip, ConfirmBtn, Empty, Skeleton } from "../../components/ui";
import {
  ENTITY_LABELS,
  purgeEntity,
  restore,
  type Entity,
} from "../../services/core";
import { fetchAll, type Row } from "../../services/core";

const TYPES: Entity[] = ["projects", "tasks", "ideas", "events", "resources", "songs", "artists", "notes"];

export function TrashPage() {
  const app = useApp();
  const save = useSave();
  const [filter, setFilter] = useState<string>("all");
  const [busy, setBusy] = useState<string | null>(null);

  const trash = useRows("trash", (ctx) =>
    fetchAll<Row>("trash", {
      eq: { owner_id: ctx.uid },
      order: { column: "deleted_at", asc: false },
    }),
  );

  const all = trash.data ?? [];
  const list = filter === "all" ? all : all.filter((t) => t.entity_type === filter);

  const doRestore = async (row: Row) => {
    setBusy(row.id);
    const ok = await save(() => restore(row.id), { success: "Élément restauré" });
    setBusy(null);
    if (ok.ok) trash.refetch();
  };

  const doPurge = async (row: Row) => {
    setBusy(row.id);
    const ok = await save(
      () => purgeEntity(row.entity_type as Entity, row.entity_id),
      { success: "Supprimé définitivement" },
    );
    setBusy(null);
    if (ok.ok) trash.refetch();
  };

  const emptyAll = async () => {
    let n = 0;
    for (const row of all) {
      try {
        await purgeEntity(row.entity_type as Entity, row.entity_id);
        n++;
      } catch {
        /* une ligne peut avoir déjà été purgée */
      }
    }
    save(() => Promise.resolve(), { success: `${n} élément(s) purgé(s)` });
    trash.refetch();
  };

  return (
    <Page>
      <PageHeader
        eyebrow={`${all.length} élément(s) · conservation 30 jours`}
        title="Corbeille"
        actions={
          all.length > 0 && (
            <ConfirmBtn
              label={
                <>
                  <Trash2 size={14} /> Vider la corbeille
                </>
              }
              confirmLabel="Tout purger définitivement"
              onConfirm={emptyAll}
            />
          )
        }
      >
        <p className="mt-1 max-w-2xl text-sm text-screen">
          L'original reste en place : chaque suppression n'ajoute qu'une entrée. Restaurer consiste à retirer cette
          entrée ; la suppression définitive efface la ligne et ses liens (tags, favoris, versions).
        </p>
      </PageHeader>

      <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          Tout
        </Chip>
        {TYPES.filter((t) => all.some((r) => r.entity_type === t)).map((t) => (
          <Chip key={t} active={filter === t} onClick={() => setFilter(t)}>
            {ENTITY_LABELS[t]}
          </Chip>
        ))}
      </div>

      {trash.isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty art="folder" title="Corbeille vide">
          Rien à restaurer. Les suppressions apparaîtront ici pendant 30 jours avant d'être purgées.
        </Empty>
      ) : (
        <div className="rack overflow-hidden rounded-[6px]">
          {list.map((row, i) => {
            const snap = (row.snapshot ?? {}) as Row;
            const title = snap.title || snap.name || "(sans titre)";
            const purge = row.purge_after ? new Date(row.purge_after) : null;
            return (
              <motion.div
                key={row.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.25) }}
                className="flex flex-wrap items-center gap-3 border-b border-engrave/70 px-4 py-3.5 last:border-0"
              >
                <Badge color="#FF7A1A">{ENTITY_LABELS[row.entity_type as Entity] ?? row.entity_type}</Badge>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-chalk">{title}</span>
                  <span className="scre block">
                    supprimé le {new Date(row.deleted_at).toLocaleDateString("fr-FR")}
                    {purge && ` · purge le ${purge.toLocaleDateString("fr-FR")}`}
                  </span>
                </span>
                <div className="flex gap-2">
                  <Btn size="sm" loading={busy === row.id} onClick={() => doRestore(row)}>
                    <RotateCcw size={14} /> Restaurer
                  </Btn>
                  <ConfirmBtn
                    label={<Trash2 size={14} />}
                    confirmLabel="Définitif"
                    onConfirm={() => doPurge(row)}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-xs text-screen">
        Session : {app.status === "ready" ? "connecté" : "…"} · dernière écriture affichée par chaque écran.
      </p>
    </Page>
  );
}
