import { supabase } from "./supabase";

/**
 * Logos, familles et codes MESRS des établissements (migration 20261223000062).
 * Le logo sert à reconnaître une école ; il est déposé par un admin et n'indique aucun partenariat.
 */

export const FAMILLES_ETABLISSEMENT = [
  "informatique",
  "polytechnique",
  "ingenierie",
  "sciences",
  "sante",
  "architecture",
  "commerce",
  "universite",
  "autre",
] as const;
export type FamilleEtablissement = (typeof FAMILLES_ETABLISSEMENT)[number];

export const BUCKET_LOGOS = "logos-etablissements";
export const TAILLE_MAX_LOGO = 512 * 1024;
export const FORMATS_LOGO = ["image/png", "image/jpeg", "image/webp"];

/** Ce qu'il faut d'un établissement pour afficher son logo (ou, à défaut, son sigle). */
export interface IdentiteEtablissement {
  nom: string;
  sigle: string | null;
  logo_url?: string | null;
}

export interface EtablissementAvecCodes extends IdentiteEtablissement {
  id: string;
  famille?: FamilleEtablissement | null;
  codes_mesrs?: string[] | null;
}

/** Deux à trois lettres pour la pastille sans logo : le sigle (« ESI-SBA » → « ESI »), sinon les initiales du nom. */
export function initialesEtablissement(e: Pick<IdentiteEtablissement, "nom" | "sigle">): string {
  const sigle = e.sigle?.trim();
  if (sigle) return sigle.split(/[-\s]/)[0].slice(0, 5).toUpperCase();
  const mots = e.nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[\s'’-]+/)
    .filter((mot) => mot.length > 2 && !/^(des|del|les|une|the|and|pour|sur)$/i.test(mot));
  return (mots.length ? mots.slice(0, 3).map((mot) => mot[0]) : [e.nom.trim()[0] ?? "?"]).join("").toUpperCase();
}

/** Lit « P04, p42 ; W93 » (champ de l'admin) en codes valides, sans doublon. */
export function lireCodesMesrs(texte: string): string[] {
  const codes = texte
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter((code) => /^[A-Z0-9]{2,4}$/.test(code));
  return [...new Set(codes)].slice(0, 10);
}

/** Vérifie un logo avant l'envoi : null s'il convient, sinon la clé d'erreur. Pas de SVG (peut porter du script). */
export function problemeLogo(fichier: Pick<File, "type" | "size">): "format" | "taille" | null {
  if (!FORMATS_LOGO.includes(fichier.type)) return "format";
  if (fichier.size > TAILLE_MAX_LOGO) return "taille";
  return null;
}

/** Range des établissements par famille (ordre de FAMILLES_ETABLISSEMENT, sans famille à la fin), puis par sigle ou nom. */
export function regrouperParFamille<T extends Pick<EtablissementAvecCodes, "nom" | "sigle" | "famille">>(
  liste: T[],
  langue = "fr"
): { famille: FamilleEtablissement | null; etablissements: T[] }[] {
  const collateur = new Intl.Collator(langue, { sensitivity: "base", numeric: true });
  const rang = (famille: FamilleEtablissement | null | undefined) => (famille ? FAMILLES_ETABLISSEMENT.indexOf(famille) : FAMILLES_ETABLISSEMENT.length);
  const groupes = new Map<FamilleEtablissement | null, T[]>();
  for (const e of [...liste].sort((a, b) => rang(a.famille) - rang(b.famille) || collateur.compare(a.sigle || a.nom, b.sigle || b.nom))) {
    const famille = e.famille ?? null;
    groupes.set(famille, [...(groupes.get(famille) ?? []), e]);
  }
  return [...groupes].map(([famille, etablissements]) => ({ famille, etablissements }));
}

/**
 * Écoles d'un fichier de séries (format long avec `code_etablissement`, ex. moyennes minimales du BAC) : pour chaque
 * établissement dont un code MESRS apparaît, les séries (valeurs de `colonneSerie`) qui le concernent, dans l'ordre du
 * fichier. Rien si le fichier n'a pas de code d'établissement.
 */
export function ecolesDesSeries<T extends EtablissementAvecCodes>(
  lignes: Record<string, unknown>[],
  etablissements: T[],
  colonneSerie = "indicateur"
): { etablissement: T; series: string[] }[] {
  const seriesParCode = new Map<string, string[]>();
  for (const ligne of lignes) {
    const code = ligne.code_etablissement;
    const serie = ligne[colonneSerie];
    if (typeof code !== "string" || typeof serie !== "string" || !serie) continue;
    const liste = seriesParCode.get(code.toUpperCase()) ?? [];
    if (!liste.includes(serie)) liste.push(serie);
    seriesParCode.set(code.toUpperCase(), liste);
  }
  if (seriesParCode.size === 0) return [];
  const resultat: { etablissement: T; series: string[] }[] = [];
  for (const etablissement of etablissements) {
    const series = [...new Set((etablissement.codes_mesrs ?? []).flatMap((code) => seriesParCode.get(code.toUpperCase()) ?? []))];
    if (series.length) resultat.push({ etablissement, series });
  }
  return resultat;
}

/** Vrai si un fichier relie ses séries à des établissements (colonne `code_etablissement`, ex. moyennes du BAC). */
export const aDesEcoles = (lignes: Record<string, unknown>[]) => lignes.some((ligne) => typeof ligne.code_etablissement === "string");

/** Série suivante d'une école qui en a plusieurs (un second clic passe à la suivante). */
export function serieSuivante(series: string[], courante: string | null): string {
  const indice = courante ? series.indexOf(courante) : -1;
  return series[(indice + 1) % series.length];
}

// ---------------------------------------------------------------------------
// Stockage (admin)
// ---------------------------------------------------------------------------

/** Dépose un logo dans logos-etablissements/<id>/ et renvoie son URL publique. */
export async function envoyerLogo(idEtablissement: string, fichier: Blob): Promise<string> {
  const extension = fichier.type === "image/webp" ? "webp" : fichier.type === "image/png" ? "png" : "jpg";
  const chemin = `${idEtablissement}/logo-${Date.now()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET_LOGOS).upload(chemin, fichier, { contentType: fichier.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from(BUCKET_LOGOS).getPublicUrl(chemin).data.publicUrl;
}

/** Chemin de stockage d'une URL publique du bucket des logos ; null si elle vient d'ailleurs. */
export function cheminLogo(url: string | null | undefined): string | null {
  if (!url) return null;
  const repere = `/storage/v1/object/public/${BUCKET_LOGOS}/`;
  const i = url.indexOf(repere);
  return i === -1 ? null : decodeURIComponent(url.slice(i + repere.length));
}

export async function supprimerLogo(url: string | null | undefined): Promise<void> {
  const chemin = cheminLogo(url);
  if (chemin) await supabase.storage.from(BUCKET_LOGOS).remove([chemin]);
}
