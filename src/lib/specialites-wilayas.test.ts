import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import couvertures from "./couvertures-wilayas.json";
import specialites from "./specialites-wilayas.json";
import { couvertureWilaya, specialitesIllustrees, specialitesWilaya } from "./specialites-wilayas";

/** Photos choisies par le responsable sans licence libre : auteur affiché, accord à obtenir. N'en ajouter aucune sans sa demande. */
const SANS_LICENCE = ["31-rai"];

const verifierPhoto = (photo: { image: string; auteur: string; licence: string | null }, nom: string) => {
  expect(existsSync(`public${photo.image}`), `${nom} : ${photo.image}`).toBe(true);
  expect(photo.auteur, nom).toBeTruthy();
  if (!SANS_LICENCE.includes(nom)) expect(photo.licence, nom).toBeTruthy();
};

describe("grandes photos et spécialités des wilayas", () => {
  it("chaque photo existe, avec son auteur et sa licence", () => {
    expect(couvertureWilaya("31")).not.toBeNull();
    for (const code of Object.keys(couvertures)) {
      const photo = couvertureWilaya(code);
      if (photo) verifierPhoto(photo, code);
    }
    for (const code of Object.keys(specialites)) {
      for (const { id, photo } of specialitesWilaya(code)) if (photo) verifierPhoto(photo, `${code}-${id}`);
    }
  });

  it("chaque anecdote a ses trois langues et une source en https", () => {
    for (const code of Object.keys(specialites)) {
      expect(code).toMatch(/^(0[1-9]|[1-6]\d)$/);
      for (const { id, titre, texte, source } of specialitesWilaya(code)) {
        for (const langue of ["fr", "en", "ar"] as const) {
          expect(titre[langue], `${code}-${id}`).toBeTruthy();
          expect(texte[langue], `${code}-${id}`).toBeTruthy();
        }
        expect(source.url, `${code}-${id}`).toMatch(/^https:\/\//);
      }
    }
  });

  it("montre des photos sur toutes les cartes d'une wilaya, ou sur aucune", () => {
    for (const code of Object.keys(specialites)) {
      const avecPhoto = specialitesWilaya(code).filter(({ photo }) => photo).length;
      expect([0, specialitesWilaya(code).length], code).toContain(avecPhoto);
    }
    expect(specialitesWilaya("16").every(({ photo }) => photo)).toBe(true);
  });

  it("ne renvoie rien pour une wilaya sans contenu", () => {
    expect(couvertureWilaya("99")).toBeNull();
    expect(specialitesWilaya("99")).toEqual([]);
    expect(specialitesIllustrees("16")).toBe(true);
    expect(specialitesIllustrees("43")).toBe(false);
  });
});
