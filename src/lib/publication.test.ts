import { describe, expect, it } from "vitest";
import { champAlger, dateValide, formaterPublication, instantAlger, publicationInitiale } from "./publication";

const maintenant = Date.parse("2026-12-31T23:30:00Z");

describe("publication d'une donnée", () => {
  it("tout de suite et avec le badge par défaut, demain matin proposé", () => {
    // Il est déjà le 1er janvier à Alger.
    expect(publicationInitiale(null, maintenant)).toEqual({ programmer: false, date: "2027-01-02T09:10", nouveau: true });
    expect(publicationInitiale({ mise_en_avant: false }, maintenant).nouveau).toBe(false);
  });

  it("une donnée programmée garde sa date, à l'heure d'Alger", () => {
    const valeur = publicationInitiale({ publication_prevue: "2027-01-05T08:10:00+00:00", mise_en_avant: true }, maintenant);
    expect(valeur).toEqual({ programmer: true, date: "2027-01-05T09:10", nouveau: true });
    expect(champAlger(instantAlger(valeur.date))).toBe(valeur.date);
    expect(formaterPublication("2027-01-05T08:10:00Z", "fr")).toBe("mardi 5 janvier 2027 à 09:10");
  });

  it("refuse une date vide ou passée, seulement quand on programme", () => {
    const valeur = { programmer: true, date: "2027-01-01T00:31", nouveau: true };
    expect(dateValide(valeur, maintenant)).toBe(true);
    expect(dateValide({ ...valeur, date: "2027-01-01T00:30" }, maintenant)).toBe(false);
    expect(dateValide({ ...valeur, date: "" }, maintenant)).toBe(false);
    expect(dateValide({ ...valeur, programmer: false, date: "" }, maintenant)).toBe(true);
  });
});
