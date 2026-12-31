import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { directionCardinale, ensoleillement, heure, instant, journee, joursReperes, longueurOmbre, minutesDepart, momentAlgerie, pasDuJour, positionSoleil } from "./soleil";

const ALGER = [3.0595, 36.7705] as const;
const ORAN = [-0.6405, 35.701] as const;
const CONSTANTINE = [6.6135, 36.3655] as const;

describe("position du soleil", () => {
  // Valeurs de référence : bibliothèque Python « astral », sans réfraction.
  it.each([
    [ALGER, "2027-06-21", 9 * 60 + 30, 92.883, 45.376],
    [ALGER, "2027-12-21", 14 * 60, 199.192, 27.299],
    [ORAN, "2027-03-20", 17 * 60, 249.542, 25.826],
    [CONSTANTINE, "2027-12-21", 14 * 60, 202.741, 26.655],
  ])("%j le %s à %d min", ([lon, lat], jour, minutes, azimut, hauteur) => {
    const position = positionSoleil(instant(jour, minutes), lon, lat);
    expect(Math.abs(position.azimut - azimut)).toBeLessThan(0.02);
    expect(Math.abs(position.hauteur - hauteur)).toBeLessThan(0.02);
  });

  it.each([
    [ALGER, "2027-06-21", "05:29", "20:09"],
    [ALGER, "2027-12-21", "07:56", "17:34"],
    [ORAN, "2027-03-20", "07:06", "19:13"],
    [CONSTANTINE, "2027-12-21", "07:41", "17:21"],
  ])("lever et coucher à la minute : %j le %s", ([lon, lat], jour, lever, coucher) => {
    const enMinutes = (texte: string) => Number(texte.slice(0, 2)) * 60 + Number(texte.slice(3));
    const jours = journee(jour, lon, lat);
    expect(Math.abs(jours.lever - enMinutes(lever))).toBeLessThanOrEqual(1);
    expect(Math.abs(jours.coucher - enMinutes(coucher))).toBeLessThanOrEqual(1);
    expect(jours.midi).toBeGreaterThan(12 * 60 + 25);
    expect(jours.midi).toBeLessThan(13 * 60 + 15);
  });

  it("heure d'Algérie : UTC+1 toute l'année", () => {
    expect(momentAlgerie(Date.parse("2026-12-31T23:30:00Z"))).toEqual({ jour: "2027-01-01", minutes: 30 });
    expect(new Date(instant("2027-07-01", 0)).toISOString()).toBe("2027-06-30T23:00:00.000Z");
    expect(heure(65.2)).toBe("01:05");
  });
});

describe("mode Soleil", () => {
  const jours = journee("2027-03-20", ...ALGER);

  it("s'ouvre maintenant s'il fait jour, sinon l'après-midi", () => {
    expect(minutesDepart(11 * 60, jours)).toBe(11 * 60);
    for (const nuit of [2 * 60, 23 * 60, jours.lever + 5]) {
      const depart = minutesDepart(nuit, jours);
      expect(depart).toBeGreaterThan(jours.midi);
      expect(depart).toBeLessThan(jours.coucher);
    }
  });

  it("longueur d'une ombre, tue quand le soleil est au ras de l'horizon", () => {
    expect(longueurOmbre(10, 45)).toBeCloseTo(10);
    expect(longueurOmbre(10, 30)).toBeCloseTo(17.32, 1);
    expect(longueurOmbre(10, 1)).toBeNull();
  });

  it("compte les heures de soleil d'un point", () => {
    const pas = pasDuJour(jours);
    expect(pas[0]).toBeGreaterThan(jours.lever);
    expect(pas[pas.length - 1]).toBeLessThan(jours.coucher);
    const { tranches, total } = ensoleillement(pas.map((moment) => moment > 10 * 60 && moment < 14 * 60), jours);
    expect(tranches.map(({ soleil }) => soleil)).toEqual([false, true, false]);
    expect(tranches[0].debut).toBe(jours.lever);
    expect(tranches[2].fin).toBeCloseTo(jours.coucher);
    expect(Math.abs(total - 4 * 60)).toBeLessThanOrEqual(15);
    expect(ensoleillement(pas.map(() => false), jours).total).toBe(0);
  });

  it("textes dans les trois langues", () => {
    expect([0, 44, 90, 180, 270, 359].map(directionCardinale)).toEqual([0, 1, 2, 4, 6, 0]);
    for (const { modele3d } of [fr, en, ar]) {
      expect(modele3d.soleil.directions).toHaveLength(8);
      for (const cle of Object.keys(joursReperes(2027))) expect(modele3d.soleil.jours[cle as "ete"]).toBeTruthy();
    }
  });
});
