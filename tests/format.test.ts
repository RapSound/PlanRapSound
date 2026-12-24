import { describe, expect, it } from "vitest";
import {
  cleanFileName,
  countdown,
  extractYouTubeId,
  noon,
  pad2,
  priorityLabel,
  slugify,
  storagePath,
  ytEmbed,
  ytThumbnail,
  ytWatch,
} from "../src/lib/format";

describe("validation des liens YouTube (11 caractères)", () => {
  const ID = "dQw4w9WgXcQ";

  it("accepte les formes watch, youtu.be, shorts, embed et live", () => {
    expect(extractYouTubeId(`https://www.youtube.com/watch?v=${ID}`)).toBe(ID);
    expect(extractYouTubeId(`https://youtu.be/${ID}?si=abc`)).toBe(ID);
    expect(extractYouTubeId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID);
    expect(extractYouTubeId(`https://www.youtube-nocookie.com/embed/${ID}`)).toBe(ID);
    expect(extractYouTubeId(`https://www.youtube.com/live/${ID}`)).toBe(ID);
  });

  it("accepte un identifiant brut valide", () => {
    expect(extractYouTubeId(ID)).toBe(ID);
  });

  it("refuse les identifiants de mauvaise longueur et les hôtes étrangers", () => {
    expect(extractYouTubeId("https://www.youtube.com/watch?v=too-short")).toBeNull();
    expect(extractYouTubeId("https://example.com/watch?v=" + ID)).toBeNull();
    expect(extractYouTubeId("n'importe quoi")).toBeNull();
    expect(extractYouTubeId("")).toBeNull();
  });

  it("construit les URL de miniature, de lecture et d'intégration", () => {
    expect(ytThumbnail(ID)).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
    expect(ytWatch(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
    expect(ytEmbed(ID)).toBe(`https://www.youtube-nocookie.com/embed/${ID}`);
    expect(ytEmbed(ID)).toContain("youtube-nocookie.com");
  });
});

describe("conventions de dates", () => {
  it("place les dates sans heure à midi UTC (AAAA-MM-JJT12:00:00Z)", () => {
    expect(noon("2026-03-12")).toBe("2026-03-12T12:00:00Z");
    expect(new Date(noon("2026-03-12")).getUTCHours()).toBe(12);
  });

  it("calcule un compte à rebours positif", () => {
    const target = new Date(Date.now() + 90_061_000).toISOString();
    const c = countdown(target);
    expect(c.over).toBe(false);
    expect(c.d).toBe(1);
    expect(c.h).toBe(1);
    expect(c.m).toBe(1);
    expect(c.s).toBeGreaterThanOrEqual(0);
    expect(c.s).toBeLessThanOrEqual(60);
  });

  it("signale un dépassement", () => {
    expect(countdown(new Date(Date.now() - 1000).toISOString()).over).toBe(true);
  });

  it("formate les nombres sur deux chiffres", () => {
    expect(pad2(7)).toBe("07");
    expect(pad2(12)).toBe("12");
  });
});

describe("libellés et chemins", () => {
  it("traduit les priorités en français", () => {
    expect(priorityLabel("low")).toBe("Basse");
    expect(priorityLabel("normal")).toBe("Normale");
    expect(priorityLabel("high")).toBe("Haute");
    expect(priorityLabel("urgent")).toBe("Urgente");
  });

  it("nettoie les noms de fichiers sans accents ni espaces", () => {
    expect(cleanFileName("Miniature Été 2026.png")).toBe("Miniature-Ete-2026.png");
    expect(cleanFileName("///")).toBe("fichier");
  });

  it("préfixe le chemin par l'identifiant utilisateur", () => {
    const p = storagePath("user-42", "note de voix.m4a");
    expect(p.startsWith("user-42/")).toBe(true);
    expect(p).toContain("note-de-voix.m4a");
  });

  it("génère un slug stable", () => {
    expect(slugify("Aya Nakamura")).toBe("aya-nakamura");
    expect(slugify("La Crim'")).toBe("la-crim");
  });
});
