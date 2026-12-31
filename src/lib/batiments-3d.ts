import type { Fichier, Ressource } from "./types";

/**
 * Modèles 3D d'une donnée (3D Tiles, un fichier `.3tz` par ville, lu morceau par morceau à travers l'API).
 * Logique de la visionneuse ; le rendu est dans `src/components/fiche/visuel3d/`.
 */
export interface Modele3D {
  /** Nom du fichier (`modele-3d-alger`). */
  id: string;
  /** Ville : clé de `VUES_VILLES` et des textes `modele3d.villes.*`. */
  ville: string;
  url: string;
  taille: number | null;
  /** Modèle privé (aperçu admin) : jeton de session à joindre à chaque tuile, relu quand il expire. */
  jeton?: () => Promise<string>;
}

/** Point regardé à l'ouverture, direction de la caméra (degrés) et distance (mètres). */
export interface Vue {
  lon: number;
  lat: number;
  cap: number;
  inclinaison: number;
  distance: number;
  /** Altitude du point regardé, pour un modèle posé sur son relief (mètres). */
  altitude?: number;
}

/** Vues choisies à la main : le centre historique, là où le bâti est le plus reconnaissable. */
export const VUES_VILLES: Record<string, Vue> = {
  alger: { lon: 3.0595, lat: 36.7705, cap: 215, inclinaison: -28, distance: 3200 },
  oran: { lon: -0.6405, lat: 35.701, cap: 150, inclinaison: -30, distance: 3000 },
  constantine: { lon: 6.6135, lat: 36.3655, cap: 330, inclinaison: -32, distance: 2600 },
  bejaia: { lon: 5.082, lat: 36.7525, cap: 312, inclinaison: -29, distance: 2700 },
  casbah: { lon: 3.0598, lat: 36.7857, cap: 235, inclinaison: -34, distance: 1380, altitude: 40 },
};

/** Mode « Soleil » : le même endroit de plus près et de plus haut, pour voir les ombres dans les rues. */
export const vueSoleil = (vue: Vue): Vue => ({ ...vue, inclinaison: -42, distance: Math.min(900, vue.distance * 0.45) });

/**
 * Modèles qui portent leur propre sol et leur mer : montrés seuls, comme une maquette sur une table, sans carte dessous.
 * Leurs bâtiments sont colorés selon ce qu'ils sont (`genre`), pas selon leur hauteur.
 */
export const MAQUETTES: ReadonlySet<string> = new Set(["casbah"]);

const PREFIXE = /^modele-3d-/;

/**
 * Un modèle n'est montrable que si l'API donne son adresse de lecture (`tileset`) et que sa ville a une vue (la ville est
 * dans le nom du fichier) ; dans l'ordre des vues. `jeton` : donnée non publiée, session jointe à chaque tuile.
 */
export function modeles3D(fichiers: Fichier[], jeton?: Modele3D["jeton"]): Modele3D[] {
  const ordre = Object.keys(VUES_VILLES);
  return fichiers
    .filter((fichier) => fichier.format.toLowerCase() === "3tz" && fichier.tileset)
    .map((fichier) => {
      const id = fichier.nom ?? fichier.id;
      return { id, ville: id.replace(PREFIXE, ""), url: fichier.tileset!, taille: fichier.taille_octets, jeton };
    })
    .filter((modele) => modele.ville in VUES_VILLES)
    .sort((a, b) => ordre.indexOf(a.ville) - ordre.indexOf(b.ville));
}

/** Ville d'un fichier 3D d'après son nom (`modele-3d-oran`, `centre-oran`, `casbah-maquette`) ; `null` si aucune. */
export const villeDuFichier = (nom: string): string | null => nom.toLowerCase().split("-").find((morceau) => morceau in VUES_VILLES) ?? null;

export type TypeFichier = "maquettes" | "web" | "autres";
const FORMATS_MAQUETTE: readonly string[] = ["glb", "obj", "stl"];

