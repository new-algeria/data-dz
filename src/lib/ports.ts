/**
 * « Les ports algériens » (`activite-ports-algerie`) : la côte, les ports et leurs bateaux. Fonctions pures.
 * Les colonnes sont celles de `scripts/ports/contenu.ts` de l'API ; les neuf ports et leur place sur la carte viennent de
 * `carte-ports.json` (`python3 scripts/carte-ports.py`), les photos de `photos-ports.json`.
 */
import carte from "./carte-ports.json";
import photos from "./photos-ports.json";

type Ligne = Record<string, unknown>;
type Langue = "fr" | "en" | "ar";

/** Ordre des couleurs dans les barres : deux genres voisins restent distincts pour un daltonien. */
export const NAVIRES = ["porte_conteneurs", "navires_citernes", "cargos", "vraquiers", "rouliers"] as const;
export type Navire = (typeof NAVIRES)[number];
export const COULEURS_NAVIRES: Record<Navire, string> = {
  porte_conteneurs: "#3987e5",
  navires_citernes: "#d95926",
  cargos: "#199e70",
  vraquiers: "#c98500",
  rouliers: "#d55181",
};

export const MESURES = ["escales", "dechargees_t", "chargees_t"] as const;
export type Mesure = (typeof MESURES)[number];

/** Un bateau dessiné sur la carte pour tant d'escales dans l'année. */
export const ESCALES_PAR_BATEAU = 150;

export interface PortAnnee {
  port: string;
  nom: string;
  codeWilaya: string;
  annee: number;
  escales: number;
  dechargees_t: number;
  chargees_t: number;
  navires: Record<Navire, number>;
}

export interface PhotoPort {
  /** Fichier Wikimedia Commons ; null pour une image fournie par l'équipe. */
  fichier: string | null;
  image: string;
  /** Null tant que l'auteur n'est pas connu : jamais un nom deviné. */
  auteur: string | null;
  licence: string | null;
  page: string | null;
  /** Un dessin du port, à présenter comme tel. */
  illustration?: boolean;
  /** Point important de la photo (`object-position`). */
  cadrage?: string;
}

export const CARTE_PORTS = carte as {
  largeur: number;
  hauteur: number;
  algerie: string;
  voisins: string;
  ports: Record<string, { x: number; y: number; routes: number[][] }>;
};
export const PHOTOS_PORTS = photos as Record<string, PhotoPort>;
/** Petite copie de la photo, pour les cartes. */
export const petitePhoto = (photo: PhotoPort) => photo.image.replace(/\.webp$/, "-480.webp");

/** Fichier annuel de la donnée : sa présence remplace la carte à points par la vue de la côte. */
export const fichierPorts = <F extends { nom: string | null; format: string }>(slug: string, fichiers: F[]): F | null =>
  slug === "activite-ports-algerie" ? (fichiers.find((f) => f.format.toLowerCase() === "json" && f.nom?.replace(/\.json$/i, "") === "trafic-annuel-par-port") ?? null) : null;

const nombre = (valeur: unknown) => (typeof valeur === "number" && Number.isFinite(valeur) ? valeur : 0);
/** Seul nom qui change en anglais. */
const NOMS_ANGLAIS: Record<string, string> = { Alger: "Algiers" };

/** Lignes connues de la carte, du port qui reçoit le plus d'escales à celui qui en reçoit le moins. */
export function lirePorts(lignes: Ligne[], langue: Langue): PortAnnee[] {
  return lignes
    .filter((l) => typeof l.port === "string" && l.port in CARTE_PORTS.ports && typeof l.annee === "number")
    .map((l) => {
      const port = String(l.port);
      return {
        port,
        nom: langue === "ar" && typeof l.port_ar === "string" ? l.port_ar : langue === "en" ? (NOMS_ANGLAIS[port] ?? port) : port,
        codeWilaya: String(l.code_wilaya ?? "").padStart(2, "0"),
        annee: nombre(l.annee),
        escales: nombre(l.escales),
        dechargees_t: nombre(l.dechargees_t),
        chargees_t: nombre(l.chargees_t),
        navires: Object.fromEntries(NAVIRES.map((n) => [n, nombre(l[`escales_${n}`])])) as Record<Navire, number>,
      };
    })
    .sort((a, b) => a.annee - b.annee || b.escales - a.escales);
}

export const anneesDe = (ports: PortAnnee[]) => [...new Set(ports.map((p) => p.annee))].sort((a, b) => a - b);
export const totalDe = (ports: PortAnnee[], mesure: Mesure) => ports.reduce((somme, p) => somme + p[mesure], 0);

/** Bateaux à dessiner pour un port : un par tranche d'escales (au moins un), répartis entre les genres (plus forts restes). */
export function bateauxDe({ escales, navires }: Pick<PortAnnee, "escales" | "navires">): Navire[] {
  const total = NAVIRES.reduce((somme, n) => somme + navires[n], 0);
  if (escales <= 0 || total <= 0) return [];
  const places = Math.max(1, Math.round(escales / ESCALES_PAR_BATEAU));
  const parts = NAVIRES.map((navire) => ({ navire, exact: (navires[navire] / total) * places }));
  const reste = places - parts.reduce((somme, p) => somme + Math.floor(p.exact), 0);
  const arrondis = new Set([...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, reste).map((p) => p.navire));
  return parts.flatMap(({ navire, exact }) => Array<Navire>(Math.floor(exact) + (arrondis.has(navire) ? 1 : 0)).fill(navire));
}

/** Genre de bateau qui domine : au moins 40 % des escales et nettement devant le suivant, sinon null (« un peu de tout »). */
export function specialiteDe({ navires }: Pick<PortAnnee, "navires">): Navire | null {
  const total = NAVIRES.reduce((somme, n) => somme + navires[n], 0);
  const [premier, second] = [...NAVIRES].sort((a, b) => navires[b] - navires[a]);
  if (total === 0 || navires[premier] / total < 0.4 || navires[premier] < navires[second] * 1.15) return null;
  return premier;
}

/** « Un bateau toutes les 6 heures » : en moyenne sur l'année. */
export function rythmeDe(escales: number, annee: number): { unite: "minutes" | "heures" | "jours"; nombre: number } | null {
  if (escales <= 0) return null;
  const heures = ((annee % 4 === 0 ? 366 : 365) * 24) / escales;
  if (heures < 2) return { unite: "minutes", nombre: Math.round((heures * 60) / 5) * 5 };
  if (heures < 48) return { unite: "heures", nombre: Math.round(heures) };
  return { unite: "jours", nombre: Math.round(heures / 24) };
}

/** Évolution en % arrondie, ou null sans point de départ. */
export const evolutionDe = (fin: number, debut: number | undefined) => (debut ? Math.round((100 * (fin - debut)) / debut) : null);

/** Tonnes estimées : millions avec une décimale, sinon arrondies au millier (jamais une précision qu'elles n'ont pas). */
export const tonnesDe = (tonnes: number): { unite: "millions" | "tonnes"; nombre: number } =>
  tonnes >= 999_500 ? { unite: "millions", nombre: Math.round(tonnes / 1e5) / 10 } : { unite: "tonnes", nombre: Math.round(tonnes / 1000) * 1000 };
