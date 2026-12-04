import { supabase } from "./supabase";
import { fonctionAbsente } from "./contributions";

/** Périodes proposées sur la page /admin/analytics. */
export const PERIODES = ["7j", "30j", "90j", "12m", "tout"] as const;
export type Periode = (typeof PERIODES)[number];
export type Pas = "day" | "week" | "month";

export interface Intervalle {
  debut: Date;
  fin: Date;
  pas: Pas;
}

const JOUR = 86_400_000;

/** Premier jour d'enregistrement des statistiques datées (migration 20261120000032), heure d'Alger. */
export const DEBUT_STATISTIQUES = new Date("2026-11-20T00:00:00+01:00");

/** Pas lisible selon la durée : jour jusqu'à 2 mois, semaine jusqu'à 1 an, mois au-delà. */
export function pasPourDuree(debut: Date, fin: Date): Pas {
  const jours = (fin.getTime() - debut.getTime()) / JOUR;
  return jours <= 62 ? "day" : jours <= 366 ? "week" : "month";
}

/** Bornes et pas d'agrégation d'une période se terminant maintenant (fin exclue). */
export function intervallePeriode(periode: Periode, maintenant = new Date()): Intervalle {
  const fin = new Date(maintenant.getTime());
  switch (periode) {
    case "7j":
      return { debut: new Date(fin.getTime() - 7 * JOUR), fin, pas: "day" };
    case "30j":
      return { debut: new Date(fin.getTime() - 30 * JOUR), fin, pas: "day" };
    case "90j":
      return { debut: new Date(fin.getTime() - 90 * JOUR), fin, pas: "week" };
    case "12m": {
      const debut = new Date(fin.getTime());
      debut.setUTCFullYear(debut.getUTCFullYear() - 1);
      return { debut, fin, pas: "month" };
    }
    case "tout": {
      const debut = DEBUT_STATISTIQUES.getTime() < fin.getTime() ? DEBUT_STATISTIQUES : new Date(fin.getTime() - JOUR);
      return { debut, fin, pas: pasPourDuree(debut, fin) };
    }
  }
}

export const estPeriode = (valeur: string | null): valeur is Periode => PERIODES.includes(valeur as Periode);

export interface PointSerie {
  periode: string;
  vues: number;
  telechargements: number;
}

export interface DonneeTop {
  slug: string;
  titre: Record<string, string> | null;
  vues: number;
  telechargements: number;
}

export interface Repartition {
  dimension: "format" | "origine";
  valeur: string;
  nombre: number;
}

export interface CompteTelechargements {
  utilisateur_id: string;
  pseudo: string | null;
  nom_affiche: string | null;
  avatar_url: string | null;
  telechargements: number;
  donnees: number;
  dernier: string;
}

export interface TelechargementCompte {
  cree_le: string;
  slug: string;
  titre: Record<string, string> | null;
  fichier: string | null;
  format: string | null;
}

/** Migration `20261120000032_evenements_donnees.sql` pas encore appliquée. */
export class MigrationAnalyticsAbsente extends Error {
  constructor() {
    super("migration_analytics_absente");
  }
}

/** Les compteurs Postgres (bigint) arrivent parfois en chaîne : on les ramène en nombres. */
export const enNombre = (valeur: unknown) => (typeof valeur === "number" ? valeur : Number(valeur ?? 0) || 0);

async function appelerRpc<T>(nom: string, parametres: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await supabase.rpc(nom, parametres);
  if (error) {
    if (fonctionAbsente(error)) throw new MigrationAnalyticsAbsente();
    throw error;
  }
  return (data as T[] | null) ?? [];
}

const bornes = ({ debut, fin }: Intervalle) => ({ p_debut: debut.toISOString(), p_fin: fin.toISOString() });

export async function chargerSerie(intervalle: Intervalle): Promise<PointSerie[]> {
  const lignes = await appelerRpc<PointSerie>("analytics_series", { ...bornes(intervalle), p_pas: intervalle.pas });
  return lignes.map((l) => ({ periode: l.periode, vues: enNombre(l.vues), telechargements: enNombre(l.telechargements) }));
}

