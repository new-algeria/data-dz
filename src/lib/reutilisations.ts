import { supabase } from "./supabase";
import type { Profil } from "./profils";

// Réutilisations : projets open source faits avec les données de data-dz (migration 20261220000059).
// Un membre propose (lien du code obligatoire), l'équipe de modération publie, demande des modifications ou refuse
// (rpc decider_reutilisation). Le site n'écrit que le contenu ; statut et revue sont forcés par la base.

export const TYPES_REUTILISATION = ["analyse", "visualisation", "carte", "application", "notebook", "article", "autre"] as const;
export type TypeReutilisation = (typeof TYPES_REUTILISATION)[number];

export const STATUTS_REUTILISATION = ["en_attente", "modifications_demandees", "publiee", "refusee"] as const;
export type StatutReutilisation = (typeof STATUTS_REUTILISATION)[number];
/** L'auteur peut modifier son projet (et ses données) tant qu'il n'est ni publié ni refusé. */
export const STATUTS_MODIFIABLES: StatutReutilisation[] = ["en_attente", "modifications_demandees"];

/** Même limite que la base (trigger controler_reutilisation). */
export const LIMITE_EN_ATTENTE = 5;
export const TITRE_MIN = 5;
export const TITRE_MAX = 120;
export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 600;
export const AUTEURS_MAX = 300;
export const DONNEES_MAX = 10;
/** Capture : 2 Mo, comme le bucket « reutilisations ». */
export const TAILLE_MAX_IMAGE = 2 * 1024 * 1024;
export const FORMATS_IMAGE = ["image/png", "image/jpeg", "image/webp"];

/** Valeur spéciale du choix de l'établissement : « Autre » (champ libre). */
export const ETABLISSEMENT_AUTRE = "autre";

export interface Etablissement {
  id: string;
  nom: string;
  sigle: string | null;
  ville: string | null;
  actif: boolean;
}

export interface Reutilisation {
  id: string;
  auteur_id: string;
  titre: string;
  description: string;
  type: TypeReutilisation;
  url_code: string;
  url_demo: string | null;
  etablissement_id: string | null;
  etablissement_autre: string | null;
  auteurs: string | null;
  image_url: string | null;
  statut: StatutReutilisation;
  commentaire_moderation: string | null;
  revue_le: string | null;
  publie_le: string | null;
  cree_le: string;
  mis_a_jour_le: string;
  etablissements: Pick<Etablissement, "id" | "nom" | "sigle"> | null;
  profils: Pick<Profil, "pseudo" | "nom_affiche" | "avatar_url"> | null;
  donnees: { dataset_id: string }[];
}

const COLONNES = `
  id, auteur_id, titre, description, type, url_code, url_demo, etablissement_id, etablissement_autre, auteurs, image_url,
  statut, commentaire_moderation, revue_le, publie_le, cree_le, mis_a_jour_le,
  etablissements ( id, nom, sigle ),
  profils!reutilisations_auteur_id_fkey ( pseudo, nom_affiche, avatar_url ),
  donnees:reutilisation_donnees ( dataset_id )
`;

/** Erreur de PostgREST quand la table n'existe pas encore (migration non appliquée). */
export const tableAbsente = (erreur: unknown) => {
  const e = (erreur ?? {}) as { code?: string; message?: string };
  const message = String(e.message ?? "");
  return e.code === "42P01" || e.code === "PGRST205" || (/reutilisations|etablissements/.test(message) && /does not exist|schema cache/i.test(message));
};

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

