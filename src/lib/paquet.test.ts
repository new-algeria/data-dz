import { describe, expect, it } from "vitest";
import { infosPaquet, TAILLE_MAX_PAQUET } from "./paquet";
import type { Ressource } from "./types";

const ressource = (nom: string, tailles: (number | null)[]): Ressource =>
  ({
    nom,
    principal: false,
    source: null,
    licence_code: null,
    fichiers: tailles.map((taille, indice) => ({ format: indice === 0 ? "geojson" : "json", taille_octets: taille, url: "" })),
    telechargements: [],
  }) as unknown as Ressource;

describe("infosPaquet", () => {
  it("rien pour une donnée d'un seul fichier", () => {
    expect(infosPaquet([ressource("a", [10, 20])])).toBeNull();
    expect(infosPaquet([])).toBeNull();
  });

  it("compte tous les fichiers d'origine et leur taille", () => {
    expect(infosPaquet([ressource("a", [10, 20]), ressource("b", [5])])).toEqual({ fichiers: 3, taille: 35 });
  });

  it("taille inconnue si un fichier n'en a pas", () => {
    expect(infosPaquet([ressource("a", [10]), ressource("b", [null])])).toEqual({ fichiers: 2, taille: null });
  });

  it("rien au-delà de la limite de l'API", () => {
    expect(infosPaquet([ressource("a", [TAILLE_MAX_PAQUET]), ressource("b", [1])])).toBeNull();
  });
});