export async function chargerTopDonnees(intervalle: Intervalle, limite = 10): Promise<DonneeTop[]> {
  const lignes = await appelerRpc<DonneeTop>("analytics_top_donnees", { ...bornes(intervalle), p_limite: limite });
  return lignes.map((l) => ({ ...l, vues: enNombre(l.vues), telechargements: enNombre(l.telechargements) }));
}

export async function chargerRepartition(intervalle: Intervalle): Promise<Repartition[]> {
  const lignes = await appelerRpc<Repartition>("analytics_repartition", bornes(intervalle));
  return lignes.map((l) => ({ ...l, nombre: enNombre(l.nombre) }));
}

export async function chargerComptes(intervalle: Intervalle, limite = 50): Promise<CompteTelechargements[]> {
  const lignes = await appelerRpc<CompteTelechargements>("analytics_comptes", { ...bornes(intervalle), p_limite: limite });
  return lignes.map((l) => ({ ...l, telechargements: enNombre(l.telechargements), donnees: enNombre(l.donnees) }));
}

export async function chargerTelechargementsCompte(utilisateurId: string, intervalle: Intervalle): Promise<TelechargementCompte[]> {
  return appelerRpc<TelechargementCompte>("analytics_compte", { p_utilisateur: utilisateurId, ...bornes(intervalle) });
}

/** Totaux de la période, calculés sur la série. */
export function totauxSerie(serie: PointSerie[]) {
  return serie.reduce((t, p) => ({ vues: t.vues + p.vues, telechargements: t.telechargements + p.telechargements }), { vues: 0, telechargements: 0 });
}

/** Libellé court d'un point de la série selon le pas (jour « 20 nov. », mois « nov. 2026 »). */
export function libellePeriode(iso: string, pas: Pas, locale: string): string {
  const date = new Date(iso);
  const options: Intl.DateTimeFormatOptions =
    pas === "month" ? { month: "short", year: "numeric", timeZone: "Africa/Algiers" } : { day: "numeric", month: "short", timeZone: "Africa/Algiers" };
  return new Intl.DateTimeFormat(locale, options).format(date);
}

/** Part en pourcentage, arrondie (0 si le total est nul). */
export const part = (nombre: number, total: number) => (total > 0 ? Math.round((nombre / total) * 100) : 0);

/** Compteurs cumulés d'une donnée du catalogue (avant et depuis les statistiques datées). */
export interface DonneeCumul {
  slug: string;
  titre: Record<string, string> | null;
  nb_vues?: number;
  nb_telechargements?: number;
}

/** Totaux cumulés du catalogue et données les plus téléchargées (puis les plus vues), sans les données à zéro. */
export function cumulsCatalogue(donnees: DonneeCumul[], limite = 10) {
  const lignes = donnees.map((d) => ({ slug: d.slug, titre: d.titre, vues: enNombre(d.nb_vues), telechargements: enNombre(d.nb_telechargements) }));
  const totaux = lignes.reduce((t, l) => ({ vues: t.vues + l.vues, telechargements: t.telechargements + l.telechargements }), { vues: 0, telechargements: 0 });
  const top = lignes
    .filter((l) => l.vues > 0 || l.telechargements > 0)
    .sort((x, y) => y.telechargements - x.telechargements || y.vues - x.vues || x.slug.localeCompare(y.slug))
    .slice(0, limite);
  return { totaux, top };
}

/**
 * Vues ou téléchargements comptés avant le suivi détaillé (20 novembre 2026) : compteur cumulé du catalogue moins
 * ce que la table datée a enregistré. Arrondi à la centaine inférieure (au-delà de 100) : c'est une indication.
 * `null` s'il n'y a rien à signaler.
 */
