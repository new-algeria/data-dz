/**
 * Publication d'une donnée : tout de suite ou à une date choisie (heure d'Alger), avec ou sans le badge « Nouveau ».
 * À la date prévue, c'est la base qui publie (migration 20270128000098), à la minute près.
 */
import { localeNombres } from "./fichiers";

export interface ValeurPublication {
  programmer: boolean;
  /** Champ `datetime-local`, à l'heure d'Alger (« 2027-01-05T09:10 »). */
  date: string;
  nouveau: boolean;
}

/** L'Algérie est à UTC+1 toute l'année : le même instant est choisi, où que soit la personne qui programme. */
export const instantAlger = (champ: string) => `${champ}:00+01:00`;
export const champAlger = (instant: string | number) => new Date(new Date(instant).getTime() + 3_600_000).toISOString().slice(0, 16);

/** Au départ : tout de suite et avec le badge ; une donnée déjà programmée garde ses choix. */
export function publicationInitiale(donnee?: { publication_prevue?: string | null; mise_en_avant?: boolean } | null, maintenant = Date.now()): ValeurPublication {
  const prevue = donnee?.publication_prevue;
  return {
    programmer: Boolean(prevue),
    date: prevue ? champAlger(prevue) : `${champAlger(maintenant + 24 * 3_600_000).slice(0, 10)}T09:10`,
    nouveau: donnee?.mise_en_avant ?? true,
  };
}

/** Une date vide ou passée ne peut pas être programmée. */
export const dateValide = ({ programmer, date }: ValeurPublication, maintenant = Date.now()) =>
  !programmer || (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date) && Date.parse(instantAlger(date)) > maintenant);

/** « mardi 5 janvier 2027 à 09:10 », à l'heure d'Alger. */
export const formaterPublication = (instant: string, langue: Parameters<typeof localeNombres>[0]) =>
  new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Algiers" }).format(new Date(instant));
