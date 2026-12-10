import { describe, expect, it } from "vitest";
import { cartesVues, modeCatalogue, noterPosition, plusTelechargees, positionNotee, positionSuivante, progression, rangeesParCategorie } from "./navigation-catalogue";

const d = (slug: string, categorie_slug: string | null, nb_telechargements = 0, nb_vues = 0) => ({ slug, categorie_slug, nb_telechargements, nb_vues });

describe("modeCatalogue", () => {
  it("rangées sans filtre ni tri choisi", () => {
    expect(modeCatalogue({ filtresActifs: false, triChoisi: false, vue: null })).toBe("rangees");
  });
  it("grille avec un filtre, un tri ou ?view=all", () => {
    expect(modeCatalogue({ filtresActifs: true, triChoisi: false, vue: null })).toBe("grille");
    expect(modeCatalogue({ filtresActifs: false, triChoisi: true, vue: null })).toBe("grille");
    expect(modeCatalogue({ filtresActifs: false, triChoisi: false, vue: "all" })).toBe("grille");
    expect(modeCatalogue({ filtresActifs: false, triChoisi: false, vue: "autre" })).toBe("rangees");
  });
});

describe("plusTelechargees", () => {
  it("trie par téléchargements puis vues, garde l'ordre à égalité", () => {
    const liste = [d("a", "x", 1), d("b", "x", 5), d("c", "x", 1, 9), d("e", "x", 1)];
    expect(plusTelechargees(liste, 3).map((x) => x.slug)).toEqual(["b", "c", "a"]);
  });
});

describe("rangeesParCategorie", () => {
  const categories = [{ slug: "sante", ordre: 2 }, { slug: "eau", ordre: 1 }, { slug: "vide", ordre: 0 }];
  it("une rangée par catégorie fournie, les plus grandes d'abord", () => {
    const rangees = rangeesParCategorie([d("a", "sante"), d("b", "eau", 3), d("c", "eau", 9), d("z", null), d("y", "inconnue")], categories, 1);
    expect(rangees).toEqual([
      { categorie: "eau", total: 2, donnees: [d("c", "eau", 9)] },
      { categorie: "sante", total: 1, donnees: [d("a", "sante")] },
    ]);
  });
  it("à égalité, l'ordre de la table", () => {
    expect(rangeesParCategorie([d("a", "sante"), d("b", "eau")], categories).map((r) => r.categorie)).toEqual(["eau", "sante"]);
  });
});

describe("progression et cartes vues", () => {
  it("borne entre 0 et 1", () => {
    expect(progression(5, 0)).toBe(0);
    expect(progression(5, 10)).toBe(0.5);
    expect(progression(20, 10)).toBe(1);
  });
  it("compte les cartes montées au-dessus du bas de l'écran", () => {
    expect(cartesVues([-300, 100, 799, 800, 1200], 800)).toBe(3);
  });
});

describe("position notée", () => {
  const memoire = () => {
    const valeurs = new Map<string, string>();
    return { getItem: (cle: string) => valeurs.get(cle) ?? null, setItem: (cle: string, valeur: string) => void valeurs.set(cle, valeur) };
  };
  it("revient sur la même adresse pendant 30 minutes", () => {
    const stockage = memoire();
    noterPosition({ recherche: "?view=all", nbVisibles: 36, defilement: 4200 }, stockage, 1000);
    expect(positionNotee("?view=all", stockage, 1000 + 60_000)).toMatchObject({ nbVisibles: 36, defilement: 4200 });
    expect(positionNotee("", stockage, 2000)).toBeNull();
    expect(positionNotee("?view=all", stockage, 1000 + 31 * 60_000)).toBeNull();
  });
  it("ignore un contenu abîmé ou un stockage bloqué", () => {
    expect(positionNotee("", { getItem: () => "{abîmé" })).toBeNull();
    expect(positionNotee("", { getItem: () => { throw new Error("bloqué"); } })).toBeNull();
    expect(() => noterPosition({ recherche: "", nbVisibles: 1, defilement: 0 }, { setItem: () => { throw new Error("plein"); } })).not.toThrow();
  });
});

describe("positionSuivante", () => {
  it("avance d'une carte, sans dépasser la fin", () => {
    expect(positionSuivante(0, 1000, 3000, 350)).toBe(350);
    expect(positionSuivante(1800, 1000, 3000, 350)).toBe(2000);
  });
  it("revient au début une fois au bout", () => {
    expect(positionSuivante(1999, 1000, 3000, 350)).toBe(0);
  });
  it("rien si tout tient à l'écran", () => {
    expect(positionSuivante(0, 1000, 1000, 350)).toBeNull();
    expect(positionSuivante(0, 1000, 3000, 0)).toBeNull();
  });
});