export function avantSuivi(cumul: number, detaille: number): number | null {
  const ecart = Math.max(0, enNombre(cumul) - enNombre(detaille));
  const arrondi = ecart >= 100 ? Math.floor(ecart / 100) * 100 : ecart;
  return arrondi > 0 ? arrondi : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Statistiques avancées (migration 20261207000046_statistiques_avancees.sql)
// ---------------------------------------------------------------------------------------------------------------

/** Migration `20261207000046_statistiques_avancees.sql` pas encore appliquée (sections avancées seulement). */
export class MigrationAvanceeAbsente extends Error {
  constructor() {
    super("migration_statistiques_avancees_absente");
  }
}

/** Fonction ou table absente : la migration avancée manque. */
const objetAbsent = (erreur: { code?: string } | null) => fonctionAbsente(erreur) || erreur?.code === "PGRST205" || erreur?.code === "42P01";

async function appelerRpcAvance<T>(nom: string, parametres: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await supabase.rpc(nom, parametres);
  if (error) {
    if (objetAbsent(error)) throw new MigrationAvanceeAbsente();
    throw error;
  }
  return (data as T[] | null) ?? [];
}

/** Période précédente de même durée (se termine où commence la période affichée). */
export function intervallePrecedent({ debut, fin, pas }: Intervalle): Intervalle {
  const duree = fin.getTime() - debut.getTime();
  return { debut: new Date(debut.getTime() - duree), fin: new Date(debut.getTime()), pas };
}

/** La période précédente est-elle entièrement couverte par le suivi détaillé ? Sinon, comparer tromperait. */
export const comparaisonPossible = (intervalle: Intervalle) => intervallePrecedent(intervalle).debut.getTime() >= DEBUT_STATISTIQUES.getTime();

/** Évolution en pourcentage arrondi ; `null` si la période précédente est à zéro (pas de pourcentage honnête). */
export function variation(actuel: number, precedent: number): number | null {
  if (!(precedent > 0)) return null;
  return Math.round(((actuel - precedent) / precedent) * 100);
}

/** Vues et téléchargements de chaque donnée sur une période. */
export async function chargerDonneesPeriode(intervalle: Intervalle): Promise<DonneeTop[]> {
  const lignes = await appelerRpcAvance<DonneeTop>("analytics_donnees", bornes(intervalle));
  return lignes.map((l) => ({ ...l, vues: enNombre(l.vues), telechargements: enNombre(l.telechargements) }));
}

export const totauxDonnees = (donnees: DonneeTop[]) =>
  donnees.reduce((t, d) => ({ vues: t.vues + d.vues, telechargements: t.telechargements + d.telechargements }), { vues: 0, telechargements: 0 });

export interface Tendance extends DonneeTop {
  /** Téléchargements de la période précédente. */
  avant: number;
  /** Téléchargements gagnés. */
  gain: number;
  /** Évolution en %, `null` si la donnée n'avait aucun téléchargement avant (nouvelle venue). */
  evolution: number | null;
}

/** Données dont les téléchargements progressent le plus par rapport à la période précédente. */
export function tendances(actuelles: DonneeTop[], precedentes: DonneeTop[], limite = 8): Tendance[] {
  const avant = new Map(precedentes.map((d) => [d.slug, d.telechargements]));
  return actuelles
    .map((d) => {
      const precedent = avant.get(d.slug) ?? 0;
      return { ...d, avant: precedent, gain: d.telechargements - precedent, evolution: variation(d.telechargements, precedent) };
    })
    .filter((d) => d.gain > 0)
    .sort((x, y) => y.gain - x.gain || y.telechargements - x.telechargements || x.slug.localeCompare(y.slug))
    .slice(0, limite);
}

/** Données très vues mais peu téléchargées (moins d'un téléchargement pour 10 vues) : fiche à revoir ? */
export function interetSansTelechargement(donnees: DonneeTop[], vuesMinimum = 10, limite = 8): (DonneeTop & { taux: number })[] {
  return donnees
    .filter((d) => d.vues >= vuesMinimum && d.telechargements / d.vues < 0.1)
    .map((d) => ({ ...d, taux: part(d.telechargements, d.vues) }))
    .sort((x, y) => y.vues - x.vues || x.slug.localeCompare(y.slug))
    .slice(0, limite);
}

/** Données du catalogue qui n'ont eu ni vue ni téléchargement sur la période, par titre. */
export function donneesDormantes<T extends { slug: string; titre: Record<string, string> | null }>(
  catalogue: T[],
  actives: DonneeTop[],
  titre: (d: T) => string,
): T[] {
  const vues = new Set(actives.filter((d) => d.vues > 0 || d.telechargements > 0).map((d) => d.slug));
  return catalogue.filter((d) => !vues.has(d.slug)).sort((x, y) => titre(x).localeCompare(titre(y)));
}

export interface CaseHeure {
  /** 1 = lundi … 7 = dimanche. */
  jour: number;
  heure: number;
  vues: number;
  telechargements: number;
}

export async function chargerHeures(intervalle: Intervalle): Promise<CaseHeure[]> {
  const lignes = await appelerRpcAvance<CaseHeure>("analytics_heures", bornes(intervalle));
  return lignes.map((l) => ({ jour: enNombre(l.jour), heure: enNombre(l.heure), vues: enNombre(l.vues), telechargements: enNombre(l.telechargements) }));
}

/** Grille 7 × 24 (lundi d'abord, heure d'Alger) de l'activité (vues + téléchargements), et son maximum. */
export function grilleHeures(cases: CaseHeure[]) {
  const grille = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const c of cases) {
    if (c.jour >= 1 && c.jour <= 7 && c.heure >= 0 && c.heure <= 23) grille[c.jour - 1][c.heure] += c.vues + c.telechargements;
  }
  const maximum = Math.max(0, ...grille.flat());
  return { grille, maximum };
}

