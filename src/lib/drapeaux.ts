/**
 * Drapeaux des pays : images de 96 × 72 px dans `public/drapeaux/` (flag-icons 7.10.0, licence MIT), jamais les émojis,
 * que Windows affiche en lettres. Pays sans image : `Drapeau` montre un point.
 */
export const urlDrapeau = (pays: string) => `/drapeaux/${pays.toLowerCase()}.webp`;
