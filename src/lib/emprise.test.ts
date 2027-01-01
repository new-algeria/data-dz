import type { FeatureCollection, Geometry } from "geojson";
import { describe, expect, it } from "vitest";
import { empriseLocale, surtoutHorsAlgerie } from "./emprise";

const collection = (geometries: (Geometry | null)[]) =>
  ({ type: "FeatureCollection", features: geometries.map((geometry) => ({ type: "Feature", properties: {}, geometry })) }) as FeatureCollection;
const points = (positions: [number, number][]) => collection(positions.map((coordinates) => ({ type: "Point", coordinates })));
/** 200 arrêts autour d'Alger, de 2,9 à 3,3 de longitude. */
const alger = Array.from({ length: 200 }, (_, i): [number, number] => [2.9 + (i / 199) * 0.4, 36.7 + (i % 10) / 100]);

describe("empriseLocale", () => {
  it("cadre une donnée d'une seule ville, même avec deux arrêts à Tizi Ouzou", () => {
    const [ouest, sud, est, nord] = empriseLocale(points([...alger, [4.045, 36.693], [4.077, 36.715]]))!;
    expect(ouest).toBeGreaterThanOrEqual(2.9);
    expect(est).toBeLessThan(3.31);
    expect(sud).toBeGreaterThanOrEqual(36.69);
    expect(nord).toBeLessThan(36.8);
  });

  it("laisse toute l'Algérie pour une donnée nationale, même concentrée au Nord", () => {
    const pays = Array.from({ length: 300 }, (_, i): [number, number] => [-1.5 + (i / 299) * 9, 36]);
    expect(empriseLocale(points(pays))).toBeNull();
    expect(empriseLocale(points([[3.05, 36.75], [5.52, 22.78]]))).toBeNull();
  });

  it("garde tous les points d'une petite liste et les tracés entiers", () => {
    expect(empriseLocale(points([[3, 36.7], [3.2, 36.8]]))).toEqual([3, 36.7, 3.2, 36.8]);
    const ligne = collection([{ type: "LineString", coordinates: [...alger, [3.9, 36.9]] }]);
    expect(empriseLocale(ligne)).toEqual([2.9, 36.7, 3.9, 36.9]);
  });

  it("ignore les objets sans position", () => {
    expect(empriseLocale(collection([null]))).toBeNull();
    expect(empriseLocale(points([]))).toBeNull();
  });
});

describe("donnée surtout à l'étranger", () => {
  it("reconnaît les ambassades, même avec un poste proche de l'Algérie ou sans position", () => {
    expect(surtoutHorsAlgerie(points([[2.35, 48.85], [-77.04, 38.91], [10.2, 36.8]]))).toBe(true);
  });

  it("garde la recherche pour une donnée algérienne avec un point mal saisi", () => {
    expect(surtoutHorsAlgerie(points([[3.05, 36.75], [5.52, 22.78], [120, 40]]))).toBe(false);
    expect(surtoutHorsAlgerie(collection([null]))).toBe(false);
  });
});
