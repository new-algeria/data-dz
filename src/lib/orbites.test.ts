import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detecterDepuisLignes } from "./detecterVisuel";
import { angleTerre, directionSoleil, distanceKm, faitJour, hauteurCiel, positionEspace, preparerSuivi, prochainsPassages, RAYON_PASSAGE_KM, resteAvant, situation, type Lieu } from "./orbites";
import { COULEUR_ETEINT, couleurSatellite, COULEURS_SATELLITES, estSatellites, satellitesDesLignes } from "./satellites";
import geo from "./satellites-geo.json";
import { WILAYAS_CONNUES } from "./wilayas";

/** Orbite réelle d'Alsat-2A le 31 décembre 2026, et position d'Alcomsat-1. */
const ALSAT_2A = {
  norad: 36798,
  nom: "ALSAT 2A",
  tle: ["1 36798U 10035D   26365.27437030  .00000276  00000-0  48530-4 0  9999", "2 36798  97.7728 359.8223 0001232  62.2692 297.8642 14.74700846882807"] as [string, string],
  longitude_fixe: null,
  relevee_le: "2026-12-31T06:35:05Z",
};
const bas = preparerSuivi(ALSAT_2A)!;
const fixe = preparerSuivi({ norad: 43039, nom: "ALCOMSAT 1", tle: null, longitude_fixe: -24.8, relevee_le: null })!;
const DEPART = new Date("2026-12-31T08:00:00Z");
const ALGER: Lieu = [3.06, 36.75];

describe("orbites", () => {
  it("un satellite d'observation tourne à environ 650 km et 27 000 km/h", () => {
    const ici = situation(bas, DEPART)!;
    expect(ici.altitude).toBeGreaterThan(630);
    expect(ici.altitude).toBeLessThan(680);
    expect(ici.vitesse).toBeGreaterThan(26_800);
    expect(ici.vitesse).toBeLessThan(27_400);
    expect(bas.fixe).toBe(false);
  });

  it("un satellite géostationnaire reste au-dessus du même point", () => {
    expect(fixe.fixe).toBe(true);
    const a = situation(fixe, DEPART)!;
    const b = situation(fixe, new Date(DEPART.getTime() + 5 * 3600_000))!;
    expect(a.lieu).toEqual([-24.8, 0]);
    expect(b.lieu).toEqual(a.lieu);
    expect(a.altitude).toBe(35_786);
    expect(Math.round(a.vitesse / 100)).toBe(111);
    // Vu d'Alger, il est à mi-hauteur dans le ciel, vers le sud-ouest.
    expect(hauteurCiel(fixe, ALGER, DEPART)).toBeGreaterThan(35);
    expect(hauteurCiel(fixe, ALGER, DEPART)).toBeLessThan(40);
  });

  it("la position dans l'espace et la position au sol disent la même chose", () => {
    for (const suivi of [bas, fixe]) {
      const p = positionEspace(suivi, DEPART)!;
      const lon = ((Math.atan2(p.y, p.x) - angleTerre(DEPART)) * 180) / Math.PI;
      const [attendu] = situation(suivi, DEPART)!.lieu;
      expect(Math.cos(((lon - attendu) * Math.PI) / 180)).toBeCloseTo(1, 6);
    }
  });

  it("le jour et la nuit, et le Soleil au sud en décembre", () => {
    expect(faitJour(ALGER, new Date("2026-12-31T12:00:00Z"))).toBe(true);
    expect(faitJour(ALGER, new Date("2026-12-31T00:00:00Z"))).toBe(false);
    expect(directionSoleil(DEPART).z).toBeLessThan(-0.38);
  });

  it("trouve les passages : dans l'ordre, assez près, au point le plus proche", () => {
    const passages = prochainsPassages([bas, fixe], ALGER, DEPART, { heures: 96, nombre: 20 });
    expect(passages.length).toBeGreaterThanOrEqual(2);
    for (const [i, p] of passages.entries()) {
      expect(p.norad).toBe(36798);
      expect(p.distance).toBeLessThanOrEqual(RAYON_PASSAGE_KM);
      expect(p.hauteur).toBeGreaterThan(45);
      if (i) expect(p.date.getTime()).toBeGreaterThan(passages[i - 1].date.getTime());
      for (const ecart of [-5000, 5000]) expect(distanceKm(situation(bas, new Date(p.date.getTime() + ecart))!.lieu, ALGER)).toBeGreaterThan(p.distance);
    }
  });

  it("des éléments illisibles ne cassent rien", () => {
    expect(preparerSuivi({ ...ALSAT_2A, tle: ["bientôt", "rien"] })).toBeNull();
    expect(resteAvant(8_040_000)).toEqual({ jours: 0, heures: 2, minutes: 14, secondes: 0 });
    expect(resteAvant(-5)).toEqual({ jours: 0, heures: 0, minutes: 0, secondes: 0 });
  });
});

describe("satellites algériens", () => {
  const LIGNES = [
    { norad: 27559, nom: "Alsat-1", type: "Observation de la Terre", statut: "Mission terminée", date_lancement: "2002-11-28", fin_mission: "2010-08", fusee: "Kosmos-3M", base_lancement: "Plessetsk, Russie", base_lancement_en: "Plesetsk, Russia", resolution_m: 32, masse_kg: 88, altitude_km: 680, periode_minutes: 98, mission: "Le premier.", mission_en: "The first." },
    { norad: 67474, nom: "Alsat-3A", type: "Observation de la Terre", statut: "Autre", date_lancement: "2026-01-15", altitude_km: 500, periode_minutes: 94, resolution_m: null },
  ];

  it("la donnée est reconnue à ses colonnes", () => {
    expect(estSatellites(Object.keys(LIGNES[0]))).toBe(true);
    expect(estSatellites(["norad", "nom"])).toBe(false);
    expect(detecterDepuisLignes(LIGNES, "satellites")).toEqual({ carte: null, graphique: { genre: "satellites", fichierId: "satellites" } });
  });

  it("dans la langue de la page, le plus récent d'abord, sans jamais inventer un statut", () => {
    const [recent, premier] = satellitesDesLignes(LIGNES, "en");
    expect(premier).toMatchObject({ nom: "Alsat-1", etat: "termine", base: "Plesetsk, Russia", mission: "The first.", resolution: 32 });
    expect(recent).toMatchObject({ nom: "Alsat-3A", etat: "inconnu", resolution: null });
    expect(satellitesDesLignes(LIGNES, "ar")[1].mission).toBe("Le premier.");
  });

  it("une couleur par satellite, gris pour ceux qui se sont tus", () => {
    expect(new Set(Object.values(COULEURS_SATELLITES)).size).toBe(6);
    expect(couleurSatellite(27559)).toBe(COULEUR_ETEINT);
  });

  it("chaque wilaya a son chef-lieu, et les images du globe existent", () => {
    for (const { code } of WILAYAS_CONNUES) expect(geo.chefsLieux[code as keyof typeof geo.chefsLieux], code).toHaveLength(2);
    expect(geo.contour.length).toBeGreaterThan(100);
    for (const nom of ["terre-jour", "terre-jour-2k", "terre-nuit"]) expect(existsSync(`public/satellites/${nom}.webp`)).toBe(true);
  });
});
