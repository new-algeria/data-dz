import { supabase } from "./supabase";
import { fonctionAbsente } from "./contributions";
import { tableAbsente } from "./reutilisations";
import { modeBienvenue } from "./bienvenue";
import { motsDe } from "./recherche-rapide";

// École déclarée par un membre (migration 20261227000066, table membres_ecoles) : demandée une seule fois, au premier
// retour un autre jour que l'inscription, si l'école n'est pas reconnue par le domaine de l'email (décidé par la base,
// rpc mon_ecole_a_demander). Facultative ; en échange, badge sur le profil public (s'il le veut) et 10 questions DjazAI
// par jour au lieu de 5. Modifiable et supprimable à tout moment depuis /profile (loi 18-07).

export const QUESTIONS_DJAZAI = 5;
/** Paramètre d'adresse qui rouvre la fenêtre « Tu fais ou as fait des études ? » (lien du rappel de la cloche). */
export const PARAMETRE_DECLARER_ECOLE = "declare-school";

/** Retire le paramètre de la recherche d'une adresse (« ?declare-school=1&x=2 » → « ?x=2 »). */
export function rechercheSansDeclarer(recherche: string): string {
  const parametres = new URLSearchParams(recherche);
  parametres.delete(PARAMETRE_DECLARER_ECOLE);
  const reste = parametres.toString();
  return reste ? `?${reste}` : "";
}

export const QUESTIONS_DJAZAI_ECOLE = 10;
export const LONGUEUR_AUTRE = { min: 2, max: 120 } as const;

export interface EcoleMembre {
  statut: "ignoree" | "renseignee";
  etablissement_id: string | null;
  etablissement_autre: string | null;
  publique: boolean;
}

/** École effectivement renseignée (un établissement de la liste ou un nom libre). */
export const aUneEcole = (e: EcoleMembre | null | undefined): e is EcoleMembre =>
  Boolean(e && e.statut === "renseignee" && (e.etablissement_id || e.etablissement_autre));

/** Nom libre valide (2 à 120 caractères, espaces retirés), sinon null. */
export function autreValide(texte: string): string | null {
  const nom = texte.trim().replace(/\s+/g, " ");
  return nom.length >= LONGUEUR_AUTRE.min && nom.length <= LONGUEUR_AUTRE.max ? nom : null;
}

// Saisie du formulaire (invitation et fenêtre « Ton école »).
export const ECOLE_AUTRE = "autre";

export interface SaisieEcole {
  /** Identifiant d'un établissement, ECOLE_AUTRE ou "" (rien de choisi). */
  choix: string;
  autre: string;
  publique: boolean;
}

export const saisieDepuis = (ecole: EcoleMembre | null | undefined): SaisieEcole => ({
  choix: ecole?.etablissement_id ?? (ecole?.etablissement_autre ? ECOLE_AUTRE : ""),
  autre: ecole?.etablissement_autre ?? "",
  publique: ecole?.publique ?? true,
});

/** Écoles dont le sigle, le nom ou la ville contient chaque mot cherché (début de mot, sans casse ni accents). */
export function filtrerEcoles<T extends { nom: string; sigle: string | null; ville?: string | null }>(ecoles: T[], terme: string): T[] {
  const cherches = motsDe(terme);
  if (cherches.length === 0) return ecoles;
  return ecoles.filter((e) => {
    const mots = motsDe([e.sigle, e.nom, e.ville].filter(Boolean).join(" "));
    return cherches.every((cherche) => mots.some((mot) => mot.startsWith(cherche)));
  });
}

/** Valeurs à envoyer, ou null si la saisie n'est pas complète. */
export function valeursEcole(saisie: SaisieEcole): { etablissementId: string | null; autre: string | null } | null {
  if (saisie.choix === ECOLE_AUTRE) {
    const autre = autreValide(saisie.autre);
    return autre ? { etablissementId: null, autre } : null;
  }
  return saisie.choix ? { etablissementId: saisie.choix, autre: null } : null;
}

/**
 * La fenêtre peut-elle s'ouvrir sur cette page ? Jamais sur les pages de connexion ni quand le membre vient faire
 * quelque chose (téléchargement, DjazAI, proposition : mêmes règles que l'accueil), ni avant l'accueil d'un nouveau compte.
 */
