import type { TypeReutilisation } from "./reutilisations";

/**
 * Idées de projets proposées sur /reuses aux étudiants en manque de sujet. Chaque idée s'appuie sur des données du
 * catalogue (slugs) ; ses textes sont dans `reutilisations.idees.liste.<id>.{titre, texte}` (fr / en / ar).
 */
export interface IdeeProjet {
  id: string;
  type: TypeReutilisation;
  /** Données utilisées, la principale d'abord (c'est elle que précoche « Je me lance »). */
  slugs: string[];
}

export const IDEES_PROJETS: IdeeProjet[] = [
  { id: "orientationBac", type: "application", slugs: ["moyennes-min-orientation-bac-2026", "enseignement-superieur"] },
  { id: "pharmacies", type: "carte", slugs: ["pharmacies", "population-wilayas", "acces-soins-communes"] },
  { id: "barrages", type: "notebook", slugs: ["barrages-surface-eau", "secheresse"] },
  { id: "chaleur", type: "visualisation", slugs: ["temperatures-wilayas", "climat-futur-wilayas"] },
  { id: "barrageVert", type: "analyse", slugs: ["barrage-vert-algerie", "vegetation-wilayas"] },
  { id: "solaire", type: "carte", slugs: ["potentiel-solaire-wilayas", "potentiel-eolien-wilayas"] },
  { id: "lumieres", type: "analyse", slugs: ["lumieres-nuit-wilayas", "population-wilayas"] },
  { id: "recherche", type: "visualisation", slugs: ["recherche-scientifique-algerie"] },
  { id: "medailles", type: "application", slugs: ["medailles-olympiques-algerie"] },
  { id: "emissions", type: "notebook", slugs: ["emissions-gaz-effet-de-serre-algerie"] },
];

export const IDEES_AFFICHEES = 6;

/**
 * Idées dont la donnée principale est publiée (jamais de lien vers une fiche absente), avec seulement les données
 * secondaires publiées elles aussi. Tant que le catalogue n'est pas chargé (`publies` vide), aucune idée.
 */
export function ideesDisponibles(publies: ReadonlySet<string>, idees = IDEES_PROJETS, max = IDEES_AFFICHEES): IdeeProjet[] {
  return idees
    .filter((idee) => publies.has(idee.slugs[0]))
    .map((idee) => ({ ...idee, slugs: idee.slugs.filter((slug) => publies.has(slug)) }))
    .slice(0, max);
}
