import { beforeEach, describe, expect, it, vi } from "vitest";

const base = vi.hoisted(() => ({ lignes: [] as { id: string; lien: string | null }[], filtres: [] as unknown[][], fiches: {} as Record<string, unknown> }));
vi.mock("./supabase", () => {
  const requete: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: base.lignes, error: null }).then(ok) };
  for (const m of ["select", "eq", "gte", "order", "limit", "update", "in"]) requete[m] = (...a: unknown[]) => (base.filtres.push([m, ...a]), requete);
  return { supabase: { from: (t: string) => (base.filtres.push(["from", t]), requete) } };
});
vi.mock("./catalogue", () => ({ chargerFicheDonnee: async (slug: string) => base.fiches[slug] ?? null }));

import { chargerPropositionsAFeter, debutPropositionsFetees, noterPropositionsFetees, slugDuLien } from "./proposition-fetee";

beforeEach(() => {
  base.filtres.length = 0;
  base.fiches = { casbah: { slug: "casbah" }, bus: { slug: "bus" } };
});

describe("slugDuLien", () => {
  it("seulement une fiche de donnée", () => {
    expect(slugDuLien("/datasets/pharmacies")).toBe("pharmacies");
    for (const lien of [null, "/my-submissions/1", "https://exemple.org/datasets/x", "/datasets/x#comments", "/datasets/%E0%A4%A"]) expect(slugDuLien(lien)).toBeNull();
  });
});

it("30 jours en arrière", () => {
  expect(debutPropositionsFetees(Date.parse("2026-12-30T12:00:00Z"))).toBe("2026-11-30T12:00:00.000Z");
});

describe("chargerPropositionsAFeter", () => {
  it("ne lit que les mises en ligne non lues et écarte les données masquées et les doublons", async () => {
    base.lignes = [
      { id: "1", lien: "/datasets/casbah" },
      { id: "2", lien: "/datasets/masquee" },
      { id: "3", lien: "/datasets/casbah" },
      { id: "4", lien: "/datasets/bus" },
    ];
    expect((await chargerPropositionsAFeter()).map((p) => p.idNotification)).toEqual(["1", "4"]);
    expect(base.filtres).toContainEqual(["eq", "type", "publiee"]);
    expect(base.filtres).toContainEqual(["eq", "lue", false]);
  });
  it("marque lues seulement celles qui ont été montrées", async () => {
    await noterPropositionsFetees([{ idNotification: "1", donnee: { slug: "casbah" } as never }]);
    expect(base.filtres).toContainEqual(["update", { lue: true }]);
    expect(base.filtres).toContainEqual(["in", "id", ["1"]]);
  });
});
