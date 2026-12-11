import { supabase } from "./supabase";
import type { TexteMultilingue } from "./types";
import { localeNombres } from "./fichiers";

// Défis data-dz pour les écoles (migration 20261231000070). Un défi = un thème et une période ; pendant la période,
// un membre rattache son projet (réutilisation) au défi. Après la clôture, le jury de l'équipe désigne lauréats et
// mentions (table defis_laureats, écrite par les admins seulement).

export interface Defi {
  id: string;
  slug: string;
  titre: TexteMultilingue;
  description: TexteMultilingue;
  regles: TexteMultilingue;
  debut: string;
  fin: string;
  resultats_le: string | null;
  donnees: string[];
  publie: boolean;
}

export const PRIX_DEFI = ["laureat", "mention"] as const;
export type PrixDefi = (typeof PRIX_DEFI)[number];

export interface PrixAttribue {
  defi_id: string;
  reutilisation_id: string;
  prix: PrixDefi;
  ordre: number;
  mot_jury: string | null;
}

/** a_venir → en_cours → jury (clôturé, prix pas encore donnés) → termine (prix donnés). */
export type EtatDefi = "a_venir" | "en_cours" | "jury" | "termine";

const COLONNES = "id, slug, titre, description, regles, debut, fin, resultats_le, donnees, publie";
const JOUR = 86_400_000;
/** Mêmes limites que la base. */
export const DONNEES_DEFI_MAX = 12;
export const MOT_JURY_MAX = 400;
export const TITRE_DEFI_MAX = 120;

/** Erreur de PostgREST quand les tables des défis n'existent pas encore (migration non appliquée). */
export const defisAbsents = (erreur: unknown) => {
  const e = (erreur ?? {}) as { code?: string; message?: string };
  const message = String(e.message ?? "");
  return e.code === "42P01" || e.code === "PGRST205" || (/defis/.test(message) && /does not exist|schema cache/i.test(message));
};

// ---------------------------------------------------------------------------
// Logique pure
// ---------------------------------------------------------------------------

export function etatDefi(defi: Pick<Defi, "debut" | "fin">, nbPrix: number, maintenant = Date.now()): EtatDefi {
  if (maintenant < Date.parse(defi.debut)) return "a_venir";
  if (maintenant <= Date.parse(defi.fin)) return "en_cours";
  return nbPrix > 0 ? "termine" : "jury";
}

/** Jours avant la clôture (le jour même compte pour 1), 0 une fois clôturé. */
export function joursRestants(defi: Pick<Defi, "fin">, maintenant = Date.now()): number {
  const reste = Date.parse(defi.fin) - maintenant;
  return reste <= 0 ? 0 : Math.ceil(reste / JOUR);
}

/** Défis qui acceptent des projets maintenant (publiés et en cours), la clôture la plus proche d'abord. */
export function defisOuverts<D extends Pick<Defi, "debut" | "fin" | "publie">>(defis: D[], maintenant = Date.now()): D[] {
  return defis
    .filter((d) => d.publie && etatDefi(d, 0, maintenant) === "en_cours")
    .sort((a, b) => Date.parse(a.fin) - Date.parse(b.fin));
}

/**
 * Défi montré en premier sur /challenges : celui en cours (clôture la plus proche), sinon le prochain, sinon le
 * dernier clôturé.
 */
export function defiMisEnAvant<D extends Pick<Defi, "debut" | "fin">>(defis: D[], maintenant = Date.now()): D | null {
  const enCours = defis.filter((d) => etatDefi(d, 0, maintenant) === "en_cours").sort((a, b) => Date.parse(a.fin) - Date.parse(b.fin));
  if (enCours[0]) return enCours[0];
  const aVenir = defis.filter((d) => etatDefi(d, 0, maintenant) === "a_venir").sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  if (aVenir[0]) return aVenir[0];
  return [...defis].sort((a, b) => Date.parse(b.fin) - Date.parse(a.fin))[0] ?? null;
}

