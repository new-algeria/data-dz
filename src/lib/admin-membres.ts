import { supabase } from "./supabase";
import { fonctionAbsente } from "./contributions";
import type { GenreDomaine } from "./comptes";
import { chargerMembres, MEMBRES_PAR_PAGE, type FiltresMembres, type MembreAdmin } from "./admin";

// /admin/users enrichi (migration 20261225000064) : liste filtrée et triée côté base (rpc admin_membres),
// fiche d'un membre (rpc admin_membre_detail) et membres par école (rpc admin_membres_par_ecole).
// Réservé aux admins et à membres.gerer (la base vérifie). Sans la migration, retour à la liste d'avant (chargerMembres).

export type FournisseurFiltre = "google" | "github" | "facebook" | "email";
export const FOURNISSEURS_FILTRE: FournisseurFiltre[] = ["google", "github", "facebook", "email"];
export type ActiviteFiltre = "actifs" | "dormants" | "jamais";
export const ACTIVITES_FILTRE: ActiviteFiltre[] = ["actifs", "dormants", "jamais"];
export type TriMembres = "inscription" | "reputation" | "telechargements" | "connexion";
/** Filtre école : identifiant d'un établissement, toutes les écoles connues, ou aucune. */
export const TOUTES_ECOLES = "_ecoles";
/** Paramètre d'adresse de /admin/users qui préchoisit le filtre école (lien depuis /admin/schools). */
export const PARAMETRE_ECOLE = "school";
export const SANS_ECOLE = "_sans";

/** Actif : connexion ou téléchargement depuis 7 jours ; dormant : ni l'un ni l'autre depuis 90 jours (comme la base). */
export const JOURS_ACTIF = 7;
export const JOURS_DORMANT = 90;
const JOUR_MS = 86_400_000;

export interface FiltresAvances extends FiltresMembres {
  fournisseur?: FournisseurFiltre | null;
  ecole?: string | null;
  activite?: ActiviteFiltre | null;
  /** Type d'email et domaine (migration 20270122000092). */
  genreEmail?: GenreDomaine | null;
  domaine?: string | null;
  tri?: TriMembres;
  croissant?: boolean;
}

export interface MembreEtendu extends MembreAdmin {
  email?: string | null;
  fournisseurs?: string[];
  derniere_connexion?: string | null;
  nb_telechargements?: number;
  dernier_telechargement?: string | null;
  telechargements_jour?: number;
  etablissement_id?: string | null;
  /** D'où vient l'école (migration 20261228000067) : domaine de l'email ou école déclarée par le membre. */
  ecole_source?: SourceEcole | null;
  /** Domaine de l'email, son genre et le nom donné par l'équipe (migration 20270122000092 ; absents sans elle). */
  domaine?: string | null;
  domaine_genre?: GenreDomaine | null;
  domaine_nom?: string | null;
}

export type SourceEcole = "email" | "declaree";

export interface PageMembres {
  membres: MembreEtendu[];
  total: number;
  /** `true` : données de la rpc admin_membres (filtres avancés, tri, email…) ; `false` : liste d'avant la migration. */
  avance: boolean;
}

interface LigneAdminMembres {
  id: string;
  pseudo: string;
  nom_affiche: string | null;
  avatar_url: string | null;
  role: MembreAdmin["role"];
  role_code: string | null;
  reputation: number | null;
  cree_le: string;
  email: string | null;
  fournisseurs: string[] | null;
  derniere_connexion: string | null;
  nb_telechargements: number | string | null;
  dernier_telechargement: string | null;
  telechargements_jour: number | string | null;
  etablissement_id: string | null;
  ecole_source?: SourceEcole | null;
  domaine?: string | null;
  domaine_genre?: GenreDomaine | null;
  domaine_nom?: string | null;
  bloque_motif: string | null;
  bloque_le: string | null;
  total: number | string | null;
}

/** Une ligne de la rpc en membre du site (les `bigint` peuvent arriver en texte). */
export function lireLigneMembre(ligne: LigneAdminMembres): MembreEtendu {
  return {
    id: ligne.id,
    pseudo: ligne.pseudo,
    nom_affiche: ligne.nom_affiche,
    avatar_url: ligne.avatar_url,
    role: ligne.role,
    role_code: ligne.role_code,
    reputation: ligne.reputation,
    cree_le: ligne.cree_le,
    blocage: ligne.bloque_le ? { motif: ligne.bloque_motif, bloque_le: ligne.bloque_le } : null,
    email: ligne.email,
    fournisseurs: ligne.fournisseurs ?? [],
    derniere_connexion: ligne.derniere_connexion,
    nb_telechargements: Number(ligne.nb_telechargements ?? 0),
    dernier_telechargement: ligne.dernier_telechargement,
    telechargements_jour: Number(ligne.telechargements_jour ?? 0),
    etablissement_id: ligne.etablissement_id,
    ecole_source: ligne.ecole_source ?? (ligne.etablissement_id ? "email" : null),
    domaine: ligne.domaine ?? null,
    domaine_genre: ligne.domaine_genre ?? null,
    domaine_nom: ligne.domaine_nom ?? null,
  };
}

