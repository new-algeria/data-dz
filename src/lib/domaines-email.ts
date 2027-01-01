import { supabase } from "./supabase";
import { fonctionAbsente } from "./contributions";
import type { GenreDomaine } from "./comptes";

// /admin/users : domaines d'email des membres qui ne sont ni une école connue ni une messagerie personnelle
// (migration 20270122000092). Réservé aux admins et à membres.gerer (la base vérifie) ; sur une page publique, seulement le logo
// d'un organisme parmi ceux de l'accueil, jamais à côté d'un membre.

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
  /** Logo de l'organisme (migration 20270124000094) ; absent sans elle. */
  logo_url?: string | null;
  /** Sur l'accueil : null = automatique, true = toujours, false = jamais (migration 20270131000101) ; absent sans elle. */
  sur_accueil?: boolean | null;
}

/** Membres à partir desquels un organisme s'affiche de lui-même sur l'accueil (même nombre que la base). */
export const SEUIL_ORGANISME_ACCUEIL = 3;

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

/** Dossier du logo d'un domaine dans le bucket des logos d'écoles (écriture réservée aux admins). */
export const dossierLogoDomaine = (domaine: string) => `domaine-${domaine}`;

/** Classe un domaine et ses sous-domaines ; `genre` null : retour au classement automatique. `logo` remplace le logo. */
export async function classerDomaine(domaine: string, genre: GenreClasse | null, nom: string | null, logo: string | null = null): Promise<void> {
  const { error } = await supabase.rpc("admin_classer_domaine", {
    p_domaine: domaine,
    p_genre: genre,
    p_nom: nom?.trim() || null,
    ...(logo ? { p_logo_url: logo } : {}),
  });
  if (error) throw error;
}

/** Réglage d'un organisme sur l'accueil (admins) ; `null` : automatique. */
export async function reglerAccueilOrganisme(domaine: string, visible: boolean | null): Promise<void> {
  const { error } = await supabase.rpc("admin_accueil_organisme", { p_domaine: domaine, p_visible: visible });
  if (error) throw error;
}

const parMembres = (a: DomaineEmail, b: DomaineEmail) => b.membres - a.membres || b.nouveaux_30j - a.nouveaux_30j;

/**
 * Trois listes, les plus fournis d'abord : organismes reconnus (nommés par l'équipe ou l'annuaire de départ), domaines
 * à découvrir (à nombre égal, ceux qui restent à classer passent devant) et domaines ignorés.
 */
export function rangerDomaines(domaines: DomaineEmail[]): {
  organismes: DomaineEmail[];
  aDecouvrir: DomaineEmail[];
  ignores: DomaineEmail[];
  aClasser: number;
} {
  const reconnu = (d: DomaineEmail) => d.classe && d.genre === "organisme";
  const aDecouvrir = domaines
    .filter((d) => d.genre !== "personnel" && !reconnu(d))
    .sort((a, b) => b.membres - a.membres || Number(a.classe) - Number(b.classe) || parMembres(a, b));
  return {
    organismes: domaines.filter(reconnu).sort(parMembres),
    aDecouvrir,
    ignores: domaines.filter((d) => d.genre === "personnel"),
    aClasser: aDecouvrir.filter((d) => !d.classe).length,
  };
}

/** Ce qu'il faut à LogoEtablissement pour un organisme : son logo, sinon ses initiales. */
export const identiteDomaine = (d: Pick<DomaineEmail, "domaine" | "nom" | "logo_url">) => ({
  nom: d.nom || d.domaine,
  // « ADE (Algérienne des eaux) » → « ADE » ; sans nom, le début du domaine.
  sigle: (d.nom ?? d.domaine.split(".")[0]).replace(/\s*\(.*$/, "") || null,
  logo_url: d.logo_url ?? null,
});
