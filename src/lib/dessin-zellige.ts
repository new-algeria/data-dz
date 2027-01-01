import type { Niveau } from "./ornements";

/**
 * Dessin de l'ornement zellige (formes SVG), original, aux mêmes couleurs que la frise de la balade. Repère : photo de
 * rayon 70 centrée en (100, 100), ornement jusqu'au bord de VUE_ZELLIGE. Fonctions pures, testées.
 */
export const COULEURS_ZELLIGE = { joint: "#F6F1E4", bleu: "#1D5BA6", noir: "#1C1A19", ocre: "#C98E35", vert: "#1E7A4E" };
const C = COULEURS_ZELLIGE;

export const RAYON_PHOTO = 70;
export const VUE_ZELLIGE = { debut: -12, taille: 224 };
/** Taille de l'ornement par rapport à celle de la photo. */
export const RAPPORT_ORNEMENT = VUE_ZELLIGE.taille / (2 * RAYON_PHOTO);

/** Polygone, anneau centré, rond plein, tracé (trait, ou `rempli`) ou ligne brisée. */
export type Forme = { couleur: string } & (
  | { points: string }
  | { rayon: number; epaisseur: number }
  | { point: [number, number]; rayon: number }
  | { chemin: string; epaisseur: number }
  | { chemin: string; rempli: true }
  | { ligne: string; epaisseur: number }
);

export const TOUR = 2 * Math.PI;
export const point = (r: number, a: number) => `${(100 + r * Math.sin(a)).toFixed(2)},${(100 - r * Math.cos(a)).toFixed(2)}`;
const polygone = (sommets: [number, number][], couleur: string): Forme => ({ points: sommets.map(([r, a]) => point(r, a)).join(" "), couleur });

/** Étoile à 8 branches posée à l'angle `a`, à la distance `r` du centre. */
function etoile(r: number, a: number, rayon: number, couleur: string): Forme {
  const x = 100 + r * Math.sin(a);
  const y = 100 - r * Math.cos(a);
  const points = Array.from({ length: 16 }, (_, i) => {
    const q = i % 2 ? rayon * 0.68 : rayon;
    const t = (i * Math.PI) / 8 + a;
    return `${(x + q * Math.sin(t)).toFixed(2)},${(y - q * Math.cos(t)).toFixed(2)}`;
  });
  return { points: points.join(" "), couleur };
}

const carreau = (a: number, couleur: string, echelle: number) => [etoile(84, a, 19 * echelle, C.joint), etoile(84, a, 15.5 * echelle, couleur), etoile(84, a, 6 * echelle, C.joint)];

/** Frise : losanges bleus et verts, pointes ocre dehors et noires dedans ; `n` losanges à partir du rang `debut`. */
function frise(debut: number, n: number, parTour: number, simple: boolean): Forme[] {
  const pas = TOUR / parTour;
  return Array.from({ length: n }, (_, k) => k).flatMap((k) => {
    const a = (debut + k) * pas;
    const m = a + pas / 2;
    const losange = (demi: number, large: number, couleur: string) =>
      polygone([[84.5 - demi, a], [84.5, a + pas * large], [84.5 + demi, a], [84.5, a - pas * large]], couleur);
    return [
      losange(13, 0.46, (debut + k) % 2 ? C.vert : C.bleu),
      ...(simple ? [] : [losange(6, 0.2, C.joint), losange(3.2, 0.11, C.ocre)]),
      ...(k < n - 1 || n === parTour
        ? [
            polygone([[98, m - pas * 0.4], [98.5, m], [98, m + pas * 0.4], [87.5, m]], C.ocre),
            polygone([[71.3, m - pas * 0.38], [71, m], [71.3, m + pas * 0.38], [81.5, m]], C.noir),
          ]
        : []),
    ];
  });
}

/** Formes d'un niveau, dans l'ordre où les dessiner. `simple` : version lisible en tout petit (moins de 60 px). */
export function dessinZellige(niveau: Niveau, simple = false): Forme[] {
  if (niveau <= 2) {
    const trait = simple ? 6 : 4;
    const echelle = simple ? 1.35 : 1;
    return [
      { rayon: 84, epaisseur: trait + 6, couleur: C.joint },
      { rayon: 84, epaisseur: trait, couleur: niveau === 1 ? C.vert : C.ocre },
      ...(niveau === 1 ? carreau(0, C.vert, echelle * 1.1) : [0, 1, 2, 3].flatMap((i) => carreau((i * TOUR) / 4, i % 2 ? C.vert : C.bleu, echelle))),
    ];
  }
  const parTour = simple ? 12 : 24;
  if (niveau === 3) {
    // Moitié basse : d'un côté à l'autre en passant par le bas, avec un demi-losange de marge.
    const demi = TOUR / parTour / 2;
    return [
      { rayon: 84, epaisseur: 10, couleur: C.joint },
      { rayon: 84, epaisseur: simple ? 6 : 4, couleur: C.ocre },
      { chemin: `M${point(84.5, TOUR / 4 - demi)} A84.5,84.5 0 1 1 ${point(84.5, (3 * TOUR) / 4 + demi)}`, epaisseur: 31, couleur: C.joint },
      ...frise(parTour / 4, parTour / 2 + 1, parTour, simple),
    ];
  }
  const rayon = simple ? 30 : 24;
  return [
    { rayon: 84.5, epaisseur: 31, couleur: C.joint },
    ...frise(0, parTour, parTour, simple),
    ...(simple ? [] : Array.from({ length: 8 }, (_, i) => ((i + 0.5) * TOUR) / 8).flatMap((a) => [etoile(101, a, 6.5, C.joint), etoile(101, a, 4.6, C.ocre)])),
    etoile(88, 0, rayon + 4, C.joint),
    etoile(88, 0, rayon, C.ocre),
    etoile(88, 0, rayon * 0.66, C.noir),
    etoile(88, 0, rayon * 0.36, C.joint),
  ];
}
