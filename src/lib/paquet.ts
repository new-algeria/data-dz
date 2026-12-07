import type { Ressource } from "./types";

/**
 * Paquet complet d'une donnée (`format=package` de l'API) : zip de tous les fichiers d'origine avec README,
 * licence et datapackage.json. Proposé seulement s'il y a au moins deux fichiers, et sous la limite de l'API.
 */
export const FORMAT_PAQUET = "package";

/** Même limite que `TAILLE_MAX_PAQUET` de l'API (total des fichiers d'origine). */
export const TAILLE_MAX_PAQUET = 200 * 1024 * 1024;

export interface InfosPaquet {
  /** Nombre de fichiers d'origine (un même fichier en GeoJSON et en JSON compte pour deux). */
  fichiers: number;
  /** Taille totale avant compression, `null` si l'une est inconnue. */
  taille: number | null;
}

export function infosPaquet(ressources: Ressource[]): InfosPaquet | null {
  if (ressources.length < 2) return null;
  const fichiers = ressources.flatMap((ressource) => ressource.fichiers);
  let taille: number | null = 0;
  for (const fichier of fichiers) {
    if (fichier.taille_octets == null) taille = null;
    else if (taille != null) taille += fichier.taille_octets;
  }
  if (taille != null && taille > TAILLE_MAX_PAQUET) return null;
  return { fichiers: fichiers.length, taille };
}
