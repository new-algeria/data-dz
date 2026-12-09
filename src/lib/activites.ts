import { supabase } from "./supabase";
import { fonctionAbsente } from "./contributions";
import { routes } from "./routes";
import type { TexteMultilingue } from "./types";

// /admin/activity (migration 20261226000065) : fil général des actions des membres et de l'équipe, admins seulement.
// Lecture par rpc("admin_activites") (curseur sur la date) et rpc("admin_activites_resume") (pastilles des filtres).

export const TYPES_ACTIVITE = ["commentaire", "proposition", "projet", "inscription", "telechargement", "vote", "favori", "equipe"] as const;
export type TypeActivite = (typeof TYPES_ACTIVITE)[number];
export const ACTIVITES_PAR_PAGE = 50;

export type PeriodeActivite = "24h" | "7j" | "30j" | "tout";
export const PERIODES_ACTIVITE: PeriodeActivite[] = ["24h", "7j", "30j", "tout"];
const HEURES: Record<PeriodeActivite, number | null> = { "24h": 24, "7j": 24 * 7, "30j": 24 * 30, tout: null };

export interface Activite {
  type: TypeActivite;
  cree_le: string;
  objet_id: string | null;
  membre_id: string | null;
  membre_pseudo: string | null;
  membre_nom: string | null;
  membre_avatar: string | null;
  membre_role: string | null;
  membre_role_code: string | null;
  membre_cree_le: string | null;
  dataset_slug: string | null;
  dataset_titre: TexteMultilingue | null;
  /** Titre (proposition, projet) ou action de l'équipe (`role`, `blocage`, `proposition_decision`…). */
  titre: string | null;
  texte: string | null;
  details: Record<string, unknown>;
}

export interface FiltresActivites {
  types: TypeActivite[];
  terme: string;
  periode: PeriodeActivite;
}

/** Début de la période (ISO), ou null pour « depuis le début ». */
export function debutPeriode(periode: PeriodeActivite, maintenant = new Date()): string | null {
  const heures = HEURES[periode];
  return heures === null ? null : new Date(maintenant.getTime() - heures * 3_600_000).toISOString();
}

let migrationAbsente = false;
/** Migration 20261226000065 absente : la page affiche « appliquez la migration ». */
export const activitesDisponibles = () => !migrationAbsente;

export async function chargerActivites(filtres: FiltresActivites, depuis: string | null, curseur: string | null): Promise<Activite[]> {
  const { data, error } = await supabase.rpc("admin_activites", {
    p_types: filtres.types.length > 0 && filtres.types.length < TYPES_ACTIVITE.length ? filtres.types : null,
    p_terme: filtres.terme.trim() || null,
    p_depuis: depuis,
    p_avant: null,
    p_curseur: curseur,
    p_limite: ACTIVITES_PAR_PAGE,
  });
  if (error) {
    if (fonctionAbsente(error)) {
      migrationAbsente = true;
      return [];
    }
    throw error;
  }
  return ((data ?? []) as Activite[]).map((a) => ({ ...a, details: a.details ?? {} }));
}

export async function chargerResumeActivites(depuis: string | null): Promise<Partial<Record<TypeActivite, number>>> {
  const { data, error } = await supabase.rpc("admin_activites_resume", { p_depuis: depuis, p_avant: null });
  if (error) {
    if (fonctionAbsente(error)) return {};
    throw error;
  }
  return Object.fromEntries(((data ?? []) as { type: TypeActivite; nombre: number | string }[]).map((l) => [l.type, Number(l.nombre)]));
}

/** Curseur de la page suivante : date du dernier élément, si la page était pleine. */
export function curseurSuivant(page: Activite[]): string | null {
  return page.length >= ACTIVITES_PAR_PAGE ? page[page.length - 1].cree_le : null;
}

const DECALAGE_ALGER_MS = 3_600_000;
/** Jour d'Alger (AAAA-MM-JJ) d'une date : regroupe le fil par jour. */
export const jourAlger = (iso: string) => new Date(new Date(iso).getTime() + DECALAGE_ALGER_MS).toISOString().slice(0, 10);

/** Fil regroupé par jour d'Alger, dans l'ordre reçu (le plus récent d'abord). */
export function grouperParJour(activites: Activite[]): { jour: string; activites: Activite[] }[] {
  const groupes: { jour: string; activites: Activite[] }[] = [];
  for (const a of activites) {
    const jour = jourAlger(a.cree_le);
    const dernier = groupes[groupes.length - 1];
    if (dernier?.jour === jour) dernier.activites.push(a);
    else groupes.push({ jour, activites: [a] });
  }
  return groupes;
}

/** Page à ouvrir pour une activité (chemin interne), ou null. */
export function lienActivite(a: Activite): string | null {
  switch (a.type) {
    case "commentaire":
      return a.dataset_slug && a.objet_id ? `${routes.donnee(a.dataset_slug)}#comment-${a.objet_id}` : null;
    case "proposition":
      return a.objet_id ? routes.moderationProposition(a.objet_id) : null;
    case "projet":
      return a.details.statut === "publiee" ? routes.reutilisations : `${routes.moderationReutilisations}?status=${String(a.details.statut ?? "en_attente")}`;
    case "vote":
    case "favori":
    case "telechargement":
      return a.dataset_slug ? routes.donnee(a.dataset_slug) : null;
    case "equipe":
      if (a.titre === "proposition_decision" && a.objet_id) return routes.moderationProposition(a.objet_id);
      if (a.titre?.startsWith("commentaire_") && a.dataset_slug && a.objet_id) return `${routes.donnee(a.dataset_slug)}#comment-${a.objet_id}`;
      if (a.titre === "projet_decision") return routes.moderationReutilisations;
      return null;
    default:
      return null;
  }
}
