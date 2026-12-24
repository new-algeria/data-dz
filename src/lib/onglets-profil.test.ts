import { describe, expect, it } from "vitest";
import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import { bioLongue, ongletDepuis, ONGLETS_PROFIL } from "./onglets-profil";

describe("onglets du profil", () => {
  it("onglet de l'adresse, sinon les données", () => {
    expect(ongletDepuis("favorites")).toBe("favorites");
    expect(ongletDepuis(null)).toBe("data");
    expect(ongletDepuis("autre")).toBe("data");
  });
  it("chaque onglet a son nom dans les trois langues", () => {
    for (const langue of [fr, en, ar]) for (const code of ONGLETS_PROFIL) expect(langue.profil.onglets[code]).toBeTruthy();
  });
});

describe("bioLongue", () => {
  it("d'après la longueur ou le nombre de lignes", () => {
    expect(bioLongue("Étudiant à Alger")).toBe(false);
    expect(bioLongue("a".repeat(161))).toBe(true);
    expect(bioLongue("a\nb\nc\nd")).toBe(true);
  });
});
