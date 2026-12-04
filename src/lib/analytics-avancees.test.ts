import { describe, expect, it } from "vitest";
import {
  bilanMembres,
  comparaisonPossible,
  donneesDormantes,
  grilleHeures,
  intensite,
  interetSansTelechargement,
  intervallePrecedent,
  jourAlger,
  reperesSurSerie,
  tendances,
  variation,
  versCsv,
  type DonneeTop,
} from "./analytics";

const d = (slug: string, vues: number, telechargements: number): DonneeTop => ({ slug, titre: { fr: slug.toUpperCase() }, vues, telechargements });

describe("comparaison avec la période précédente", () => {
  const intervalle = { debut: new Date("2026-12-01T00:00:00Z"), fin: new Date("2026-12-08T00:00:00Z"), pas: "day" as const };
  it("intervallePrecedent : même durée, juste avant", () => {
    const p = intervallePrecedent(intervalle);
    expect(p.debut.toISOString()).toBe("2026-11-24T00:00:00.000Z");
    expect(p.fin.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
  it("comparaisonPossible : seulement si la période précédente est couverte par le suivi", () => {
    expect(comparaisonPossible(intervalle)).toBe(true);
    expect(comparaisonPossible({ ...intervalle, debut: new Date("2026-11-25T00:00:00Z") })).toBe(false);
  });
  it("variation : pourcentage arrondi, null sans base", () => {
    expect(variation(150, 100)).toBe(50);
    expect(variation(50, 100)).toBe(-50);
    expect(variation(10, 0)).toBeNull();
  });
});

describe("données", () => {
  it("tendances : plus gros gain d'abord, nouvelles venues sans pourcentage", () => {
    const r = tendances([d("a", 0, 30), d("b", 0, 12), d("c", 0, 5), d("e", 0, 1)], [d("a", 0, 10), d("c", 0, 8), d("e", 0, 1)]);
    expect(r.map((x) => x.slug)).toEqual(["a", "b"]);
    expect(r[0]).toMatchObject({ gain: 20, avant: 10, evolution: 200 });
    expect(r[1].evolution).toBeNull();
  });
  it("interetSansTelechargement : beaucoup de vues, moins de 10 % de téléchargements", () => {
    const r = interetSansTelechargement([d("a", 100, 2), d("b", 50, 20), d("c", 5, 0), d("e", 200, 19)]);
    expect(r.map((x) => x.slug)).toEqual(["e", "a"]);
    expect(r[1].taux).toBe(2);
  });
  it("donneesDormantes : rien sur la période, par titre", () => {
    const catalogue = [d("z", 0, 0), d("a", 0, 0), d("m", 0, 0)];
    const r = donneesDormantes(catalogue, [d("m", 1, 0), d("q", 0, 0)], (x) => x.titre!.fr);
    expect(r.map((x) => x.slug)).toEqual(["a", "z"]);
  });
});

describe("heures et membres", () => {
  it("grilleHeures : lundi d'abord, vues + téléchargements", () => {
    const { grille, maximum } = grilleHeures([
      { jour: 1, heure: 9, vues: 3, telechargements: 2 },
      { jour: 7, heure: 23, vues: 1, telechargements: 0 },
      { jour: 8, heure: 1, vues: 99, telechargements: 0 },
    ]);
    expect(grille[0][9]).toBe(5);
    expect(grille[6][23]).toBe(1);
    expect(maximum).toBe(5);
    expect(intensite(5, 5)).toBe(4);
    expect(intensite(1, 5)).toBe(1);
    expect(intensite(0, 5)).toBe(0);
  });
  it("bilanMembres : taux d'activation", () => {
    expect(bilanMembres([
      { semaine: "", inscrits: 8, inscrits_actifs: 2, actifs: 5, revenants: 1 },
      { semaine: "", inscrits: 2, inscrits_actifs: 1, actifs: 3, revenants: 2 },
    ])).toEqual({ inscrits: 10, inscritsActifs: 3, activation: 30 });
  });
});

describe("repères et CSV", () => {
  it("jourAlger : date à l'heure d'Alger", () => {
    expect(jourAlger(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12-01");
  });
  it("reperesSurSerie : sur le point qui contient le jour, regroupés", () => {
    const serie = [{ periode: "2026-11-01T00:00:00+01:00" }, { periode: "2026-12-01T00:00:00+01:00" }];
    const r = reperesSurSerie(
      [
        { id: 1, jour: "2026-11-15", libelle: "Post A" },
        { id: 2, jour: "2026-11-20", libelle: "Post B" },
        { id: 3, jour: "2026-12-02", libelle: "Post C" },
        { id: 4, jour: "2026-10-01", libelle: "Avant" },
      ],
      serie,
    );
    expect(r).toEqual([{ indice: 0, libelles: ["Post A", "Post B"] }, { indice: 1, libelles: ["Post C"] }]);
  });
  it("versCsv : BOM, séparateur ;, guillemets échappés", () => {
    const csv = versCsv(["terme", "nombre"], [["hôpital; oran", 3], ['dit "x"', null]]);
    expect(csv.startsWith("﻿terme;nombre\r\n")).toBe(true);
    expect(csv).toContain('"hôpital; oran";3\r\n');
    expect(csv).toContain('"dit ""x""";\r\n');
  });
});
