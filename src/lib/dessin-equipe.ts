import { point, TOUR, type Forme } from "./dessin-zellige";
import type { RoleEquipe } from "./ornements";

/**
 * Ornements de l'équipe, dans le même repère que ceux des membres (photo de rayon 70 centrée en (100, 100)) :
 * « Le Gardien » pour la modération (remparts en gradins, tresse à deux brins, porte sous son arc) et « Le Maître
 * mosaïste » pour l'administration (soleil d'or, entrelacs noir et émeraude, étoile à 16 branches). Dessins originaux,
 * sans drapeau ni croissant : ils auraient l'air officiels. Fonctions pures, testées.
 */
const suite = (n: number) => Array.from({ length: n }, (_, i) => i);
const polaire = (sommets: [number, number][]) => sommets.map(([r, a]) => point(r, a)).join(" ");
const anneau = (rayon: number, epaisseur: number, couleur: string): Forme => ({ rayon, epaisseur, couleur });

/** Étoile à `n` branches tournée vers l'extérieur, posée à l'angle `a` et à la distance `r` du centre. */
function etoile(r: number, a: number, rayon: number, n: number, creux: number, couleur: string): Forme {
  const x = 100 + r * Math.sin(a);
  const y = 100 - r * Math.cos(a);
  const sommets = suite(2 * n).map((i) => {
    const q = i % 2 ? rayon * creux : rayon;
    const t = (i * Math.PI) / n + a;
    return `${(x + q * Math.sin(t)).toFixed(2)},${(y - q * Math.cos(t)).toFixed(2)}`;
  });
  return { points: sommets.join(" "), couleur };
}

const G = { joint: "#F6F1E4", nuit: "#0F2F4D", turquoise: "#16A3A0", clair: "#8FE0D6", argent: "#DCE6EA", ocre: "#E2A94C", bois: "#9C5A22" };

/** Créneau en trois gradins ; `marge` l'agrandit pour dessiner le joint derrière lui. */
function creneau(a: number, pas: number, hauteur: number, marge: number, couleur: string): Forme {
  const demi: [number, number][] = [[0, 0.46], [0.4, 0.46], [0.4, 0.29], [0.72, 0.29], [0.72, 0.13], [1, 0.13]];
  const cote = (sens: 1 | -1) => demi.map(([h, l]): [number, number] => [96 + hauteur * h + (h > 0 ? marge : 0), a + sens * (pas * l + marge / 105)]);
  return { points: polaire([...cote(-1), ...cote(1).reverse()]), couleur };
}

function gardien(simple: boolean): Forme[] {
  const nb = simple ? 18 : 36;
  const pas = TOUR / nb;
  const hauteur = simple ? 13 : 11;
  const ondes = simple ? 9 : 14;
  const amplitude = simple ? 6.5 : 7;
  const large = simple ? 5.4 : 4.2;
  const demi = Math.PI / ondes;

  const trait = (sens: 1 | -1, debut: number, fin: number, couleur: string, epaisseur: number): Forme => {
    const n = Math.ceil(((fin - debut) / TOUR) * ondes * 24);
    return {
      ligne: polaire(suite(n + 1).map((i): [number, number] => {
        const a = debut + ((fin - debut) * i) / n;
        return [84 + sens * amplitude * Math.sin(ondes * a), a];
      })),
      epaisseur,
      couleur,
    };
  };
  const turquoise = (debut: number, fin: number) => [
    trait(1, debut, fin, G.nuit, large + 1.8),
    trait(1, debut - 0.01, fin + 0.01, G.turquoise, large),
    ...(simple ? [] : [trait(1, debut - 0.01, fin + 0.01, G.clair, 1)]),
  ];

  // Carreau du haut et sa porte, centrés en (100, cy).
  const cy = 15;
  const echelle = simple ? 1.28 : 1.06;
  const carreau = (r: number, couleur: string): Forme[] =>
    [0, 1].map((tour) => ({
      points: suite(4).map((i) => {
        const t = ((i + tour / 2) * TOUR) / 4;
        return `${(100 + r * echelle * 1.0465 * Math.sin(t)).toFixed(2)},${(cy - r * echelle * 1.0465 * Math.cos(t)).toFixed(2)}`;
      }).join(" "),
      couleur,
    }));
  const p = echelle * 1.32;
  const yPorte = cy - 2 * echelle;
  const arc = (k: number, couleur: string): Forme => {
    const r = (8.2 * k * p).toFixed(2);
    const x = 6.1 * k * p;
    const haut = (yPorte + 5.4 * k * p).toFixed(2);
    const bas = (yPorte + 13 * k * p).toFixed(2);
    return { chemin: `M${(100 - x).toFixed(2)} ${bas} V${haut} A${r} ${r} 0 1 1 ${(100 + x).toFixed(2)} ${haut} V${bas} Z`, rempli: true, couleur };
  };

  return [
    ...suite(nb).map((k) => creneau(k * pas, pas, hauteur, 1.5, G.joint)),
    ...suite(nb).map((k) => creneau(k * pas, pas, hauteur, 0, k % 2 ? G.nuit : G.turquoise)),
    anneau(84, 31, G.joint),
    anneau(84, 27.5, G.nuit),
    ...suite(ondes * 2).map((i) => etoile(84, (i + 0.5) * demi, 2.7, 4, 0.5, i % 2 ? G.ocre : G.clair)),
    ...turquoise(0, TOUR),
    trait(-1, 0, TOUR, G.nuit, large + 1.8),
    trait(-1, 0, TOUR, G.argent, large),
    // Un croisement sur deux, le brin turquoise repasse au-dessus.
    ...suite(ondes).flatMap((i) => turquoise((2 * i + 1) * demi - demi * 0.3, (2 * i + 1) * demi + demi * 0.3)),
    ...(simple
      ? []
      : [1, 2, 3].flatMap((i) => [
          etoile(84, (i * TOUR) / 4, 17, 8, 0.7, G.joint),
          etoile(84, (i * TOUR) / 4, 14, 8, 0.7, G.turquoise),
          etoile(84, (i * TOUR) / 4, 8.5, 8, 0.7, G.nuit),
          etoile(84, (i * TOUR) / 4, 4, 8, 0.6, G.joint),
        ])),
    ...carreau(28, G.joint),
    ...carreau(25, G.nuit),
    ...carreau(22.5, G.turquoise),
    ...carreau(19.5, G.nuit),
    arc(1.12, G.joint),
    arc(0.86, G.ocre),
    arc(0.68, G.bois),
    { chemin: `M100 ${(yPorte - 4.6 * p).toFixed(2)} V${(yPorte + 8.8 * p).toFixed(2)}`, epaisseur: 1.2, couleur: G.nuit },
    ...(simple ? [] : [-2.2, 2.2].flatMap((x) => [-0.5, 2.8, 6.1].map((y): Forme => ({ point: [100 + x * p, yPorte + y * p], rayon: 0.85, couleur: G.joint })))),
  ];
}

