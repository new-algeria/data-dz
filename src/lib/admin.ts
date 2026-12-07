import { supabase } from "./supabase";
import { avecRoleCode, nettoyerRechercheMembre, type RoleUtilisateur } from "./profils";

// Gestion des membres (rpc changer_role — migrations 20261023000007 puis 20261102000016 pour les rôles personnalisés).
// La liste vient de la table profils (lisible par tous) ; seul le changement de rôle est réservé, et vérifié par la base :
// un admin donne tout rôle sauf « admin », un membre qui a la permission membres.gerer seulement des rôles sans permission.

export const MEMBRES_PAR_PAGE = 25;

export interface MembreAdmin {
  id: string;
  pseudo: string;
  nom_affiche: string | null;
  avatar_url: string | null;
  role: RoleUtilisateur;
  role_code?: string | null;
  reputation: number | null;
  cree_le: string;
  /** Blocage des téléchargements (table membres_bloques, visible des admins et gestionnaires) ; `null` sinon. */
  blocage: BlocageMembre | null;
}

export interface BlocageMembre {
  motif: string | null;
  bloque_le: string;
}

/** Filtre sur la date d'inscription : période glissante ou dates choisies. */
export type PeriodeInscription = "tout" | "7j" | "30j" | "90j" | "perso";
export const PERIODES_INSCRIPTION: PeriodeInscription[] = ["tout", "7j", "30j", "90j", "perso"];
export type StatutMembres = "tous" | "bloques";

export interface FiltresMembres {
  terme: string;
  /** Code du rôle (système ou personnalisé). */
  role: string | null;
  page: number;
  statut?: StatutMembres;
  /** Bornes de `cree_le` (ISO) : inscrit à partir de `depuis`, avant `avant` (exclu). */
  depuis?: string | null;
  avant?: string | null;
}

const JOURS_PERIODE: Partial<Record<PeriodeInscription, number>> = { "7j": 7, "30j": 30, "90j": 90 };

