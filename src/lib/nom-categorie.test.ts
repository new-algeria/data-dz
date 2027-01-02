import { describe, expect, it } from "vitest";
import { nomCategorieCourt } from "./nom-categorie";

describe("nomCategorieCourt", () => {
  it.each([
    ["Culture & tourisme", "fr", "Culture"],
    ["Environnement & climat", "fr", "Environnement"],
    ["Services du quotidien", "fr", "Services"],
    ["Sécurité publique", "fr", "Sécurité"],
    ["Santé", "fr", "Santé"],
    ["Economy & finance", "en", "Economy"],
    ["Everyday services", "en", "Services"],
    ["Public safety", "en", "Safety"],
    ["الثقافة والسياحة", "ar", "الثقافة"],
    ["الخدمات اليومية", "ar", "الخدمات"],
    ["الصحة", "ar", "الصحة"],
  ])("« %s » (%s) → « %s »", (nom, langue, attendu) => {
    expect(nomCategorieCourt(nom, langue)).toBe(attendu);
  });

  it("ne renvoie jamais un texte vide", () => {
    expect(nomCategorieCourt("", "fr")).toBe("");
    expect(nomCategorieCourt("& climat", "fr")).toBe("& climat");
  });
});
