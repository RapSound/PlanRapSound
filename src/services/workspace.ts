import { useSyncExternalStore } from "react";
import { createSeedState } from "../lib/seed";
import { nowISO, uid } from "../lib/format";
import type {
  ActivityLog,
  ContentVersion,
  EntityType,
  TrashEntry,
  WorkspaceState,
} from "../lib/types";
import { supabase } from "./supabase";
import { fromRemote, REMOTE_NAME, toRemote } from "./remote";

export type SaveState = "idle" | "saving" | "saved" | "local" | "error";
export type ConnState = "local" | "remote" | "offline";

export interface Snapshot {
  state: WorkspaceState;
  save: SaveState;
  saveMessage: string;
  conn: ConnState;
  userId: string | null;
  ready: boolean;
}

/** Tables synchronisées avec Supabase (aucune suppression de schéma). */
export const REMOTE_TABLES = [
  "project_statuses",
  "projects",
  "tasks",
  "ideas",
  "notes",
  "artists",
  "songs",
  "resources",
  "events",
  "folders",
  "tags",
  "entity_tags",
  "entity_links",
  "favorites",
  "trash",
  "content_versions",
  "activity_log",
  "dashboard_layouts",
  "navigation_items",
] as const;

type ArrayKey = {
  [K in keyof WorkspaceState]: WorkspaceState[K] extends unknown[] ? K : never;
}[keyof WorkspaceState];

interface Row {
  id: string;
  updated_at: string;
  owner_id?: string | null;
  workspace_id?: string | null;
}

export type UpdateResult<R> =
  | { ok: true; row: R }
  | { ok: false; conflict: true; current: R };

const STORAGE_KEY = "rapsound.workspace.v1";

/** Espace vierge d'un compte connecté : aucune donnée de démonstration. */
function emptyState(): WorkspaceState {
  const seed = createSeedState();
  for (const [key, value] of Object.entries(seed)) {
    if (Array.isArray(value)) (seed as unknown as Record<string, unknown>)[key] = [];
  }
  const fresh = createSeedState();
  seed.navigation_items = fresh.navigation_items.map((r) => ({ ...r, id: uid() }));
  seed.dashboard_layouts = fresh.dashboard_layouts.map((r) => ({ ...r, id: uid() }));
  return seed;
}

function loadLocal(userId?: string): WorkspaceState {
  try {
    const raw = localStorage.getItem(userId ? `${STORAGE_KEY}.${userId}` : STORAGE_KEY);
    if (!raw) return userId ? emptyState() : createSeedState();
    const parsed = JSON.parse(raw) as WorkspaceState;
    const seed = createSeedState();
    // Fusion défensive : jamais de crash si une clé manque.
    return { ...seed, ...parsed, profile: parsed.profile ?? seed.profile, settings: { ...seed.settings, ...parsed.settings } };
  } catch {
    return userId ? emptyState() : createSeedState();
  }
}

class WorkspaceStore {
  private snapshot: Snapshot = {
    state: loadLocal(),
    save: "idle",
    saveMessage: "",
    conn: "local",
    userId: null,
    ready: false,
  };
  private listeners = new Set<() => void>();
  private sessionId: string | null = null;
  private workspaceId: string | null = null;
  private loading: Promise<void> | null = null;
  /** Les écritures partent dans l'ordre (un projet avant ses tâches). */
  private queue: Promise<void> = Promise.resolve();

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = (): Snapshot => this.snapshot;

