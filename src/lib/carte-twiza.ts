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
  /** Vues de la page ; `null` ou absent tant que le compteur n'existe pas. */
  nb_vues?: number | null;
}

/** Thématique du catalogue où la carte apparaît, à côté des vraies données. */
export const CATEGORIE_NETTOYAGE = "environnement";
/** Sa place dans « Nouveau sur data-dz » : rangée à sa date de mise en ligne, comme une donnée, puis elle sort avec le temps. */
export const NOUVEAUTE_NETTOYAGE = { slug: "cleanup", publie_le: "2026-12-31T17:58:14Z" } as const;
/** Photo fournie par le responsable, hébergée avec le site : grande pour l'en-tête, petite pour la carte. */
export const ILLUSTRATION_NETTOYAGE = { grande: "/illustrations/nettoyage.webp", petite: "/illustrations/nettoyage-600.webp" };

export const chargerResumeNettoyage = () => appelerApi<ResumeNettoyage>("/v1/cleanup-map/summary");
export const enregistrerVueNettoyage = () => appelerApi<{ nb_vues: number }>("/v1/cleanup-map/view", { method: "POST" });
export const CLE_RESUME_NETTOYAGE = ["carte-nettoyage", "resume"] as const;
export const chargerCarteNettoyage = () => appelerApi<CarteNettoyage>("/v1/cleanup-map");
export const CLE_CARTE_NETTOYAGE = ["carte-nettoyage"] as const;

/** Rouge, ambre, gris : la taille du point dit la même chose, la couleur n'est jamais seule. */
export const COULEURS_PRIORITE: Record<PrioriteDepot, string> = { haute: "#dc2626", moyenne: "#f59e0b", normale: "#64748b" };

/** Donnée du catalogue derrière chaque information : son image et son nom sont rappelés à côté (barème et fiche d'un dépôt). */
export const DONNEES_UTILISEES = {
  ecole: "ecoles",
  feu: "divisions-administratives",
  sante: "sante",
  plage: "plages",
  pointChaud: "wildfires",
  population: "population-communes",
} as const;
export type DonneeUtilisee = keyof typeof DONNEES_UTILISEES;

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
  priorites: PrioriteDepot[];
  presEcole: boolean;
}
export const SANS_FILTRE: FiltresDepots = { priorites: PRIORITES, presEcole: false };
/** « Près d'une école » : la distance dont on parle partout avec Twiza. */
export const DISTANCE_ECOLE_M = 200;

export const filtrerDepots = (points: DepotTwiza[], { priorites, presEcole }: FiltresDepots) =>
  points.filter((p) => priorites.includes(p.priorite) && (!presEcole || (p.ecole !== null && p.ecole.distance_m <= DISTANCE_ECOLE_M)));

/** Nombre de dépôts de chaque priorité, une fois les autres filtres appliqués. */
export function compterPriorites(points: DepotTwiza[], filtres: FiltresDepots): Record<PrioriteDepot, number> {
  const comptes: Record<PrioriteDepot, number> = { haute: 0, moyenne: 0, normale: 0 };
  for (const p of filtrerDepots(points, { ...filtres, priorites: PRIORITES })) comptes[p.priorite]++;
  return comptes;
}

/** Les moins urgents d'abord : MapLibre dessine dans l'ordre, une priorité haute reste donc au-dessus. */
export const depotsEnGeoJSON = (points: DepotTwiza[], tous: DepotTwiza[]) => {
  const rangs = new Map(tous.map((p, rang) => [p, rang]));
  return {
    type: "FeatureCollection" as const,
    features: [...points].reverse().map((p) => ({
      type: "Feature" as const,
      // `code_wilaya` : la recherche d'une zone (`useZoneCarte`) range le point d'après ce code, plus sûr près des côtes.
      properties: { indice: rangs.get(p) ?? 0, priorite: p.priorite, code_wilaya: p.wilaya?.code ?? null },
      geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
    })),
  };
};

/** Dépôts d'une couche (celle d'une zone, par exemple), du plus au moins prioritaire. */
export const depotsDeCouche = (couche: unknown, tous: DepotTwiza[]): DepotTwiza[] =>
  ((couche as { features?: { properties?: { indice?: number } | null }[] } | null)?.features ?? [])
    .flatMap((f) => (typeof f.properties?.indice === "number" ? [f.properties.indice] : []))
    .sort((a, b) => a - b)
    .flatMap((indice) => (tous[indice] ? [tous[indice]] : []));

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
