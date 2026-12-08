import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import {
  autourDansClassement,
  chiffreTheme,
  classementTheme,
  communesDepuisLignes,
  indexable,
  THEMES_WILAYA,
  themeDeLaDonnee,
  themeDepuisId,
} from "./themes-wilaya";
import type { ChiffresWilayas } from "./wilayas";

const wilaya = (code: string, population: number) => ({ code, nom: { fr: `W${code}`, ar: null }, population: { valeur: population, annee: 2025 } });

const chiffres: ChiffresWilayas = {
  genere_le: "2026-12-08",
  complet: true,
  population_source: null,
  wilayas: [wilaya("01", 100_000), wilaya("02", 200_000), wilaya("03", 300_000), wilaya("04", 400_000), wilaya("05", 1_000_000)],
  donnees: [
    {
      slug: "pharmacies",
      titre: { fr: "Pharmacies d'Algérie" },
      categorie_slug: "sante",
      source: { slug: "geoalgeria", nom: "GeoAlgeria" },
      fichier: "pharmacies",
      total: 100,
      sans_wilaya: 0,
      comptes: { "01": 10, "02": 40, "03": 20, "05": 30 },
    },
  ],
};

describe("thèmes", () => {
  it("trouve un thème par son URL ou sa donnée", () => {
    expect(themeDepuisId("hospitals")?.slug).toBe("sante");
    expect(themeDeLaDonnee("mosquees")?.id).toBe("mosques");
    expect(themeDepuisId("inconnu")).toBeNull();
    expect(themeDepuisId(undefined)).toBeNull();
  });

  it("a des URL uniques en minuscules et ses textes dans les trois langues", () => {
    const ids = THEMES_WILAYA.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const theme of THEMES_WILAYA) {
      expect(theme.id).toMatch(/^[a-z-]+$/);
      for (const langue of [fr, en, ar]) {
        const textes = (langue.themesWilaya.themes as Record<string, { titre: string }>)[theme.id];
        expect(textes.titre).toContain("{{wilaya}}");
      }
    }
  });

  it("n'indexe pas les pages trop maigres", () => {
    expect(indexable(4)).toBe(false);
    expect(indexable(5)).toBe(true);
  });
});

describe("chiffreTheme", () => {
  it("calcule nombre, rang, part et comparaison par habitant", () => {
    const c = chiffreTheme(chiffres, "pharmacies", "03")!;
    expect(c.nombre).toBe(20);
    expect(c.rang).toBe(3);
    expect(c.wilayasCouvertes).toBe(4);
    expect(c.part).toBe(20);
    expect(c.pour100k).toBeCloseTo(6.667, 2);
    expect(c.pour100kNational).toBe(5);
    expect(c.habitantsParLieu).toBe(15_000);
  });

  it("gère une wilaya sans lieu et une donnée absente", () => {
    const c = chiffreTheme(chiffres, "pharmacies", "04")!;
    expect(c.nombre).toBe(0);
    expect(c.rang).toBe(5);
    expect(c.habitantsParLieu).toBeNull();
    expect(chiffreTheme(chiffres, "ecoles", "01")).toBeNull();
  });
});

describe("classement", () => {
  const classement = classementTheme(chiffres, "pharmacies");

  it("trie les wilayas par nombre", () => {
    expect(classement.map((l) => l.wilaya.code)).toEqual(["02", "05", "03", "01", "04"]);
    expect(classement[0].rang).toBe(1);
  });

  it("montre les voisines de classement, décalées aux extrémités", () => {
    expect(autourDansClassement(classement, "03", 1).map((l) => l.wilaya.code)).toEqual(["05", "03", "01"]);
    expect(autourDansClassement(classement, "02", 1).map((l) => l.wilaya.code)).toEqual(["02", "05", "03"]);
    expect(autourDansClassement(classement, "04", 1).map((l) => l.wilaya.code)).toEqual(["03", "01", "04"]);
    expect(autourDansClassement(classement, "99")).toEqual([]);
  });
});

describe("communesDepuisLignes", () => {
  it("compte par commune, le plus grand d'abord, sans les vides", () => {
    expect(communesDepuisLignes([{ commune: "Oran" }, { commune: "Arzew" }, { commune: " Oran " }, { commune: null }, {}, { commune: "" }])).toEqual([
      { commune: "Oran", nombre: 2 },
      { commune: "Arzew", nombre: 1 },
    ]);
  });
});
