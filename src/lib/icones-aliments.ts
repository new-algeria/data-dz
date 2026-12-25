/**
 * Icône d'un aliment ou d'un animal d'élevage d'après le nom de sa série (« Tomates fraîches » → tomates).
 * Images dans `public/icones/aliments/` : Fluent Emoji (Microsoft, licence MIT), et dessins data-dz pour ce qui n'y est pas.
 * Un nom inconnu n'a pas d'icône : mieux vaut rien qu'une image fausse.
 */

/** Début du nom, sans accents ni majuscules → fichier. Le début le plus long l'emporte (« pommes de terre » avant « pommes »). */
export const ICONES_ALIMENTS: Record<string, string> = {
  abricots: "abricots",
  agrumes: "agrumes",
  ail: "ail",
  amandes: "amandes",
  artichauts: "artichauts",
  aubergines: "aubergines",
  ble: "cereales",
  bovins: "bovins",
  cafe: "cafe",
  carottes: "carottes",
  cereales: "cereales",
  chevres: "chevres",
  choux: "choux",
  "choux-fleurs": "brocolis",
  citrons: "citrons",
  concombres: "concombres",
  courgettes: "courgettes",
  dattes: "dattes",
  dromadaires: "dromadaires",
  "farine et semoule": "farine",
  feves: "feves",
  figues: "figues",
  fruits: "fruits",
  "haricots secs": "haricots-secs",
  "huile d'olive": "huile-olive",
  "huile de soja": "huile-soja",
  lait: "lait",
  legumes: "legumes",
  "legumes secs": "haricots-secs",
  mandarines: "mandarines",
  moutons: "moutons",
  oeufs: "oeufs",
  oignons: "oignons",
  olives: "olives",
  oranges: "oranges",
  orge: "cereales",
  pasteques: "pasteques",
  "peches et nectarines": "peches",
  "petits pois": "petits-pois",
  poires: "poires",
  "pois chiches": "pois-chiches",
  "poissons et fruits de mer": "poissons",
  poivrons: "poivrons",
  pommes: "pommes",
  "pommes de terre": "pommes-de-terre",
  poulet: "volaille",
  poulets: "poulets",
  prunes: "prunes",
  raisins: "raisins",
  riz: "riz",
  sucre: "sucre",
  tomates: "tomates",
  "viande bovine": "viande-bovine",
  "viande de mouton": "viande-mouton",
  "viande de volaille": "volaille",
  "viande ovine": "viande-mouton",
  viandes: "viande-bovine",
};

const DEBUTS = Object.keys(ICONES_ALIMENTS).sort((a, b) => b.length - a.length);

const simplifier = (nom: string) =>
  nom
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/’/g, "'")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();

/** Adresse de l'icône, ou `null` si le nom ne commence pas par un aliment ou un animal connu (mot entier). */
export function urlIconeAliment(nom: string | null | undefined): string | null {
  if (!nom) return null;
  const texte = simplifier(nom);
  const debut = DEBUTS.find((mot) => texte.startsWith(mot) && !/[\p{L}\p{N}-]/u.test(texte.charAt(mot.length)));
  return debut ? `/icones/aliments/${ICONES_ALIMENTS[debut]}.svg` : null;
}
