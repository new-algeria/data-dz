import type { FeatureCollection } from "geojson";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { MESURES_COMMUNES, mesuresCommunes, palierDe, TEINTES_COMMUNES } from "./couleurs-communes";

const carte = (proprietes: Record<string, unknown>): FeatureCollection => ({
  type: "FeatureCollection",
  features: [{ type: "Feature", properties: proprietes, geometry: { type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }],
});

/** Luminance relative (WCAG) d'une couleur `#rrggbb`. */
const luminance = (couleur: string) =>
  [1, 3, 5].reduce((somme, i, rang) => {
    const canal = parseInt(couleur.slice(i, i + 2), 16) / 255;
    return somme + [0.2126, 0.7152, 0.0722][rang] * (canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4);
  }, 0);

describe("couleurs des communes", () => {
  it("propose les mesures dont la colonne a des nombres", () => {
    const base = { commune: "Oran", code_wilaya: "31", code_commune: "3101" };
    expect(mesuresCommunes(carte({ ...base, temps_pied_minutes: 12, temps_voiture_minutes: 1.4 })).map(({ cle }) => cle)).toEqual(["temps_voiture_minutes", "temps_pied_minutes"]);
    expect(mesuresCommunes(carte({ ...base, batiments: null }))).toEqual([]);
    expect(mesuresCommunes(carte({ commune: "Oran", temps_voiture_minutes: 1.4 }))).toEqual([]);
  });

  it("range une valeur dans son palier", () => {
    const seuils = [5, 10, 20, 30, 60];
    expect([0, 4.9, 5, 29, 60, 500].map((valeur) => palierDe(valeur, seuils))).toEqual([0, 0, 1, 3, 5, 5]);
  });

  it("a des paliers croissants, une couleur chacun, du plus clair au plus foncé", () => {
    for (const { seuils, teinte } of MESURES_COMMUNES) {
      expect([...seuils].sort((a, b) => a - b)).toEqual(seuils);
      expect(TEINTES_COMMUNES[teinte]).toHaveLength(seuils.length + 1);
    }
    for (const couleurs of Object.values(TEINTES_COMMUNES)) {
      const valeurs = couleurs.map(luminance);
      expect([...valeurs].sort((a, b) => b - a)).toEqual(valeurs);
    }
  });

  it("nomme chaque mesure dans les trois langues", () => {
    for (const langue of [fr, en, ar]) {
      const mesures: Record<string, { nom: string; unite: string }> = langue.carteCommunes.mesures;
      expect(Object.keys(mesures).sort()).toEqual(MESURES_COMMUNES.map(({ cle }) => cle).sort());
      for (const { nom, unite } of Object.values(mesures)) expect(nom && unite).toBeTruthy();
    }
  });
});
