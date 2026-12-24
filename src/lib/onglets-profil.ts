/** Onglets de « Mon profil », gardés dans l'adresse (`?tab=`) pour retrouver le bon onglet en revenant d'une fiche. */
export const ONGLETS_PROFIL = ["data", "projects", "favorites"] as const;
export type OngletProfil = (typeof ONGLETS_PROFIL)[number];
export const PARAMETRE_ONGLET = "tab";
/** Lignes par onglet ; la suite est sur la page complète (« Mes favoris », « Mes projets »…). */
export const LIGNES_PAR_ONGLET = 6;

export const ongletDepuis = (valeur: string | null): OngletProfil => ONGLETS_PROFIL.find((o) => o === valeur) ?? ONGLETS_PROFIL[0];

/** Une bio longue est repliée sur le profil (« Voir plus »). */
export const bioLongue = (bio: string) => bio.length > 160 || bio.split("\n").length > 3;
