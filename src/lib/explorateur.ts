import { cheminDonnee } from "@/lib/api";
import type { Ressource } from "@/lib/types";

/** Lignes par page de l'explorateur (une requête `/data` par page). */
export const LIGNES_PAR_PAGE = 100;
/** Pages visibles sans compte : la première seulement. */
export const PAGES_VISITEUR = 1;
/** Taille au-delà de laquelle l'API refuse de lire un fichier (`TAILLE_MAX_CONVERSION` de l'API). */
export const TAILLE_MAX_EXPLORATION = 60 * 1024 * 1024;
/** Paramètre d'adresse qui ouvre l'explorateur au chargement de la fiche (retour après connexion). */
export const PARAMETRE_EXPLORER = "explore";
/** Délai avant d'envoyer la recherche tapée (la route `/data` est limitée à 30 appels par minute). */
export const DELAI_RECHERCHE_MS = 450;

const FORMATS_LISIBLES = new Set(["json", "geojson", "csv"]);

export interface FichierExplorable {
  nom: string;
  principal: boolean;
  /** Fichier trop gros pour être lu par l'API : proposé au téléchargement seulement. */
  tropGros: boolean;
}

/** Fichiers lisibles par `/data` (JSON, GeoJSON, CSV), le principal d'abord. */
export function fichiersExplorables(ressources: Ressource[] | null | undefined): FichierExplorable[] {
  return (ressources ?? [])
    .filter((ressource) => ressource.fichiers.some((fichier) => FORMATS_LISIBLES.has(fichier.format.toLowerCase())))
    .map((ressource) => {
      const lisibles = ressource.fichiers.filter((fichier) => FORMATS_LISIBLES.has(fichier.format.toLowerCase()));
      const tailles = lisibles.map((fichier) => fichier.taille_octets ?? 0);
      return { nom: ressource.nom, principal: ressource.principal, tropGros: Math.min(...tailles) > TAILLE_MAX_EXPLORATION };
    })
    .sort((a, b) => Number(b.principal) - Number(a.principal));
}

export type Ordre = "asc" | "desc";
export interface Tri {
  colonne: string;
  ordre: Ordre;
}

/** Clic sur l'en-tête d'une colonne : croissant, puis décroissant, puis plus de tri. */
export function triSuivant(actuel: Tri | null, colonne: string): Tri | null {
  if (!actuel || actuel.colonne !== colonne) return { colonne, ordre: "asc" };
  return actuel.ordre === "asc" ? { colonne, ordre: "desc" } : null;
}

export interface RequeteLignes {
  fichier: string;
  page: number;
  recherche?: string;
  tri?: Tri | null;
}

/** Chemin de l'API pour une page de lignes. */
export function cheminLignes(slug: string, { fichier, page, recherche, tri }: RequeteLignes, apercu = false): string {
  const params = new URLSearchParams({ file: fichier, offset: String(Math.max(0, page - 1) * LIGNES_PAR_PAGE), limit: String(LIGNES_PAR_PAGE) });
  const terme = recherche?.trim();
  if (terme) params.set("q", terme.slice(0, 100));
  if (tri) {
    params.set("sort", tri.colonne);
    params.set("order", tri.ordre);
  }
  return `${cheminDonnee(slug, apercu)}/data?${params.toString()}`;
}

export const nombrePages = (total: number) => Math.max(1, Math.ceil(total / LIGNES_PAR_PAGE));

/** Première et dernière ligne affichées (« 101–200 »), 0–0 sans résultat. */
export function bornesPage(page: number, total: number): { debut: number; fin: number } {
  if (total <= 0) return { debut: 0, fin: 0 };
  const debut = (page - 1) * LIGNES_PAR_PAGE + 1;
  return { debut, fin: Math.min(total, page * LIGNES_PAR_PAGE) };
}

/** Un visiteur ne voit que les premières pages ; au-delà, il est invité à se connecter. */
export const pageReservee = (page: number, connecte: boolean) => !connecte && page > PAGES_VISITEUR;

/** Colonnes affichées : celles de l'API, sans la géométrie brute (jamais lisible dans un tableau). */
export function colonnesAffichees(colonnes: string[]): string[] {
  return colonnes.filter((colonne) => colonne !== "geometry" && colonne !== "geometrie");
}

/** Clé de texte d'erreur selon la réponse de l'API. */
export function cleErreurExplorateur(statut: number | undefined): string {
  if (statut === 413) return "explorateur.erreurs.tropGros";
  if (statut === 429) return "explorateur.erreurs.tropDeRequetes";
  if (statut === 422) return "explorateur.erreurs.illisible";
  if (statut === 403) return "explorateur.erreurs.restreinte";
  return "explorateur.erreurs.generique";
}

/** Adresse de la fiche qui rouvre l'explorateur (retour après connexion). */
export function lienRetourExplorateur(chemin: string, recherche: string): string {
  const params = new URLSearchParams(recherche);
  params.set(PARAMETRE_EXPLORER, "1");
  return `${chemin}?${params.toString()}`;
}
