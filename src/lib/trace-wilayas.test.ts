import { describe, expect, it } from "vitest";
import { cadreZoom, placeDuTexte, tracerWilayas } from "./trace-wilayas";

describe("cadreZoom", () => {
  it("centre un cadre carré autour d'une petite wilaya, 56 unités au moins", () => {
    expect(cadreZoom({ centre: [300, 300], taille: 20 }, 600, 600)).toEqual([272, 272, 56, 56]);
    expect(cadreZoom({ centre: [300, 300], taille: 50 }, 600, 600)).toEqual([245, 245, 110, 110]);
  });

  it("ne sort jamais de la carte (wilaya côtière, au bord)", () => {
    const [x, y, cote] = cadreZoom({ centre: [10, 5], taille: 20 }, 600, 595);
    expect(x).toBe(0);
    expect(y).toBe(0);
    expect(cote).toBe(56);
    const [x2, y2] = cadreZoom({ centre: [595, 590], taille: 20 }, 600, 595);
    expect(x2 + 56).toBe(600);
    expect(y2 + 56).toBe(595);
  });
});

describe("tracerWilayas", () => {
  it("projette les contours dans un cadre de 600 de large", () => {
    const carre = (code: string, x: number, y: number) => ({
      properties: { code },
      geometry: { type: "Polygon" as const, coordinates: [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]]] },
    });
    const { chemins, hauteur } = tracerWilayas([carre("1", 0, 0), carre("2", 1, 1)]);
    expect(chemins.map((c) => c.code)).toEqual(["01", "02"]);
    expect(hauteur).toBeGreaterThan(600);
    expect(chemins[0].d.startsWith("M0.0,")).toBe(true);
  });
});

describe("placeDuTexte", () => {
  it("place le nom dans la partie large d'un contour en L, pas au milieu de son emprise", () => {
    const place = placeDuTexte([[0, 0], [10, 0], [10, 80], [100, 80], [100, 120], [0, 120], [0, 0]]);
    expect(place.x).toBeCloseTo(50);
    expect(place.largeur).toBeCloseTo(100);
    expect(place.y).toBeGreaterThan(90);
    expect(place.y).toBeLessThan(110);
  });
});