const M = { ivoire: "#FBF3DC", noir: "#15120F", brun: "#2A231B", emeraude: "#0E7A55", ombre: "#9A6718" };
/** Couleur « or » : un dégradé, posé par `OrnementZellige`. */
export const OR = "or";
export const DEGRADE_OR: [number, string][] = [[0, "#FFE9A8"], [0.22, "#E3B04B"], [0.42, "#B57A1E"], [0.58, "#F7D985"], [0.8, "#C98E35"], [1, "#F3CF78"]];

function maitre(simple: boolean): Forme[] {
  const nbRayons = simple ? 16 : 32;
  const pasRayon = TOUR / nbRayons;
  const n = simple ? 12 : 20;
  const pas = TOUR / n;
  const zigzag = (decalage: 0 | 1, couleur: string, epaisseur: number): Forme => ({
    ligne: polaire(suite(2 * n + 1).map((i): [number, number] => [i % 2 ? 73.5 : 95.5, ((i + decalage) * pas) / 2])),
    epaisseur,
    couleur,
  });
  const losange = (a: number, demi: number, large: number, couleur: string): Forme => ({
    points: polaire([[84.5 + demi, a], [84.5, a + pas * large], [84.5 - demi, a], [84.5, a - pas * large]]),
    couleur,
  });
  const rosace = (r: number, a: number, rayon: number) => [
    etoile(r, a, rayon + 3, 16, 0.8, M.noir),
    etoile(r, a, rayon, 16, 0.78, OR),
    etoile(r, a, rayon * 0.76, 16, 0.78, M.noir),
    etoile(r, a, rayon * 0.66, 8, 0.72, M.emeraude),
    etoile(r, a, rayon * 0.42, 8, 0.6, M.ivoire),
    etoile(r, a, rayon * 0.24, 8, 0.62, OR),
  ];
  return [
    ...suite(nbRayons).flatMap((k): Forme[] => {
      const a = k * pasRayon;
      const bout = k % 2 ? 105 : 111.5;
      const large = pasRayon * (k % 2 ? 0.3 : 0.5);
      return [
        { points: polaire([[97, a - large], [bout, a], [97, a + large]]), couleur: OR },
        ...(simple ? [] : [{ points: polaire([[97, a], [bout, a], [97, a + large]]), couleur: M.ombre }]),
      ];
    }),
    anneau(84.5, 30, M.noir),
    ...suite(2 * n).map((i) => losange((i * pas) / 2, 11.5, 0.25, i % 2 ? M.emeraude : M.brun)),
    zigzag(0, M.noir, simple ? 4.6 : 3.6),
    zigzag(1, M.noir, simple ? 4.6 : 3.6),
    zigzag(0, OR, simple ? 3 : 2),
    zigzag(1, OR, simple ? 3 : 2),
    ...(simple ? [] : suite(2 * n).map((i) => (i % 2 ? losange((i * pas) / 2, 5, 0.11, M.ivoire) : etoile(84.5, (i * pas) / 2, 2.6, 4, 0.45, OR)))),
    ...[98.2, 71].flatMap((r) => [anneau(r, 3.4, M.noir), anneau(r, 2.2, OR)]),
    ...(simple ? [] : [...[1, 2, 3].flatMap((i) => rosace(84.5, (i * TOUR) / 4, 15)), ...rosace(91, -0.37, 12), ...rosace(91, 0.37, 12)]),
    ...rosace(88, 0, simple ? 31 : 27),
  ];
}

/** Formes de l'ornement d'un rôle, dans l'ordre où les dessiner. `simple` : version lisible en tout petit. */
export const dessinEquipe = (role: RoleEquipe, simple = false) => (role === "admin" ? maitre(simple) : gardien(simple));
