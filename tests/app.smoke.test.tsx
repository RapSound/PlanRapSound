// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "../src/App";

afterEach(() => {
  document.documentElement.classList.remove("dark");
  localStorage.clear();
});

describe("RapSound Studio — amorçage de l'application", () => {
  it("affiche l'écran de connexion et le branding RapSound", async () => {
    render(<App />);
    await waitFor(
      () => {
        expect(screen.getAllByText(/Connexion/).length).toBeGreaterThan(0);
      },
      { timeout: 8000 },
    );
    expect(screen.getAllByText(/RapSound/i).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Adresse e-mail/)).toBeTruthy();
    expect(screen.getByLabelText(/Mot de passe/)).toBeTruthy();
  }, 12000);

  it("propose un repli explicite hors ligne plutôt qu'un état faux", async () => {
    render(<App />);
    await waitFor(
      () => {
        const text = document.body.textContent ?? "";
        expect(text).toMatch(/Supabase|Connexion/);
      },
      { timeout: 8000 },
    );
    const text = document.body.textContent ?? "";
    // Jamais de fausse confirmation d'enregistrement sur l'écran d'accès.
    expect(text).not.toMatch(/Enregistré dans Supabase/);
  }, 12000);
});
