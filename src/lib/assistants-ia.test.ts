import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { ASSISTANTS_IA, NB_ETAPES, NB_QUESTIONS, URL_CONNECTEUR } from "./assistants-ia";
import { peutEtreDirecte } from "./djazai";

describe("assistants IA de la page API", () => {
  it("a un logo, trois étapes et une offre dans les trois langues pour chaque assistant", () => {
    for (const { id, offre, lien } of ASSISTANTS_IA) {
      expect(existsSync(`public/logos/assistants/${id}.svg`), id).toBe(true);
      expect(lien, id).toMatch(/^https:\/\//);
      for (const langue of [fr, en, ar]) {
        expect(langue.pageApi.assistants.etapes[id], id).toHaveLength(NB_ETAPES);
        expect(langue.pageApi.assistants.offres[offre], id).toBeTruthy();
      }
    }
  });

  it("installe le connecteur de l'API dans Cursor", () => {
    const lien = new URL(ASSISTANTS_IA.find(({ id }) => id === "cursor")!.lien);
    expect(JSON.parse(atob(lien.searchParams.get("config")!))).toEqual({ url: URL_CONNECTEUR });
  });

  it("montre des questions que l'API sait calculer", () => {
    for (const langue of [fr, en, ar]) {
      expect(langue.pageApi.assistants.questions).toHaveLength(NB_QUESTIONS);
      for (const question of langue.pageApi.assistants.questions) expect(peutEtreDirecte(question), question).toBe(true);
    }
  });
});
