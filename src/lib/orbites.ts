/**
 * Position des satellites à un instant donné (modèle SGP4, bibliothèque satellite.js) et passages près d'un lieu.
 * Fonctions pures, testées. À n'importer que depuis le globe des satellites : le modèle pèse quelques dizaines de Ko.
 */
import { degreesLat, degreesLong, ecfToLookAngles, eciToEcf, eciToGeodetic, gstime, jday, propagate, sunPos, twoline2satrec, type SatRec } from "satellite.js";
import type { Orbite } from "./satellites";

export const RAYON_TERRE_KM = 6371;
const RAD = Math.PI / 180;

/** Orbite géostationnaire : distance au centre de la Terre (km), durée d'un tour (ms). */
const RAYON_FIXE_KM = 42_164;
const TOUR_FIXE_MS = 86_164_091;

export interface Suivi {
  norad: number;
  /** `null` pour un satellite géostationnaire, toujours au-dessus de `longitude`. */
  modele: SatRec | null;
  longitude: number;
  /** Durée d'un tour, en millisecondes. */
  periode: number;
  /** Fait un tour en un jour : toujours au même endroit du ciel. */
  fixe: boolean;
}

export type Vecteur = { x: number; y: number; z: number };
/** Longitude puis latitude, en degrés. */
export type Lieu = readonly [number, number];

/** Prépare un satellite ; `null` si son orbite est illisible. */
export function preparerSuivi({ norad, tle, longitude_fixe }: Orbite): Suivi | null {
  if (longitude_fixe !== null) return { norad, modele: null, longitude: longitude_fixe, periode: TOUR_FIXE_MS, fixe: true };
  if (!tle) return null;
  const tours = Number(tle[1].slice(52, 63));
  if (!(tours > 0)) return null;
  const modele = twoline2satrec(...tle);
  return modele.error || !Number.isFinite(modele.jdsatepoch) ? null : { norad, modele, longitude: 0, periode: 86_400_000 / tours, fixe: false };
}

/** Position en km dans un repère qui ne tourne pas avec la Terre (axe z = pôle nord) ; `null` si le modèle ne répond plus. */
export function positionEspace({ modele, longitude }: Suivi, date: Date): Vecteur | null {
  if (!modele) {
    const angle = longitude * RAD + gstime(date);
    return { x: RAYON_FIXE_KM * Math.cos(angle), y: RAYON_FIXE_KM * Math.sin(angle), z: 0 };
  }
  const etat = propagate(modele, date);
  return etat && etat.position && Number.isFinite(etat.position.x) ? etat.position : null;
}

/** Angle de la Terre à cet instant, en radians. */
export const angleTerre = (date: Date) => gstime(date);

export interface Situation {
  lieu: Lieu;
  altitude: number;
  /** km/h, autour de la Terre. */
  vitesse: number;
}

export function situation(suivi: Suivi, date: Date): Situation | null {
  if (!suivi.modele) return { lieu: [suivi.longitude, 0], altitude: RAYON_FIXE_KM - 6378, vitesse: (2 * Math.PI * RAYON_FIXE_KM) / (TOUR_FIXE_MS / 3600_000) };
  const etat = propagate(suivi.modele, date);
  if (!etat || !etat.position || !etat.velocity || !Number.isFinite(etat.position.x)) return null;
  const { longitude, latitude, height } = eciToGeodetic(etat.position, gstime(date));
  const { x, y, z } = etat.velocity;
  return { lieu: [degreesLong(longitude), degreesLat(latitude)], altitude: height, vitesse: Math.hypot(x, y, z) * 3600 };
}

