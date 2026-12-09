import { describe, expect, it } from "vitest";
import { donneesDesProjets, ecoleDeIdentifiant, ecolesAvecProjets, identifiantsEcoles, projetsDeLEcole } from "./ecoles";
import type { Reutilisation } from "./reutilisations";

const ecoles = [
  { id: "1", nom: "École nationale supérieure d'informatique", sigle: "ESI", ville: "Alger" },
  { id: "2", nom: "École nationale supérieure d'informatique de Sidi Bel Abbès", sigle: "ESI-SBA", ville: "Sidi Bel Abbès" },
  { id: "3", nom: "École normale supérieure", sigle: "ENS", ville: "Kouba" },
  { id: "4", nom: "École normale supérieure", sigle: "ENS", ville: "Bouzaréah" },
  { id: "5", nom: "Université de Batna 2", sigle: null, ville: null },
];

const projet = (id: string, etablissement_id: string | null, donnees: string[], publie_le: string) =>
  ({ id, etablissement_id, donnees: donnees.map((dataset_id) => ({ dataset_id })), publie_le, cree_le: publie_le }) as unknown as Reutilisation;

describe("identifiantsEcoles", () => {
  it("tire l'adresse du sigle, sinon du nom, et départage les doublons par la ville", () => {
    const ids = identifiantsEcoles(ecoles);
    expect(ids.get("1")).toBe("esi");
    expect(ids.get("2")).toBe("esi-sba");
    expect(ids.get("3")).toBe("ens-kouba");
    expect(ids.get("4")).toBe("ens-bouzareah");
    expect(ids.get("5")).toBe("universite-de-batna-2");
  });
  it("retrouve une école par son adresse (casse ignorée) ou par son id", () => {
    expect(ecoleDeIdentifiant("ESI", ecoles)?.id).toBe("1");
    expect(ecoleDeIdentifiant("4", ecoles)?.id).toBe("4");
    expect(ecoleDeIdentifiant("inconnue", ecoles)).toBeNull();
  });
});

describe("projets et données", () => {
  const projets = [
    projet("a", "1", ["p", "e"], "2026-11-01"),
    projet("b", "1", ["p"], "2026-12-01"),
    projet("c", "2", ["t"], "2026-10-01"),
    projet("d", null, ["p"], "2026-10-01"),
  ];
  it("projets d'une école, les plus récents d'abord", () => {
    expect(projetsDeLEcole(projets, "1").map((p) => p.id)).toEqual(["b", "a"]);
  });
  it("données les plus citées d'abord", () => {
    expect(donneesDesProjets(projetsDeLEcole(projets, "1"))).toEqual([
      { dataset_id: "p", nombre: 2 },
      { dataset_id: "e", nombre: 1 },
    ]);
  });
  it("seulement les écoles qui ont un projet, la plus active d'abord", () => {
    expect(ecolesAvecProjets(ecoles, projets).map((e) => [e.ecole.id, e.projets])).toEqual([
      ["1", 2],
      ["2", 1],
    ]);
  });
});
