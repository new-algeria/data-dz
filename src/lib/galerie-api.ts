import { analyserRecherche } from "./moteur-recherche";
import { plusTelechargees } from "./navigation-catalogue";
import { rechercherDonnees } from "./recherche-rapide";
import type { ResumeDonnee } from "./types";

/** Cartes affichées au départ dans la galerie de la page /api, puis ajoutées à chaque clic. */
export const PAS_GALERIE = 12;

/**
 * Données de la galerie : thème choisi, puis recherche (même moteur que l'en-tête) ; sans recherche, les plus
 * téléchargées d'abord. Une wilaya seule (« oran ») ne filtre rien : l'API couvre toutes les wilayas.
 */
export function filtrerGalerie(liste: ResumeDonnee[], { terme, theme, langue }: { terme: string; theme: string | null; langue: string }): ResumeDonnee[] {
  const duTheme = theme ? liste.filter((donnee) => donnee.categorie_slug === theme) : liste;
  const analyse = analyserRecherche(terme);
  if (!terme.trim() || (analyse.mots.length === 0 && analyse.wilaya)) return plusTelechargees(duTheme, duTheme.length);
  // La recherche porte sur la liste complète : son index est gardé tant que le catalogue ne change pas.
  return rechercherDonnees(liste, terme, langue, liste.length, analyse).filter((donnee) => !theme || donnee.categorie_slug === theme);
}
