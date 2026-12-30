import type { Ressource } from "./types";

/** Prix de produits comparables vendus ailleurs, en dollars, relevés à la main. */
interface PrixAilleurs {
  min: number;
  max: number;
  /** Mois du relevé, au format AAAA-MM : toujours affiché, un prix change. */
  releve: string;
}

/**
 * À revérifier avant de changer la date. Le texte ne nomme jamais le vendeur, et data-dz n'ayant jamais vendu ses
 * données, il n'y a jamais de prix barré.
 */
export const PRIX_AILLEURS: Record<string, PrixAilleurs> = {
  "batiments-3d": { min: 29, max: 399, releve: "2026-12" },
};

/** Prix à afficher sous le bouton « Télécharger », seulement si la donnée a un fichier comparable à ce qui se vend (GLB). */
export function prixAilleurs(slug: string, ressources: Ressource[]): PrixAilleurs | null {
  const comparable = ressources.some((ressource) => ressource.fichiers.some((fichier) => fichier.format.toLowerCase() === "glb"));
  return (comparable && PRIX_AILLEURS[slug]) || null;
}
