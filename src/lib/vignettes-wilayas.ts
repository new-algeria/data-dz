/**
 * Petites photos des wilayas (128 × 128, `public/photos-wilayas/`), préparées par `scripts/vignettes-wilayas.py`.
 * Choix, auteurs et licences : `vignettes-wilayas.json`, lu seulement par la page qui affiche les crédits.
 */

/** Aucune photo libre connue : Bir El Ater. */
export const WILAYAS_SANS_PHOTO = ["62"];

export const urlVignetteWilaya = (code: string): string | null => (WILAYAS_SANS_PHOTO.includes(code) ? null : `/photos-wilayas/${code}.webp`);
