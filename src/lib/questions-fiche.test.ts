import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { DONNEES_COMPTABLES, questionsPretes } from "./questions-fiche";

type Entree = Parameters<typeof questionsPretes>[0];
const donnee = (slug: string, infos_source: Record<string, unknown> | null = null, colonnes: string[] = []) =>
  ({ slug, infos_source, versions: { colonnes: colonnes.map((nom) => ({ nom, type: "texte" })) } }) as unknown as Entree;
const cles = (entree: Entree) => questionsPretes(entree).map((question) => question.cle);

describe("questionsPretes", () => {
  it("lieux comptés par wilaya : deux questions gratuites d'abord", () => {
    expect(cles(donnee("pharmacies"))).toEqual(["nombre", "tete", "limites"]);
  });

  it("série dans le temps : son évolution, avec sa première année observée", () => {
    const serie = donnee("petrole-gaz-algerie", { premiere_annee_observee: 1973, derniere_annee_observee: 2024 });
    expect(questionsPretes(serie)[0]).toEqual({ cle: "evolution", params: { annee: "1973" } });
    expect(cles(donnee("temperatures-wilayas", { premiere_annee_observee: 1981, derniere_annee_observee: 2025 }, ["code_wilaya", "annee"]))).toEqual(["evolution", "comparer", "resume"]);
  });

  it("autres données, série trop courte ou année illisible : questions générales", () => {
    for (const infos of [null, {}, { premiere_annee_observee: "?" }, { premiere_annee_observee: 2024, derniere_annee_observee: 2025 }]) {
      expect(cles(donnee("patrimoine-unesco-algerie", infos))).toEqual(["resume", "projet", "limites"]);
    }
  });

  it("chaque question existe dans les trois langues", () => {
    for (const textes of [fr, en, ar]) {
      expect(Object.keys(textes.fiche.djazai.questions).sort()).toEqual(["comparer", "evolution", "limites", "nombre", "projet", "resume", "tete"]);
      expect(textes.fiche.djazai.questions.evolution).toContain("{{annee}}");
    }
    expect(DONNEES_COMPTABLES.size).toBe(13);
  });
});