  private emit(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  private setSave(save: SaveState, saveMessage = "") {
    this.emit({ save, saveMessage });
  }

  private persist() {
    try {
      localStorage.setItem(this.sessionId ? `${STORAGE_KEY}.${this.sessionId}` : STORAGE_KEY, JSON.stringify(this.snapshot.state));
      return true;
    } catch {
      this.setSave("error", "Stockage local saturé : modification non conservée.");
      return false;
    }
  }

  private log(entity_type: EntityType | "system", entity_id: string | null, action: string, summary: string) {
    const entry: ActivityLog = {
      id: uid(),
      owner_id: this.sessionId,
      workspace_id: "ws-rapsound",
      created_at: nowISO(),
      updated_at: nowISO(),
      entity_type,
      entity_id,
      action,
      summary,
    };
    this.snapshot.state.activity_log = [entry, ...this.snapshot.state.activity_log].slice(0, 120);
  }

  private send(run: () => PromiseLike<{ error: { message: string } | null }>) {
    if (this.snapshot.conn !== "remote" || !this.workspaceId) {
      this.setSave("local", "Modification conservée sur cet appareil uniquement.");
      return;
    }
    this.setSave("saving", "Envoi à Supabase…");
    this.queue = this.queue.then(async () => {
      try {
        const { error } = await run();
        if (error) this.setSave("error", `Échec de synchronisation — ${error.message}`);
        else this.setSave("saved", "Enregistré dans Supabase");
      } catch {
        this.setSave("error", "Supabase injoignable — modification conservée localement.");
      }
    });
  }

  private commit(table: ArrayKey, row?: Row) {
    if (!this.persist() || !row) return;
    if (table === "library") {
      const file = row as unknown as Record<string, unknown>;
      const mime = String(file.mime_type ?? "");
      const kind = ["image", "audio", "video"].find((k) => mime.startsWith(`${k}/`)) ?? "document";
      this.commit("resources", { ...file, title: file.name, resource_type: kind } as unknown as Row);
      return;
    }
    if (row.owner_id === null && (table === "artists" || table === "songs")) {
      this.setSave("local", "Ligne du catalogue commun : lecture seule.");
      return;
    }
    this.send(() =>
      supabase
        .from(REMOTE_NAME[table] ?? table)
        .upsert(toRemote(table, row as unknown as Record<string, unknown>, this.sessionId!, this.workspaceId!), {
          onConflict: table === "dashboard_layouts" ? "owner_id" : "id",
        }),
    );
  }

  private remove(table: ArrayKey, id: string) {
    if (!this.persist()) return;
    this.send(() => supabase.from(REMOTE_NAME[table] ?? table).delete().eq("id", id));
  }

  /* ------------------------------ cycle de vie ------------------------------ */

  bootstrap(): Promise<void> {
    this.loading ??= this.load().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  private async load(): Promise<void> {
    let session: import("@supabase/supabase-js").Session | null = null;
    try {
      const { data } = await supabase.auth.getSession();
      session = data.session;
    } catch {
      session = null;
    }
    if (!session) {
      this.sessionId = null;
      this.workspaceId = null;
      this.snapshot.state = loadLocal();
      this.emit({ conn: "local", userId: null, ready: true });
      this.setSave("local", "Mode local — aucune session Supabase.");
      return;
    }
    const userId = session.user.id;
    this.sessionId = userId;
    this.snapshot.state = loadLocal(userId);
    this.emit({ conn: "remote", userId });
    const ws = await supabase.from("workspaces").select("id").eq("owner_id", userId).order("created_at").limit(1).maybeSingle();
    this.workspaceId = (ws.data?.id as string | undefined) ?? null;
    if (!this.workspaceId) {
      const made = await supabase.from("workspaces").insert({ owner_id: userId, name: "RapSound Studio" }).select("id").single();
      this.workspaceId = (made.data?.id as string | undefined) ?? null;
    }
    let degraded = !this.workspaceId;
    let failure = "";
    for (const table of REMOTE_TABLES) {
      try {
        const { data, error } = await supabase.from(REMOTE_NAME[table] ?? table).select("*").limit(1000);
        if (error) {
          degraded = true;
          failure = `${table} : ${error.message}`;
          continue;
        }
        if (data && data.length && (table === "navigation_items" || table === "dashboard_layouts")) {
          (this.snapshot.state as unknown as Record<string, unknown>)[table] = [];
        }
        if (data && data.length) this.merge(table as ArrayKey, data.map((r) => fromRemote(table, r)) as unknown as Row[]);
      } catch {
        degraded = true;
      }
    }
    // La bibliothèque est stockée dans la table resources (fichiers envoyés).
    const files = this.snapshot.state.resources
      .filter((r) => r.storage_path)
      .map((r) => ({ ...r, name: r.title })) as unknown as Row[];
    this.merge("library", files);
    // Profil & réglages du workspace
    try {
      const [p, s] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("workspace_settings").select("*").limit(1).maybeSingle(),
      ]);
      if (p.data) {
        this.snapshot.state.profile = {
          ...this.snapshot.state.profile,
          ...(p.data as object),
          id: userId,
        } as WorkspaceState["profile"];
      } else {
        this.snapshot.state.profile = { ...this.snapshot.state.profile, id: userId };
      }
      if (s.data) {
        const saved = (s.data as { settings?: object }).settings ?? {};
        this.snapshot.state.settings = { ...this.snapshot.state.settings, ...saved };
      }
    } catch {
      degraded = true;
    }
    this.persist();
    this.emit({ state: { ...this.snapshot.state }, conn: this.workspaceId ? "remote" : "offline", ready: true });
    this.setSave(
      degraded ? "error" : "saved",
      degraded
        ? `Synchronisation incomplète${failure ? ` — ${failure}` : ""}`
        : "Synchronisé avec Supabase",
    );
  }

