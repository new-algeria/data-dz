/**
 * Quelle donnée a servi à en calculer une autre.
 *
 * Liste tenue à la main d'après le code des robots (dépôt de l'API, `scripts/`) : un lien n'existe que si le robot
 * lit vraiment un fichier de la donnée `source` pour produire la donnée `cible`. Jamais de lien deviné (même thème,
 * même sujet…). Un nouveau robot qui lit une donnée du catalogue ajoute sa ligne ici.
 */

/** À quoi sert la donnée source (textes `liens.raisons.<type>`). */
export type TypeLien = "decoupage" | "localisation" | "chefsLieux" | "contour" | "population" | "reprise";

export interface LienDonnees {
  /** Donnée lue. */
  source: string;
  /** Donnée calculée avec elle. */
  cible: string;
  type: TypeLien;
}

const TERRITOIRES = "divisions-administratives";

const depuis = (source: string, type: TypeLien, cibles: string[]): LienDonnees[] => cibles.map((cible) => ({ source, cible, type }));

export const LIENS_DONNEES: LienDonnees[] = [
  // Chiffres répartis dans les limites des wilayas ou des communes (grilles, tronçons, bâtiments).
  ...depuis(TERRITOIRES, "decoupage", [
    "population-wilayas",
    "population-communes",
    "acces-soins-communes",
    "acces-villes-communes",
    "batiments-communes",
    "batiments-3d",
    "routes-algerie",
    "relief-wilayas",
    "sols-wilayas",
    "surfaces-brulees-algerie",
    "forets-wilayas",
    "occupation-sol-wilayas",
    "neige-algerie",
    "poussieres-wilayas",
    "vegetation-wilayas",
    "barrage-vert-algerie",
    "climat-futur-wilayas",
    "secheresse",
    "surface-batie-wilayas",
    "lumieres-nuit-wilayas",
    "potentiel-solaire-wilayas",
    "potentiel-eolien-wilayas",
    "reserves-eau-grace",
    "temperature-mer-algerie",
  ]),
  // Lieux ou points rangés dans leur wilaya.
  ...depuis(TERRITOIRES, "localisation", [
    "seismes-algerie",
    "wildfires",
    "antennes-mobiles-algerie",
    "torcheres-gaz-algerie",
    "emissions-gaz-effet-de-serre-algerie",
    "recherche-scientifique-algerie",
    "patrimoine-unesco-algerie",
    "barrages-surface-eau",
    "transports-urbains-algerie",
    "noms-de-rues",
    "cites-de-logements",
    // Robot OpenStreetMap (`scripts/osm/`) : wilaya de chaque objet.
    "gas-stations",
    "dams",
    "plages",
    "bibliotheques",
    "terrains-de-football",
    "town-halls",
    "police-stations",
    "courthouses",
    "government-offices",
    "medical-practices",
    "kindergartens",
    "markets-supermarkets",
    "parks",
    "ports-marinas",
    "power-plants",
    "water-towers",
    "bureaux-de-poste",
  ]),
  ...depuis(TERRITOIRES, "chefsLieux", ["temperatures-wilayas", "horaires-priere-ramadan"]),
  ...depuis(TERRITOIRES, "contour", ["pollution-atmospherique-algerie"]),
  // Chiffres ramenés au nombre d'habitants.
  ...depuis("population-wilayas", "population", ["lumieres-nuit-wilayas", "surface-batie-wilayas", "routes-algerie"]),
  ...depuis("population-communes", "population", ["batiments-communes"]),
  // Chiffres repris tels quels.
  ...depuis("commerce-exterieur-algerie", "reprise", ["partenaires-algerie"]),
  ...depuis("faune-algerie", "reprise", ["animaux-algerie"]),
];

/** Données qui ont servi à calculer `slug`. */
export const calculeeAvec = (slug: string): LienDonnees[] => LIENS_DONNEES.filter((lien) => lien.cible === slug);

/** Données calculées avec `slug`. */
export const utiliseePar = (slug: string): LienDonnees[] => LIENS_DONNEES.filter((lien) => lien.source === slug);

export const estReliee = (slug: string): boolean => LIENS_DONNEES.some((lien) => lien.source === slug || lien.cible === slug);
