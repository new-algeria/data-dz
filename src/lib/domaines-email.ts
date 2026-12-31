import { supabase } from "./supabase";
import { fonctionAbsente } from "./contributions";
import type { GenreDomaine } from "./comptes";

// /admin/users : domaines d'email des membres qui ne sont ni une école connue ni une messagerie personnelle
// (migration 20270122000092). Réservé aux admins et à membres.gerer (la base vérifie) ; jamais sur une page publique.

/** Genres que l'équipe peut donner à un domaine ; « etablissement » vient seulement de /admin/schools. */
export type GenreClasse = Exclude<GenreDomaine, "etablissement">;
export const GENRES_CLASSABLES: GenreClasse[] = ["organisme", "academique", "personnel"];
/** Ordre du filtre « Type d'email ». */
export const GENRES_FILTRE: GenreDomaine[] = ["organisme", "academique", "etablissement", "personnel"];
export const LONGUEUR_MAX_NOM_DOMAINE = 80;
/** Paramètre de /admin/schools qui ouvre « Ajouter un établissement » avec ce domaine. */
export const PARAMETRE_DOMAINE = "domain";
/** Domaines montrés avant « Afficher les autres ». */
export const DOMAINES_VISIBLES = 12;
/** Sur téléphone, un domaine par ligne : moins, pour ne pas repousser la liste des membres. */
export const DOMAINES_VISIBLES_TELEPHONE = 5;

export interface DomaineEmail {
  domaine: string;
  genre: GenreClasse;
  /** Nom donné par l'équipe (« Sonatrach »). */
  nom: string | null;
  /** Classé à la main par l'équipe, et non d'office. */
  classe: boolean;
  membres: number;
  nouveaux_30j: number;
}

type LigneDomaine = Omit<DomaineEmail, "membres" | "nouveaux_30j"> & { membres: number | string; nouveaux_30j: number | string };

/** Domaines des membres ; `null` si la migration manque (bandeau et filtre masqués). */
export async function chargerDomainesEmail(): Promise<DomaineEmail[] | null> {
  const { data, error } = await supabase.rpc("admin_domaines_email");
  if (error) {
    if (fonctionAbsente(error)) return null;
    throw error;
  }
  return ((data ?? []) as LigneDomaine[]).map((l) => ({ ...l, membres: Number(l.membres), nouveaux_30j: Number(l.nouveaux_30j) }));
}

/** Classe un domaine et ses sous-domaines ; `genre` null : retour au classement automatique. */
export async function classerDomaine(domaine: string, genre: GenreClasse | null, nom: string | null): Promise<void> {
  const { error } = await supabase.rpc("admin_classer_domaine", { p_domaine: domaine, p_genre: genre, p_nom: nom?.trim() || null });
  if (error) throw error;
}

/**
 * Domaines à montrer, les plus fournis d'abord (à nombre égal, ceux qui restent à classer passent devant), et
 * domaines ignorés par l'équipe.
 */
export function rangerDomaines(domaines: DomaineEmail[]): { visibles: DomaineEmail[]; ignores: DomaineEmail[]; aClasser: number } {
  const visibles = domaines
    .filter((d) => d.genre !== "personnel")
    .sort((a, b) => b.membres - a.membres || Number(a.classe) - Number(b.classe) || b.nouveaux_30j - a.nouveaux_30j);
  return { visibles, ignores: domaines.filter((d) => d.genre === "personnel"), aClasser: visibles.filter((d) => !d.classe).length };
}