export function distanceKm([aLon, aLat]: Lieu, [bLon, bLat]: Lieu): number {
  const h = Math.sin(((bLat - aLat) * RAD) / 2) ** 2 + Math.cos(aLat * RAD) * Math.cos(bLat * RAD) * Math.sin(((bLon - aLon) * RAD) / 2) ** 2;
  return 2 * RAYON_TERRE_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Direction du Soleil, dans le même repère que `positionEspace`. */
export function directionSoleil(date: Date): Vecteur {
  const [x, y, z] = sunPos(jday(date)).rsun;
  const norme = Math.hypot(x, y, z);
  return { x: x / norme, y: y / norme, z: z / norme };
}

/** Vrai si le Soleil est au-dessus de l'horizon à cet endroit. */
export function faitJour([lon, lat]: Lieu, date: Date): boolean {
  const soleil = directionSoleil(date);
  const angle = lon * RAD + gstime(date);
  return soleil.x * Math.cos(lat * RAD) * Math.cos(angle) + soleil.y * Math.cos(lat * RAD) * Math.sin(angle) + soleil.z * Math.sin(lat * RAD) > 0;
}

/** Hauteur dans le ciel (degrés au-dessus de l'horizon) d'un satellite vu d'un lieu. */
export function hauteurCiel(suivi: Suivi, [lon, lat]: Lieu, date: Date): number | null {
  const position = positionEspace(suivi, date);
  if (!position) return null;
  return ecfToLookAngles({ longitude: lon * RAD, latitude: lat * RAD, height: 0 }, eciToEcf(position, gstime(date))).elevation / RAD;
}

/** « Près » d'un lieu : le satellite passe à moins de cette distance, mesurée au sol. */
export const RAYON_PASSAGE_KM = 500;

export interface Passage {
  norad: number;
  /** Instant où il est au plus près. */
  date: Date;
  distance: number;
  hauteur: number;
  jour: boolean;
}

const PAS_MS = 60_000;

/** Prochains passages près d'un lieu, du plus proche dans le temps au plus lointain. Les satellites fixes n'en ont pas. */
export function prochainsPassages(suivis: Suivi[], lieu: Lieu, depuis: Date, { heures = 48, rayon = RAYON_PASSAGE_KM, nombre = 6 } = {}): Passage[] {
  const passages: Passage[] = [];
  for (const suivi of suivis) {
    if (suivi.fixe) continue;
    const distance = (instant: number) => {
      const ici = situation(suivi, new Date(instant));
      return ici ? distanceKm(ici.lieu, lieu) : Infinity;
    };
    const debut = depuis.getTime();
    const fin = debut + heures * 3600_000;
    let avant = distance(debut - PAS_MS);
    let ici = distance(debut);
    for (let instant = debut; instant < fin; instant += PAS_MS) {
      const apres = distance(instant + PAS_MS);
      // Un satellite bas parcourt environ 400 km au sol en une minute : la marge évite de manquer le point le plus proche.
      if (ici <= avant && ici < apres && ici < rayon + 450) {
        let gauche = instant - PAS_MS;
        let droite = instant + PAS_MS;
        while (droite - gauche > 500) {
          const tiers = (droite - gauche) / 3;
          if (distance(gauche + tiers) < distance(droite - tiers)) droite -= tiers;
          else gauche += tiers;
        }
        const date = new Date((gauche + droite) / 2);
        const auPlusPres = distance(date.getTime());
        if (auPlusPres <= rayon && date >= depuis) passages.push({ norad: suivi.norad, date, distance: auPlusPres, hauteur: hauteurCiel(suivi, lieu, date) ?? 0, jour: faitJour(lieu, date) });
      }
      avant = ici;
      ici = apres;
    }
  }
  return passages.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, nombre);
}

/** « 2 h 14 », « 6 min », « 48 s » : ce qui reste avant un instant, en deux unités au plus. */
export function resteAvant(ms: number): { jours: number; heures: number; minutes: number; secondes: number } {
  const total = Math.max(0, Math.round(ms / 1000));
  return { jours: Math.floor(total / 86400), heures: Math.floor((total % 86400) / 3600), minutes: Math.floor((total % 3600) / 60), secondes: total % 60 };
}
