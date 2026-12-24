// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "../src/App";

const SESSION_KEY = "rapsound.auth";

function fakeSession() {
  return {
    access_token: "sb_publishable_test_token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "refresh_test",
    user: {
      id: "00000000-0000-4000-8000-000000000001",
      aud: "authenticated",
      role: "authenticated",
      email: "studio@rapsound.fr",
      email_confirmed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
      identities: [],
      is_anonymous: false,
    },
  };
}

afterEach(() => {
  localStorage.removeItem(SESSION_KEY);
});

describe("RapSound Studio — espace authentifié", () => {
  it("monte le shell, le bandeau d'échéance et les widgets du tableau de bord", async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(fakeSession()));
    render(<App />);

    await waitFor(() => {
      expect(document.body.textContent ?? "").toMatch(/Prochaine publication/);
    }, { timeout: 15000 });

    const text = document.body.textContent ?? "";
    expect(text).toMatch(/Compte à rebours|En retard de/);
    expect(text).toMatch(/Bonjour/);
    expect(text).toMatch(/Projets/);
    expect(text).toMatch(/Tableau de bord/);
    // Jamais d'affirmation d'enregistrement non confirmée par Supabase.
    expect(text).not.toContain("Enregistré dans Supabase");
  }, 20000);

  it("affiche les regroupements du rail de navigation", async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(fakeSession()));
    render(<App />);
    await waitFor(() => {
      expect(screen.getAllByText("Piloter").length).toBeGreaterThan(0);
    }, { timeout: 15000 });
    expect(screen.getAllByText("Créer").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Catalogue").length).toBeGreaterThan(0);
  }, 20000);
});
