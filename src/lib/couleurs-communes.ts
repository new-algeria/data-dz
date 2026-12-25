import type { FeatureCollection, GeoJsonObject } from "geojson";
import { aDesCommunes } from "./zones-carte";

/**
 * Cartes de communes colorées selon un chiffre (temps jusqu'à l'hôpital, densité…). Les valeurs sont très étalées
 * (médiane 9 min, maximum 500 min) : des paliers ronds, choisis à la main, se lisent mieux qu'un dégradé continu.
 * Une mesure est proposée dès que sa colonne existe dans le fichier. Textes : `carteCommunes.mesures.<cle>` (fr, en, ar).
 */
export interface MesureCommune {
  cle: string;
  /** Bornes entre les paliers : une valeur égale à une borne passe au palier supérieur. */
  seuils: number[];
  teinte: keyof typeof TEINTES_COMMUNES;
}

/** Une teinte par sujet, du clair au foncé : orange pour un éloignement, vert pour une quantité. */
export const TEINTES_COMMUNES = {
  orange: ["#ffedd5", "#fdba74", "#f4761b", "#bf460f", "#802c10", "#380f05"],
  vert: ["#d1fae5", "#74e3b4", "#22b983", "#0a8460", "#055440", "#02231b"],
};

export const MESURES_COMMUNES: MesureCommune[] = [
  { cle: "temps_voiture_minutes", seuils: [5, 10, 20, 30, 60], teinte: "orange" },
  { cle: "temps_pied_minutes", seuils: [30, 60, 120, 240, 480], teinte: "orange" },
  { cle: "part_pied_plus_60min_pct", seuils: [10, 25, 50, 75, 95], teinte: "orange" },
  { cle: "temps_ville_minutes", seuils: [10, 20, 30, 60, 120], teinte: "orange" },
  { cle: "densite_hab_km2", seuils: [10, 50, 150, 500, 2000], teinte: "vert" },
  { cle: "population_2025", seuils: [5000, 10000, 20000, 50000, 100000], teinte: "vert" },
  { cle: "batiments_par_km2", seuils: [5, 20, 50, 100, 300], teinte: "vert" },
  { cle: "batiments", seuils: [2500, 5000, 10000, 20000, 40000], teinte: "vert" },
  { cle: "surface_moyenne_batiment_m2", seuils: [100, 120, 140, 160, 200], teinte: "vert" },
];

/** Mesures à proposer pour un fichier : vide si ce n'est pas une carte de communes ou si aucune colonne n'est connue. */
export function mesuresCommunes(donnees: GeoJsonObject): MesureCommune[] {
  if (!aDesCommunes(donnees)) return [];
  const { features } = donnees as FeatureCollection;
  return MESURES_COMMUNES.filter(({ cle }) => features.some((feature) => typeof feature.properties?.[cle] === "number"));
}

/** Palier d'une valeur (0 = le plus clair), comme l'expression `step` de la carte. */
export const palierDe = (valeur: number, seuils: number[]) => seuils.filter((seuil) => valeur >= seuil).length;
