/**
 * « Les satellites algériens en direct » (`satellites-algeriens`) : globe 3D des satellites et prochain passage près d'une
 * wilaya. Ce fichier reste léger (lu par la détection du visuel) ; les calculs d'orbite sont dans `orbites.ts`.
 * Colonnes, types et statuts sont écrits par `scripts/satellites` de l'API : les deux changent ensemble.
 */
import { appelerApi } from "./api";
import type { Ligne } from "./detecterVisuel";

export const estSatellites = (colonnes: string[]) => ["norad", "statut", "altitude_km", "periode_minutes", "date_lancement"].every((nom) => colonnes.includes(nom));

export type GenreSatellite = "observation" | "telecom" | "nano";
export type EtatSatellite = "orbite" | "termine" | "inconnu";

const GENRES: Record<string, GenreSatellite> = { "Observation de la Terre": "observation", Télécommunications: "telecom", "Nanosatellite éducatif": "nano" };
const ETATS: Record<string, EtatSatellite> = { "En orbite": "orbite", "Mission terminée": "termine", "Activité non confirmée": "inconnu" };

export interface Satellite {
  norad: number;
  nom: string;
  genre: GenreSatellite;
  etat: EtatSatellite;
  lancement: string;
  finMission: string | null;
  fusee: string | null;
  base: string | null;
  resolution: number | null;
  masse: number | null;
  mission: string | null;
}

const texte = (valeur: unknown) => (typeof valeur === "string" && valeur.trim() ? valeur.trim() : null);
const nombre = (valeur: unknown) => (typeof valeur === "number" && Number.isFinite(valeur) ? valeur : null);

/** Satellites du fichier, dans la langue de la page, le plus récent d'abord. Un statut inconnu n'est jamais « en orbite ». */
export function satellitesDesLignes(lignes: Ligne[], langue: string): Satellite[] {
  const traduit = (ligne: Ligne, colonne: string) => (langue === "fr" ? null : texte(ligne[`${colonne}_${langue}`])) ?? texte(ligne[colonne]);
  return lignes
    .flatMap((ligne): Satellite[] => {
      const norad = nombre(ligne.norad);
      const nom = texte(ligne.nom);
      const lancement = texte(ligne.date_lancement);
      if (!norad || !nom || !lancement) return [];
      return [
        {
          norad,
          nom,
          genre: GENRES[String(ligne.type)] ?? "observation",
          etat: ETATS[String(ligne.statut)] ?? "inconnu",
          lancement,
          finMission: texte(ligne.fin_mission),
          fusee: traduit(ligne, "fusee"),
          base: traduit(ligne, "base_lancement"),
          resolution: nombre(ligne.resolution_m),
          masse: nombre(ligne.masse_kg),
          mission: traduit(ligne, "mission"),
        },
      ];
    })
    .sort((a, b) => b.lancement.localeCompare(a.lancement) || a.norad - b.norad);
}

/** Une couleur par satellite, lisible sur l'espace ; ceux dont la mission est finie restent gris. */
export const COULEURS_SATELLITES: Readonly<Record<number, string>> = {
  67646: "#34d399",
  67474: "#a3e635",
  43039: "#fbbf24",
  41786: "#38bdf8",
  41785: "#c084fc",
  36798: "#fb7185",
};
export const COULEUR_ETEINT = "#94a3b8";
export const couleurSatellite = (norad: number) => COULEURS_SATELLITES[norad] ?? COULEUR_ETEINT;

/** Dernière orbite connue, relue par l'API : deux lignes TLE, ou une longitude pour un satellite géostationnaire. */
export interface Orbite {
  norad: number;
  nom: string;
  tle: [string, string] | null;
  longitude_fixe: number | null;
  relevee_le: string | null;
}
export interface Orbites {
  lu_le: string;
  satellites: Orbite[];
}
export const chargerOrbites = () => appelerApi<Orbites>("/v1/satellites");