export function pageAccueillePourEcole(chemin: string, recherche: string, accueilEnAttente: boolean): boolean {
  return !accueilEnAttente && modeBienvenue(chemin, recherche) === "fenetre";
}

const absente = (erreur: unknown) => fonctionAbsente(erreur as never) || tableAbsente(erreur) || /membres_ecoles/.test(String((erreur as { message?: string })?.message ?? ""));

export async function ecoleADemander(): Promise<boolean> {
  const { data, error } = await supabase.rpc("mon_ecole_a_demander");
  if (error) {
    if (absente(error)) return false;
    throw error;
  }
  return data === true;
}

/** Fenêtre affichée : notée tout de suite, elle ne reviendra jamais (même fermée sans réponse). */
export async function noterEcoleVue(): Promise<void> {
  const { error } = await supabase.rpc("mon_ecole_vue");
  if (error && !absente(error)) throw error;
}

/** Donner, changer ou retirer (les deux à null) son école. */
export async function enregistrerEcole(etablissementId: string | null, autre: string | null, publique: boolean): Promise<void> {
  const { error } = await supabase.rpc("mon_ecole_enregistrer", {
    p_etablissement_id: etablissementId,
    p_autre: etablissementId ? null : autre,
    p_publique: publique,
  });
  if (error) throw error;
}

/** École d'un membre : la sienne (même privée) ou celle d'un autre si elle est publique (RLS). Null sans migration. */
let migrationAbsente = false;
/** Migration 20261227000066 absente : l'école du profil et l'invitation restent cachées. */
export const ecoleMembreDisponible = () => !migrationAbsente;

export async function chargerEcoleMembre(id: string): Promise<EcoleMembre | null> {
  const { data, error } = await supabase
    .from("membres_ecoles")
    .select("statut, etablissement_id, etablissement_autre, publique")
    .eq("utilisateur_id", id)
    .maybeSingle();
  if (error) {
    if (absente(error)) {
      migrationAbsente = true;
      return null;
    }
    throw error;
  }
  return (data as EcoleMembre | null) ?? null;
}

export interface EcoleAutre {
  nom: string;
  membres: number;
}

/** Regroupe les écoles « Autre » tapées par les membres (casse, accents et espaces ignorés), les plus citées d'abord. */
export function regrouperEcolesAutres(noms: string[]): EcoleAutre[] {
  const groupes = new Map<string, { noms: Map<string, number>; membres: number }>();
  for (const brut of noms) {
    const nom = brut.trim().replace(/\s+/g, " ");
    if (!nom) continue;
    const cle = nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const groupe = groupes.get(cle) ?? { noms: new Map(), membres: 0 };
    groupe.membres += 1;
    groupe.noms.set(nom, (groupe.noms.get(nom) ?? 0) + 1);
    groupes.set(cle, groupe);
  }
  return [...groupes.values()]
    .map((g) => ({ nom: [...g.noms.entries()].sort((a, b) => b[1] - a[1])[0][0], membres: g.membres }))
    .sort((a, b) => b.membres - a.membres || a.nom.localeCompare(b.nom));
}

/** /admin/schools : écoles « Autre » déclarées (lecture réservée aux admins par la RLS), pour en ajouter au catalogue. */
export async function chargerEcolesAutres(): Promise<EcoleAutre[]> {
  const { data, error } = await supabase
    .from("membres_ecoles")
    .select("etablissement_autre")
    .eq("statut", "renseignee")
    .not("etablissement_autre", "is", null)
    .limit(2000);
  if (error) {
    if (absente(error)) return [];
    throw error;
  }
  return regrouperEcolesAutres(((data ?? []) as { etablissement_autre: string | null }[]).map((l) => l.etablissement_autre ?? ""));
}

/** /admin/schools : rattache à une école tous les membres qui ont tapé ce nom (migration 20270124000094) ; rend leur nombre. */
export async function rattacherEcoleAutre(nom: string, etablissementId: string): Promise<number> {
  const { data, error } = await supabase.rpc("admin_rattacher_ecole", { p_nom: nom, p_etablissement_id: etablissementId });
  if (error) throw error;
  return Number(data ?? 0);
}
