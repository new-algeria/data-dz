import { describe, expect, it } from "vitest";
import { arbreLePlusCourt, construireConstellation, ecartAngle, etoileSous, familleSource, nomEtoile, projeter, rotationVers, voisines, type Vue } from "./constellation";

const donnee = (slug: string, source: string, nb = 0) => ({ slug, sources: { slug: source, nom: source, url: null }, nb_telechargements: nb });
const catalogue = [
  donnee("divisions-administratives", "geoalgeria", 1000),
  donnee("pharmacies", "geoalgeria", 100),
  donnee("ecoles", "geoalgeria"),
  donnee("population-communes", "worldpop", 40),
  donnee("batiments-communes", "google-open-buildings", 40),
  donnee("dams", "openstreetmap"),
  donnee("equipe-algerie-foot-m", "international-football-results"),
];
const vue: Vue = { lacet: 0, tangage: 0, cx: 100, cy: 100, rayon: 50 };

describe("construireConstellation", () => {
  const ciel = construireConstellation(catalogue);
  const i = (slug: string) => ciel.etoiles.findIndex((etoile) => etoile.slug === slug);

  it("ne garde que les liens entre données publiées", () => {
    expect(ciel.calculs).toHaveLength(4);
    expect(voisines(ciel, i("batiments-communes"))).toEqual(new Set([i("batiments-communes"), i("divisions-administratives"), i("population-communes")]));
    expect(voisines(ciel, i("equipe-algerie-foot-m")).size).toBe(1);
  });
  it("place la donnée la plus utilisée au centre, les autres dans la sphère", () => {
    const { x, y, z } = ciel.etoiles[i("divisions-administratives")];
    expect([x, y, z]).toEqual([0, 0, 0]);
    for (const e of ciel.etoiles) expect(Math.hypot(e.x, e.y, e.z)).toBeLessThanOrEqual(1.0001);
  });
  it("donne le même ciel quel que soit l'ordre du catalogue", () => {
    expect(construireConstellation([...catalogue].reverse())).toEqual(ciel);
  });
  it("relie une source par n − 1 traits et grossit les données téléchargées", () => {
    expect(ciel.memeSource).toHaveLength(2);
    expect(ciel.etoiles[i("divisions-administratives")].rayon).toBeGreaterThan(ciel.etoiles[i("pharmacies")].rayon);
    expect(ciel.etoiles[i("pharmacies")].rayon).toBeGreaterThan(ciel.etoiles[i("ecoles")].rayon);
  });
  it("supporte un catalogue vide", () => {
    expect(construireConstellation([])).toEqual({ etoiles: [], calculs: [], memeSource: [] });
  });
});

describe("géométrie", () => {
  it("projette le centre au centre, et grossit ce qui est devant", () => {
    expect(projeter({ x: 0, y: 0, z: 0 }, vue)).toMatchObject({ x: 100, y: 100, echelle: 1 });
    expect(projeter({ x: 0, y: 0, z: 1 }, vue).echelle).toBeGreaterThan(projeter({ x: 0, y: 0, z: -1 }, vue).echelle);
  });
  it("amène un point face au visiteur", () => {
    for (const point of [{ x: 0.6, y: 0.3, z: -0.4 }, { x: -0.5, y: -0.5, z: 0.2 }]) {
      const ecran = projeter(point, { ...vue, ...rotationVers(point) });
      expect(ecran.x).toBeCloseTo(100);
      expect(ecran.y).toBeCloseTo(100);
      expect(ecran.profondeur).toBeGreaterThan(0);
    }
  });
  it("tourne par le chemin le plus court", () => {
    expect(ecartAngle(3, -3)).toBeCloseTo(2 * Math.PI - 6);
    expect(ecartAngle(0.2, 0.5)).toBeCloseTo(0.3);
  });
  it("relie par l'arbre le plus court", () => {
    const points = [0, 5, 1, 6].map((x) => ({ x, y: 0, z: 0 }));
    expect(arbreLePlusCourt(points).map(([a, b]) => Math.abs(points[a].x - points[b].x)).sort()).toEqual([1, 1, 4]);
  });
  it("choisit l'étoile touchée, sinon aucune", () => {
    const points = [{ x: 10, y: 10, echelle: 1, profondeur: 0 }, { x: 40, y: 10, echelle: 1, profondeur: 0 }];
    expect(etoileSous(points, [4, 4], 14, 10, 8)).toBe(0);
    expect(etoileSous(points, [4, 4], 25, 60, 8)).toBeNull();
  });
  it("donne un nom court et complet", () => {
    expect(nomEtoile("Pharmacies d'Algérie")).toBe("Pharmacies");
    expect(nomEtoile("Équipe d'Algérie de football (hommes) : tous les matchs")).toBe("Équipe d'Algérie de football");
    expect(nomEtoile("Algeria airports")).toBe("Airports");
    expect(nomEtoile("Activités éligibles au statut d'auto-entrepreneur")).toHaveLength(30);
  });
  it("range les sources par famille", () => {
    expect(["geoalgeria", "openstreetmap", "nasa-modis", "fao", null].map(familleSource)).toEqual(["geoalgeria", "openstreetmap", "ciel", "autres", "autres"]);
  });
});
