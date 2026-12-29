import type { Fichier } from "./types";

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
  /** En-têtes d’accès pour les modèles privés (aperçu admin). */
  headers?: Record<string, string>;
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

/** Un modèle n'est montrable que si l'API donne son adresse de lecture (`tileset`) et que sa ville a une vue. */
export function modeles3D(fichiers: Fichier[]): Modele3D[] {
  const ordre = Object.keys(VUES_VILLES);
  return fichiers
    .filter((fichier) => fichier.format.toLowerCase() === "3tz" && fichier.tileset)
    .map((fichier) => {
      const id = fichier.nom ?? fichier.id;
      return { id, ville: id.replace(PREFIXE, ""), url: fichier.tileset!, taille: fichier.taille_octets };
    })
    .filter((modele) => modele.ville in VUES_VILLES)
    .sort((a, b) => ordre.indexOf(a.ville) - ordre.indexOf(b.ville));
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
