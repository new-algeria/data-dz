/**
 * Icône d'un aliment ou d'un animal d'élevage d'après le nom de sa série (« Tomates fraîches » → tomates).
 * Images dans `public/icones/aliments/` : Fluent Emoji (Microsoft, licence MIT), et dessins data-dz pour ce qui n'y est pas.
 * Un nom inconnu n'a pas d'icône : mieux vaut rien qu'une image fausse.
 */

/** Début du nom, sans accents ni majuscules → fichier. Le début le plus long l'emporte (« pommes de terre » avant « pommes »). */
export const ICONES_ALIMENTS: Record<string, string> = {
  abricots: "abricots",
  "abricot sec": "abricots",
  agrumes: "agrumes",
  ail: "ail",
  amandes: "amandes",
  artichauts: "artichauts",
  betterave: "betteraves",
  aubergines: "aubergines",
  ble: "cereales",
  bovins: "bovins",
  cafe: "cafe",
  carotte: "carottes",
  carottes: "carottes",
  cereales: "cereales",
  chevres: "chevres",
  choux: "choux",
  "choux-fleurs": "brocolis",
  citrons: "citrons",
  concombre: "concombres",
  concombres: "concombres",
  "concentre de tomate": "concentre-tomate",
  courgette: "courgettes",
  courgettes: "courgettes",
  couscous: "couscous",
  dattes: "dattes",
  dromadaires: "dromadaires",
  "eau minerale": "eau",
  farine: "farine",
  feves: "feves",
  figues: "figues",
  fruits: "fruits",
  "haricot vert": "haricots-verts",
  "haricots secs": "haricots-secs",
  "huile d'olive": "huile-olive",
  "huile de soja": "huile-soja",
  "huiles alimentaires": "huile",
  lait: "lait",
  "lait en poudre": "lait-poudre",
  legumes: "legumes",
  "legumes secs": "haricots-secs",
  lentilles: "lentilles",
  levure: "levure",
  mandarines: "mandarines",
  melons: "melons",
  moutons: "moutons",
  navet: "navets",
  oeufs: "oeufs",
  oignon: "oignons",
  oignons: "oignons",
  olives: "olives",
  oranges: "oranges",
  orge: "cereales",
  pasteques: "pasteques",
  "pates alimentaires": "pates",
  "peches et nectarines": "peches",
  "petits pois": "petits-pois",
  piment: "piments",
  poires: "poires",
  "pois chiches": "pois-chiches",
  "poisson sardine": "poissons",
  "poissons et fruits de mer": "poissons",
  poivron: "poivrons",
  poivrons: "poivrons",
  pommes: "pommes",
  "pommes de terre": "pommes-de-terre",
  poulet: "volaille",
  poulets: "poulets",
  pruneaux: "prunes",
  prunes: "prunes",
  raisin: "raisins",
  raisins: "raisins",
  riz: "riz",
  salade: "choux",
  semoule: "farine",
  sucre: "sucre",
  thon: "poissons",
  tomate: "tomates",
  tomates: "tomates",
  "viande blanche": "volaille",
  "viande bovine": "viande-bovine",
  "viande bovines": "viande-bovine",
  "viande de mouton": "viande-mouton",
  "viande de volaille": "volaille",
  "viande ovine": "viande-mouton",
  viandes: "viande-bovine",
};

/** Noms trop courts ou ambigus pour un début de phrase (« the » en anglais) : le nom entier, sans la quantité. */
const NOMS_ENTIERS: Record<string, string> = { the: "the" };

/** Tous les fichiers d'icônes utilisés. */
export const FICHIERS_ALIMENTS = [...new Set([...Object.values(ICONES_ALIMENTS), ...Object.values(NOMS_ENTIERS)])];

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
  if (NOMS_ENTIERS[texte]) return `/icones/aliments/${NOMS_ENTIERS[texte]}.svg`;
  const debut = DEBUTS.find((mot) => texte.startsWith(mot) && !/[\p{L}\p{N}-]/u.test(texte.charAt(mot.length)));
  return debut ? `/icones/aliments/${ICONES_ALIMENTS[debut]}.svg` : null;
}
