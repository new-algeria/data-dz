import { describe, expect, it } from "vitest";
import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { badgesAffiches, badgesMembre, CODES_BADGES, imageBadge } from "./badges";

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
      "premiereDonnee", "premierCommentaire", "dixCommentaires", "cinqDonnees", "premierProjet", "participantDefi", "unAn",
    ]);
    const debutant = badgesMembre({ donnees: 0, projets: 0, commentaires: 0, inscription: "2026-12-01" }, maintenant);
    expect(badgesAffiches(debutant, true).map((b) => b.code)).toEqual(["premiereDonnee", "premierProjet", "participantDefi", "premierCommentaire", "unAn"]);
  });
  it("défis : « Lauréat » n'est proposé qu'après une participation", () => {
    const participant = badgesMembre({ ...actif, projets: 1, projetsDefi: 1 }, maintenant);
    const codes = badgesAffiches(participant, true).map((b) => b.code);
    expect(codes).toContain("participantDefi");
    expect(codes).toContain("laureatDefi");
    expect(badgesAffiches(participant, true).find((b) => b.code === "laureatDefi")?.obtenu).toBe(false);
    const laureat = badgesMembre({ ...actif, projets: 1, projetsDefi: 1, prixDefi: 1 }, maintenant);
    expect(badgesAffiches(laureat, false).map((b) => b.code)).toEqual(expect.arrayContaining(["participantDefi", "laureatDefi"]));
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

describe("badges épinglables", () => {
  it("chaque badge a son dessin et figure dans la contrainte de la base", () => {
    expect(CODES_BADGES).toEqual(badgesMembre(actif, maintenant).map((b) => b.code));
    const migration = readFileSync(`supabase/migrations/${readdirSync("supabase/migrations").find((f) => f.endsWith("_badge_epingle.sql"))}`, "utf8");
    for (const code of CODES_BADGES) {
      expect(existsSync(`public${imageBadge(code)}`), code).toBe(true);
      expect(migration).toContain(`'${code}'`);
    }
  });
});
