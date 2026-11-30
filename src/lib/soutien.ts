/**
 * Soutien financier de data-dz (page /support) : dons sur Ko-fi, ouverts dans un nouvel onglet.
 * Le site ne reçoit ni ne voit aucune information de paiement (gérée par Ko-fi).
 */
export const URL_KOFI = "https://ko-fi.com/datadz";

/** Dernière fois que le petit rappel « soutenir » a été montré après un téléchargement (localStorage). */
export const CLE_RAPPEL_SOUTIEN = "data-dz:soutien:rappel:v1";

/** Le rappel ne revient pas plus d'une fois tous les 30 jours, et jamais au tout premier téléchargement. */
export const JOURS_ENTRE_RAPPELS = 30;

/**
 * Faut-il montrer le rappel ? `etat` = valeur stockée : `null` (jamais rien vu), « premier » (un premier
 * téléchargement a eu lieu, sans rappel), ou la date ISO du dernier rappel.
 */
export function rappelSoutienDu(etat: string | null, maintenant = new Date()): boolean {
  if (etat === null || etat === "premier") return etat === "premier";
  const derniere = new Date(etat).getTime();
  if (Number.isNaN(derniere)) return true;
  return maintenant.getTime() - derniere >= JOURS_ENTRE_RAPPELS * 86_400_000;
}

/** Valeur à stocker après un téléchargement, selon qu'on a montré le rappel ou non. */
export const etatApresTelechargement = (etat: string | null, rappelMontre: boolean, maintenant = new Date()) =>
  rappelMontre ? maintenant.toISOString() : etat ?? "premier";
