import { CLE_COMPTEUR_TELECHARGEMENTS, lireCompteur } from "./soutien";

/** Repli si le stockage est bloqué : le compteur vit le temps de la visite. */
let compteurVisite = 0;

/**
 * Compte un téléchargement demandé depuis le site et renvoie le nouveau total (dans ce navigateur).
 * Sert seulement à espacer l'invitation à soutenir : ce n'est ni une statistique ni une limite.
 */
export function compterTelechargementSite(): number {
  try {
    const nombre = lireCompteur(window.localStorage.getItem(CLE_COMPTEUR_TELECHARGEMENTS)) + 1;
    window.localStorage.setItem(CLE_COMPTEUR_TELECHARGEMENTS, String(nombre));
    return nombre;
  } catch {
    compteurVisite += 1;
    return compteurVisite;
  }
}
