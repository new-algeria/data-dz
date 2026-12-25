import { describe, expect, it } from "vitest";
import { deuxPhrases, estDepasse, estTelechargeable, formatsBouton, fraicheurCourte, sectionsFiche, wilayasCouvertes } from "./fiche";
import type { Ressource } from "./types";

const ressource = (natifs: string[], sorties = ["csv", "xlsx", "json", "geojson"]): Ressource => ({
  nom: "f",
  principal: true,
  fichiers: natifs.map((format) => ({ format, taille_octets: 1, url: "u" })),
  telechargements: sorties.map((format) => ({ format: format as Ressource["telechargements"][number]["format"], natif: natifs.includes(format), url: `u?format=${format}` })),
});
const version = (...colonnes: string[]) => ({ numero: "1", nb_lignes: 1, apercu: null, publie_le: null, fichiers: null, colonnes: colonnes.map((nom) => ({ nom, type: "texte" })) });

describe("en-tête de la fiche", () => {
  it("garde les deux premières phrases du résumé", () => {
    expect(deuxPhrases("Les bibliothèques d'Algérie. Pour lire près de chez soi ! Et le reste.")).toBe("Les bibliothèques d'Algérie. Pour lire près de chez soi !");
    expect(deuxPhrases("Une seule phrase sans point")).toBe("Une seule phrase sans point");
    expect(deuxPhrases("مساجد الجزائر. مع أسمائها؟ ومواقعها.")).toBe("مساجد الجزائر. مع أسمائها؟");
    expect(deuxPhrases("")).toBe("");
  });

  it("compte les wilayas couvertes seulement s'il y a une colonne wilaya ou des coordonnées", () => {
    expect(wilayasCouvertes({ versions: version("nom", "code_wilaya"), ressources: [], infos_source: { nb_wilayas_couvertes: 58 }, wilayas: [] })).toBe(58);
    expect(wilayasCouvertes({ versions: version("nom"), ressources: [ressource(["geojson"])], infos_source: null, wilayas: ["16", "31"] })).toBe(2);
    expect(wilayasCouvertes({ versions: version("annee", "valeur"), ressources: [ressource(["csv"])], infos_source: { nb_wilayas_couvertes: 58 }, wilayas: [] })).toBeNull();
    expect(wilayasCouvertes({ versions: version("Wilaya"), ressources: [], infos_source: null, wilayas: [] })).toBeNull();
  });

  it("met Excel en principal, puis CSV, JSON et GeoJSON s'il existe d'origine", () => {
    const geo = formatsBouton(ressource(["geojson", "json"]))!;
    expect(geo.principal.format).toBe("xlsx");
    expect(geo.autres.map((t) => t.format)).toEqual(["csv", "json", "geojson"]);
    const tableau = formatsBouton(ressource(["csv"]))!;
    expect(tableau.autres.map((t) => t.format)).toEqual(["csv", "json"]);
    expect(formatsBouton(ressource(["csv"], ["csv", "json"]))!.principal.format).toBe("csv");
    expect(formatsBouton(undefined)).toBeNull();
  });
});

describe("fraicheurCourte", () => {
  const maintenant = new Date(2026, 11, 8, 10, 0).getTime();
  const le = (j: number, h = 12) => new Date(2026, 11, 8 - j, h, 0).toISOString();
  it("dit aujourd'hui, hier, puis des jours, des mois et des ans", () => {
    expect(fraicheurCourte(le(0, 1), maintenant)).toEqual({ cle: "aujourdhui", nombre: 0 });
    expect(fraicheurCourte(le(1, 23), maintenant)).toEqual({ cle: "hier", nombre: 1 });
    expect(fraicheurCourte(le(3), maintenant)).toEqual({ cle: "jours", nombre: 3 });
    expect(fraicheurCourte(le(65), maintenant)).toEqual({ cle: "mois", nombre: 2 });
    expect(fraicheurCourte(le(800), maintenant)).toEqual({ cle: "ans", nombre: 2 });
  });
  it("ignore une date illisible et ne part jamais dans le futur", () => {
    expect(fraicheurCourte("pas une date", maintenant)).toBeNull();
    expect(fraicheurCourte(undefined, maintenant)).toBeNull();
    expect(fraicheurCourte(le(-2), maintenant)).toEqual({ cle: "aujourdhui", nombre: 0 });
  });
});

describe("sectionsFiche", () => {
  const base = { visuel: "carte" as const, restreinte: false, calendrierICS: false, documentation: true, nbFichiers: 2 };
  it("suit l'ordre de la page", () => {
    expect(sectionsFiche(base).map((s) => s.cle)).toEqual(["carte", "apercu", "fichiers", "commentaires"]);
  });
  it("donnée non redistribuable : ni visuel, ni fichiers, colonnes à la place de l'aperçu", () => {
    expect(sectionsFiche({ ...base, restreinte: true }).map((s) => s.cle)).toEqual(["colonnes", "commentaires"]);
  });
  it("calendrier ICS : documentation à la place des onglets, sans visuel détecté", () => {
    expect(sectionsFiche({ ...base, visuel: null, calendrierICS: true }).map((s) => s.id)).toEqual(["documentation", "files", "comments"]);
    expect(sectionsFiche({ ...base, visuel: "graphique", calendrierICS: true, documentation: false, nbFichiers: 0 }).map((s) => s.cle)).toEqual(["graphique", "commentaires"]);
  });
});

describe("rappel du titre", () => {
  it("un élément est dépassé quand son bas atteint l'en-tête du site (64 px)", () => {
    expect(estDepasse(300)).toBe(false);
    expect(estDepasse(65)).toBe(false);
    expect(estDepasse(64)).toBe(true);
    expect(estDepasse(-900)).toBe(true);
  });
  it("« Télécharger » seulement si le fichier principal a un format à proposer", () => {
    expect(estTelechargeable([])).toBe(false);
    expect(estTelechargeable([ressource(["json"], [])])).toBe(false);
    expect(estTelechargeable([ressource(["json"])])).toBe(true);
  });
});
