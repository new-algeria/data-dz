import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { adresseOutil, codeOutil, dattesOfficielles, formuleSheets, jetonsCode, OUTILS_API, texteACopier, URL_DATTES } from "./outils-api";

describe("outils de la page API", () => {
  it("décrit les deux modes d’intégration dans les trois langues", () => {
    for (const langue of [fr, en, ar]) {
      expect(langue.pageApi.integrations.titre).toBeTruthy();
      expect(langue.pageApi.integrations.description).toBeTruthy();
      expect(langue.pageApi.integrations.outils).toBeTruthy();
      expect(langue.pageApi.integrations.assistants).toBeTruthy();
    }
  });

  it("a un logo et une recette dans les trois langues pour chaque outil", () => {
    for (const { id } of OUTILS_API) {
      expect(existsSync(`public/logos/outils/${id}.svg`), id).toBe(true);
      for (const langue of [fr, en, ar]) expect(langue.pageApi.outils.recettes[id], id).toBeTruthy();
    }
  });

  it("donne à chaque outil l'adresse qu'il sait lire", () => {
    expect(adresseOutil("excel")).toMatch(/\/download\?format=xlsx$/);
    expect(adresseOutil("sheets")).toMatch(/\/download\?format=csv$/);
    expect(adresseOutil("python")).toBe(URL_DATTES);
    expect(formuleSheets()).toContain(`"${adresseOutil("sheets")}"`);
  });

  it("copie l'adresse, la formule ou le code", () => {
    expect(texteACopier("powerbi", "officiel")).toBe(adresseOutil("powerbi"));
    expect(texteACopier("sheets", "officiel")).toMatch(/^=IMPORTDATA\(/);
    expect(texteACopier("r", "officiel")).toBe(codeOutil("r", "officiel"));
  });

  it("ne garde que les années officielles, dans l'ordre", () => {
    const lignes = [
      { annee: 2022, valeur: 3, code_statut: "I" },
      { annee: 2021, valeur: 2, code_statut: "A" },
      { annee: 1961, valeur: 1, code_statut: "A" },
      { annee: 1962, valeur: null, code_statut: "A" },
    ];
    expect(dattesOfficielles(lignes)).toEqual([{ annee: 1961, valeur: 1 }, { annee: 2021, valeur: 2 }]);
  });

  it("colore le code sans en perdre un caractère", () => {
    for (const id of ["python", "r"] as const) {
      const jetons = jetonsCode(codeOutil(id, "officiel"));
      expect(jetons.map(({ texte }) => texte).join("")).toBe(codeOutil(id, "officiel"));
      expect(new Set(jetons.map(({ genre }) => genre))).toEqual(new Set(["texte", "mot", "commentaire", "autre"]));
    }
  });
});
