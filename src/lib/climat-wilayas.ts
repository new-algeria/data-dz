import climats from "./climat-wilayas.json";
import { appelerApi } from "./api";

/** « Le climat d'ici » : moyennes calculées par `scripts/climat-wilayas.mjs` à partir des données de data-dz. */
export interface ClimatWilaya {
  /** Température moyenne de l'après-midi puis de la nuit, de janvier à décembre (°C, 1991–2020). */
  jour: number[];
  nuit: number[];
  /** Pluie en une année (mm, moyenne 2001–2020). */
  pluie: number;
  /** Production d'un panneau solaire (kWh par kWc et par an). */
  soleil: number;
  sommet: { altitude: number; commune: string; commune_ar: string | null };
  /** Température de la mer en été (°C, moyenne 2016–2025), ou `null` loin de la côte. */
  mer: number | null;
}

const CLIMATS = climats as Record<string, ClimatWilaya>;

export const climatWilaya = (code: string): ClimatWilaya | null => CLIMATS[code] ?? null;

/** Mois (0 à 11) de l'après-midi le plus chaud et de la nuit la plus froide ; le premier en cas d'égalité. */
export const moisExtremes = (climat: ClimatWilaya) => ({
  chaud: climat.jour.indexOf(Math.max(...climat.jour)),
  froid: climat.nuit.indexOf(Math.min(...climat.nuit)),
});

/** Échelle commune aux 69 wilayas : les barres d'Oran et d'Adrar se comparent d'une page à l'autre. */
const TOUTES = Object.values(CLIMATS).flatMap((climat) => [...climat.jour, ...climat.nuit]);
export const ECHELLE_CLIMAT = { min: Math.min(...TOUTES), max: Math.max(...TOUTES) };

/** Place d'une température sur l'échelle, de 0 (la plus froide) à 100. */
export const placeTemperature = (degres: number) => ((degres - ECHELLE_CLIMAT.min) / (ECHELLE_CLIMAT.max - ECHELLE_CLIMAT.min)) * 100;

/** Couleur d'un mois d'après son après-midi : bleu, vert, ambre, orange, puis rouge brique. */
export function couleurTemperature(degres: number): string {
  if (degres < 15) return "#5b9bd5";
  if (degres < 21) return "#4fb39a";
  if (degres < 28) return "#e5b13a";
  if (degres < 35) return "#e2853a";
  return "#c9502f";
}

export interface RamadanWilaya {
  code_wilaya: string;
  premier_jour: string;
  dernier_jour: string;
  iftar_premier_jour: string;
  decalage_iftar_alger_minutes: number;
}

export const chargerRamadan = async () =>
  (
    await appelerApi<{ data: RamadanWilaya[] }>(
      "/v1/datasets/horaires-priere-ramadan/data?file=ramadan-wilayas&limit=100&fields=code_wilaya,premier_jour,dernier_jour,iftar_premier_jour,decalage_iftar_alger_minutes"
    )
  ).data;

/** Ramadan de la wilaya, tant qu'il n'est pas passé (après, la donnée est encore celle de l'année finie). */
export function ramadanAVenir(lignes: RamadanWilaya[] | undefined, code: string, aujourdhui = new Date()): RamadanWilaya | null {
  const ligne = lignes?.find((l) => l.code_wilaya === code);
  return ligne && ligne.dernier_jour >= aujourdhui.toISOString().slice(0, 10) ? ligne : null;
}
