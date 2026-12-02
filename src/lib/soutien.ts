/**
 * Soutien financier de data-dz (page /support) : dons sur Ko-fi, ouverts dans un nouvel onglet.
 * Le site ne reçoit ni ne voit aucune information de paiement (gérée par Ko-fi).
 */
export const URL_KOFI = "https://ko-fi.com/datadz";

/** Nombre de téléchargements lancés depuis le site, dans ce navigateur (localStorage). */
export const CLE_COMPTEUR_TELECHARGEMENTS = "data-dz:soutien:telechargements:v1";

/** Tous les 5 téléchargements, une invitation à soutenir s'affiche avant que le téléchargement démarre. */
export const TELECHARGEMENTS_ENTRE_INVITATIONS = 5;

/** Compteur lu dans le stockage : une valeur absente ou abîmée vaut 0. */
export function lireCompteur(valeur: string | null): number {
  const nombre = Number.parseInt(valeur ?? "", 10);
  return Number.isFinite(nombre) && nombre >= 0 ? nombre : 0;
}

/** Le n-ième téléchargement montre-t-il l'invitation ? (5e, 10e, 15e…) */
export const estMomentInvitation = (nombre: number) => nombre > 0 && nombre % TELECHARGEMENTS_ENTRE_INVITATIONS === 0;
