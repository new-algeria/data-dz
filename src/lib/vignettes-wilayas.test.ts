import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fichiersWilaya } from "./photos-wilayas";
import { fichiersDejaMontres } from "./specialites-wilayas";
import { urlVignetteWilaya, WILAYAS_SANS_PHOTO } from "./vignettes-wilayas";
import credits from "./vignettes-wilayas.json";

const codes = Array.from({ length: 69 }, (_, i) => String(i + 1).padStart(2, "0"));
const vignettes: Record<string, { fichier: string; auteur?: string | null; licence?: string | null }> = credits;

describe("vignettes des wilayas", () => {
  it("a une photo légère pour chaque wilaya, sauf celles déclarées sans photo", () => {
    for (const code of codes) {
      const url = urlVignetteWilaya(code);
      expect(url === null).toBe(WILAYAS_SANS_PHOTO.includes(code));
      if (!url) continue;
      expect(existsSync(`public${url}`), code).toBe(true);
      expect(statSync(`public${url}`).size, code).toBeLessThan(12_000);
    }
  });

  it("garde l'origine et la licence de chaque photo, visible aussi sur la page de sa wilaya", () => {
    expect(Object.keys(vignettes).sort()).toEqual(codes.filter((code) => !WILAYAS_SANS_PHOTO.includes(code)));
    for (const [code, { fichier, licence }] of Object.entries(vignettes)) {
      expect([...fichiersDejaMontres(code), ...fichiersWilaya(code)], code).toContain(fichier);
      expect(licence, code).toBeTruthy();
    }
  });
});
