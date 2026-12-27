import { describe, expect, it } from "vitest";
import { climatWilaya, ECHELLE_CLIMAT, moisExtremes, placeTemperature, ramadanAVenir } from "./climat-wilayas";

const CODES = Array.from({ length: 69 }, (_, i) => String(i + 1).padStart(2, "0"));

describe("climat des wilayas", () => {
  it("couvre les 69 wilayas, douze mois, l'après-midi toujours plus chaud que la nuit", () => {
    for (const code of CODES) {
      const climat = climatWilaya(code);
      expect(climat, code).not.toBeNull();
      expect(climat!.jour).toHaveLength(12);
      expect(climat!.nuit.every((nuit, mois) => nuit < climat!.jour[mois]), code).toBe(true);
      expect(climat!.sommet.altitude, code).toBeGreaterThan(0);
    }
    expect(CODES.filter((code) => climatWilaya(code)!.mer !== null)).toHaveLength(14);
    expect(climatWilaya("70")).toBeNull();
  });

  it("trouve le mois le plus chaud et le plus froid", () => {
    expect(moisExtremes({ ...climatWilaya("31")!, jour: [1, 5, 9, 9, 2, 0, 0, 0, 0, 0, 0, 0], nuit: [3, 2, 1, 1, 5, 6, 7, 8, 9, 9, 9, 9] })).toEqual({ chaud: 2, froid: 2 });
  });

  it("place les températures de 0 à 100", () => {
    expect(placeTemperature(ECHELLE_CLIMAT.min)).toBe(0);
    expect(placeTemperature(ECHELLE_CLIMAT.max)).toBe(100);
  });

  it("ne montre plus un Ramadan passé", () => {
    const ligne = { code_wilaya: "31", premier_jour: "2027-02-08", dernier_jour: "2027-03-08", iftar_premier_jour: "18:37", decalage_iftar_alger_minutes: 17 };
    expect(ramadanAVenir([ligne], "31", new Date("2027-03-08T12:00:00Z"))).toBe(ligne);
    expect(ramadanAVenir([ligne], "31", new Date("2027-03-09T12:00:00Z"))).toBeNull();
    expect(ramadanAVenir([ligne], "16", new Date("2027-01-01"))).toBeNull();
    expect(ramadanAVenir(undefined, "31")).toBeNull();
  });
});
