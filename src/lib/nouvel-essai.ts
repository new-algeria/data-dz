import { ErreurApi } from "./api";

/** Nouveaux essais au plus d'une page dont tout dépend, avant de montrer une erreur. */
export const ESSAIS_MAX = 3;

/** Un réseau qui saute ou une API qui démarre se rattrape ; une adresse refusée ou inconnue, non. */
export function nouvelEssai(echecs: number, erreur: unknown): boolean {
  const passagere = !(erreur instanceof ErreurApi) || erreur.statut >= 500 || erreur.statut === 429 || erreur.statut === 408;
  return passagere && echecs < ESSAIS_MAX;
}