  private merge(table: ArrayKey, remoteRows: Row[]) {
    const current = this.snapshot.state[table] as unknown as Row[];
    const byId = new Map<string, Row>();
    current.forEach((r) => byId.set(r.id, r));
    remoteRows.forEach((r) => {
      const local = byId.get(r.id);
      if (!local || (r.updated_at ?? "") >= (local.updated_at ?? "")) byId.set(r.id, r);
    });
    (this.snapshot.state as unknown as Record<string, unknown>)[table] = [...byId.values()];
  }

  setSession(userId: string | null) {
    if (userId === this.sessionId) return;
    // Différé : ne pas appeler Supabase à l'intérieur de onAuthStateChange.
    setTimeout(() => void this.bootstrap(), 0);
  }

  /* -------------------------------- CRUD -------------------------------- */

  insert<R extends Row>(table: ArrayKey, values: Partial<R>): R {
    const now = nowISO();
    const row = {
      id: uid(),
      owner_id: this.sessionId,
      workspace_id: "ws-rapsound",
      created_at: now,
      updated_at: now,
      ...values,
    } as unknown as R;
    const list = this.snapshot.state[table] as unknown as R[];
    (this.snapshot.state as unknown as Record<string, unknown>)[table] = [row, ...list];
    const label = String((row as { title?: string; name?: string; label?: string }).title ?? (row as { name?: string }).name ?? "Élément");
    const et = (Array.isArray(list) ? table : "notes") as EntityType;
    if (["projects", "tasks", "ideas", "notes", "events", "resources", "songs", "artists"].includes(et))
      this.log(et, row.id, "create", `${label} créé(e)`);
    this.commit(table, row);
    return row;
  }

  update<R extends Row>(
    table: ArrayKey,
    id: string,
    patch: Partial<R>,
    prevUpdatedAt?: string,
  ): UpdateResult<R> {
    const list = (this.snapshot.state[table] as unknown as R[]).slice();
    const idx = list.findIndex((r) => r.id === id);
    if (idx < 0) return { ok: false, conflict: true, current: undefined as unknown as R };
    const current = list[idx];
    // Conflit optimiste : la ligne a changé depuis la lecture.
    if (prevUpdatedAt && current.updated_at !== prevUpdatedAt) {
      return { ok: false, conflict: true, current };
    }
    const next = { ...current, ...patch, updated_at: nowISO() } as R;
    list[idx] = next;
    (this.snapshot.state as unknown as Record<string, unknown>)[table] = list;
    this.commit(table, next);
    return { ok: true, row: next };
  }

  /** Sauvegarde l'état précédent dans content_versions avant mutation (5 dernières affichées). */
  pushVersion(
    entity_type: EntityType | string,
    entity_id: string,
    snapshot: Record<string, unknown>,
    label: string,
  ) {
    const entry: ContentVersion = {
      id: uid(),
      owner_id: this.sessionId,
      workspace_id: "ws-rapsound",
      created_at: nowISO(),
      updated_at: nowISO(),
      entity_type: entity_type as EntityType,
      entity_id,
      snapshot,
      label,
    };
    const kept = this.snapshot.state.content_versions.filter(
      (v) => !(v.entity_type === entity_type && v.entity_id === entity_id),
    );
    this.snapshot.state.content_versions = [entry, ...kept].slice(0, 80);
    this.commit("content_versions", entry);
  }

  versionsFor(entity_type: EntityType, entity_id: string): ContentVersion[] {
    return this.snapshot.state.content_versions
      .filter((v) => v.entity_type === entity_type && v.entity_id === entity_id)
      .slice(0, 5);
  }

  /* ------------------------------ corbeille ------------------------------ */

