import type { Donnee } from "./types";

/**
 * Questions prêtes à poser à DjazAI depuis la fiche d'une donnée (« Demande à cette donnée »). Trois au plus, choisies
 * d'après ce que contient la donnée. Les textes sont dans `fiche.djazai.questions.<cle>`.
 */

/** Données dont l'API sait compter les lieux sans IA : mêmes slugs que `THEMES` de `src/lib/djazai/chiffres.ts` (api-dz-backend). */
export const DONNEES_COMPTABLES: ReadonlySet<string> = new Set([
  "pharmacies", "ecoles", "mosquees", "gas-stations", "bureaux-de-poste", "bibliotheques", "plages", "kindergartens", "parks",
  "terrains-de-football", "town-halls", "water-towers", "divisions-administratives",
]);

export type CleQuestion = "nombre" | "tete" | "evolution" | "comparer" | "resume" | "limites" | "projet";

export interface QuestionPrete {
  cle: CleQuestion;
  params?: Record<string, string>;
}

const COLONNES_WILAYA = /^(code_wilaya|wilaya_code|wilaya)$/i;

/** Première année observée, seulement pour une vraie série (au moins 3 ans). */
function debutSerie(infos: Record<string, unknown> | null): string | null {
  const debut = Number(infos?.premiere_annee_observee);
  const fin = Number(infos?.derniere_annee_observee ?? infos?.derniere_annee_projetee);
  return Number.isInteger(debut) && debut > 1800 && fin - debut >= 3 ? String(debut) : null;
}

export function questionsPretes(donnee: Pick<Donnee, "slug" | "infos_source" | "versions">): QuestionPrete[] {
  if (DONNEES_COMPTABLES.has(donnee.slug)) return [{ cle: "nombre" }, { cle: "tete" }, { cle: "limites" }];
  const debut = debutSerie(donnee.infos_source);
  const parWilaya = (donnee.versions?.colonnes ?? []).some((colonne) => COLONNES_WILAYA.test(colonne.nom));
  const questions: QuestionPrete[] = [
    ...(debut ? [{ cle: "evolution" as const, params: { annee: debut } }] : []),
    ...(debut && parWilaya ? [{ cle: "comparer" as const }] : []),
    { cle: "resume" },
    { cle: "projet" },
    { cle: "limites" },
  ];
  return questions.slice(0, 3);
}
