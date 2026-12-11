import { describe, expect, it } from "vitest";
import {
  bornesPage,
  cheminLignes,
  cleErreurExplorateur,
  colonnesAffichees,
  fichiersExplorables,
  lienRetourExplorateur,
  nombrePages,
  pageReservee,
  triSuivant,
} from "./explorateur";
import type { Ressource } from "./types";

const ressource = (nom: string, principal: boolean, formats: [string, number][]): Ressource => ({
  nom,
  principal,
  fichiers: formats.map(([format, taille_octets]) => ({ format, taille_octets, url: "" })),
  telechargements: [],
});

describe("fichiersExplorables", () => {
  it("garde les fichiers lisibles, le principal d'abord, et repère les trop gros", () => {
    const liste = fichiersExplorables([
      ressource("annexe", false, [["csv", 1000]]),
      ressource("doc", false, [["pdf", 10]]),
      ressource("principal", true, [["geojson", 70e6], ["json", 2e6]]),
      ressource("enorme", false, [["csv", 90e6]]),
    ]);
    expect(liste.map((f) => f.nom)).toEqual(["principal", "annexe", "enorme"]);
    expect(liste.map((f) => f.tropGros)).toEqual([false, false, true]);
  });
  it("accepte une liste absente", () => {
    expect(fichiersExplorables(undefined)).toEqual([]);
  });
});

describe("triSuivant", () => {
  it("passe de croissant à décroissant puis sans tri", () => {
    const a = triSuivant(null, "nom");
    expect(a).toEqual({ colonne: "nom", ordre: "asc" });
    const b = triSuivant(a, "nom");
    expect(b).toEqual({ colonne: "nom", ordre: "desc" });
    expect(triSuivant(b, "nom")).toBeNull();
    expect(triSuivant(b, "wilaya")).toEqual({ colonne: "wilaya", ordre: "asc" });
  });
});

describe("cheminLignes", () => {
  it("construit offset, recherche et tri", () => {
    expect(cheminLignes("pharmacies", { fichier: "pharmacies", page: 3, recherche: "  oran ", tri: { colonne: "nom", ordre: "desc" } })).toBe(
      "/v1/datasets/pharmacies/data?file=pharmacies&offset=200&limit=100&q=oran&sort=nom&order=desc"
    );
    expect(cheminLignes("a b", { fichier: "x", page: 1 })).toBe("/v1/datasets/a%20b/data?file=x&offset=0&limit=100");
  });
});

describe("pages", () => {
  it("compte les pages et les bornes", () => {
    expect(nombrePages(0)).toBe(1);
    expect(nombrePages(250)).toBe(3);
    expect(bornesPage(3, 250)).toEqual({ debut: 201, fin: 250 });
    expect(bornesPage(1, 0)).toEqual({ debut: 0, fin: 0 });
  });
  it("réserve les pages suivantes aux membres", () => {
    expect(pageReservee(1, false)).toBe(false);
    expect(pageReservee(2, false)).toBe(true);
    expect(pageReservee(2, true)).toBe(false);
  });
});

describe("divers", () => {
  it("retire la géométrie des colonnes", () => {
    expect(colonnesAffichees(["nom", "geometry", "lat"])).toEqual(["nom", "lat"]);
  });
  it("traduit les erreurs", () => {
    expect(cleErreurExplorateur(413)).toBe("explorateur.erreurs.tropGros");
    expect(cleErreurExplorateur(429)).toBe("explorateur.erreurs.tropDeRequetes");
    expect(cleErreurExplorateur(500)).toBe("explorateur.erreurs.generique");
  });
  it("garde les paramètres de la fiche au retour", () => {
    expect(lienRetourExplorateur("/datasets/x", "?zone=31")).toBe("/datasets/x?zone=31&explore=1");
  });
});