/** Début du jour local d'une date « AAAA-MM-JJ » (champ `<input type="date">`), ou `null` si elle est invalide. */
function debutDuJour(texte: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte)) return null;
  const date = new Date(`${texte}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Bornes de la date d'inscription pour une période : les N derniers jours, ou du `du` au `au` inclus
 * (jours entiers, heure de l'appareil). Une date vide ou invalide laisse ce côté ouvert ; dates inversées remises dans l'ordre.
 */
export function bornesInscription(periode: PeriodeInscription, du: string, au: string, maintenant = new Date()): { depuis: string | null; avant: string | null } {
  const jours = JOURS_PERIODE[periode];
  if (jours) return { depuis: new Date(maintenant.getTime() - jours * 86_400_000).toISOString(), avant: null };
  if (periode !== "perso") return { depuis: null, avant: null };
  let debut = debutDuJour(du);
  let fin = debutDuJour(au);
  if (debut && fin && debut > fin) [debut, fin] = [fin, debut];
  const lendemain = fin ? new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() + 1) : null;
  return { depuis: debut?.toISOString() ?? null, avant: lendemain?.toISOString() ?? null };
}

/** Décalage de l'heure d'Alger (UTC+1, sans heure d'été). */
const DECALAGE_ALGER_MS = 3_600_000;

/** Bornes des compteurs : minuit à Alger aujourd'hui, 7 et 30 derniers jours (ISO). */
export function bornesCompteurs(maintenant = new Date()): { jour: string; semaine: string; mois: string } {
  const alger = maintenant.getTime() + DECALAGE_ALGER_MS;
  const minuit = alger - (alger % 86_400_000) - DECALAGE_ALGER_MS;
  return {
    jour: new Date(minuit).toISOString(),
    semaine: new Date(maintenant.getTime() - 7 * 86_400_000).toISOString(),
    mois: new Date(maintenant.getTime() - 30 * 86_400_000).toISOString(),
  };
}

export interface CompteursMembres {
  total: number;
  jour: number;
  semaine: number;
  mois: number;
}

/** Nombre de membres inscrits, au total et depuis minuit / 7 jours / 30 jours (comptes seuls, aucune ligne lue). */
export async function compterMembres(maintenant = new Date()): Promise<CompteursMembres> {
  const bornes = bornesCompteurs(maintenant);
  const compter = async (depuis?: string) => {
    let requete = supabase.from("profils").select("id", { count: "exact", head: true });
    if (depuis) requete = requete.gte("cree_le", depuis);
    const { count, error } = await requete;
    if (error) throw error;
    return count ?? 0;
  };
  const [total, jour, semaine, mois] = await Promise.all([compter(), compter(bornes.jour), compter(bornes.semaine), compter(bornes.mois)]);
  return { total, jour, semaine, mois };
}

/** Le blocage arrive en objet (relation 1-1) ou en tableau selon PostgREST. */
export function lireBlocage(valeur: unknown): BlocageMembre | null {
  const ligne = Array.isArray(valeur) ? valeur[0] : valeur;
  return ligne && typeof ligne === "object" && "bloque_le" in ligne ? (ligne as BlocageMembre) : null;
}

// Migration 20261202000041 absente (ou relation illisible) : on relit la liste sans les blocages,
// pour que la page s'affiche toujours (le site garde alors son comportement d'avant).
let blocageAbsent = false;
const relationAbsente = (erreur: unknown) =>
  ["PGRST200", "PGRST201", "PGRST100", "42P01"].includes((erreur as { code?: string } | null)?.code ?? "");

/**
 * Relation vers les blocages. `membres_bloques` a deux clés vers `profils` (le membre bloqué et `bloque_par`) :
 * sans le nom de la clé, PostgREST ne sait pas laquelle suivre (erreur PGRST201, « Une erreur inattendue »).
 */
export const relationBlocage = (seulementBloques: boolean) =>
  `membres_bloques!membres_bloques_utilisateur_id_fkey${seulementBloques ? "!inner" : ""}(motif, bloque_le)`;


export async function chargerMembres({ terme, role, page, statut = "tous", depuis = null, avant = null }: FiltresMembres): Promise<{ membres: MembreAdmin[]; total: number }> {
  const recherche = nettoyerRechercheMembre(terme);
  const debut = page * MEMBRES_PAR_PAGE;
  const lire = (avecBlocage: boolean) => {
    const blocage = avecBlocage ? `, ${relationBlocage(statut === "bloques")}` : "";
    return avecRoleCode(`id, pseudo, nom_affiche, avatar_url, role, reputation, cree_le${blocage}`, async (select) => {
      let requete = supabase.from("profils").select(select, { count: "exact" });
      if (recherche) requete = requete.or(`pseudo.ilike.*${recherche}*,nom_affiche.ilike.*${recherche}*`);
      // Avant la migration, seul le niveau de base existe : on filtre dessus.
      if (role) requete = select.includes("role_code") ? requete.eq("role_code", role) : requete.eq("role", role);
      if (depuis) requete = requete.gte("cree_le", depuis);
      if (avant) requete = requete.lt("cree_le", avant);
      const { data, error, count } = await requete.order("cree_le", { ascending: false }).range(debut, debut + MEMBRES_PAR_PAGE - 1);
      const membres = ((data ?? []) as unknown as (Omit<MembreAdmin, "blocage"> & { membres_bloques?: unknown })[]).map(
        ({ membres_bloques, ...membre }) => ({ ...membre, blocage: lireBlocage(membres_bloques) })
      );
      return { data: { membres, total: count ?? 0 }, error };
    });
  };
  if (!blocageAbsent) {
    try {
      return await lire(true);
    } catch (erreur) {
      if (!relationAbsente(erreur)) throw erreur;
      blocageAbsent = true;
    }
  }
  if (statut === "bloques") return { membres: [], total: 0 };
  return lire(false);
}

/** Bloque (ou débloque) les téléchargements d'un membre : rpc bloquer_membre, droits vérifiés par la base. */
export async function bloquerMembre(utilisateurId: string, bloquer: boolean, motif?: string): Promise<void> {
  const { error } = await supabase.rpc("bloquer_membre", { p_utilisateur_id: utilisateurId, p_bloquer: bloquer, p_motif: motif?.trim() || null });
  if (error) throw error;
}

/** Blocage indisponible (migration non appliquée) : le site masque le bouton. */
export const blocageDisponible = () => !blocageAbsent;

export async function changerRole(utilisateurId: string, nouveauRole: string): Promise<void> {
  const { error } = await supabase.rpc("changer_role", { utilisateur_id: utilisateurId, nouveau_role: nouveauRole });
  if (error) throw error;
}
