/**
 * Données 3D dont l'illustration tourne : une vidéo muette et en boucle (un tour complet), qui part du même plan que
 * leur image. Vidéos dans `public/modeles-3d/`, préparées à la main à partir des modèles publiés.
 */
const TOURS_3D: Record<string, string> = {
  "batiments-3d": "tour-alger",
  "casbah-alger-3d": "tour-casbah",
};

export const SLUGS_TOURS_3D = Object.keys(TOURS_3D);

/** Adresse de la vidéo : 1200 × 720 pour la fiche, 600 × 360 pour les cartes ; null si la donnée n'en a pas. */
export function urlTour3D(slug: string, taille: "grande" | "petite" = "grande"): string | null {
  if (!Object.prototype.hasOwnProperty.call(TOURS_3D, slug)) return null;
  return `/modeles-3d/${TOURS_3D[slug]}${taille === "petite" ? "-600" : ""}.mp4`;
}

/** Une vidéo qui démarre seule : jamais avec « réduire les animations », l'économie de données ou un réseau lent. */
export function tourAutorise(etat: { animationsReduites: boolean; economie?: boolean; reseau?: string }): boolean {
  return !etat.animationsReduites && !etat.economie && !["slow-2g", "2g", "3g"].includes(etat.reseau ?? "");
}
