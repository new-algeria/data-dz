/** Calendrier de `/admin/datasets` : ce qui est programmé, ce qui est déjà en ligne, ce qui n'a pas de date. Fonctions pures. */
import type { DonneeAdmin } from "./admin-donnees";
import { champAlger } from "./publication";

type DonneeDatee = Pick<DonneeAdmin, "statut" | "publication_prevue" | "publie_le">;
/** Mois « 2027-01 », jour « 2027-01-05 », toujours à l'heure d'Alger. */
export const jourAlger = (instant: string | number) => champAlger(instant).slice(0, 10);
export const heureAlger = (instant: string) => champAlger(instant).slice(11);
const JOUR_MS = 86_400_000;

export const moisVoisin = (mois: string, pas: number) => {
  const [annee, numero] = mois.split("-").map(Number);
  return new Date(Date.UTC(annee, numero - 1 + pas, 1)).toISOString().slice(0, 7);
};

/** Cases du mois, en semaines entières du dimanche au samedi : le week-end algérien (vendredi, samedi) est en fin de ligne. */
export function casesDuMois(mois: string): { jour: string; dansMois: boolean; weekend: boolean }[] {
  const premier = Date.parse(`${mois}-01T00:00:00Z`);
  const decalage = new Date(premier).getUTCDay();
  const nombre = (Date.parse(`${moisVoisin(mois, 1)}-01T00:00:00Z`) - premier) / JOUR_MS;
  return Array.from({ length: Math.ceil((decalage + nombre) / 7) * 7 }, (_, index) => {
    const date = new Date(premier + (index - decalage) * JOUR_MS);
    const jour = date.toISOString().slice(0, 10);
    return { jour, dansMois: jour.startsWith(mois), weekend: date.getUTCDay() >= 5 };
  });
}

export interface JourPublications<D> {
  prevues: D[];
  publiees: D[];
}

/** Données programmées (par heure) et déjà publiées, rangées par jour. */
export function publicationsParJour<D extends DonneeDatee>(donnees: D[]): Map<string, JourPublications<D>> {
  const jours = new Map<string, JourPublications<D>>();
  const ranger = (instant: string, genre: keyof JourPublications<D>, donnee: D) => {
    const jour = jourAlger(instant);
    if (!jours.has(jour)) jours.set(jour, { prevues: [], publiees: [] });
    jours.get(jour)![genre].push(donnee);
  };
  for (const donnee of donnees) {
    if (donnee.statut === "publie") {
      if (donnee.publie_le) ranger(donnee.publie_le, "publiees", donnee);
    } else if (donnee.publication_prevue) ranger(donnee.publication_prevue, "prevues", donnee);
  }
  for (const { prevues, publiees } of jours.values()) {
    prevues.sort((a, b) => Date.parse(a.publication_prevue!) - Date.parse(b.publication_prevue!));
    publiees.sort((a, b) => Date.parse(a.publie_le!) - Date.parse(b.publie_le!));
  }
  return jours;
}

/** Programmées à venir, la plus proche d'abord. */
export const aVenir = <D extends DonneeDatee>(donnees: D[], maintenant = Date.now()) =>
  donnees
    .filter((d) => d.statut !== "publie" && d.publication_prevue && Date.parse(d.publication_prevue) > maintenant)
    .sort((a, b) => Date.parse(a.publication_prevue!) - Date.parse(b.publication_prevue!));

/** En préparation, sans date : il reste à les planifier (une donnée archivée n'attend rien). */
export const sansDate = <D extends DonneeDatee>(donnees: D[]) => donnees.filter((d) => (d.statut === "brouillon" || d.statut === "en_revue") && !d.publication_prevue);

/** Jours entre aujourd'hui et une publication, à l'heure d'Alger (0 : aujourd'hui, 1 : demain). */
export const joursAvant = (instant: string, maintenant = Date.now()) => Math.round((Date.parse(jourAlger(instant)) - Date.parse(jourAlger(maintenant))) / JOUR_MS);
