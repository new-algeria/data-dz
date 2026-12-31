/**
 * « Où aller avec un passeport algérien ? » (`passeport-algerien`) : carte du monde colorée selon ce que chaque pays demande.
 * Fonctions pures. Les libellés d'`acces` sont ceux de `scripts/passeport/contenu.ts` de l'API : les deux changent ensemble.
 */
import { simplifier } from "./galerie-animaux";

type Ligne = Record<string, unknown>;
type Langue = "fr" | "en" | "ar";

/** Colonnes propres à cette donnée : la carte des visas remplace le graphique. */
export const estPasseport = (colonnes: string[]) => ["code_iso2", "pays", "acces", "duree_jours", "a_confirmer"].every((nom) => colonnes.includes(nom));

/** Du plus simple au plus compliqué : ordre de la légende et de la liste. */
export const ACCES = ["libre", "eta", "arrivee", "evisa", "visa", "restreint", "inconnu"] as const;
export type Acces = (typeof ACCES)[number];

const ACCES_PAR_LIBELLE: Record<string, Acces> = {
  "Sans visa": "libre",
  "Autorisation en ligne": "eta",
  "Visa à l'arrivée": "arrivee",
  "Visa en ligne": "evisa",
  "Visa avant le départ": "visa",
  "Entrée restreinte": "restreint",
};

/** Du vert (facile) au rouge (visa avant le départ). Contrôlé pour les daltoniens ; chaque pays est aussi écrit en toutes lettres. */
export const COULEURS_ACCES: Record<Acces, string> = {
  libre: "#10b981",
  eta: "#38bdf8",
  arrivee: "#fde047",
  evisa: "#fb923c",
  visa: "#dc2626",
  restreint: "#5b1414",
  inconnu: "#9ca3af",
};

/** Autres noms que l'on tape pour un pays. */
const AUTRES_NOMS: Record<string, string> = {
  AE: "dubai abu dhabi emirats دبي أبو ظبي",
  CD: "congo kinshasa rdc",
  CI: "ivory coast",
  CN: "pekin beijing",
  ES: "alicante barcelone",
  FR: "paris",
  GB: "angleterre england londres london grande bretagne بريطانيا إنجلترا",
  ID: "bali بالي",
  KR: "seoul",
  NL: "hollande holland",
  PS: "gaza jerusalem al qods غزة القدس",
  SA: "la mecque mecca medine omra hadj السعودية مكة",
  TR: "istanbul turkey تركيا إسطنبول",
  TZ: "zanzibar زنجبار",
  US: "usa amerique america أمريكا",
};

export interface Destination {
  code: string;
  nom: string;
  acces: Acces;
  jours: number | null;
  note: string | null;
  aConfirmer: boolean;
  cherche: string;
}

const texte = (valeur: unknown) => (typeof valeur === "string" && valeur.trim() ? valeur.trim() : "");

export function destinationsDesLignes(lignes: Ligne[], langue: Langue): Destination[] {
  const dans = (ligne: Ligne, champ: string) => (langue === "fr" ? "" : texte(ligne[`${champ}_${langue}`])) || texte(ligne[champ]);
  const ordre = new Intl.Collator(langue);
  return lignes
    .filter((ligne) => /^[A-Z]{2}$/.test(texte(ligne.code_iso2)) && texte(ligne.pays))
    .map((ligne) => {
      const code = texte(ligne.code_iso2);
      const jours = ligne.duree_jours;
      return {
        code,
        nom: dans(ligne, "pays"),
        acces: ACCES_PAR_LIBELLE[texte(ligne.acces)] ?? "inconnu",
        jours: typeof jours === "number" && jours > 0 ? jours : null,
        note: dans(ligne, "a_savoir") || null,
        aConfirmer: ligne.a_confirmer === true,
        cherche: simplifier([...["pays", "pays_en", "pays_ar"].map((c) => texte(ligne[c])), AUTRES_NOMS[code] ?? ""].join(" ")).replace(/-/g, " "),
      };
    })
    .sort((a, b) => ACCES.indexOf(a.acces) - ACCES.indexOf(b.acces) || ordre.compare(a.nom, b.nom));
}

/** Chaque mot tapé doit commencer un mot du nom (« emi ar » → Émirats arabes unis). */
export function filtrerDestinations(destinations: Destination[], acces: Acces | null, recherche: string): Destination[] {
  const mots = simplifier(recherche).replace(/-/g, " ").split(/\s+/).filter(Boolean);
  return destinations.filter((d) => {
    const noms = d.cherche.split(/\s+/);
    return (!acces || d.acces === acces) && mots.every((mot) => noms.some((nom) => nom.startsWith(mot) || nom.startsWith(`ال${mot}`)));
  });
}

/** Catégories présentes, avec leur nombre de destinations. */
export const compterAcces = (destinations: Destination[]) =>
  ACCES.map((acces) => ({ acces, nombre: destinations.filter((d) => d.acces === acces).length })).filter(({ nombre }) => nombre > 0);

/** Tracés écrits par `scripts/carte-passeport.py`. */
export interface CarteMonde {
  largeur: number;
  hauteur: number;
  pays: { code: string; d: string; centre: [number, number]; taille: number }[];
}

/** Sous cette taille (unités du tracé), un pays porte aussi un rond pour être vu et touché. */
export const TAILLE_ROND = 4;