/** Règles : une par ligne, lignes vides retirées. */
export const lignesRegles = (texte: string): string[] =>
  texte
    .split(/\r?\n/)
    .map((ligne) => ligne.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

/** Prix triés : lauréats puis mentions, chacun dans l'ordre du jury. */
export function prixTries<P extends Pick<PrixAttribue, "prix" | "ordre">>(prix: P[]): P[] {
  return [...prix].sort((a, b) => PRIX_DEFI.indexOf(a.prix) - PRIX_DEFI.indexOf(b.prix) || a.ordre - b.ordre);
}

/** Date AAAA-MM-JJ (champ du formulaire) → début ou fin de journée à Alger (UTC+1, sans heure d'été). */
export const debutJournee = (date: string) => `${date}T00:00:00+01:00`;
export const finJournee = (date: string) => `${date}T23:59:59+01:00`;

/** Horodatage → AAAA-MM-JJ du jour à Alger (pour remplir le formulaire). */
export function jourAlger(horodatage: string): string {
  const d = new Date(Date.parse(horodatage) + 3_600_000);
  return d.toISOString().slice(0, 10);
}

export type ChampDefi = "slug" | "titre" | "dates" | "donnees";

export interface ValeursDefi {
  slug: string;
  titre: TexteMultilingue;
  description: TexteMultilingue;
  regles: TexteMultilingue;
  debut: string;
  fin: string;
  resultats: string;
  donnees: string[];
  publie: boolean;
}

/** Vérifie le formulaire de l'admin : renvoie les champs en erreur (mêmes règles que la base). */
export function validerDefi(v: ValeursDefi): ChampDefi[] {
  const erreurs: ChampDefi[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug) || v.slug.length < 3 || v.slug.length > 60) erreurs.push("slug");
  const titre = (v.titre.fr ?? "").trim().length;
  if (titre < 3 || titre > TITRE_DEFI_MAX) erreurs.push("titre");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.debut) || !/^\d{4}-\d{2}-\d{2}$/.test(v.fin) || v.fin < v.debut) erreurs.push("dates");
  if (v.donnees.length > DONNEES_DEFI_MAX) erreurs.push("donnees");
  return erreurs;
}

const nettoyerTexte = (texte: TexteMultilingue): TexteMultilingue =>
  Object.fromEntries(Object.entries(texte).map(([langue, valeur]) => [langue, (valeur ?? "").trim()]).filter(([, valeur]) => valeur));

export function versLigneDefi(v: ValeursDefi) {
  return {
    slug: v.slug,
    titre: nettoyerTexte(v.titre),
    description: nettoyerTexte(v.description),
    regles: nettoyerTexte(v.regles),
    debut: debutJournee(v.debut),
    fin: finJournee(v.fin),
    resultats_le: v.resultats || null,
    donnees: v.donnees,
    publie: v.publie,
  };
}

export const valeursDefi = (d?: Defi): ValeursDefi => ({
  slug: d?.slug ?? "",
  titre: { ...(d?.titre ?? {}) },
  description: { ...(d?.description ?? {}) },
  regles: { ...(d?.regles ?? {}) },
  debut: d ? jourAlger(d.debut) : "",
  fin: d ? jourAlger(d.fin) : "",
  resultats: d?.resultats_le ?? "",
  donnees: [...(d?.donnees ?? [])],
  publie: d?.publie ?? false,
});

// ---------------------------------------------------------------------------
// Lecture et écriture
// ---------------------------------------------------------------------------

/** Défis publiés (`tous` : aussi les brouillons, pour l'admin), les plus récents d'abord. */
export async function chargerDefis(tous = false): Promise<Defi[]> {
  let requete = supabase.from("defis").select(COLONNES).order("debut", { ascending: false });
  if (!tous) requete = requete.eq("publie", true);
  const { data, error } = await requete;
  if (error) throw error;
  return (data ?? []) as unknown as Defi[];
}

/** Prix d'un défi, ou de tous les défis visibles si `defiId` est absent. */
export async function chargerPrix(defiId?: string): Promise<PrixAttribue[]> {
  let requete = supabase.from("defis_laureats").select("defi_id, reutilisation_id, prix, ordre, mot_jury");
  if (defiId) requete = requete.eq("defi_id", defiId);
  const { data, error } = await requete;
  if (error) throw error;
  return (data ?? []) as PrixAttribue[];
}

/** Prix gagnés par les projets d'un membre (badge « Lauréat d'un défi »). */
export async function compterPrixMembre(auteurId: string): Promise<number> {
  const { count, error } = await supabase
    .from("defis_laureats")
    .select("reutilisation_id, reutilisations!inner(auteur_id)", { count: "exact", head: true })
    .eq("reutilisations.auteur_id", auteurId);
  if (error) throw error;
  return count ?? 0;
}

export async function enregistrerDefi(v: ValeursDefi, id?: string): Promise<void> {
  const ligne = versLigneDefi(v);
  const { error } = id ? await supabase.from("defis").update(ligne).eq("id", id) : await supabase.from("defis").insert(ligne);
  if (error) throw error;
}

export async function supprimerDefi(id: string): Promise<void> {
  const { error } = await supabase.from("defis").delete().eq("id", id);
  if (error) throw error;
}

export async function attribuerPrix(p: Omit<PrixAttribue, "mot_jury"> & { mot_jury: string }): Promise<void> {
  const { error } = await supabase
    .from("defis_laureats")
    .upsert({ ...p, mot_jury: p.mot_jury.trim() || null }, { onConflict: "defi_id,reutilisation_id" });
  if (error) throw error;
}

export async function retirerPrix(defiId: string, reutilisationId: string): Promise<void> {
  const { error } = await supabase.from("defis_laureats").delete().eq("defi_id", defiId).eq("reutilisation_id", reutilisationId);
  if (error) throw error;
}

/** Date d'un défi, dans la langue affichée et à l'heure d'Alger (« 31 mars 2027 »). */
export const dateDefi = (date: string, langue: string) =>
  new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "long", timeZone: "Africa/Algiers" }).format(
    new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00+01:00` : date)
  );
