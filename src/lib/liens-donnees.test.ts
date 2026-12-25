import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calculeeAvec, estReliee, LIENS_DONNEES, utiliseePar } from "./liens-donnees";

const textes = (langue: string) => JSON.parse(readFileSync(`src/locales/${langue}/translation.json`, "utf8"));

describe("liens entre les données", () => {
  it("aucun doublon, aucune donnée reliée à elle-même", () => {
    const cles = LIENS_DONNEES.map((lien) => `${lien.source}>${lien.cible}`);
    expect(new Set(cles).size).toBe(cles.length);
    expect(LIENS_DONNEES.filter((lien) => lien.source === lien.cible)).toEqual([]);
  });
  it("aucune boucle : une donnée ne sert jamais à calculer celle dont elle dépend", () => {
    const visiter = (slug: string, chemin: string[]): void => {
      expect(chemin).not.toContain(slug);
      utiliseePar(slug).forEach((lien) => visiter(lien.cible, [...chemin, slug]));
    };
    new Set(LIENS_DONNEES.map((lien) => lien.source)).forEach((slug) => visiter(slug, []));
  });
  it("se lit dans les deux sens", () => {
    expect(calculeeAvec("batiments-communes").map((lien) => lien.source)).toEqual(["divisions-administratives", "population-communes"]);
    expect(utiliseePar("commerce-exterieur-algerie").map((lien) => lien.cible)).toEqual(["partenaires-algerie"]);
    expect(estReliee("equipe-algerie-foot-m")).toBe(false);
  });
  it("chaque type de lien a sa phrase dans les trois langues", () => {
    for (const langue of ["fr", "en", "ar"]) {
      const raisons = textes(langue).liens.raisons;
      for (const type of new Set(LIENS_DONNEES.map((lien) => lien.type))) expect(raisons[type], `${langue} ${type}`).toBeTruthy();
    }
  });
});