  isTrashed(type: EntityType, id: string): boolean {
    return this.snapshot.state.trash.some((t) => t.entity_type === type && t.entity_id === id);
  }

  visible<R extends { id: string }>(table: ArrayKey, rows: R[]): R[] {
    const type = table as unknown as EntityType;
    return rows.filter((r) => !this.isTrashed(type, r.id));
  }

  private labelFor(row: Record<string, unknown>): string {
    return String(row.title ?? row.name ?? row.label ?? "Élément");
  }

  softDelete(table: ArrayKey, id: string): TrashEntry | null {
    const list = this.snapshot.state[table] as unknown as Record<string, unknown>[];
    const row = list.find((r) => r.id === id);
    if (!row) return null;
    if (this.isTrashed(table as unknown as EntityType, id)) return null;
    const entry: TrashEntry = {
      id: uid(),
      owner_id: this.sessionId,
      workspace_id: "ws-rapsound",
      created_at: nowISO(),
      updated_at: nowISO(),
      entity_type: table as unknown as EntityType,
      entity_id: id,
      label: this.labelFor(row),
      payload: row,
      deleted_at: nowISO(),
    };
    this.snapshot.state.trash = [entry, ...this.snapshot.state.trash];
    this.log(table as unknown as EntityType, id, "delete", `${entry.label} envoyé(e) à la corbeille`);
    this.commit("trash", entry);
    return entry;
  }

  restore(trashId: string): boolean {
    const entry = this.snapshot.state.trash.find((t) => t.id === trashId);
    if (!entry) return false;
    this.snapshot.state.trash = this.snapshot.state.trash.filter((t) => t.id !== trashId);
    this.log(entry.entity_type, entry.entity_id, "restore", `${entry.label} restauré(e)`);
    this.remove("trash", trashId);
    return true;
  }

  /** Purge : ligne source + entrée trash + entity_tags + favorites + content_versions. */
  purge(trashId: string): boolean {
    const entry = this.snapshot.state.trash.find((t) => t.id === trashId);
    if (!entry) return false;
    const { entity_type, entity_id } = entry;
    const table = entity_type as unknown as ArrayKey;
    const list = (this.snapshot.state[table] as unknown as { id: string }[]) ?? [];
    (this.snapshot.state as unknown as Record<string, unknown>)[table] = list.filter(
      (r) => r.id !== entity_id,
    );
    this.snapshot.state.trash = this.snapshot.state.trash.filter((t) => t.id !== trashId);
    this.snapshot.state.entity_tags = this.snapshot.state.entity_tags.filter(
      (t) => !(t.entity_type === entity_type && t.entity_id === entity_id),
    );
    this.snapshot.state.favorites = this.snapshot.state.favorites.filter(
      (f) => !(f.entity_type === entity_type && f.entity_id === entity_id),
    );
    this.snapshot.state.content_versions = this.snapshot.state.content_versions.filter(
      (v) => !(v.entity_type === entity_type && v.entity_id === entity_id),
    );
    this.log(entity_type, entity_id, "purge", `${entry.label} supprimé(e) définitivement`);
    this.remove(table, entity_id);
    this.remove("trash", trashId);
    this.send(() => supabase.from("favorites").delete().eq("entity_id", entity_id));
    this.send(() => supabase.from("entity_tags").delete().eq("entity_id", entity_id));
    this.send(() => supabase.from("content_versions").delete().eq("entity_id", entity_id));
    return true;
  }

  toggleFavorite(entity_type: EntityType, entity_id: string) {
    const exists = this.snapshot.state.favorites.some(
      (f) => f.entity_type === entity_type && f.entity_id === entity_id,
    );
    if (exists) {
      const gone = this.snapshot.state.favorites.find((f) => f.entity_type === entity_type && f.entity_id === entity_id)!;
      this.snapshot.state.favorites = this.snapshot.state.favorites.filter(
        (f) => !(f.entity_type === entity_type && f.entity_id === entity_id),
      );
      this.remove("favorites", gone.id);
      return false;
    }
    const entry = {
      id: uid(),
      owner_id: this.sessionId,
      workspace_id: "ws-rapsound",
      created_at: nowISO(),
      updated_at: nowISO(),
      entity_type,
      entity_id,
    };
    this.snapshot.state.favorites = [entry, ...this.snapshot.state.favorites];
    this.commit("favorites", entry);
    return true;
  }

