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
}

/** Vues choisies à la main : le centre historique, là où le bâti est le plus reconnaissable. */
export const VUES_VILLES: Record<string, Vue> = {
  alger: { lon: 3.0595, lat: 36.7705, cap: 215, inclinaison: -28, distance: 3200 },
  oran: { lon: -0.6405, lat: 35.701, cap: 150, inclinaison: -30, distance: 3000 },
  constantine: { lon: 6.6135, lat: 36.3655, cap: 330, inclinaison: -32, distance: 2600 },
};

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

/** Donnée du catalogue qui porte les modèles. */
export const SLUG_VILLES_3D = "batiments-3d";

/** Ville montrée sur la page de chaque wilaya qui a son modèle. */
export const VILLES_PAR_WILAYA: Record<string, string> = { "16": "alger", "25": "constantine", "31": "oran" };

/** Modèle de la ville d'une wilaya, d'après les fichiers du catalogue ; `null` si elle n'en a pas. */
export function modele3DWilaya(code: string, ressources: Ressource[] | undefined): Modele3D | null {
  const ville = VILLES_PAR_WILAYA[code];
  const ressource = ville && ressources?.find(({ nom }) => nom === `modele-3d-${ville}`);
  const fichier = ressource ? ressource.fichiers.find(({ format, tileset }) => format.toLowerCase() === "3tz" && tileset) : undefined;
  return ressource && fichier ? { id: ressource.nom, ville, url: fichier.tileset!, taille: fichier.taille_octets } : null;
}

/** Ce qu'on voit sous les bâtiments ; le premier est celui par défaut. */
export const FONDS_3D = ["carte", "satellite"] as const;
export type Fond3D = (typeof FONDS_3D)[number];

/**
 * Sentinel-2 cloudless 2016 d'EOX, sous CC BY 4.0 : la seule année à la fois libre et complète sur l'Algérie (2018 et
 * après : usage non commercial). Un pixel fait 10 m : au-delà du niveau 14, l'image est seulement agrandie.
 */
export const SATELLITE = { url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg", niveauMax: 14 };

const CLE_FOND = "data-dz:modele-3d:fond:v1";

/** Dernier fond choisi dans ce navigateur ; carte par défaut. */
export function fondMemorise(): Fond3D {
  try {
    return window.localStorage.getItem(CLE_FOND) === "satellite" ? "satellite" : FONDS_3D[0];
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

/** Conditions de couleur au format « 3D Tiles Styling ». Une hauteur inconnue vaut `undefined` (valeur « noData » du modèle). */
export function conditionsCouleur(theme: "light" | "dark"): [string, string][] {
  const teintes = TEINTES_HAUTEUR[theme];
  return [
    ["${hauteur} === undefined", `color('${TEINTE_INCONNUE[theme]}')`],
    ...SEUILS_HAUTEUR.map((seuil, i): [string, string] => ["${hauteur} < " + seuil, `color('${teintes[i]}')`]),
    ["true", `color('${teintes[teintes.length - 1]}')`],
  ];
}

/** Environ 3 m par étage : la relation observée à Alger entre hauteur estimée et étages connus dans OpenStreetMap. */
export function etagesEstimes(hauteur: number): number {
  return Math.max(1, Math.round((hauteur - 1) / 3));
}
