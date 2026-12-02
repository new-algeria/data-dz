import { describe, expect, it } from "vitest";
import { estMomentInvitation, lireCompteur } from "./soutien";

describe("invitation à soutenir", () => {
  it("tous les 5 téléchargements, jamais avant", () => {
    expect([1, 2, 3, 4].some(estMomentInvitation)).toBe(false);
    expect(estMomentInvitation(5)).toBe(true);
    expect([6, 7, 8, 9].some(estMomentInvitation)).toBe(false);
    expect(estMomentInvitation(10)).toBe(true);
    expect(estMomentInvitation(0)).toBe(false);
  });

  it("lit un compteur absent ou abîmé comme 0", () => {
    expect(lireCompteur(null)).toBe(0);
    expect(lireCompteur("abc")).toBe(0);
    expect(lireCompteur("-3")).toBe(0);
    expect(lireCompteur("12")).toBe(12);
  });
});