let rpcAbsente = false;
/** Migration 20261225000064 absente : filtres avancés, tri et fiche détaillée masqués. */
export const membresAvancesDisponibles = () => !rpcAbsente;

export async function chargerMembresAvances(filtres: FiltresAvances): Promise<PageMembres> {
  if (!rpcAbsente) {
    const { data, error } = await supabase.rpc("admin_membres", {
      p_terme: filtres.terme.trim() || null,
      p_role: filtres.role,
      p_statut: filtres.statut ?? "tous",
      p_depuis: filtres.depuis ?? null,
      p_avant: filtres.avant ?? null,
      p_fournisseur: filtres.fournisseur ?? null,
      p_ecole: filtres.ecole ?? null,
      p_activite: filtres.activite ?? null,
      p_tri: filtres.tri ?? "inscription",
      p_croissant: filtres.croissant ?? false,
      p_page: filtres.page,
      p_taille: MEMBRES_PAR_PAGE,
      // Envoyés seulement s'ils servent : une base sans la migration 20270122000092 refuserait l'appel entier.
      ...(filtres.genreEmail ? { p_genre_email: filtres.genreEmail } : {}),
      ...(filtres.domaine ? { p_domaine: filtres.domaine } : {}),
    });
    if (!error) {
      const lignes = (data ?? []) as LigneAdminMembres[];
      return { membres: lignes.map(lireLigneMembre), total: Number(lignes[0]?.total ?? 0), avance: true };
    }
    if (!fonctionAbsente(error)) throw error;
    rpcAbsente = true;
  }
  const page = await chargerMembres(filtres);
  return { ...page, avance: false };
}

export type EtatActivite = "actif" | "dormant" | null;

/** Pastille d'activité d'un membre : mêmes règles que le filtre de la base. */
export function etatActivite(
  membre: Pick<MembreEtendu, "cree_le" | "derniere_connexion" | "dernier_telechargement">,
  maintenant = new Date()
): EtatActivite {
  const t = maintenant.getTime();
  const depuis = (date: string | null | undefined) => (date ? t - new Date(date).getTime() : Infinity);
  if (depuis(membre.derniere_connexion) <= JOURS_ACTIF * JOUR_MS || depuis(membre.dernier_telechargement) <= JOURS_ACTIF * JOUR_MS) return "actif";
  const connexion = membre.derniere_connexion ?? membre.cree_le;
  if (depuis(connexion) > JOURS_DORMANT * JOUR_MS && depuis(membre.dernier_telechargement) > JOURS_DORMANT * JOUR_MS) return "dormant";
  return null;
}

/** Tri suivant après un clic sur l'en-tête d'une colonne : décroissant d'abord, puis croissant. */
export function triSuivant(actuel: { tri: TriMembres; croissant: boolean }, colonne: TriMembres): { tri: TriMembres; croissant: boolean } {
  if (actuel.tri !== colonne) return { tri: colonne, croissant: false };
  return { tri: colonne, croissant: !actuel.croissant };
}

export interface EcoleMembres {
  etablissement_id: string;
  membres: number;
  nouveaux_30j: number;
  /** Membres dont l'école vient de leur déclaration, pas de l'email (0 sans la migration 20261228000067). */
  declares: number;
}

export async function chargerMembresParEcole(): Promise<EcoleMembres[]> {
  const { data, error } = await supabase.rpc("admin_membres_par_ecole");
  if (error) {
    if (fonctionAbsente(error)) return [];
    throw error;
  }
  return ((data ?? []) as { etablissement_id: string; membres: number | string; nouveaux_30j: number | string; declares?: number | string | null }[]).map(
    (ligne) => ({
      etablissement_id: ligne.etablissement_id,
      membres: Number(ligne.membres),
      nouveaux_30j: Number(ligne.nouveaux_30j),
      declares: Number(ligne.declares ?? 0),
    })
  );
}

export interface DetailMembre {
  email: string | null;
  email_confirme: boolean;
  fournisseurs: string[];
  derniere_connexion: string | null;
  etablissement_id: string | null;
  telechargements: {
    total: number;
    jour: number;
    trente_jours: number;
    dernier: string | null;
    donnees: { slug: string; titre: Record<string, string> | null; nombre: number }[];
  };
  contributions: {
    propositions: number;
    propositions_publiees: number;
    projets: number;
    projets_publies: number;
    commentaires: number;
    favoris: number;
  };
  blocage: { motif: string | null; bloque_le: string; bloque_par: string | null } | null;
}

export async function chargerDetailMembre(id: string): Promise<DetailMembre | null> {
  const { data, error } = await supabase.rpc("admin_membre_detail", { p_id: id });
  if (error) throw error;
  return (data as DetailMembre | null) ?? null;
}
