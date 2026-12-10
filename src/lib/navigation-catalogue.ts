/**
 * Navigation dans le catalogue de l'accueil : rangées par thématique quand rien n'est filtré, compteur de position
 * dans la grille et retour au même endroit après l'ouverture d'une fiche.
 */

/** Nombre de cartes par rangée de thématique. */
export const CARTES_PAR_RANGEE = 8;
/** Rangées de thématiques affichées avant « Afficher les autres thèmes ». */
export const RANGEES_VISIBLES = 6;
/** Paramètre d'adresse qui force la grille complète sans filtre (`?view=all`). */
export const PARAMETRE_VUE = "view";
export const VUE_GRILLE = "all";

interface DonneeRangee {
  slug: string;
  categorie_slug: string | null;
  nb_telechargements?: number | null;
  nb_vues?: number | null;
}

interface CategorieRangee {
  slug: string;
  ordre: number;
}

export interface Rangee<D> {
  /** Slug de la catégorie. */
  categorie: string;
  /** Nombre total de données de la catégorie (pour « Voir les N »). */
  total: number;
  donnees: D[];
}

/** Grille quand une recherche, un filtre, un tri choisi ou `?view=all` est actif ; sinon rangées par thématique. */
export function modeCatalogue(options: { filtresActifs: boolean; triChoisi: boolean; vue: string | null }): "rangees" | "grille" {
  return options.filtresActifs || options.triChoisi || options.vue === VUE_GRILLE ? "grille" : "rangees";
}

/** Les plus téléchargées d'abord, puis les plus vues ; l'ordre d'arrivée départage. */
export function plusTelechargees<D extends DonneeRangee>(donnees: D[], nombre = CARTES_PAR_RANGEE): D[] {
  return donnees
    .map((donnee, indice) => ({ donnee, indice }))
    .sort(
      (a, b) =>
        (b.donnee.nb_telechargements ?? 0) - (a.donnee.nb_telechargements ?? 0) ||
        (b.donnee.nb_vues ?? 0) - (a.donnee.nb_vues ?? 0) ||
        a.indice - b.indice
    )
    .slice(0, nombre)
    .map(({ donnee }) => donnee);
}

/**
 * Une rangée par catégorie qui a des données : les catégories les plus fournies d'abord (à égalité, l'ordre de la
 * table), chacune avec ses données les plus téléchargées. Les données sans catégorie connue ne forment pas de rangée.
 */
export function rangeesParCategorie<D extends DonneeRangee>(
  donnees: D[],
  categories: CategorieRangee[],
  nombre = CARTES_PAR_RANGEE
): Rangee<D>[] {
  const ordre = new Map(categories.map((categorie) => [categorie.slug, categorie.ordre]));
  const groupes = new Map<string, D[]>();
  for (const donnee of donnees) {
    if (!donnee.categorie_slug || !ordre.has(donnee.categorie_slug)) continue;
    const groupe = groupes.get(donnee.categorie_slug) ?? [];
    groupe.push(donnee);
    groupes.set(donnee.categorie_slug, groupe);
  }
  return [...groupes.entries()]
    .sort(([a, da], [b, db]) => db.length - da.length || (ordre.get(a) ?? 0) - (ordre.get(b) ?? 0) || a.localeCompare(b))
    .map(([categorie, groupe]) => ({ categorie, total: groupe.length, donnees: plusTelechargees(groupe, nombre) }));
}

/** Part parcourue (0 à 1) : cartes déjà passées sous le bas de l'écran sur le total. */
export function progression(vues: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, vues / total));
}

/** Nombre de cartes dont le haut est déjà monté au-dessus du bas de l'écran (`hauts` : positions dans la fenêtre). */
export function cartesVues(hauts: number[], hauteurEcran: number): number {
  return hauts.filter((haut) => haut < hauteurEcran).length;
}

const CLE_MEMOIRE = "data-dz:catalogue:position:v1";
/** Au-delà, la position notée est oubliée (on ne revient pas au milieu du catalogue le lendemain). */
const DUREE_MEMOIRE_MS = 30 * 60 * 1000;

export interface PositionCatalogue {
  /** Partie `?…` de l'adresse de l'accueil au moment du départ : filtres et tri. */
  recherche: string;
  nbVisibles: number;
  defilement: number;
  date: number;
}

/** Note la position avant d'ouvrir une fiche (sessionStorage, jamais envoyée au serveur). */
export function noterPosition(position: Omit<PositionCatalogue, "date">, stockage: Pick<Storage, "setItem"> | null = stockageSession(), maintenant = Date.now()) {
  try {
    stockage?.setItem(CLE_MEMOIRE, JSON.stringify({ ...position, date: maintenant }));
  } catch {
    // Stockage bloqué : le retour se fera simplement en haut de la page.
  }
}

/** Position notée pour cette adresse, si elle est récente et lisible. */
export function positionNotee(recherche: string, stockage: Pick<Storage, "getItem"> | null = stockageSession(), maintenant = Date.now()): PositionCatalogue | null {
  try {
    const brut = stockage?.getItem(CLE_MEMOIRE);
    if (!brut) return null;
    const position = JSON.parse(brut) as Partial<PositionCatalogue>;
    if (
      position.recherche !== recherche ||
      typeof position.nbVisibles !== "number" ||
      typeof position.defilement !== "number" ||
      typeof position.date !== "number" ||
      maintenant - position.date > DUREE_MEMOIRE_MS ||
      position.date > maintenant
    ) {
      return null;
    }
    return { recherche, nbVisibles: Math.max(0, Math.round(position.nbVisibles)), defilement: Math.max(0, position.defilement), date: position.date };
  } catch {
    return null;
  }
}

function stockageSession(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Défilement automatique d'une rangée au centre de l'écran : une carte toutes les `INTERVALLE_DEFILEMENT_MS`. */
export const INTERVALLE_DEFILEMENT_MS = 4000;
/** Après un geste du visiteur (survol, toucher, molette, clavier), la rangée reste immobile au moins ce temps-là. */
export const PAUSE_APRES_GESTE_MS = 10_000;

/**
 * Position suivante (distance au début, toujours positive, même en arabe) : une carte plus loin, ou retour au
 * début si la fin de la rangée est atteinte. `null` si la rangée tient entièrement à l'écran.
 */
export function positionSuivante(position: number, largeurVisible: number, largeurTotale: number, pas: number): number | null {
  const maximum = largeurTotale - largeurVisible;
  if (maximum <= 1 || pas <= 0) return null;
  if (position >= maximum - 2) return 0;
  return Math.min(maximum, position + pas);
}
