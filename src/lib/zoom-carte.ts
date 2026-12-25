/**
 * Zoom et déplacement des cartes SVG « Ma wilaya » : fonctions pures, en unités du tracé (`tracerWilayas()`).
 * Une vue s'applique ainsi au tracé : `point affiché = point × echelle + (x, y)`.
 */

export interface VueCarte {
  echelle: number;
  x: number;
  y: number;
}

/** Partie visible du SVG, marges comprises quand le cadre n'a pas les proportions de la carte. */
export interface CadreVisible {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface TailleCarte {
  largeur: number;
  hauteur: number;
}

export const VUE_ENTIERE: VueCarte = { echelle: 1, x: 0, y: 0 };
export const ZOOM_MAX = 12;
export const PAS_ZOOM = 1.8;

/** Visé par le premier « + » sans wilaya choisie : le nord, où se serrent les petites wilayas (centre et largeur). */
const FOYER_NORD = { centre: [0.575, 0.12], largeur: 0.56 };

const borner = (valeur: number, min: number, max: number) => Math.min(Math.max(valeur, min), max);

/** Partie visible, en unités du tracé, d'un SVG de `largeur` × `hauteur` pixels (`preserveAspectRatio` par défaut : centré). */
export function cadreVisible(pixels: TailleCarte, carte: TailleCarte): CadreVisible {
  if (!(pixels.largeur > 0) || !(pixels.hauteur > 0)) return { x: 0, y: 0, ...carte };
  const parUnite = Math.min(pixels.largeur / carte.largeur, pixels.hauteur / carte.hauteur);
  const largeur = pixels.largeur / parUnite;
  const hauteur = pixels.hauteur / parUnite;
  return { x: (carte.largeur - largeur) / 2, y: (carte.hauteur - hauteur) / 2, largeur, hauteur };
}

/** Garde la carte dans son cadre : jamais de vide quand elle le remplit, centrée sinon ; la vue entière à l'échelle 1. */
export function bornerVue(vue: VueCarte, cadre: CadreVisible, carte: TailleCarte): VueCarte {
  const echelle = borner(vue.echelle, 1, ZOOM_MAX);
  if (echelle < 1.02) return VUE_ENTIERE;
  const axe = (position: number, debut: number, visible: number, taille: number) =>
    taille * echelle <= visible ? debut + (visible - taille * echelle) / 2 : borner(position, debut + visible - taille * echelle, debut);
  return { echelle, x: axe(vue.x, cadre.x, cadre.largeur, carte.largeur), y: axe(vue.y, cadre.y, cadre.hauteur, carte.hauteur) };
}

/** Change d'échelle en gardant sous le doigt (ou la souris) le même endroit de la carte. */
export function zoomerAutour(vue: VueCarte, facteur: number, [px, py]: [number, number], cadre: CadreVisible, carte: TailleCarte): VueCarte {
  const echelle = borner(vue.echelle * facteur, 1, ZOOM_MAX);
  const rapport = echelle / vue.echelle;
  return bornerVue({ echelle, x: px - (px - vue.x) * rapport, y: py - (py - vue.y) * rapport }, cadre, carte);
}

/** Vue centrée sur un point de la carte. */
export function centrerSur([cx, cy]: [number, number], echelle: number, cadre: CadreVisible, carte: TailleCarte): VueCarte {
  const bornee = borner(echelle, 1, ZOOM_MAX);
  return bornerVue({ echelle: bornee, x: cadre.x + cadre.largeur / 2 - cx * bornee, y: cadre.y + cadre.hauteur / 2 - cy * bornee }, cadre, carte);
}

/**
 * Bouton « + » : depuis la vue entière, va droit à la wilaya choisie (elle occupe environ un tiers du cadre, avec ses
 * voisines) ou, sans choix, au nord du pays ; ensuite, grossit autour du centre.
 */
export function zoomAvant(vue: VueCarte, wilaya: { centre: [number, number]; taille: number } | null, cadre: CadreVisible, carte: TailleCarte): VueCarte {
  if (vue.echelle > 1) return zoomerAutour(vue, PAS_ZOOM, [cadre.x + cadre.largeur / 2, cadre.y + cadre.hauteur / 2], cadre, carte);
  if (wilaya) {
    const ideale = Math.min(cadre.largeur, cadre.hauteur) / (Math.max(wilaya.taille, 1) * 3);
    return centrerSur(wilaya.centre, borner(ideale, PAS_ZOOM, 8), cadre, carte);
  }
  const echelle = Math.min(2.4, cadre.largeur / (carte.largeur * FOYER_NORD.largeur));
  return centrerSur([carte.largeur * FOYER_NORD.centre[0], carte.hauteur * FOYER_NORD.centre[1]], echelle, cadre, carte);
}

/** Le point de la carte est-il à l'écran (avec une petite marge) ? */
export function estVisible([cx, cy]: [number, number], vue: VueCarte, cadre: CadreVisible): boolean {
  const marge = Math.min(cadre.largeur, cadre.hauteur) * 0.08;
  const x = cx * vue.echelle + vue.x;
  const y = cy * vue.echelle + vue.y;
  return x >= cadre.x + marge && x <= cadre.x + cadre.largeur - marge && y >= cadre.y + marge && y <= cadre.y + cadre.hauteur - marge;
}

export interface RepereCarte {
  code: string;
  texte: string;
  centre: [number, number];
}

/** Taille moyenne d'un caractère et hauteur d'une ligne (px), pour un texte de 12 px en gras avec son contour. */
const LARGEUR_CARACTERE = 7.2;
const HAUTEUR_LIGNE = 15;

/**
 * Repères écrits sur la carte agrandie : le nom d'une wilaya s'il tient sur elle, sinon son numéro, sinon rien.
 * La wilaya choisie passe d'abord, puis les plus grandes ; un repère n'en recouvre jamais un autre.
 * `pixelsParUnite` : pixels d'écran pour une unité du tracé, zoom compris.
 */
export function placerReperes(
  wilayas: { code: string; centre: [number, number]; taille: number }[],
  pixelsParUnite: number,
  nom: (code: string) => string,
  choisie: string | null = null
): RepereCarte[] {
  const places: { x: number; y: number; demi: number }[] = [];
  const ordre = [...wilayas].sort((a, b) => Number(b.code === choisie) - Number(a.code === choisie) || b.taille - a.taille);
  const reperes: RepereCarte[] = [];
  for (const { code, centre, taille } of ordre) {
    const place = taille * pixelsParUnite;
    const [x, y] = [centre[0] * pixelsParUnite, centre[1] * pixelsParUnite];
    for (const texte of [nom(code), code]) {
      const largeur = texte.length * LARGEUR_CARACTERE;
      if (place < largeur + 6) continue;
      const demi = largeur / 2;
      if (places.some((autre) => Math.abs(autre.y - y) < HAUTEUR_LIGNE && Math.abs(autre.x - x) < autre.demi + demi + 2)) continue;
      places.push({ x, y, demi });
      reperes.push({ code, texte, centre });
      break;
    }
  }
  return reperes;
}
