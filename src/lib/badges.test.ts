import { describe, expect, it } from "vitest";
import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import { badgesAffiches, badgesMembre } from "./badges";

const maintenant = Date.parse("2026-12-08T12:00:00Z");
const actif = { donnees: 1, projets: 0, commentaires: 12, inscription: "2026-11-01T00:00:00Z" };

describe("badgesMembre", () => {
  it("donne chaque badge selon son seuil", () => {
    const obtenus = badgesMembre(actif, maintenant).filter((b) => b.obtenu).map((b) => b.code);
    expect(obtenus).toEqual(["premiereDonnee", "premierCommentaire", "dixCommentaires"]);
  });
  it("compte une année d'ancienneté, et ignore une date illisible", () => {
    expect(badgesMembre({ ...actif, inscription: "2025-12-01T00:00:00Z" }, maintenant).find((b) => b.code === "unAn")?.obtenu).toBe(true);
    expect(badgesMembre({ ...actif, inscription: "?" }, maintenant).find((b) => b.code === "unAn")?.obtenu).toBe(false);
  });
});

describe("badgesAffiches", () => {
  const badges = badgesMembre(actif, maintenant);
  it("page publique : seulement les badges obtenus", () => {
    expect(badgesAffiches(badges, false).every((b) => b.obtenu)).toBe(true);
  });
  it("son profil : obtenus d'abord, puis le palier suivant de chaque famille", () => {
    expect(badgesAffiches(badges, true).map((b) => b.code)).toEqual([
      "premiereDonnee", "premierCommentaire", "dixCommentaires", "cinqDonnees", "premierProjet", "unAn",
    ]);
    const debutant = badgesMembre({ donnees: 0, projets: 0, commentaires: 0, inscription: "2026-12-01" }, maintenant);
    expect(badgesAffiches(debutant, true).map((b) => b.code)).toEqual(["premiereDonnee", "premierProjet", "premierCommentaire", "unAn"]);
  });
});

describe("textes des badges", () => {
  it("chaque badge a son nom, son texte et son objectif en fr, en et ar", () => {
    for (const langue of [fr, en, ar]) {
      const liste = langue.membre.badges.liste as Record<string, { nom: string; texte: string; objectif: string }>;
      for (const { code } of badgesMembre(actif, maintenant)) {
        expect(liste[code]?.nom && liste[code]?.texte && liste[code]?.objectif, code).toBeTruthy();
      }
    }
  });
});