/** Intensité 0 à 4 d'une case (0 = rien), proportionnelle au maximum. */
export const intensite = (valeur: number, maximum: number) => (valeur <= 0 || maximum <= 0 ? 0 : Math.min(4, Math.ceil((valeur / maximum) * 4)));

export interface SemaineMembres {
  semaine: string;
  inscrits: number;
  inscrits_actifs: number;
  actifs: number;
  revenants: number;
}

export async function chargerMembres(intervalle: Intervalle): Promise<SemaineMembres[]> {
  const lignes = await appelerRpcAvance<SemaineMembres>("analytics_membres", bornes(intervalle));
  return lignes.map((l) => ({
    semaine: l.semaine,
    inscrits: enNombre(l.inscrits),
    inscrits_actifs: enNombre(l.inscrits_actifs),
    actifs: enNombre(l.actifs),
    revenants: enNombre(l.revenants),
  }));
}

/** Totaux des semaines : inscrits, part des inscrits qui ont téléchargé au moins une fois. */
export function bilanMembres(semaines: SemaineMembres[]) {
  const inscrits = semaines.reduce((s, l) => s + l.inscrits, 0);
  const actifs = semaines.reduce((s, l) => s + l.inscrits_actifs, 0);
  return { inscrits, inscritsActifs: actifs, activation: part(actifs, inscrits) };
}

/** Limite quotidienne de téléchargements de l'API (`LIMITE_TELECHARGEMENTS_JOUR`). */
export const LIMITE_JOUR = 50;
/** À partir de combien de téléchargements dans la journée un compte est « à surveiller ». */
export const SEUIL_SURVEILLANCE = 20;

export interface CompteDuJour extends CompteTelechargements {
  bloque: boolean;
}

export async function chargerComptesDuJour(minimum = SEUIL_SURVEILLANCE): Promise<CompteDuJour[]> {
  const lignes = await appelerRpcAvance<CompteDuJour>("analytics_comptes_du_jour", { p_minimum: minimum });
  return lignes.map((l) => ({ ...l, telechargements: enNombre(l.telechargements), donnees: enNombre(l.donnees), bloque: Boolean(l.bloque) }));
}

