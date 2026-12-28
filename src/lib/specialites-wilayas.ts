import couvertures from "./couvertures-wilayas.json";
import specialites from "./specialites-wilayas.json";
import type { TexteMultilingue } from "./types";

/**
 * Le côté vivant d'une wilaya : grande photo d'en-tête et « Ce qui fait Oran » (plat, musique, lieu, artisanat).
 * Listes tenues à la main : chaque anecdote a sa source, chaque photo est libre (auteur et licence affichés) et
 * hébergée avec le site. Rester flatteur et exact : jamais de cliché qui fâche, jamais de chiffre sans source.
 */

export interface CreditPhoto {
  auteur: string;
  /** `null` : aucune licence libre connue, le nom de l'auteur seul est affiché (choix du responsable, accord à obtenir). */
  licence: string | null;
  /** Page d'origine de la photo (Wikimedia Commons…), ou `null` si elle a été confiée à data-dz. */
  page: string | null;
}

export interface PhotoHebergee extends CreditPhoto {
  /** Chemin dans `public/`. */
  image: string;
  /** Fichier Wikimedia Commons d'origine. */
  fichier?: string;
  /** Point à garder visible quand la photo est recadrée (`object-position`), centre par défaut. */
  cadrage?: string;
}

export interface Specialite {
  id: string;
  titre: TexteMultilingue;
  texte: TexteMultilingue;
  source: { nom: string; url: string };
  photo: PhotoHebergee | null;
}

/** Une photo listée mais pas encore importée (sans `image`) est ignorée. */
const photoPrete = (photo: PhotoHebergee | null | undefined): PhotoHebergee | null => (photo?.image ? photo : null);

export const couvertureWilaya = (code: string): PhotoHebergee | null => photoPrete((couvertures as unknown as Record<string, PhotoHebergee>)[code]);

/** Des photos sur toutes les cartes d'une wilaya, ou sur aucune : jamais de mélange sur la même page. */
export const specialitesWilaya = (code: string): Specialite[] => {
  const liste = ((specialites as unknown as Record<string, Specialite[]>)[code] ?? []).map((specialite) => ({ ...specialite, photo: photoPrete(specialite.photo) }));
  return liste.every(({ photo }) => photo) ? liste : liste.map((specialite) => ({ ...specialite, photo: null }));
};

/** Les anecdotes de cette wilaya ont-elles leurs photos ? Sinon, la galerie passe au-dessus d'elles. */
export const specialitesIllustrees = (code: string): boolean => specialitesWilaya(code).some(({ photo }) => photo);

/** Fichiers Commons déjà montrés en en-tête ou sur une carte : la galerie du bas ne les répète pas. */
export const fichiersDejaMontres = (code: string): string[] =>
  [couvertureWilaya(code), ...specialitesWilaya(code).map(({ photo }) => photo)].flatMap((photo) => photo?.fichier ?? []);
