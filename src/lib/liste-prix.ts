/**
 * Relevé de prix (donnée `prix-alimentaires-wilayas`) mis en liste : dernier relevé de chaque wilaya, nom et quantité
 * séparés (« Semoule superieure 25 kg » → « Semoule supérieure », « 25 kg »). Fonctions pures ; les prix ne sont jamais changés.
 */

type Ligne = Record<string, unknown>;

/** Colonnes d'un relevé de prix par produit. */
export const estReleveDePrix = (colonnes: string[]) => ["produit", "prix_detail_da", "date_observation", "wilaya"].every((nom) => colonnes.includes(nom));

export interface Quantite {
  genre: "kg" | "unite" | "texte";
  texte: string;
}

export interface ProduitPrix {
  nom: string;
  quantite: Quantite | null;
  categorie: string;
  detail: number | null;
  gros: number | null;
}

export interface RelevePrix {
  code: string;
  wilaya: string;
  wilayaAr: string | null;
  /** AAAA-MM-JJ, date publiée par la source. */
  date: string;
  produits: ProduitPrix[];
  /** Rayons présents, le frais d'abord. */
  categories: string[];
}

// La source écrit sans accents ; seule l'écriture est corrigée.
const ACCENTS: Record<string, string> = {
  cafe: "café",
  concentre: "concentré",
  fraiche: "fraîche",
  fraiches: "fraîches",
  minerale: "minérale",
  oeufs: "œufs",
  pates: "pâtes",
  seche: "sèche",
  superieure: "supérieure",
  the: "thé",
};
const ENTITES: Record<string, string> = { "&rsquo;": "’", "&oelig;": "œ", "&OElig;": "Œ", "&amp;": "&" };

const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1);
const nettoyer = (texte: string) => texte.replace(/&\w+;/g, (entite) => ENTITES[entite] ?? entite).replace(/\s+/g, " ").trim();
const accentuer = (texte: string) => majuscule(texte.toLowerCase().replace(/[a-z]+/g, (mot) => ACCENTS[mot] ?? mot));

const UNITES: Record<string, string> = { kg: "kg", g: "g", gr: "g", grs: "g", l: "L" };

/** « Ail sec 1Kg » → « Ail sec », le kilo ; « thon miettes (3p * 65 grs) » → « Thon miettes », « 3 × 65 g ». */
export function nomEtQuantite(produit: string): { nom: string; quantite: Quantite | null } {
  const texte = nettoyer(produit);
  const lot = texte.match(/^(.*?)\s*\((\d+)\s*p\s*\*\s*(\d+)\s*(grs?|g)\)/i);
  if (lot) return { nom: accentuer(lot[1]), quantite: { genre: "texte", texte: `${lot[2]} × ${lot[3]} g` } };
  const fin = texte.match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*(kg|grs?|g|l|unit[eé]s?)$/i);
  if (!fin || !fin[1]) return { nom: accentuer(texte), quantite: null };
  const nom = accentuer(fin[1]);
  const nombre = fin[2].replace(".", ",");
  const unite = fin[3].toLowerCase();
  if (unite.startsWith("unit")) return { nom, quantite: { genre: nombre === "1" ? "unite" : "texte", texte: `${nombre} u.` } };
  if (unite === "kg" && nombre === "1") return { nom, quantite: { genre: "kg", texte: "1 kg" } };
  return { nom, quantite: { genre: "texte", texte: `${nombre} ${UNITES[unite]}` } };
}

const prix = (valeur: unknown) => (typeof valeur === "number" && Number.isFinite(valeur) ? valeur : null);

const RAYONS = [/l[ée]gume/i, /fruit/i, /viande|poisson/i];
const rangRayon = (nom: string) => {
  const rang = RAYONS.findIndex((motif) => motif.test(nom));
  return rang === -1 ? RAYONS.length : rang;
};

/** Dernier relevé de chaque wilaya, par code ; produits rangés par rayon puis par nom. Un produit sans aucun prix est retiré. */
export function relevesDePrix(lignes: Ligne[]): RelevePrix[] {
  const parWilaya = new Map<string, Ligne[]>();
  for (const ligne of lignes) {
    const code = String(ligne.code_wilaya ?? ligne.wilaya ?? "");
    if (!code || !ligne.produit || !ligne.date_observation) continue;
    parWilaya.set(code, [...(parWilaya.get(code) ?? []), ligne]);
  }
  const ordre = new Intl.Collator("fr", { sensitivity: "base" });
  return [...parWilaya.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, toutes]) => {
      const date = toutes.map((ligne) => String(ligne.date_observation)).sort().at(-1) as string;
      const produits = toutes
        .filter((ligne) => String(ligne.date_observation) === date)
        .map((ligne) => ({
          ...nomEtQuantite(String(ligne.produit)),
          categorie: nettoyer(String(ligne.categorie ?? "")),
          detail: prix(ligne.prix_detail_da),
          gros: prix(ligne.prix_gros_da),
        }))
        .filter((produit) => produit.detail !== null || produit.gros !== null)
        .sort((a, b) => rangRayon(a.categorie) - rangRayon(b.categorie) || ordre.compare(a.categorie, b.categorie) || ordre.compare(a.nom, b.nom));
      return {
        code,
        wilaya: String(toutes[0].wilaya ?? code),
        wilayaAr: typeof toutes[0].wilaya_ar === "string" ? toutes[0].wilaya_ar : null,
        date,
        produits,
        categories: [...new Set(produits.map((produit) => produit.categorie).filter(Boolean))],
      };
    })
    .filter((releve) => releve.produits.length > 0);
}
