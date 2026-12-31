// Fiches dont le visuel est une recherche (« Cherche ton médicament »), reconnues à leurs colonnes.
// À part de `recherche-fiche.ts` : le catalogue n'a besoin que de ceci.

export type GenreRecherche = "medicaments" | "activites" | "films";

const COLONNES: Record<GenreRecherche, string[]> = {
  medicaments: ["numero_enregistrement", "nom_commercial", "dci", "code_dci", "dosage", "forme", "statut"],
  activites: ["code", "label_fr", "label_en", "label_ar", "domain_code", "domain_fr"],
  films: ["titre", "titre_ar", "annee", "realisation", "origine_algerienne_selon", "wikimedia_commons", "portrait_commons"],
};

export const genreRecherche = (colonnes: string[]): GenreRecherche | null =>
  (Object.keys(COLONNES) as GenreRecherche[]).find((genre) => COLONNES[genre].every((nom) => colonnes.includes(nom))) ?? null;
