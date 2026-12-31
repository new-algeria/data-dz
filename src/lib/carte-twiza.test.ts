import { describe, expect, it } from "vitest";
import { BAREME_NETTOYAGE, compterPriorites, depotsEnGeoJSON, empriseDepots, filtrerDepots, lieuDepot, nomLieu, SANS_FILTRE, wilayasDesDepots, type DepotTwiza } from "./carte-twiza";

// Dépôts inventés pour les tests.
const depot = (autres: Partial<DepotTwiza> = {}): DepotTwiza => ({
  lon: 3,
  lat: 36,
  taille: 2,
  signale_le: "2026-12-01",
  signalements: 1,
  confirmations: 0,
  action_prevue: false,
  score: 30,
  priorite: "normale",
  ecole: null,
  sante: null,
  plage: null,
  feu: null,
  point_chaud: false,
  commune: null,
  wilaya: { code: "16", nom: "Alger", nom_ar: "الجزائر" },
  ...autres,
});
const ecole = (distance_m: number) => ({ nom: "École A", nom_ar: null, lon: 3, lat: 36, distance_m, nombre_500m: 1 });
const points = [
  depot({ priorite: "haute", score: 80, ecole: ecole(60), wilaya: { code: "31", nom: "Oran", nom_ar: "وهران" }, lon: -0.6, lat: 35.7 }),
  depot({ priorite: "moyenne", score: 45, ecole: ecole(300) }),
  depot(),
];

describe("carte des dépôts à nettoyer", () => {
  it("filtre par wilaya, priorité et proximité d'une école", () => {
    expect(filtrerDepots(points, SANS_FILTRE)).toHaveLength(3);
    expect(filtrerDepots(points, { ...SANS_FILTRE, wilaya: "31" })).toEqual([points[0]]);
    expect(filtrerDepots(points, { ...SANS_FILTRE, priorites: ["moyenne"] })).toEqual([points[1]]);
    expect(filtrerDepots(points, { ...SANS_FILTRE, presEcole: true })).toEqual([points[0]]);
  });

  it("compte chaque priorité sans tenir compte de celles qui sont décochées", () => {
    expect(compterPriorites(points, { ...SANS_FILTRE, priorites: ["haute"], wilaya: "16" })).toEqual({ haute: 0, moyenne: 1, normale: 1 });
  });

  it("range les wilayas par code, jamais par nombre de dépôts", () => {
    expect(wilayasDesDepots([points[0], ...points]).map((w) => w.code)).toEqual(["16", "31"]);
  });

  it("dessine les priorités hautes en dernier, donc au-dessus", () => {
    const { features } = depotsEnGeoJSON([points[0], points[2]], points);
    expect(features.map((f) => f.properties)).toEqual([{ indice: 2, priorite: "normale" }, { indice: 0, priorite: "haute" }]);
  });

  it("cadre les dépôts et choisit le nom de la bonne langue", () => {
    expect(empriseDepots(points)).toEqual([-0.6, 35.7, 3, 36]);
    expect(empriseDepots([])).toBeNull();
    expect(nomLieu({ nom: "Oran", nom_ar: "وهران" }, "ar")).toBe("وهران");
    expect(nomLieu({ nom: null, nom_ar: "مدرسة" }, "fr")).toBe("مدرسة");
  });

  it("n'écrit pas deux fois le nom d'une commune et de sa wilaya", () => {
    const bejaia = { code: "06", nom: "Béjaïa", nom_ar: "بجاية" };
    expect(lieuDepot(depot({ commune: { nom: "Bejaia", nom_ar: "بجاية", population: null }, wilaya: bejaia }), "fr")).toBe("Béjaïa");
    expect(lieuDepot(depot({ commune: { nom: "Akbou", nom_ar: "أقبو", population: null }, wilaya: bejaia }), "ar")).toBe("أقبو · بجاية");
    expect(lieuDepot(depot({ commune: null, wilaya: bejaia }), "fr")).toBe("Béjaïa");
  });

  it("affiche un barème sur 100", () => {
    expect(BAREME_NETTOYAGE.reduce((somme, { points: p }) => somme + p, 0)).toBe(100);
  });
});
