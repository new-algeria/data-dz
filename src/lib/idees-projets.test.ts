import { describe, expect, it } from "vitest";
import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import { IDEES_PROJETS, ideesDisponibles, type IdeeProjet } from "./idees-projets";

const idees: IdeeProjet[] = [
  { id: "a", type: "carte", slugs: ["principale-a", "secondaire-a"] },
  { id: "b", type: "notebook", slugs: ["principale-b"] },
  { id: "c", type: "analyse", slugs: ["principale-c"] },
];

describe("ideesDisponibles", () => {
  it("n'affiche rien tant que le catalogue est inconnu", () => {
    expect(ideesDisponibles(new Set(), idees)).toEqual([]);
  });

  it("écarte une idée dont la donnée principale n'est pas publiée", () => {
    const resultat = ideesDisponibles(new Set(["principale-a", "principale-c"]), idees);
    expect(resultat.map((i) => i.id)).toEqual(["a", "c"]);
  });

  it("retire les données secondaires absentes sans écarter l'idée", () => {
    const [a] = ideesDisponibles(new Set(["principale-a"]), idees);
    expect(a.slugs).toEqual(["principale-a"]);
  });

  it("limite le nombre d'idées", () => {
    const tout = new Set(["principale-a", "principale-b", "principale-c"]);
    expect(ideesDisponibles(tout, idees, 2)).toHaveLength(2);
  });
});

describe("textes des idées", () => {
  it.each([
    ["fr", fr],
    ["en", en],
    ["ar", ar],
  ])("chaque idée a un titre et un texte en %s", (_langue, traductions) => {
    const liste = (traductions as { reutilisations: { idees: { liste: Record<string, { titre?: string; texte?: string }> } } }).reutilisations.idees
      .liste;
    for (const idee of IDEES_PROJETS) {
      expect(liste[idee.id]?.titre, idee.id).toBeTruthy();
      expect(liste[idee.id]?.texte, idee.id).toBeTruthy();
    }
  });
});
