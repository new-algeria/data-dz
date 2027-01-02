import type { Feature, FeatureCollection, GeoJsonObject, Point } from "geojson";
import type { DepotTwiza, PrioriteDepot } from "@/lib/carte-twiza";

/**
 * « Film des signalements » de la carte /cleanup : les dépôts apparaissent dans l'ordre où ils ont été signalés.
 * Le temps du film se compte en jours depuis le premier signalement : 0 = rien, `nbJours` = tout.
 */
export const DUREE_FILM_MS = 7000;
/** Temps qu'un point met à surgir puis à se poser. */
export const DUREE_APPARITION_MS = 700;
const JOUR_MS = 86_400_000;

export interface Chronologie {
  /** Premier jour, à minuit UTC : les dates de Twiza n'ont pas d'heure. */
  debut: number;
  nbJours: number;
  /** Moment de chaque dépôt, dans l'ordre de la liste donnée. */
  moments: number[];
}

/**
 * Les dépôts d'un même jour sont répartis dans ce jour, sinon ils surgiraient par paquets.
 * Un dépôt sans date est là dès le départ. Rien à raconter sur un seul jour : `null`.
 */
export function chronologie(depots: Pick<DepotTwiza, "signale_le">[]): Chronologie | null {
  const jours = depots.map(({ signale_le }) => {
    const date = signale_le ? Date.parse(signale_le.slice(0, 10)) : NaN;
    return Number.isNaN(date) ? null : date / JOUR_MS;
  });
  const parJour = new Map<number, number>();
  let premier = Infinity;
  let dernier = -Infinity;
  for (const jour of jours) {
    if (jour === null) continue;
    parJour.set(jour, (parJour.get(jour) ?? 0) + 1);
    premier = Math.min(premier, jour);
    dernier = Math.max(dernier, jour);
  }
  if (!(dernier > premier)) return null;
  const rangs = new Map<number, number>();
  const moments = jours.map((jour) => {
    if (jour === null) return 0;
    const rang = (rangs.get(jour) ?? 0) + 1;
    rangs.set(jour, rang);
    return jour - premier + rang / ((parJour.get(jour) ?? 0) + 1);
  });
  return { debut: premier * JOUR_MS, nbJours: dernier - premier + 1, moments };
}

export interface PointFilm {
  moment: number;
  position: [number, number];
  priorite: PrioriteDepot;
}

/** Ajoute à chaque point de la carte son moment, lu par le filtre de MapLibre. */
export const avecMoments = (couche: GeoJsonObject, { moments }: Chronologie): FeatureCollection<Point> => ({
  type: "FeatureCollection",
  features: ((couche as FeatureCollection<Point>).features ?? []).map((f: Feature<Point>) => ({ ...f, properties: { ...f.properties, moment: moments[Number(f.properties?.indice)] ?? 0 } })),
});

/** Points affichés, du premier au dernier signalé. */
export const pointsDuFilm = ({ features }: FeatureCollection<Point>): PointFilm[] =>
  features
    .map(({ properties, geometry }) => ({ moment: Number(properties?.moment), position: geometry.coordinates as [number, number], priorite: properties?.priorite as PrioriteDepot }))
    .sort((a, b) => a.moment - b.moment);

/** Nombre de points déjà signalés à cet instant (liste triée). */
export function nombreAu(points: PointFilm[], instant: number): number {
  let bas = 0;
  let haut = points.length;
  while (bas < haut) {
    const milieu = (bas + haut) >> 1;
    if (points[milieu].moment <= instant) bas = milieu + 1;
    else haut = milieu;
  }
  return bas;
}

/** Jour montré à cet instant : le dernier jour reste affiché à la fin. */
export const dateAu = ({ debut, nbJours }: Chronologie, instant: number) => new Date(debut + Math.min(Math.floor(instant), nbJours - 1) * JOUR_MS);

/** Barres « signalements par jour », en un seul tracé : 1 unité par jour en largeur, le jour le plus fourni fait 1 de haut. */
export function traceParJour(points: PointFilm[], nbJours: number): string {
  const comptes = new Array<number>(nbJours).fill(0);
  for (const { moment } of points) comptes[Math.min(Math.floor(moment), nbJours - 1)]++;
  const maximum = Math.max(...comptes, 1);
  return comptes.flatMap((n, jour) => (n > 0 ? [`M${jour} 1v${(-n / maximum).toFixed(3)}h.75V1z`] : [])).join("");
}

/** Taille d'un point pendant qu'il surgit (`avancee` de 0 à 1) : il dépasse un peu sa taille, puis se pose. */
export function tailleApparition(avancee: number): number {
  if (avancee <= 0) return 0;
  if (avancee >= 1) return 1;
  const reste = avancee - 1;
  return 1 + 3.2 * reste ** 3 + 2.2 * reste ** 2;
}
