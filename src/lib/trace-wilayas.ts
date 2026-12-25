/**
 * Tracé SVG des 69 wilayas à partir des contours GeoAlgeria (`wilaya-boundaries`), partagé par toutes les cartes
 * « Ma wilaya ». Projection plane corrigée de la latitude moyenne de l'Algérie (les distances est-ouest restent justes).
 */

export interface ContourGeoJson {
  properties: { code?: string | number; wilaya_code?: string | number } & Record<string, unknown>;
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: number[][][] | number[][][][] };
}

export interface CheminWilaya {
  code: string;
  d: string;
  /** Centre et taille de l'emprise : repère visible pour les petites wilayas (Alger, Blida…). */
  centre: [number, number];
  taille: number;
  /** Où écrire son nom : milieu de sa partie la plus large, et place libre autour (unités du tracé). */
  texte: { x: number; y: number; largeur: number; hauteur: number };
}

export const LARGEUR_CARTE = 600;
const COS_LATITUDE = Math.cos((28 * Math.PI) / 180);

type Anneau = number[][];

const codeDe = (contour: ContourGeoJson) => String(contour.properties.code ?? contour.properties.wilaya_code ?? "").padStart(2, "0");
const polygonesDe = (contour: ContourGeoJson): Anneau[][] =>
  contour.geometry.type === "Polygon" ? [contour.geometry.coordinates as Anneau[]] : (contour.geometry.coordinates as Anneau[][]);

/** Segments d'un anneau coupé par une droite (`axe` 0 : verticale en x = valeur ; 1 : horizontale en y = valeur). */
function coupes(anneau: Anneau, axe: 0 | 1, valeur: number): [number, number][] {
  const points: number[] = [];
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [a, b] = [anneau[j], anneau[i]];
    if (a[axe] > valeur !== b[axe] > valeur) points.push(a[1 - axe] + ((valeur - a[axe]) / (b[axe] - a[axe])) * (b[1 - axe] - a[1 - axe]));
  }
  points.sort((a, b) => a - b);
  return Array.from({ length: Math.floor(points.length / 2) }, (_, i) => [points[2 * i], points[2 * i + 1]]);
}

/** Meilleur endroit pour un texte horizontal dans un contour : large, et assez haut pour une ligne. */
export function placeDuTexte(anneau: Anneau): CheminWilaya["texte"] {
  const ys = anneau.map(([, y]) => y);
  const [haut, bas] = [Math.min(...ys), Math.max(...ys)];
  // Demi-hauteur d'une ligne : la largeur retenue est libre sur toute la hauteur du texte, pas seulement en son milieu.
  const demi = Math.min(4, (bas - haut) * 0.15);
  let meilleure = { x: 0, y: 0, largeur: 0, hauteur: 0 };
  let note = 0;
  for (let i = 1; i < 32; i++) {
    const y = haut + ((bas - haut) * i) / 32;
    const [dessus, dessous] = [coupes(anneau, 1, y - demi), coupes(anneau, 1, y + demi)];
    for (const coupe of coupes(anneau, 1, y)) {
      const commun = ([debut, fin]: [number, number], autres: [number, number][]) =>
        autres.map(([a, b]): [number, number] => [Math.max(debut, a), Math.min(fin, b)]).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? [0, 0];
      const [gauche, droite] = commun(commun(coupe, dessus), dessous);
      if (droite <= gauche) continue;
      const x = (gauche + droite) / 2;
      const colonne = coupes(anneau, 0, x).find(([debut, fin]) => debut <= y && y <= fin);
      if (!colonne) continue;
      // Hauteur libre de part et d'autre de la ligne : un texte collé au bord déborderait.
      const hauteur = 2 * Math.min(y - colonne[0], colonne[1] - y);
      const largeur = droite - gauche;
      if (Math.min(largeur, hauteur * 3) > note) {
        note = Math.min(largeur, hauteur * 3);
        meilleure = { x, y, largeur, hauteur };
      }
    }
  }
  return meilleure;
}

export function tracerWilayas(contours: ContourGeoJson[], largeur = LARGEUR_CARTE): { chemins: CheminWilaya[]; hauteur: number } {
  let ouest = Infinity;
  let est = -Infinity;
  let sud = Infinity;
  let nord = -Infinity;
  for (const contour of contours)
    for (const polygone of polygonesDe(contour))
      for (const [x, y] of polygone[0]) {
        ouest = Math.min(ouest, x);
        est = Math.max(est, x);
        sud = Math.min(sud, y);
        nord = Math.max(nord, y);
      }
  const echelle = largeur / ((est - ouest) * COS_LATITUDE);
  const hauteur = (nord - sud) * echelle;
  const projeter = ([x, y]: number[]) => [(x - ouest) * COS_LATITUDE * echelle, (nord - y) * echelle];
  const point = (position: number[]) => projeter(position).map((v) => v.toFixed(1)).join(",");
  const chemins = contours.map((contour) => {
    const polygones = polygonesDe(contour);
    const anneaux = polygones.map((polygone) => polygone[0].map(projeter));
    const sommets = anneaux.flat();
    const xs = sommets.map(([x]) => x);
    const ys = sommets.map(([, y]) => y);
    return {
      code: codeDe(contour),
      d: polygones.flatMap((polygone) => polygone.map((anneau) => `M${anneau.map(point).join("L")}Z`)).join(""),
      centre: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] as [number, number],
      taille: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)),
      texte: anneaux.map(placeDuTexte).reduce((a, b) => (b.largeur * b.hauteur > a.largeur * a.hauteur ? b : a)),
    };
  });
  return { chemins, hauteur };
}

/**
 * Cadre carré `[x, y, largeur, hauteur]` (unités du tracé) autour d'une petite wilaya et de ses voisines,
 * pour le médaillon agrandi : 2,2 fois sa taille, au moins 56 unités, sans sortir de la carte.
 */
export function cadreZoom(chemin: Pick<CheminWilaya, "centre" | "taille">, largeur: number, hauteur: number): [number, number, number, number] {
  const cote = Math.min(Math.max(chemin.taille * 2.2, 56), largeur, hauteur);
  const borner = (valeur: number, max: number) => Math.min(Math.max(valeur, 0), max - cote);
  return [borner(chemin.centre[0] - cote / 2, largeur), borner(chemin.centre[1] - cote / 2, hauteur), cote, cote].map((v) => Math.round(v * 10) / 10) as [
    number,
    number,
    number,
    number,
  ];
}