/**
 * Fichiers d'une donnée 3D rangés par type : les maquettes à ouvrir dans un logiciel d'abord, puis les modèles pour le
 * web, puis le reste ; dans chaque type, les villes dans l'ordre de la visionneuse. `null` sans maquette : la liste
 * habituelle suffit.
 */
export function rangerParType<T>(elements: T[], lire: (element: T) => { nom: string; formats: string[] }): { type: TypeFichier; elements: T[] }[] | null {
  const typeDe = (element: T): TypeFichier => {
    const formats = lire(element).formats.map((format) => format.toLowerCase());
    return formats.some((format) => FORMATS_MAQUETTE.includes(format)) ? "maquettes" : formats.includes("3tz") ? "web" : "autres";
  };
  const villes = Object.keys(VUES_VILLES);
  const rang = (element: T) => {
    const ville = villeDuFichier(lire(element).nom);
    return ville ? villes.indexOf(ville) : villes.length;
  };
  const types = (["maquettes", "web", "autres"] as const).map((type) => ({ type, elements: elements.filter((element) => typeDe(element) === type).sort((a, b) => rang(a) - rang(b)) }));
  return types[0].elements.length > 0 ? types.filter((groupe) => groupe.elements.length > 0) : null;
}

/** Donnée du catalogue qui porte les modèles. */
export const SLUG_VILLES_3D = "batiments-3d";

/** Ville montrée sur la page de chaque wilaya qui a son modèle. */
export const VILLES_PAR_WILAYA: Record<string, string> = { "06": "bejaia", "16": "alger", "25": "constantine", "31": "oran" };

/** Modèle de la ville d'une wilaya, d'après les fichiers du catalogue ; `null` si elle n'en a pas. */
export function modele3DWilaya(code: string, ressources: Ressource[] | undefined): Modele3D | null {
  const ville = VILLES_PAR_WILAYA[code];
  const ressource = ville && ressources?.find(({ nom }) => nom === `modele-3d-${ville}`);
  const fichier = ressource ? ressource.fichiers.find(({ format, tileset }) => format.toLowerCase() === "3tz" && tileset) : undefined;
  return ressource && fichier ? { id: ressource.nom, ville, url: fichier.tileset!, taille: fichier.taille_octets } : null;
}

/**
 * « Carte » : bâtiments colorés selon leur hauteur, sur OpenStreetMap. « Réaliste » : vraie couleur des toits, façades
 * illustratives, soleil et sol dessiné (`src/lib/sol-3d.ts`). « Soleil » : volumes clairs et ombres d'un jour et d'une
 * heure choisis (`src/lib/soleil.ts`). Le premier est celui par défaut.
 */
export const FONDS_3D = ["carte", "realiste", "soleil"] as const;
export type Fond3D = (typeof FONDS_3D)[number];

/**
 * Direction du soleil (degrés depuis le nord) en mode réaliste : derrière le visiteur, un peu de côté, pour que les
 * façades de la vue de départ soient éclairées. Toujours entre l'est et l'ouest par le sud, là où il est en Algérie.
 */
export function azimutSoleil(cap: number): number {
  const derriere = (cap + 180) % 360;
  if (derriere >= 100 && derriere <= 225) return derriere + 35;
  return derriere < 100 ? 100 : 260;
}

/** Fichier du modèle, à côté de `tileset.json` : même adresse, même version. */
export const adresseVoisine = (tileset: string, nom: string): string => tileset.replace(/tileset\.json(?=$|\?)/, nom);

const CLE_FOND = "data-dz:modele-3d:fond:v1";

/** Dernier fond choisi dans ce navigateur ; carte par défaut. */
export function fondMemorise(): Fond3D {
  try {
    const choix = window.localStorage.getItem(CLE_FOND);
    return FONDS_3D.find((fond) => fond === choix) ?? FONDS_3D[0];
  } catch {
    return FONDS_3D[0];
  }
}

export function memoriserFond(fond: Fond3D): void {
  try {
    window.localStorage.setItem(CLE_FOND, fond);
  } catch {
    // Stockage bloqué : le choix vaut pour cette visite.
  }
}

