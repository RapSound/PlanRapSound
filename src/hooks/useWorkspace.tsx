import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import * as db from "../services/db";
import type {
  DashboardLayout, Folder, NavigationItem, Profile, ProjectStatus, Tag, Workspace, WorkspaceSettings,
} from "../lib/types";

interface WorkspaceState {
  profile: Profile | null;
  workspace: Workspace | null;
  settings: WorkspaceSettings | null;
  statuses: ProjectStatus[];
  tags: Tag[];
  folders: Folder[];
  navItems: NavigationItem[];
  dashboardLayout: DashboardLayout | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  saveSettings: (settings: Record<string, any>) => Promise<void>;
  saveNavItems: (items: NavigationItem[]) => Promise<void>;
  saveDashboardLayout: (layout: { order: string[]; hidden: string[] }) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  /* Bootstrap : profil + workspace (créés par le trigger on_auth_user_created_rapsound) */
  useEffect(() => {
    if (!user) {
      setWorkspace(null);
      return;
    }
    (async () => {
      try {
        let ws = await db.getWorkspace(user.id);
        if (!ws) ws = await db.createWorkspace(user.id);
        setWorkspace(ws);
      } catch (e: any) {
        setBootError(e?.message ?? "Impossible de charger l'espace de travail.");
      }
    })();
  }, [user]);

  const wsId = workspace?.id ?? "";

  const profileQ = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: () => db.getProfile(user!.id),
    enabled: !!user,
  });

  const settingsQ = useQuery({
    queryKey: ["settings", wsId],
    queryFn: () => db.getWorkspaceSettings(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const statusesQ = useQuery({
    queryKey: ["statuses", wsId],
    queryFn: () => db.getStatuses(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const tagsQ = useQuery({
    queryKey: ["tags", wsId],
    queryFn: () => db.listTags(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const foldersQ = useQuery({
    queryKey: ["folders", wsId],
    queryFn: () => db.listFolders(user!.id, wsId),
    enabled: !!user && !!wsId,
  });

  const navQ = useQuery({
    queryKey: ["nav", user?.id],
    queryFn: () => db.getNavigationItems(user!.id),
    enabled: !!user,
  });

  const layoutQ = useQuery({
    queryKey: ["dashboard-layout", user?.id],
    queryFn: () => db.getDashboardLayout(user!.id),
    enabled: !!user,
  });

  const refresh = useCallback(() => {
    qc.invalidateQueries();
  }, [qc]);

  const saveSettings = useCallback(
    async (settings: Record<string, any>) => {
      if (!user || !workspace) throw new Error("Espace non prêt");
      await db.saveWorkspaceSettings(user.id, workspace.id, settings);
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
    [user, workspace, qc]
  );

  const saveNavItems = useCallback(
    async (items: NavigationItem[]) => {
      for (const item of items) {
        const { error } = await (await import("../lib/supabaseClient")).supabase
          .from("navigation_items")
          .update({ label: item.label, icon: item.icon, position: item.position, is_visible: item.is_visible, updated_at: new Date().toISOString() })
          .eq("id", item.id);
        if (error) throw error;
      }
      qc.invalidateQueries({ queryKey: ["nav"] });
    },
    [qc]
  );

  const saveDashboardLayout = useCallback(
    async (layout: { order: string[]; hidden: string[] }) => {
      if (!user) throw new Error("Utilisateur manquant");
      await db.saveDashboardLayout(user.id, layout);
      qc.invalidateQueries({ queryKey: ["dashboard-layout"] });
    },
    [user, qc]
  );

  const loading =
    !!user &&
    (!workspace ||
      profileQ.isLoading ||
      settingsQ.isLoading ||
      statusesQ.isLoading ||
      tagsQ.isLoading ||
      foldersQ.isLoading ||
      navQ.isLoading ||
      layoutQ.isLoading);

  const error =
    bootError ??
    profileQ.error?.toString() ??
    settingsQ.error?.toString() ??
    statusesQ.error?.toString() ??
    null;

  return (
    <WorkspaceContext.Provider
      value={{
        profile: profileQ.data ?? null,
        workspace,
        settings: settingsQ.data ?? null,
        statuses: statusesQ.data ?? [],
        tags: tagsQ.data ?? [],
        folders: foldersQ.data ?? [],
        navItems: navQ.data ?? [],
        dashboardLayout: layoutQ.data ?? null,
        loading,
        error,
        refresh,
        saveSettings,
        saveNavItems,
        saveDashboardLayout,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace doit être utilisé dans WorkspaceProvider");
  return ctx;
}
