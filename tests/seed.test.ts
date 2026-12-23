import { describe, expect, it } from "vitest";
import { CATALOG_ARTISTS, createSeedState } from "../src/lib/seed";

describe("seed RapSound Studio", () => {
  const state = createSeedState();

  it("contient exactement les 41 artistes du catalogue commun", () => {
    expect(CATALOG_ARTISTS).toHaveLength(41);
    expect(state.artists).toHaveLength(41);
    expect(new Set(state.artists.map((a) => a.name)).size).toBe(41);
  });

  it("marque le catalogue commun en lecture seule (owner_id null) sans biographie inventée", () => {
    expect(state.artists.every((a) => a.owner_id === null)).toBe(true);
    expect(state.artists.every((a) => a.biography === null)).toBe(true);
    expect(state.artists.every((a) => a.verification_status === "unverified")).toBe(true);
  });

  it("crée les statuts du trigger et garde les statuts legacy visibles", () => {
    const labels = state.project_statuses.map((s) => s.label);
    for (const expected of ["Idée", "À préparer", "En cours", "En pause", "Terminé"]) {
      expect(labels).toContain(expected);
    }
    for (const legacy of ["En attente", "À vérifier", "Archivé"]) {
      expect(labels).toContain(legacy);
    }
    expect(state.project_statuses.find((s) => s.label === "Idée")?.color).toBe("#8b5cf6");
    expect(state.project_statuses.find((s) => s.label === "En cours")?.color).toBe("#f59e0b");
  });

  it("respecte les priorités autorisées", () => {
    const allowed = ["low", "normal", "high", "urgent"];
    expect(state.projects.every((p) => allowed.includes(p.priority))).toBe(true);
    expect(state.tasks.every((t) => allowed.includes(t.priority))).toBe(true);
  });

  it("utilise des identifiants uniques partout", () => {
    const arrays = [
      state.projects,
      state.tasks,
      state.ideas,
      state.notes,
      state.artists,
      state.events,
      state.resources,
      state.trash,
      state.content_versions,
    ];
    for (const arr of arrays) {
      expect(new Set(arr.map((r) => r.id)).size).toBe(arr.length);
    }
  });

  it("définit la disposition du tableau de bord avec les widgets autorisés", () => {
    const allowed = ["favoris", "retard", "taches", "projets", "agenda", "idees"];
    const layout = state.dashboard_layouts[0].layout;
    expect(layout.order.every((k) => allowed.includes(k))).toBe(true);
    expect(layout.hidden).toHaveLength(0);
  });

  it("conserve une entrée de corbeille restaurable", () => {
    expect(state.trash.length).toBeGreaterThan(0);
    expect(state.trash.every((t) => t.payload && t.label)).toBe(true);
  });
});
