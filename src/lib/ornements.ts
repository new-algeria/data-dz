import { fonctionAbsente } from "./contributions";
import type { RoleUtilisateur } from "./profils";
import { supabase } from "./supabase";

/**
 * Ornement zellige autour de la photo d'un membre : une contribution validée par l'équipe = un carreau (donnée publiée,
 * mise à jour publiée, projet publié, prix de lauréat ; compté par la base, migration 20270131000101). Jamais les
 * commentaires, votes ou téléchargements, trop faciles à gonfler, et jamais de classement entre membres.
 */
export type CodeNiveau = "premierCarreau" | "motif" | "rosace" | "grandeMosaique";
export type Niveau = 1 | 2 | 3 | 4;

export const NIVEAUX: { niveau: Niveau; code: CodeNiveau; seuil: number }[] = [
  { niveau: 1, code: "premierCarreau", seuil: 1 },
  { niveau: 2, code: "motif", seuil: 3 },
  { niveau: 3, code: "rosace", seuil: 5 },
  { niveau: 4, code: "grandeMosaique", seuil: 10 },
];

/** Carreaux de la barre de progression : ceux du dernier niveau. */
export const CARREAUX_MAX = NIVEAUX[NIVEAUX.length - 1].seuil;

/** Niveau atteint, ou null sans aucun carreau. */
export const niveauAtteint = (carreaux: number) => [...NIVEAUX].reverse().find((n) => carreaux >= n.seuil) ?? null;

/** Prochain niveau et carreaux qui manquent, ou null une fois la grande mosaïque complète. */
export function prochainNiveau(carreaux: number) {
  const suivant = NIVEAUX.find((n) => carreaux < n.seuil);
  return suivant ? { ...suivant, manquants: suivant.seuil - Math.max(0, carreaux) } : null;
}

/** Membres demandés au plus en un appel (limite de la base). */
const LOT = 100;

async function lireCarreaux(pseudos: string[]): Promise<Map<string, number>> {
  const { data, error } = await supabase.rpc("carreaux_membres", { p_pseudos: pseudos });
  // Erreur ou migration pas encore appliquée : nombre inconnu (aucun ornement), jamais un faux zéro.
  if (error) throw error;
  return new Map(((data as { pseudo: string; carreaux: number }[] | null) ?? []).map((l) => [l.pseudo, l.carreaux]));
}

/**
 * Regroupe les demandes faites presque en même temps (une liste de commentaires, par exemple) en un seul appel.
 */
export function creerLecteurGroupe<T>(lire: (pseudos: string[]) => Promise<Map<string, T>>, absent: T, delai = 20) {
  let attente = new Map<string, { ok: (valeur: T) => void; ko: (e: unknown) => void }[]>();
  const envoyer = () => {
    const demandes = [...attente];
    attente = new Map();
    for (let i = 0; i < demandes.length; i += LOT) {
      const lot = demandes.slice(i, i + LOT);
      lire(lot.map(([pseudo]) => pseudo)).then(
        (resultat) => lot.forEach(([pseudo, suites]) => suites.forEach((s) => s.ok(resultat.get(pseudo) ?? absent))),
        (erreur) => lot.forEach(([, suites]) => suites.forEach((s) => s.ko(erreur)))
      );
    }
  };
  return (pseudo: string) =>
    new Promise<T>((ok, ko) => {
      if (attente.size === 0) setTimeout(envoyer, delai);
      attente.set(pseudo, [...(attente.get(pseudo) ?? []), { ok, ko }]);
    });
}

/** Carreaux d'un membre (0 s'il n'en a pas). */
export const chargerCarreaux = creerLecteurGroupe(lireCarreaux, 0);

/** Rôle qui a son propre ornement, à la place de celui des carreaux (src/lib/dessin-equipe.ts). */
export type RoleEquipe = Extract<RoleUtilisateur, "moderateur" | "admin">;

/** Un rôle personnalisé suit son niveau de base (`profils.role`). */
export const roleEquipe = (role: string | null | undefined): RoleEquipe | null => (role === "moderateur" || role === "admin" ? role : null);

async function lireRolesEquipe(pseudos: string[]): Promise<Map<string, RoleEquipe | null>> {
  const { data, error } = await supabase.from("profils").select("pseudo, role").in("pseudo", pseudos).in("role", ["moderateur", "admin"]);
  if (error) throw error;
  return new Map((data ?? []).map((l) => [l.pseudo as string, roleEquipe(l.role as string)]));
}

/** Rôle d'un membre dans l'équipe, ou null. */
export const chargerRoleEquipe = creerLecteurGroupe<RoleEquipe | null>(lireRolesEquipe, null);

export interface MonOrnement {
  carreaux: number;
  niveau_vu: number;
}

/** Carreaux du membre connecté et dernier niveau déjà fêté ; null sans la migration. */
export async function chargerMonOrnement(): Promise<MonOrnement | null> {
  const { data, error } = await supabase.rpc("mon_ornement");
  if (error) {
    if (fonctionAbsente(error)) return null;
    throw error;
  }
  return ((data as MonOrnement[] | null) ?? [])[0] ?? null;
}

/** Niveau atteint et pas encore annoncé, ou null. */
export function niveauAFeter(mien: MonOrnement | null | undefined) {
  const atteint = mien ? niveauAtteint(mien.carreaux) : null;
  return atteint && mien && atteint.niveau > mien.niveau_vu ? atteint : null;
}

export async function noterOrnementVu(niveau: Niveau): Promise<void> {
  const { error } = await supabase.rpc("noter_ornement_vu", { p_niveau: niveau });
  if (error) throw error;
}
