import { LIENS_DONNEES, type LienDonnees } from "./liens-donnees";
import type { ResumeDonnee } from "./types";
import { titreSansPays } from "./wilayas";

/**
 * La constellation : chaque donnée est une étoile, placée dans une sphère. Fonctions pures (placement, projection,
 * choix d'une étoile), dessinées par `CielDonnees`.
 */

export type Point3 = { x: number; y: number; z: number };

export const FAMILLES_SOURCE = ["geoalgeria", "openstreetmap", "ciel", "autres"] as const;
export type FamilleSource = (typeof FAMILLES_SOURCE)[number];

/** Couleurs sur fond de nuit (jamais seules : la famille est aussi écrite dans le panneau et la légende). */
export const COULEURS_FAMILLES: Record<FamilleSource, string> = {
  geoalgeria: "#34d399",
  openstreetmap: "#60a5fa",
  ciel: "#c4b5fd",
  autres: "#fbbf24",
};

/** Sources mesurées par satellite ou calculées par un modèle sur une grille. */
const SOURCES_CIEL = new Set([
  "climate-trace",
  "copernicus-cams-eac4",
  "copernicus-dem",
  "copernicus-era5-land",
  "copernicus-sentinel-2",
  "esa-worldcover",
  "ghsl-jrc",
  "global-forest-change",
  "global-solar-atlas",
  "global-wind-atlas",
  "google-open-buildings",
  "malaria-atlas-project",
  "nasa-black-marble",
  "nasa-firms",
  "nasa-grace",
  "nasa-modis",
  "nasa-nex-gddp",
  "nasa-power",
  "noaa-oisst",
  "soilgrids",
  "worldpop",
]);

export function familleSource(slug: string | null | undefined): FamilleSource {
  if (slug === "geoalgeria" || slug === "openstreetmap") return slug;
  return slug && SOURCES_CIEL.has(slug) ? "ciel" : "autres";
}

export interface Etoile extends Point3 {
  slug: string;
  source: string;
  famille: FamilleSource;
  /** Rayon à l'écran, en pixels, à distance moyenne : plus la donnée est téléchargée, plus l'étoile est grosse. */
  rayon: number;
}

export interface Constellation {
  etoiles: Etoile[];
  /** Une donnée a servi à en calculer une autre (indices dans `etoiles`). */
  calculs: { de: number; vers: number; type: LienDonnees["type"] }[];
  /** Traits fins entre données d'une même source (arbre le plus court, comme une constellation). */
  memeSource: { de: number; vers: number }[];
}

const RAYON_MIN = 2.6;
const RAYON_MAX = 10;

const LONGUEUR_NOM = 30;

/** Nom court d'une étoile : sans le pays, sauf s'il est au milieu du titre (« Équipe d'Algérie de football »). */
export function nomEtoile(titre: string): string {
  const debut = titre.split(/\s*[:(–—]\s*/)[0].trim();
  const nom = /\s\S*(?:alg[ée]ri(?:e|a)|الجزائر|الجزائري|الجزائرية)\s+\S/iu.test(debut) ? debut : titreSansPays(titre);
  return nom.length > LONGUEUR_NOM ? `${nom.slice(0, LONGUEUR_NOM - 1).trimEnd()}…` : nom;
}

/** Tirage reproductible (mulberry32) : la même carte du ciel à chaque visite. */
function hasard(graine: number) {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const distance = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Relie des points par l'arbre le plus court (Prim) : n points, n − 1 traits. */
export function arbreLePlusCourt(points: Point3[]): [number, number][] {
  if (points.length < 2) return [];
  const reste = new Set(points.keys());
  reste.delete(0);
  const proche = points.map((p) => ({ de: 0, d: distance(p, points[0]) }));
  const traits: [number, number][] = [];
  while (reste.size > 0) {
    let choix = -1;
    for (const i of reste) if (choix < 0 || proche[i].d < proche[choix].d) choix = i;
    reste.delete(choix);
    traits.push([proche[choix].de, choix]);
    for (const i of reste) {
      const d = distance(points[i], points[choix]);
      if (d < proche[i].d) proche[i] = { de: choix, d };
    }
  }
  return traits;
}

/**
 * Place les données dans une sphère de rayon 1 : elles se repoussent, celles d'une même source se rapprochent, et la
 * plus utilisée par les autres reste au centre.
 */
export function construireConstellation(catalogue: Pick<ResumeDonnee, "slug" | "sources" | "nb_telechargements">[], liens = LIENS_DONNEES): Constellation {
  const donnees = [...catalogue].sort((a, b) => a.slug.localeCompare(b.slug));
  const n = donnees.length;
  const indice = new Map(donnees.map((donnee, i) => [donnee.slug, i]));
  const calculs = liens.flatMap(({ source, cible, type }) => {
    const de = indice.get(source);
    const vers = indice.get(cible);
    return de === undefined || vers === undefined ? [] : [{ de, vers, type }];
  });

  const usages = new Array<number>(n).fill(0);
  for (const lien of calculs) usages[lien.de]++;
  const centre = usages.indexOf(Math.max(0, ...usages));
  const aUnCentre = n > 0 && usages[centre] > 0;

  const parSource = new Map<string, number[]>();
  donnees.forEach((donnee, i) => {
    const source = donnee.sources?.slug ?? "";
    parSource.set(source, [...(parSource.get(source) ?? []), i]);
  });

  // Départ : chaque source dans une direction de la sphère (spirale de Fibonacci), ses données autour.
  const tirer = hasard(1962);
  const p: Point3[] = new Array(n);
  [...parSource.values()].forEach((membres, k, toutes) => {
    const y = 1 - (2 * (k + 0.5)) / toutes.length;
    const angle = k * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - y * y);
    for (const i of membres) {
      p[i] = { x: r * Math.cos(angle) + (tirer() - 0.5) * 0.5, y: y + (tirer() - 0.5) * 0.5, z: r * Math.sin(angle) + (tirer() - 0.5) * 0.5 };
    }
  });
  if (aUnCentre) p[centre] = { x: 0, y: 0, z: 0 };

  const TOURS = 180;
  for (let tour = 0; tour < TOURS; tour++) {
    const pas = 0.05 * (1 - tour / TOURS) + 0.004;
    const f: Point3[] = p.map(() => ({ x: 0, y: 0, z: 0 }));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = p[i].x - p[j].x;
        const dy = p[i].y - p[j].y;
        const dz = p[i].z - p[j].z;
        const d2 = dx * dx + dy * dy + dz * dz + 0.002;
        const force = 0.045 / d2;
        f[i].x += dx * force; f[i].y += dy * force; f[i].z += dz * force;
        f[j].x -= dx * force; f[j].y -= dy * force; f[j].z -= dz * force;
      }
    }
    for (const membres of parSource.values()) {
      if (membres.length < 2) continue;
      const m = { x: 0, y: 0, z: 0 };
      for (const i of membres) { m.x += p[i].x / membres.length; m.y += p[i].y / membres.length; m.z += p[i].z / membres.length; }
      for (const i of membres) { f[i].x += (m.x - p[i].x) * 5; f[i].y += (m.y - p[i].y) * 5; f[i].z += (m.z - p[i].z) * 5; }
    }
    for (let i = 0; i < n; i++) {
      if (aUnCentre && i === centre) continue;
      const taille = Math.hypot(f[i].x, f[i].y, f[i].z) || 1;
      const avance = Math.min(pas, taille * 0.01) / taille;
      p[i].x += f[i].x * avance;
      p[i].y += f[i].y * avance;
      p[i].z += f[i].z * avance;
      const rayon = Math.hypot(p[i].x, p[i].y, p[i].z);
      if (rayon > 1) { p[i].x /= rayon; p[i].y /= rayon; p[i].z /= rayon; }
    }
  }

  const maximum = Math.max(1, ...donnees.map((donnee) => donnee.nb_telechargements ?? 0));
  const etoiles = donnees.map<Etoile>((donnee, i) => ({
    ...p[i],
    slug: donnee.slug,
    source: donnee.sources?.slug ?? "",
    famille: familleSource(donnee.sources?.slug),
    rayon: RAYON_MIN + (RAYON_MAX - RAYON_MIN) * Math.sqrt((donnee.nb_telechargements ?? 0) / maximum),
  }));
  const memeSource = [...parSource.entries()].flatMap(([source, membres]) =>
    source ? arbreLePlusCourt(membres.map((i) => p[i])).map(([a, b]) => ({ de: membres[a], vers: membres[b] })) : []
  );
  return { etoiles, calculs, memeSource };
}

