import { describe, expect, it } from "vitest";
import { apparenceCategorie } from "./apparence";
import { apparenceDonnee, ICONES_DONNEES } from "./icones-donnees";
import { DONNEES_ESSENTIELLES, estDelicate, MESURE_POPULATION, MESURES_CARTE } from "./wilayas";

describe("icônes des données", () => {
  it("chaque mesure de la carte et chaque donnée essentielle a la sienne, différente des autres", () => {
    const slugs = [...new Set([MESURE_POPULATION, ...MESURES_CARTE, ...DONNEES_ESSENTIELLES])];
    for (const slug of slugs) expect(ICONES_DONNEES[slug], slug).toBeDefined();
    expect(new Set(slugs.map((slug) => ICONES_DONNEES[slug])).size).toBe(slugs.length);
  });

  it("garde la couleur de la catégorie, et son icône pour une donnée inconnue", () => {
    const sante = apparenceCategorie("heart-pulse");
    expect(apparenceDonnee("pharmacies", "heart-pulse")).toEqual({ icone: ICONES_DONNEES.pharmacies, couleurs: sante.couleurs });
    expect(apparenceDonnee("nouvelle-donnee", "heart-pulse")).toEqual(sante);
  });

  it("met les sujets délicats en marron", () => {
    expect(estDelicate("wildfires")).toBe(true);
    expect(estDelicate("cimetieres-d-algerie")).toBe(true);
    expect(estDelicate("pharmacies")).toBe(false);
    expect(apparenceDonnee("seismes-algerie", "leaf").couleurs).toContain("#7a4016");
  });
});
