import { appelerApi } from "@/lib/api";

/**
 * Carte « Où nettoyer en premier ? » (/cleanup) : dépôts sauvages signalés sur Twiza, croisés par l'API avec nos données
 * (`GET /v1/cleanup-map`, `src/lib/twiza.ts` de l'API). Le navigateur ne contacte jamais Twiza.
 */
export type PrioriteDepot = "haute" | "moyenne" | "normale";
export const PRIORITES: PrioriteDepot[] = ["haute", "moyenne", "normale"];

export interface DepotTwiza {
  lon: number;
  lat: number;
  signale_le: string | null;
  signalements: number;
  confirmations: number;
  action_prevue: boolean;
  score: number;
  priorite: PrioriteDepot;
  ecole: { nom: string | null; nom_ar: string | null; lon: number; lat: number; distance_m: number; nombre_500m: number } | null;
  sante: { nom: string | null; nom_ar: string | null; distance_m: number } | null;
  plage: { nom: string | null; distance_m: number } | null;
  feu: { niveau: "fort" | "moyen" | "faible"; ha_par_an: number } | null;
  point_chaud: boolean;
  commune: { nom: string; nom_ar: string | null; population: number | null } | null;
  wilaya: { code: string; nom: string; nom_ar: string | null } | null;
}

export interface CarteNettoyage {
  lu_le: string;
  periode_feux: { debut: number; fin: number };
  points: DepotTwiza[];
}

/** Chiffres clés, pour la carte de l'accueil et l'en-tête de la page. */
export interface ResumeNettoyage {
  lu_le: string;
  depots: number;
  priorite_haute: number;
  wilayas: number;
}

/** Thématique du catalogue où la carte apparaît, à côté des vraies données. */
export const CATEGORIE_NETTOYAGE = "environnement";
/** Photo fournie par le responsable, hébergée avec le site : grande pour l'en-tête, petite pour la carte. */
export const ILLUSTRATION_NETTOYAGE = { grande: "/illustrations/nettoyage.webp", petite: "/illustrations/nettoyage-600.webp" };

export const chargerResumeNettoyage = () => appelerApi<ResumeNettoyage>("/v1/cleanup-map/summary");
export const CLE_RESUME_NETTOYAGE = ["carte-nettoyage", "resume"] as const;
export const chargerCarteNettoyage = () => appelerApi<CarteNettoyage>("/v1/cleanup-map");
export const CLE_CARTE_NETTOYAGE = ["carte-nettoyage"] as const;

/** Rouge, ambre, gris : la taille du point dit la même chose, la couleur n'est jamais seule. */
export const COULEURS_PRIORITE: Record<PrioriteDepot, string> = { haute: "#dc2626", moyenne: "#f59e0b", normale: "#64748b" };

/**
 * Barème affiché sous la carte : le même que `BAREME` de l'API (`src/lib/twiza.ts`), les deux changent ensemble.
 * `cle` : texte `nettoyage.bareme.<cle>`.
 */
export const BAREME_NETTOYAGE = [
  { cle: "ecole", points: 50 },
  { cle: "feu", points: 20 },
  { cle: "sante", points: 15 },
  { cle: "plage", points: 10 },
  { cle: "pointChaud", points: 5 },
] as const;

export interface FiltresDepots {
  wilaya: string | null;
  priorites: PrioriteDepot[];
  presEcole: boolean;
}
export const SANS_FILTRE: FiltresDepots = { wilaya: null, priorites: PRIORITES, presEcole: false };
/** « Près d'une école » : la distance dont on parle partout avec Twiza. */
export const DISTANCE_ECOLE_M = 200;

export const filtrerDepots = (points: DepotTwiza[], { wilaya, priorites, presEcole }: FiltresDepots) =>
  points.filter((p) => (!wilaya || p.wilaya?.code === wilaya) && priorites.includes(p.priorite) && (!presEcole || (p.ecole !== null && p.ecole.distance_m <= DISTANCE_ECOLE_M)));

/** Nombre de dépôts de chaque priorité, une fois les autres filtres appliqués. */
export function compterPriorites(points: DepotTwiza[], filtres: FiltresDepots): Record<PrioriteDepot, number> {
  const comptes: Record<PrioriteDepot, number> = { haute: 0, moyenne: 0, normale: 0 };
  for (const p of filtrerDepots(points, { ...filtres, priorites: PRIORITES })) comptes[p.priorite]++;
  return comptes;
}

/** Wilayas qui ont au moins un dépôt, par code (jamais par nombre : on signale plus là où l'on participe plus). */
export function wilayasDesDepots(points: DepotTwiza[]): { code: string; nom: string; nom_ar: string | null }[] {
  const parCode = new Map(points.flatMap((p) => (p.wilaya ? [[p.wilaya.code, p.wilaya] as const] : [])));
  return [...parCode.values()].sort((a, b) => a.code.localeCompare(b.code));
}

/** [ouest, sud, est, nord] des dépôts, ou `null` s'il n'y en a pas. */
export function empriseDepots(points: DepotTwiza[]): [number, number, number, number] | null {
  if (points.length === 0) return null;
  return points.reduce<[number, number, number, number]>(
    ([o, s, e, n], p) => [Math.min(o, p.lon), Math.min(s, p.lat), Math.max(e, p.lon), Math.max(n, p.lat)],
    [Infinity, Infinity, -Infinity, -Infinity]
  );
}

/** Les moins urgents d'abord : MapLibre dessine dans l'ordre, une priorité haute reste donc au-dessus. */
export const depotsEnGeoJSON = (points: DepotTwiza[], tous: DepotTwiza[]) => ({
  type: "FeatureCollection" as const,
  features: [...points].reverse().map((p) => ({
    type: "Feature" as const,
    properties: { indice: tous.indexOf(p), priorite: p.priorite },
    geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
  })),
});

/** Nom dans la langue de la page, sinon l'autre. */
export const nomLieu = (lieu: { nom: string | null; nom_ar?: string | null }, langue: string) => (langue.startsWith("ar") ? (lieu.nom_ar ?? lieu.nom) : (lieu.nom ?? lieu.nom_ar ?? null));

const sansAccents = (texte: string) => texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** « Tigzirt · Tizi Ouzou » ; « Béjaïa » seulement si la commune porte le nom de sa wilaya, même écrit sans accents. */
export function lieuDepot({ commune, wilaya }: DepotTwiza, langue: string): string {
  const nomWilaya = wilaya && nomLieu(wilaya, langue);
  const nomCommune = commune && nomLieu(commune, langue);
  if (!nomWilaya || !nomCommune) return nomCommune || nomWilaya || "";
  return sansAccents(nomCommune) === sansAccents(nomWilaya) ? nomWilaya : `${nomCommune} · ${nomWilaya}`;
}
