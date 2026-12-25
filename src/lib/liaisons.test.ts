import type { FeatureCollection, Position } from "geojson";
import { describe, expect, it } from "vitest";
import { AEROPORTS_AJOUTES, construireReseau, empriseLiaisons, estLiaisons, grandCercle, pointSurTrace, villeAeroport } from "./liaisons";
import villes from "./villes-aeroports.json";
import verifies from "./vols-verifies.json";

const ALG: Position = [3.2, 36.7];
const CDG: Position = [2.5, 49];
const KUL: Position = [101.7, 2.7];
const vol = (from: string, to: string, coordinates: Position[], plus: Record<string, unknown> = {}) => ({
  type: "Feature" as const,
  properties: { from, to, status: "active", planned: false, days: null, great_circle_km: 1380, from_name: `Aéroport de ${from}`, to_name: `Aéroport de ${to}`, ...plus },
  geometry: { type: "LineString" as const, coordinates },
});
const carte = (...features: ReturnType<typeof vol>[]): FeatureCollection => ({ type: "FeatureCollection", features });

describe("liaisons aériennes", () => {
  it("reconnaît un fichier de vols", () => {
    expect(estLiaisons(carte(vol("ALG", "CDG", [ALG, CDG])))).toBe(true);
    expect(estLiaisons({ type: "FeatureCollection", features: [] } as FeatureCollection)).toBe(false);
    expect(estLiaisons(carte({ ...vol("ALG", "CDG", [ALG, CDG]), properties: { nom: "Autoroute" } as never }))).toBe(false);
  });

  it("réunit l'aller et le retour, départ côté Algérie", () => {
    const { liaisons, aeroports } = construireReseau(
      carte(vol("CDG", "ALG", [CDG, ALG], { days: ["wed", "mon"], status: "unclear" }), vol("ALG", "CDG", [ALG, CDG], { days: ["sun"] }), vol("KUL", "ALG", [KUL, ALG], { status: "seasonal" })),
      {}
    );
    expect(liaisons.map(({ cle, saisonnier }) => [cle, saisonnier])).toEqual([["ALG-CDG", false], ["ALG-KUL", true]]);
    expect(liaisons[0].trace).toEqual([ALG, CDG]);
    expect(liaisons[0].jours).toEqual({ CDG: ["mon", "wed"], ALG: ["sun"] });
    expect(aeroports.map(({ code, algerien, destinations }) => [code, algerien, destinations])).toEqual([["ALG", true, 2], ["CDG", false, 1], ["KUL", false, 1]]);
  });

  it("ne montre que les vols confirmés", () => {
    const verifie = { statut: "saisonnier" as const, verifie_le: "2026-12-25", sources: ["https://a", "https://b"] };
    const montrer = (status: string, verifications = {}) => construireReseau(carte(vol("ALG", "CDG", [ALG, CDG], { status })), verifications);
    for (const statut of ["unclear", "suspended"]) expect(montrer(statut)).toEqual({ liaisons: [], aeroports: [] });
    expect(montrer("unclear", { "ALG-CDG": verifie }).liaisons[0].saisonnier).toBe(true);
    expect(montrer("suspended", { "ALG-CDG": verifie }).liaisons).toEqual([]);
  });

  it("ajoute une ligne vérifiée que le fichier oublie", () => {
    const verifie = { statut: "actif" as const, verifie_le: "2026-12-25", sources: ["https://a", "https://b"] };
    const { liaisons } = construireReseau(carte(vol("ALG", "CDG", [ALG, CDG])), { "ALG-MAD": verifie, "ORN-MAD": verifie });
    expect(liaisons.map(({ cle }) => cle)).toEqual(["ALG-CDG", "ALG-MAD"]);
    expect(liaisons[1].trace[0]).toEqual(ALG);
    expect(liaisons[1].km).toBeGreaterThan(680);
    expect(liaisons[1].km).toBeLessThan(740);
    expect(grandCercle(ALG, CDG, 2).trace[1][1]).toBeCloseTo(42.85, 1);
  });

  it("garde une date et deux sources pour chaque vol vérifié", () => {
    for (const [cle, { statut, verifie_le, sources }] of Object.entries(verifies.vols)) {
      const [a, b] = cle.split("-");
      expect(Object.keys(villes.DZ), cle).toContain(a);
      expect({ ...villes.DZ, ...villes.monde }, cle).toHaveProperty(b);
      expect(["actif", "saisonnier"], cle).toContain(statut);
      expect(verifie_le, cle).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(new Set(sources.filter((source) => source.startsWith("https://"))).size, cle).toBeGreaterThanOrEqual(2);
    }
    for (const code of Object.keys(AEROPORTS_AJOUTES)) expect(villes.monde).toHaveProperty(code);
  });

  it("nomme la ville dans la langue du site, sinon le nom du fichier", () => {
    expect(villeAeroport({ code: "KUL", nom: "" }, "ar")).toBe("كوالالمبور");
    expect(villeAeroport({ code: "ZZZ", nom: "Aéroport international de Quito" }, "fr")).toBe("Quito");
    for (const noms of [...Object.values(villes.DZ), ...Object.values(villes.monde)]) expect(noms.filter(Boolean)).toHaveLength(3);
  });

  it("avance le long du tracé et cadre les vols proches", () => {
    expect(pointSurTrace([[0, 0], [10, 0], [10, 10]], 0.75)).toEqual([10, 5]);
    expect(pointSurTrace([[0, 0], [10, 0]], 1)).toEqual([10, 0]);
    const { liaisons } = construireReseau(carte(vol("ALG", "CDG", [ALG, CDG]), vol("ALG", "KUL", [ALG, KUL])), {});
    expect(empriseLiaisons(liaisons.slice(0, 1))).toEqual([2.5, 36.7, 3.2, 49]);
    expect(empriseLiaisons(liaisons)).toBeNull();
  });
});