  isFavorite(entity_type: EntityType, entity_id: string): boolean {
    return this.snapshot.state.favorites.some(
      (f) => f.entity_type === entity_type && f.entity_id === entity_id,
    );
  }

  setProfileName(displayName: string) {
    this.snapshot.state.profile = { ...this.snapshot.state.profile, display_name: displayName };
    this.persist();
    if (this.snapshot.conn === "remote") {
      void (async () => {
        this.setSave("saving", "Envoi à Supabase…");
        try {
          const { error } = await supabase
            .from("profiles")
            .upsert(
              {
                id: this.snapshot.state.profile.id,
                display_name: displayName,
                updated_at: nowISO(),
              },
              { onConflict: "id" },
            );
          if (error) this.setSave("error", `Échec de synchronisation — ${error.message}`);
          else this.setSave("saved", "Enregistré dans Supabase");
        } catch {
          this.setSave("error", "Supabase injoignable — nom conservé localement.");
        }
      })();
    } else {
      this.setSave("local", "Nom enregistré localement.");
    }
  }

  setSettings(patch: Partial<WorkspaceState["settings"]>) {
    this.snapshot.state.settings = { ...this.snapshot.state.settings, ...patch };
    this.persist();
    if (this.snapshot.conn === "remote") {
      void (async () => {
        this.setSave("saving", "Envoi à Supabase…");
        try {
          const { error } = await supabase
            .from("workspace_settings")
            .upsert(
              {
                workspace_id: this.workspaceId,
                owner_id: this.sessionId,
                settings: this.snapshot.state.settings,
                updated_at: nowISO(),
              },
              { onConflict: "workspace_id" },
            );
          if (error) this.setSave("error", `Échec de synchronisation — ${error.message}`);
          else this.setSave("saved", "Enregistré dans Supabase");
        } catch {
          this.setSave("error", "Supabase injoignable — réglage conservé localement.");
        }
      })();
    } else {
      this.setSave("local", "Réglage enregistré localement.");
    }
  }

  /* ------------------------- export / import ------------------------- */

  exportPayload(): { format: 1; exported_at: string; data: WorkspaceState } {
    return { format: 1, exported_at: nowISO(), data: this.snapshot.state };
  }

  /** Fusionne un import : les doublons d'identifiant sont ignorés. */
  importPayload(data: WorkspaceState, mode: "merge" | "replace"): { added: number; skipped: number } {
    let added = 0;
    let skipped = 0;
    const next: WorkspaceState = mode === "replace" ? createSeedState() : this.snapshot.state;
    if (mode === "replace") {
      Object.assign(next, data);
      next.settings = { ...this.snapshot.state.settings, ...data.settings };
      next.profile = { ...this.snapshot.state.profile, ...data.profile };
      this.snapshot.state = next;
      this.persist();
      this.emit({ state: next });
      this.log("system", null, "import", "Import complet : remplacement après confirmation");
      this.commit("projects");
      return { added: 0, skipped: 0 };
    }
    (Object.keys(data) as (keyof WorkspaceState)[]).forEach((key) => {
      const incoming = data[key];
      if (!Array.isArray(incoming)) return;
      const table = key as unknown as ArrayKey;
      const current = (this.snapshot.state[table] as unknown as Row[]) ?? [];
      const ids = new Set(current.map((r) => r.id));
      const fresh = (incoming as Row[]).filter((r) => !ids.has(r.id));
      skipped += (incoming as Row[]).length - fresh.length;
      added += fresh.length;
      if (fresh.length) {
        (this.snapshot.state as unknown as Record<string, unknown>)[table] = [
          ...(current as unknown[]),
          ...(fresh as unknown[]),
        ];
      }
    });
    this.persist();
    this.emit({ state: { ...this.snapshot.state } });
    this.log("system", null, "import", `Import fusionné : ${added} ajoutés, ${skipped} doublons ignorés`);
    this.commit("activity_log");
    return { added, skipped };
  }

  resetLocal() {
    const fresh = createSeedState();
    this.snapshot.state = fresh;
    this.persist();
    this.emit({ state: fresh, save: "local", saveMessage: "Espace réinitialisé localement." });
  }
}

export const workspaceStore = new WorkspaceStore();

export function useWorkspace(): Snapshot {
  return useSyncExternalStore(workspaceStore.subscribe, workspaceStore.getSnapshot, workspaceStore.getSnapshot);
}
