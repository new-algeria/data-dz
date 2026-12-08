import liste from "./themes-wilaya.json";
import { appelerApi } from "./api";
import { rangDe, type ChiffresWilayas, type DonneeParWilaya, type WilayaChiffres } from "./wilayas";

/**
 * Pages « un thème dans une wilaya » (/wilayas/31-oran/pharmacies) : ce que les gens cherchent sur Google
 * (« pharmacies Oran »). Chaque page a son propre contenu (nombre, rang, comparaison par habitant, communes,
 * classement autour de la wilaya) ; sous `SEUIL_INDEXATION` lieux, elle reste visible mais n'est pas indexée.
 * Liste partagée avec scripts/generer-sitemap.mjs (themes-wilaya.json).
 */

export interface ThemeWilaya {
  /** Segment d'URL, en anglais. */
  id: string;
  /** Donnée du catalogue comptée par /v1/wilayas. */
  slug: string;
  /** Le fichier porte une colonne `commune` et `wilaya_code` (GeoAlgeria) : liste des communes possible. */
  communes: boolean;
}

export const THEMES_WILAYA: readonly ThemeWilaya[] = liste;

/** En dessous, la page n'est pas indexée (contenu trop maigre : « 1 station-service à … »). */
export const SEUIL_INDEXATION = 5;

export const themeDepuisId = (id: string | undefined): ThemeWilaya | null => THEMES_WILAYA.find((theme) => theme.id === id) ?? null;

export const themeDeLaDonnee = (slug: string): ThemeWilaya | null => THEMES_WILAYA.find((theme) => theme.slug === slug) ?? null;

export const indexable = (nombre: number) => nombre >= SEUIL_INDEXATION;

export interface ChiffreTheme {
  donnee: DonneeParWilaya;
  nombre: number;
  rang: number;
  /** Wilayas qui en ont au moins un. */
  wilayasCouvertes: number;
  part: number;
  pour100k: number | null;
  pour100kNational: number | null;
  /** Habitants pour un lieu (« 1 pharmacie pour 3 900 habitants »), arrondi. */
  habitantsParLieu: number | null;
}

/** Chiffres d'un thème dans une wilaya, ou `null` si l'API ne compte pas encore cette donnée. */
export function chiffreTheme(chiffres: ChiffresWilayas, slug: string, code: string): ChiffreTheme | null {
  const donnee = chiffres.donnees.find((d) => d.slug === slug);
  if (!donnee) return null;
  const codes = chiffres.wilayas.map((w) => w.code);
  const nombre = donnee.comptes[code] ?? 0;
  const population = chiffres.wilayas.find((w) => w.code === code)?.population?.valeur ?? null;
  const populationTotale = chiffres.wilayas.reduce((somme, w) => somme + (w.population?.valeur ?? 0), 0);
  const complete = chiffres.wilayas.every((w) => w.population);
  return {
    donnee,
    nombre,
    rang: rangDe(donnee.comptes, code, codes),
    wilayasCouvertes: codes.filter((autre) => (donnee.comptes[autre] ?? 0) > 0).length,
    part: donnee.total > 0 ? (nombre / donnee.total) * 100 : 0,
    pour100k: population ? (nombre / population) * 100_000 : null,
    pour100kNational: complete && populationTotale > 0 ? (donnee.total / populationTotale) * 100_000 : null,
    habitantsParLieu: population && nombre > 0 ? Math.round(population / nombre) : null,
  };
}

export interface LigneClassement {
  wilaya: WilayaChiffres;
  nombre: number;
  rang: number;
  pour100k: number | null;
}

/** Classement des 69 wilayas pour une donnée (nombre décroissant, ex æquo par code). */
export function classementTheme(chiffres: ChiffresWilayas, slug: string): LigneClassement[] {
  const donnee = chiffres.donnees.find((d) => d.slug === slug);
  if (!donnee) return [];
  const codes = chiffres.wilayas.map((w) => w.code);
  return chiffres.wilayas
    .map((wilaya) => {
      const nombre = donnee.comptes[wilaya.code] ?? 0;
      const population = wilaya.population?.valeur ?? 0;
      return { wilaya, nombre, rang: rangDe(donnee.comptes, wilaya.code, codes), pour100k: population > 0 ? (nombre / population) * 100_000 : null };
    })
    .sort((a, b) => b.nombre - a.nombre || a.wilaya.code.localeCompare(b.wilaya.code));
}

/** Les wilayas autour de celle-ci dans le classement (`rayon` de chaque côté, décalé aux extrémités). */
export function autourDansClassement(classement: LigneClassement[], code: string, rayon = 2): LigneClassement[] {
  const indice = classement.findIndex((ligne) => ligne.wilaya.code === code);
  if (indice < 0) return [];
  const taille = Math.min(classement.length, rayon * 2 + 1);
  const debut = Math.max(0, Math.min(indice - rayon, classement.length - taille));
  return classement.slice(debut, debut + taille);
}

export interface CommuneTheme {
  commune: string;
  nombre: number;
}

/** Nombre de lieux par commune (colonne `commune` des fichiers GeoAlgeria), le plus grand d'abord ; lignes sans commune ignorées. */
export function communesDepuisLignes(lignes: { commune?: unknown }[]): CommuneTheme[] {
  const comptes = new Map<string, number>();
  for (const ligne of lignes) {
    const commune = typeof ligne.commune === "string" ? ligne.commune.trim() : "";
    if (commune) comptes.set(commune, (comptes.get(commune) ?? 0) + 1);
  }
  return [...comptes.entries()]
    .map(([commune, nombre]) => ({ commune, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.commune.localeCompare(b.commune, "fr"));
}

/** Pages lues au plus pour la liste des communes (1 000 lignes chacune : 3 000 lieux couvrent toutes les wilayas). */
const PAGES_COMMUNES = 3;

/** Lieux d'une wilaya par commune, lus par l'API publique (`/data?wilaya=&fields=commune`). */
export async function chargerCommunesTheme(slug: string, fichier: string, code: string): Promise<CommuneTheme[]> {
  const lignes: { commune?: unknown }[] = [];
  for (let page = 0; page < PAGES_COMMUNES; page++) {
    const parametres = new URLSearchParams({ file: fichier, wilaya: code, fields: "commune", geometry: "none", limit: "1000", offset: String(page * 1000) });
    const reponse = await appelerApi<{ data: { commune?: unknown }[]; pagination?: { total?: number } }>(
      `/v1/datasets/${encodeURIComponent(slug)}/data?${parametres}`
    );
    lignes.push(...reponse.data);
    if (reponse.data.length < 1000 || lignes.length >= (reponse.pagination?.total ?? 0)) break;
  }
  return communesDepuisLignes(lignes);
}
