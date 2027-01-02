import { describe, expect, it } from "vitest";
import { depotsEnGeoJSON, type DepotTwiza } from "./carte-twiza";
import { avecMoments, chronologie, dateAu, nombreAu, pointsDuFilm, tailleApparition, traceParJour } from "./film-depots";

// Dépôts inventés pour les tests.
const depot = (signale_le: string | null, lon = 3) => ({ lon, lat: 36, signale_le, priorite: "haute", wilaya: null }) as DepotTwiza;
const depots = [depot("2026-09-17"), depot("2026-09-15", 1), depot("2026-09-15", 2), depot(null, 4)];

describe("film des signalements", () => {
  it("compte les jours depuis le premier signalement et répartit ceux d'un même jour", () => {
    const chrono = chronologie(depots)!;
    expect(chrono.nbJours).toBe(3);
    expect(chrono.moments).toEqual([2.5, 1 / 3, 2 / 3, 0]);
  });

  it("n'a rien à raconter sans date ou sur un seul jour", () => {
    expect(chronologie([])).toBeNull();
    expect(chronologie([depot(null)])).toBeNull();
    expect(chronologie([depot("2026-09-15"), depot("2026-09-15")])).toBeNull();
  });

  it("montre tout à la fin, et seulement les points affichés", () => {
    const chrono = chronologie(depots)!;
    const points = pointsDuFilm(avecMoments(depotsEnGeoJSON([depots[0], depots[1]], depots), chrono));
    expect(points.map((p) => p.position[0])).toEqual([1, 3]);
    expect([0, 1, 2, chrono.nbJours].map((t) => nombreAu(points, t))).toEqual([0, 1, 1, 2]);
  });

  it("garde le dernier jour à la fin du film", () => {
    const chrono = chronologie(depots)!;
    expect(dateAu(chrono, 0).toISOString().slice(0, 10)).toBe("2026-09-15");
    expect(dateAu(chrono, 3).toISOString().slice(0, 10)).toBe("2026-09-17");
  });

  it("trace une barre par jour signalé", () => {
    const chrono = chronologie(depots)!;
    const trace = traceParJour(pointsDuFilm(avecMoments(depotsEnGeoJSON(depots, depots), chrono)), chrono.nbJours);
    expect(trace).toBe("M0 1v-1.000h.75V1zM2 1v-0.333h.75V1z");
  });

  it("fait surgir un point un peu plus gros, puis le pose", () => {
    expect([0, 1].map(tailleApparition)).toEqual([0, 1]);
    expect(tailleApparition(0.6)).toBeGreaterThan(1);
  });
});
