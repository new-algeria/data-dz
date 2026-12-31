import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SLUGS_TOURS_3D, tourAutorise, urlTour3D } from "./tours-3d";

describe("urlTour3D", () => {
  it("donne la vidéo des données 3D, et rien pour les autres", () => {
    expect(urlTour3D("casbah-alger-3d")).toBe("/modeles-3d/tour-casbah.mp4");
    expect(urlTour3D("batiments-3d", "petite")).toBe("/modeles-3d/tour-alger-600.mp4");
    expect(urlTour3D("pharmacies")).toBeNull();
    expect(urlTour3D("constructor")).toBeNull();
  });

  it("a ses deux vidéos, assez légères", () => {
    for (const slug of SLUGS_TOURS_3D) {
      for (const [taille, maximum] of [["grande", 6_000_000], ["petite", 1_600_000]] as const) {
        const fichier = `public${urlTour3D(slug, taille)}`;
        expect(existsSync(fichier), fichier).toBe(true);
        expect(statSync(fichier).size, fichier).toBeLessThan(maximum);
      }
    }
  });
});

describe("tourAutorise", () => {
  it("respecte les réglages et la connexion du visiteur", () => {
    expect(tourAutorise({ animationsReduites: false })).toBe(true);
    expect(tourAutorise({ animationsReduites: false, reseau: "4g" })).toBe(true);
    expect(tourAutorise({ animationsReduites: true })).toBe(false);
    expect(tourAutorise({ animationsReduites: false, economie: true })).toBe(false);
    expect(tourAutorise({ animationsReduites: false, reseau: "3g" })).toBe(false);
  });
});