/** Étoiles reliées par un calcul à `i`, dans les deux sens, elle comprise. */
export function voisines(constellation: Constellation, i: number): Set<number> {
  const resultat = new Set([i]);
  for (const { de, vers } of constellation.calculs) {
    if (de === i) resultat.add(vers);
    if (vers === i) resultat.add(de);
  }
  return resultat;
}

export interface Vue {
  /** Rotation autour de l'axe vertical, puis inclinaison (radians). */
  lacet: number;
  tangage: number;
  /** Centre de la sphère et rayon à l'écran (pixels). */
  cx: number;
  cy: number;
  rayon: number;
}

/** Point à l'écran ; `echelle` : 1 au centre, plus grand devant, plus petit derrière. */
export interface PointEcran {
  x: number;
  y: number;
  echelle: number;
  /** De −1 (au fond) à 1 (devant). */
  profondeur: number;
}

const FOYER = 3.2;

export function projeter({ x, y, z }: Point3, vue: Vue): PointEcran {
  const cl = Math.cos(vue.lacet);
  const sl = Math.sin(vue.lacet);
  const x1 = x * cl + z * sl;
  const z1 = z * cl - x * sl;
  const ct = Math.cos(vue.tangage);
  const st = Math.sin(vue.tangage);
  const y1 = y * ct - z1 * st;
  const z2 = z1 * ct + y * st;
  const echelle = FOYER / (FOYER - z2);
  return { x: vue.cx + x1 * vue.rayon * echelle, y: vue.cy - y1 * vue.rayon * echelle, echelle, profondeur: z2 };
}

/** Inclinaison maximale : la sphère ne se retourne jamais tête en bas. */
export const TANGAGE_MAX = 1.2;

/** Rotation qui amène un point face au visiteur. */
export function rotationVers({ x, y, z }: Point3): { lacet: number; tangage: number } {
  const tangage = Math.atan2(y, Math.hypot(x, z));
  return { lacet: Math.atan2(-x, z), tangage: Math.max(-TANGAGE_MAX, Math.min(TANGAGE_MAX, tangage)) };
}

/** Écart d'angle le plus court, entre −π et π. */
export const ecartAngle = (de: number, vers: number) => {
  const tour = 2 * Math.PI;
  return ((((vers - de + Math.PI) % tour) + tour) % tour) - Math.PI;
};

/** Étoile sous le pointeur : la plus proche dans la zone de toucher, à distance égale celle de devant. */
export function etoileSous(points: PointEcran[], rayons: number[], x: number, y: number, marge: number): number | null {
  let choix: number | null = null;
  let meilleur = Infinity;
  points.forEach((point, i) => {
    const d = Math.hypot(point.x - x, point.y - y);
    if (d > rayons[i] * point.echelle + marge) return;
    const note = d - point.profondeur * 6;
    if (note < meilleur) {
      meilleur = note;
      choix = i;
    }
  });
  return choix;
}