/** Bornes hautes des classes de hauteur, en mètres : environ 1, 2, 4, 6 et 10 étages, puis au-delà. */
export const SEUILS_HAUTEUR = [4, 7, 13, 19, 31] as const;

/** Une seule teinte par thème ; plus c'est haut, plus la couleur s'éloigne du fond de carte. */
export const TEINTES_HAUTEUR = {
  light: ["#D6EFE3", "#A3DCC3", "#5FC09A", "#259B72", "#0B6B4E", "#053B2C"],
  dark: ["#134E40", "#1B7259", "#2A9C78", "#4CC79B", "#93E6C4", "#E3FFF3"],
} as const;

/** Bâtiment sans hauteur estimée : gris, jamais une couleur de la légende. */
export const TEINTE_INCONNUE = { light: "#C9CDD3", dark: "#5B6472" } as const;

/** Propriété `genre` d'une maquette, écrite par le robot (`scripts/casbah/modele.py` de l'API). */
export const GENRES_MAQUETTE = ["autour", "quartier", "monument", "sol", "mer"] as const;
export type GenreMaquette = (typeof GENRES_MAQUETTE)[number];

export const TEINTES_MAQUETTE: Record<"light" | "dark", Record<GenreMaquette, string>> = {
  light: { autour: "#CDC5B8", quartier: "#FDF6E9", monument: "#0F9F77", sol: "#DCC7A2", mer: "#5DB7CB" },
  dark: { autour: "#6E7480", quartier: "#F3EDE1", monument: "#34D399", sol: "#5A4F40", mer: "#1B5568" },
};

export function conditionsMaquette(theme: "light" | "dark"): [string, string][] {
  const teintes = TEINTES_MAQUETTE[theme];
  return [...GENRES_MAQUETTE.slice(1).map((genre, i): [string, string] => ["${genre} === " + (i + 1), `color('${teintes[genre]}')`]), ["true", `color('${teintes.autour}')`]];
}

/** Mode « Soleil » : un plâtre clair, comme une maquette d'architecte ; à peine plus blanc en hauteur, pour séparer les toits. */
export const PLATRES = ["#E6DAC6", "#EDE3D2", "#F3EBDD", "#F8F2E8", "#FCF8F1", "#FFFDFA"] as const;

/** Conditions de couleur au format « 3D Tiles Styling ». Une hauteur inconnue vaut `undefined` (valeur « noData » du modèle). */
export function conditionsCouleur(teintes: readonly string[], inconnue: string): [string, string][] {
  return [
    ["${hauteur} === undefined", `color('${inconnue}')`],
    ...SEUILS_HAUTEUR.map((seuil, i): [string, string] => ["${hauteur} < " + seuil, `color('${teintes[i]}')`]),
    ["true", `color('${teintes[teintes.length - 1]}')`],
  ];
}

/** Environ 3 m par étage : la relation observée à Alger entre hauteur estimée et étages connus dans OpenStreetMap. */
export function etagesEstimes(hauteur: number): number {
  return Math.max(1, Math.round((hauteur - 1) / 3));
}

/** Ce que la visionneuse prépare : le programme 3D, les bâtiments, puis le sol du mode réaliste. */
export type EtapeChargement = "moteur" | "batiments" | "sol";
export interface Avancement {
  etape: EtapeChargement;
  /** De 0 à 1 ; `null` : durée inconnue. */
  part: number | null;
}

/**
 * Part déjà faite d'un chargement dont on ne connaît que ce qui reste, et dont la file grandit en route.
 * Jamais en arrière, et jamais tout à fait 1 : c'est la fin réelle qui retire l'indicateur.
 */
export function suiviAvancement(): (reste: number) => number {
  let maximum = 0;
  let part = 0;
  return (reste) => {
    maximum = Math.max(maximum, reste);
    if (maximum > 0) part = Math.max(part, Math.min(0.97, 1 - reste / maximum));
    return part;
  };
}