export interface RechercheSansResultat {
  terme: string;
  nombre: number;
  jours: number;
  dernier: string;
}

export async function chargerRecherches(intervalle: Intervalle, limite = 30): Promise<RechercheSansResultat[]> {
  const lignes = await appelerRpcAvance<RechercheSansResultat>("analytics_recherches", { ...bornes(intervalle), p_limite: limite });
  return lignes.map((l) => ({ ...l, nombre: enNombre(l.nombre), jours: enNombre(l.jours) }));
}

export interface Repere {
  id: number;
  /** AAAA-MM-JJ (jour d'Alger). */
  jour: string;
  libelle: string;
}

export const LONGUEUR_MAX_REPERE = 80;

export async function chargerReperes(intervalle: Intervalle): Promise<Repere[]> {
  const { data, error } = await supabase
    .from("analytics_reperes")
    .select("id, jour, libelle")
    .gte("jour", jourAlger(intervalle.debut))
    .lte("jour", jourAlger(intervalle.fin))
    .order("jour");
  if (error) {
    if (objetAbsent(error)) throw new MigrationAvanceeAbsente();
    throw error;
  }
  return (data as Repere[] | null) ?? [];
}

export async function ajouterRepere(jour: string, libelle: string): Promise<void> {
  const { error } = await supabase.from("analytics_reperes").insert({ jour, libelle: libelle.trim().slice(0, LONGUEUR_MAX_REPERE) });
  if (error) throw error;
}

export async function supprimerRepere(id: number): Promise<void> {
  const { error } = await supabase.from("analytics_reperes").delete().eq("id", id);
  if (error) throw error;
}

/** Date AAAA-MM-JJ d'un instant, à l'heure d'Alger. */
export const jourAlger = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers" }).format(date);

/**
 * Place chaque repère sur le point de la série qui contient son jour (dernier point qui commence au plus tard ce
 * jour-là). Les repères d'un même point sont regroupés. Renvoie l'indice du point et les libellés.
 */
export function reperesSurSerie(reperes: Repere[], serie: { periode: string }[]): { indice: number; libelles: string[] }[] {
  const debuts = serie.map((p) => jourAlger(new Date(p.periode)));
  const parIndice = new Map<number, string[]>();
  for (const repere of reperes) {
    let indice = -1;
    debuts.forEach((debut, i) => {
      if (debut <= repere.jour) indice = i;
    });
    if (indice < 0) continue;
    parIndice.set(indice, [...(parIndice.get(indice) ?? []), repere.libelle]);
  }
  return [...parIndice].sort(([a], [b]) => a - b).map(([indice, libelles]) => ({ indice, libelles }));
}

/** Échappe une cellule CSV (séparateur « ; », lu tel quel par Excel en français et par Google Sheets). */
const celluleCsv = (valeur: unknown) => {
  const texte = valeur === null || valeur === undefined ? "" : String(valeur);
  return /[";\n\r]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
};

/** Contenu CSV : ligne d'en-tête puis une ligne par élément, précédé d'un BOM pour que les accents passent dans Excel. */
export function versCsv(entetes: string[], lignes: unknown[][]): string {
  return `\uFEFF${[entetes, ...lignes].map((ligne) => ligne.map(celluleCsv).join(";")).join("\r\n")}\r\n`;
}

/** Message d'erreur d'une section de /admin/analytics selon la migration qui manque. */
export const messageErreurAnalytics = (erreur: unknown, t: (cle: string) => string) =>
  erreur instanceof MigrationAvanceeAbsente ? t("analytics.migrationAvancee") : erreur instanceof MigrationAnalyticsAbsente ? t("analytics.migration") : t("analytics.erreur");

/** Fait télécharger un CSV par le navigateur (aucun envoi). */
export function telechargerCsv(nomFichier: string, contenu: string) {
  const url = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