/** Projets publiés, les plus récents d'abord. */
export async function chargerReutilisationsPubliees(): Promise<Reutilisation[]> {
  const { data, error } = await supabase
    .from("reutilisations")
    .select(COLONNES)
    .eq("statut", "publiee")
    .order("publie_le", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Reutilisation[];
}

/** Projets publiés qui utilisent une donnée (bloc de la fiche). */
export async function chargerReutilisationsDonnee(datasetId: string): Promise<Reutilisation[]> {
  const { data, error } = await supabase
    .from("reutilisations")
    .select(COLONNES.replace("donnees:reutilisation_donnees ( dataset_id )", "donnees:reutilisation_donnees!inner ( dataset_id )"))
    .eq("statut", "publiee")
    .eq("donnees.dataset_id", datasetId)
    .order("publie_le", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Reutilisation[];
}

/** Projets publiés d'un membre (sa page publique). */
export async function chargerReutilisationsMembre(auteurId: string): Promise<Reutilisation[]> {
  const { data, error } = await supabase
    .from("reutilisations")
    .select(COLONNES)
    .eq("statut", "publiee")
    .eq("auteur_id", auteurId)
    .order("publie_le", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Reutilisation[];
}

/** Tous les projets du membre connecté, quel que soit leur statut. */
export async function chargerMesReutilisations(idUtilisateur: string): Promise<Reutilisation[]> {
  const { data, error } = await supabase
    .from("reutilisations")
    .select(COLONNES)
    .eq("auteur_id", idUtilisateur)
    .order("cree_le", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Reutilisation[];
}

/** Un projet visible (publié, à soi, ou pour l'équipe) ; null s'il n'existe pas. */
export async function chargerReutilisation(id: string): Promise<Reutilisation | null> {
  const { data, error } = await supabase.from("reutilisations").select(COLONNES).eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null;
    throw error;
  }
  return data as unknown as Reutilisation | null;
}

/** File de modération : projets d'un statut, les plus anciens d'abord. */
export async function chargerFileReutilisations(statut: StatutReutilisation): Promise<Reutilisation[]> {
  const { data, error } = await supabase
    .from("reutilisations")
    .select(COLONNES)
    .eq("statut", statut)
    .order("cree_le", { ascending: statut !== "publiee" });
  if (error) throw error;
  return (data ?? []) as unknown as Reutilisation[];
}

/** Nombre de projets en attente (badge de la modération). */
export async function compterReutilisationsEnAttente(): Promise<number> {
  const { count, error } = await supabase.from("reutilisations").select("id", { count: "exact", head: true }).eq("statut", "en_attente");
  if (error) throw error;
  return count ?? 0;
}

/** Établissements, actifs seulement sauf pour l'admin. */
export async function chargerEtablissements(tous = false): Promise<Etablissement[]> {
  let requete = supabase.from("etablissements").select("id, nom, sigle, ville, actif").order("nom");
  if (!tous) requete = requete.eq("actif", true);
  const { data, error } = await requete;
  if (error) throw error;
  return (data ?? []) as Etablissement[];
}

// ---------------------------------------------------------------------------
// Formulaire
// ---------------------------------------------------------------------------

export interface ValeursReutilisation {
  titre: string;
  description: string;
  type: TypeReutilisation;
  urlCode: string;
  urlDemo: string;
  /** Identifiant d'un établissement, ETABLISSEMENT_AUTRE ou "" (aucun). */
  etablissement: string;
  etablissementAutre: string;
  auteurs: string;
  donnees: string[];
}

export const valeursVides = (): ValeursReutilisation => ({
  titre: "",
  description: "",
  type: "analyse",
  urlCode: "",
  urlDemo: "",
  etablissement: "",
  etablissementAutre: "",
  auteurs: "",
  donnees: [],
});

export const valeursDepuis = (r: Reutilisation): ValeursReutilisation => ({
  titre: r.titre,
  description: r.description,
  type: r.type,
  urlCode: r.url_code,
  urlDemo: r.url_demo ?? "",
  etablissement: r.etablissement_id ?? (r.etablissement_autre ? ETABLISSEMENT_AUTRE : ""),
  etablissementAutre: r.etablissement_autre ?? "",
  auteurs: r.auteurs ?? "",
  donnees: r.donnees.map((d) => d.dataset_id),
});

/** Adresse https valide (comme la contrainte de la base), sans espace. */
export function urlValide(url: string): boolean {
  const propre = url.trim();
  if (!/^https:\/\/\S+$/i.test(propre) || propre.length > 500) return false;
  try {
    const u = new URL(propre);
    return u.protocol === "https:" && u.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Hébergeurs de code reconnus : on l'affiche (icône, nom), sans refuser les autres. */
const HEBERGEURS: [RegExp, string][] = [
  [/(^|\.)github\.com$/i, "GitHub"],
  [/(^|\.)gitlab\.com$/i, "GitLab"],
  [/(^|\.)kaggle\.com$/i, "Kaggle"],
  [/(^|\.)huggingface\.co$/i, "Hugging Face"],
  [/(^|\.)colab\.research\.google\.com$/i, "Google Colab"],
  [/(^|\.)observablehq\.com$/i, "Observable"],
  [/(^|\.)codeberg\.org$/i, "Codeberg"],
];

export function hebergeurCode(url: string): string | null {
  try {
    const hote = new URL(url).hostname;
    return HEBERGEURS.find(([motif]) => motif.test(hote))?.[1] ?? null;
  } catch {
    return null;
  }
}

export type ChampReutilisation = "titre" | "description" | "urlCode" | "urlDemo" | "etablissementAutre" | "auteurs" | "donnees";
/** Clé i18n de l'erreur de chaque champ (`reutilisations.erreurs.*`). */
export type ErreursReutilisation = Partial<Record<ChampReutilisation, string>>;

export function validerReutilisation(v: ValeursReutilisation): ErreursReutilisation {
  const erreurs: ErreursReutilisation = {};
  const titre = v.titre.trim().length;
  if (titre < TITRE_MIN || titre > TITRE_MAX) erreurs.titre = "titre";
  const description = v.description.trim().length;
  if (description < DESCRIPTION_MIN || description > DESCRIPTION_MAX) erreurs.description = "description";
  if (!urlValide(v.urlCode)) erreurs.urlCode = "url";
  if (v.urlDemo.trim() && !urlValide(v.urlDemo)) erreurs.urlDemo = "url";
  if (v.etablissement === ETABLISSEMENT_AUTRE) {
    const autre = v.etablissementAutre.trim().length;
    if (autre < 2 || autre > 150) erreurs.etablissementAutre = "etablissement";
  }
  if (v.auteurs.trim().length > AUTEURS_MAX) erreurs.auteurs = "auteurs";
  if (v.donnees.length === 0 || v.donnees.length > DONNEES_MAX) erreurs.donnees = "donnees";
  return erreurs;
}

/** Colonnes écrites par le site (les seules qu'un membre a le droit d'écrire). */
export function versColonnes(v: ValeursReutilisation, imageUrl: string | null) {
  const autre = v.etablissement === ETABLISSEMENT_AUTRE;
  return {
    titre: v.titre.trim(),
    description: v.description.trim(),
    type: v.type,
    url_code: v.urlCode.trim(),
    url_demo: v.urlDemo.trim() || null,
    etablissement_id: v.etablissement && !autre ? v.etablissement : null,
    etablissement_autre: autre ? v.etablissementAutre.trim() || null : null,
    auteurs: v.auteurs.trim() || null,
    image_url: imageUrl,
  };
}

/** Nom de l'établissement affiché sous un projet (sigle d'abord, nom en infobulle). */
export function nomEtablissement(r: Pick<Reutilisation, "etablissements" | "etablissement_autre">): { court: string; complet: string } | null {
  if (r.etablissements) return { court: r.etablissements.sigle || r.etablissements.nom, complet: r.etablissements.nom };
  if (r.etablissement_autre) return { court: r.etablissement_autre, complet: r.etablissement_autre };
  return null;
}

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------

/** Vérifie la capture avant l'envoi : null si elle convient, sinon la clé d'erreur. */
export function problemeImage(fichier: Pick<File, "type" | "size">): "format" | "taille" | null {
  if (!FORMATS_IMAGE.includes(fichier.type)) return "format";
  if (fichier.size > TAILLE_MAX_IMAGE * 5) return "taille"; // recadrée ensuite en WebP bien plus léger
  return null;
}

/** Dépose la capture (déjà recadrée) dans reutilisations/<uid>/ et renvoie son URL publique. */
export async function envoyerImage(idUtilisateur: string, image: Blob): Promise<string> {
  const extension = image.type === "image/webp" ? "webp" : image.type === "image/png" ? "png" : "jpg";
  const chemin = `${idUtilisateur}/projet-${Date.now()}.${extension}`;
  const { error } = await supabase.storage.from("reutilisations").upload(chemin, image, { contentType: image.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from("reutilisations").getPublicUrl(chemin).data.publicUrl;
}

/** Chemin de stockage d'une URL publique du bucket (pour la supprimer) ; null si elle vient d'ailleurs. */
export function cheminImage(url: string | null): string | null {
  if (!url) return null;
  const repere = "/storage/v1/object/public/reutilisations/";
  const i = url.indexOf(repere);
  return i === -1 ? null : decodeURIComponent(url.slice(i + repere.length));
}

export async function supprimerImage(url: string | null): Promise<void> {
  const chemin = cheminImage(url);
  if (chemin) await supabase.storage.from("reutilisations").remove([chemin]);
}

/** Remplace les données liées au projet par `donnees` (ajouts puis retraits). */
async function enregistrerDonnees(id: string, avant: string[], donnees: string[]): Promise<void> {
  const ajouts = donnees.filter((d) => !avant.includes(d));
  const retraits = avant.filter((d) => !donnees.includes(d));
  if (ajouts.length) {
    const { error } = await supabase.from("reutilisation_donnees").insert(ajouts.map((dataset_id) => ({ reutilisation_id: id, dataset_id })));
    if (error) throw error;
  }
  if (retraits.length) {
    const { error } = await supabase.from("reutilisation_donnees").delete().eq("reutilisation_id", id).in("dataset_id", retraits);
    if (error) throw error;
  }
}

/** Crée le projet puis ses liens vers les données ; si les liens échouent, le projet est supprimé. */
export async function creerReutilisation(v: ValeursReutilisation, imageUrl: string | null): Promise<string> {
  const { data, error } = await supabase.from("reutilisations").insert(versColonnes(v, imageUrl)).select("id").single();
  if (error) throw error;
  try {
    await enregistrerDonnees(data.id, [], v.donnees);
  } catch (erreur) {
    await supabase.from("reutilisations").delete().eq("id", data.id);
    throw erreur;
  }
  return data.id;
}

export async function modifierReutilisation(r: Reutilisation, v: ValeursReutilisation, imageUrl: string | null): Promise<void> {
  const { error } = await supabase.from("reutilisations").update(versColonnes(v, imageUrl)).eq("id", r.id);
  if (error) throw error;
  await enregistrerDonnees(r.id, r.donnees.map((d) => d.dataset_id), v.donnees);
}

/** Supprime le projet (l'auteur, ou l'équipe) puis sa capture. */
export async function supprimerReutilisation(r: Pick<Reutilisation, "id" | "image_url">): Promise<void> {
  const { error } = await supabase.from("reutilisations").delete().eq("id", r.id);
  if (error) throw error;
  await supprimerImage(r.image_url).catch(() => undefined);
}

export type DecisionReutilisation = "publiee" | "modifications_demandees" | "refusee";

export async function deciderReutilisation(id: string, decision: DecisionReutilisation, commentaire: string | null): Promise<void> {
  const { error } = await supabase.rpc("decider_reutilisation", {
    p_reutilisation_id: id,
    p_decision: decision,
    p_commentaire: commentaire?.trim() || null,
  });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Établissements (admin)
// ---------------------------------------------------------------------------

export async function enregistrerEtablissement(e: { id?: string; nom: string; sigle: string; ville: string; actif: boolean }): Promise<void> {
  const ligne = { nom: e.nom.trim(), sigle: e.sigle.trim() || null, ville: e.ville.trim() || null, actif: e.actif };
  const { error } = e.id
    ? await supabase.from("etablissements").update(ligne).eq("id", e.id)
    : await supabase.from("etablissements").insert(ligne);
  if (error) throw error;
}

export async function supprimerEtablissement(id: string): Promise<void> {
  const { error } = await supabase.from("etablissements").delete().eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Page publique
// ---------------------------------------------------------------------------

export interface FiltresReutilisations {
  type: TypeReutilisation | null;
  etablissement: string | null;
  donnee: string | null;
}

/** Filtre les projets publiés (type, établissement — identifiant ou nom libre —, donnée utilisée). */
export function filtrerReutilisations(liste: Reutilisation[], f: FiltresReutilisations): Reutilisation[] {
  return liste.filter(
    (r) =>
      (!f.type || r.type === f.type) &&
      (!f.etablissement || r.etablissement_id === f.etablissement || nomEtablissement(r)?.court === f.etablissement) &&
      (!f.donnee || r.donnees.some((d) => d.dataset_id === f.donnee))
  );
}

/** Établissements présents dans la liste (pour le filtre), triés par nom court. */
export function etablissementsPresents(liste: Reutilisation[]): { valeur: string; nom: string; complet: string }[] {
  const vus = new Map<string, { valeur: string; nom: string; complet: string }>();
  for (const r of liste) {
    const nom = nomEtablissement(r);
    if (!nom) continue;
    const valeur = r.etablissement_id ?? nom.court;
    if (!vus.has(valeur)) vus.set(valeur, { valeur, nom: nom.court, complet: nom.complet });
  }
  return [...vus.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** Chiffres du haut de page : projets, établissements, données réutilisées. */
export function chiffresReutilisations(liste: Reutilisation[]) {
  return {
    projets: liste.length,
    etablissements: etablissementsPresents(liste).length,
    donnees: new Set(liste.flatMap((r) => r.donnees.map((d) => d.dataset_id))).size,
  };
}
