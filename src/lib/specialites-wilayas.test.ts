import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import couvertures from "./couvertures-wilayas.json";
import specialites from "./specialites-wilayas.json";
import { couvertureWilaya, specialitesWilaya } from "./specialites-wilayas";

const verifierPhoto = (photo: { image: string; auteur: string; licence: string }, nom: string) => {
  expect(existsSync(`public${photo.image}`), `${nom} : ${photo.image}`).toBe(true);
  expect(photo.auteur, nom).toBeTruthy();
  expect(photo.licence, nom).toBeTruthy();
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

  it("ne renvoie rien pour une wilaya sans contenu", () => {
    expect(couvertureWilaya("99")).toBeNull();
    expect(specialitesWilaya("99")).toEqual([]);
  });
});
