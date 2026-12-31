import { describe, expect, it } from "vitest";
import { BAREME_NETTOYAGE, compterPriorites, depotsDeCouche, depotsEnGeoJSON, DONNEES_UTILISEES, filtrerDepots, lieuDepot, nomLieu, SANS_FILTRE, type DepotTwiza } from "./carte-twiza";

// Dépôts inventés pour les tests.
const depot = (autres: Partial<DepotTwiza> = {}): DepotTwiza => ({
  lon: 3,
  lat: 36,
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
  it("filtre par priorité et proximité d'une école", () => {
    expect(filtrerDepots(points, SANS_FILTRE)).toHaveLength(3);
    expect(filtrerDepots(points, { ...SANS_FILTRE, priorites: ["moyenne"] })).toEqual([points[1]]);
    expect(filtrerDepots(points, { ...SANS_FILTRE, presEcole: true })).toEqual([points[0]]);
  });

  it("compte chaque priorité sans tenir compte de celles qui sont décochées", () => {
    expect(compterPriorites(points, { ...SANS_FILTRE, priorites: ["haute"] })).toEqual({ haute: 1, moyenne: 1, normale: 1 });
  });

  it("dessine les priorités hautes en dernier, donc au-dessus", () => {
    const { features } = depotsEnGeoJSON([points[0], points[2]], points);
    expect(features.map((f) => f.properties)).toEqual([
      { indice: 2, priorite: "normale", code_wilaya: "16" },
      { indice: 0, priorite: "haute", code_wilaya: "31" },
    ]);
  });

  it("retrouve les dépôts d'une zone, dans l'ordre de priorité", () => {
    expect(depotsDeCouche(depotsEnGeoJSON([points[0], points[2]], points), points)).toEqual([points[0], points[2]]);
    expect(depotsDeCouche(null, points)).toEqual([]);
  });

  it("choisit le nom de la bonne langue", () => {
    expect(nomLieu({ nom: "Oran", nom_ar: "وهران" }, "ar")).toBe("وهران");
    expect(nomLieu({ nom: null, nom_ar: "مدرسة" }, "fr")).toBe("مدرسة");
  });

  it("n'écrit pas deux fois le nom d'une commune et de sa wilaya", () => {
    const bejaia = { code: "06", nom: "Béjaïa", nom_ar: "بجاية" };
    expect(lieuDepot(depot({ commune: { nom: "Bejaia", nom_ar: "بجاية", population: null }, wilaya: bejaia }), "fr")).toBe("Béjaïa");
    expect(lieuDepot(depot({ commune: { nom: "Akbou", nom_ar: "أقبو", population: null }, wilaya: bejaia }), "ar")).toBe("أقبو · بجاية");
    expect(lieuDepot(depot({ commune: null, wilaya: bejaia }), "fr")).toBe("Béjaïa");
  });

  it("rappelle une donnée du catalogue pour chaque critère du barème", () => {
    for (const { cle } of BAREME_NETTOYAGE) expect(DONNEES_UTILISEES[cle]).toBeTruthy();
  });

  it("affiche un barème sur 100", () => {
    expect(BAREME_NETTOYAGE.reduce((somme, { points: p }) => somme + p, 0)).toBe(100);
  });
});
