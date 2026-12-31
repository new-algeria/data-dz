import { analyserCsv } from "./apercu";
import { extraireLignes, type Ligne } from "./detecterVisuel";
import { distance, prononciation, racinesDe } from "./moteur-recherche";
import type { Fichier } from "./types";

// Fiches dont le visuel est une recherche (voir `genre-recherche.ts`) : lecture du fichier et moteur, fonctions pures.

/** Fichier lu par la recherche : le principal, en JSON ou en CSV. */
export const fichierRecherche = (fichiers: Fichier[]): Fichier | null => {
  const lisibles = fichiers.filter(({ format }) => ["json", "csv"].includes(format.toLowerCase()));
  return lisibles.find(({ principal }) => principal) ?? lisibles[0] ?? null;
};

/** L'API convertit un CSV en JSON, compressé : cinq fois moins à télécharger. Un lien signé (aperçu admin) reste tel quel. */
export const adresseLegere = (url: string): string => (/\/download\?/.test(url) ? url.replace(/([?&]format=)csv\b/, "$1json") : url);

/** Lignes d'un texte JSON ou CSV. */
export function lireLignes(texte: string): Ligne[] {
  if (/^\s*[[{]/.test(texte.replace(/^\uFEFF/, ""))) return extraireLignes(JSON.parse(texte)) ?? [];
  const [entete, ...lignes] = analyserCsv(texte, Infinity);
  return lignes.map((valeurs) => Object.fromEntries((entete ?? []).map((nom, rang) => [nom, valeurs[rang] ?? ""])));
}

/** Mots d'un élément : ceux de son nom comptent plus que les autres. */
export interface Cherchable {
  mots: { nom: string[]; reste: string[] };
}

export const motsCherchables = (nom: string, reste: string[]): Cherchable["mots"] => ({ nom: racinesDe(nom), reste: racinesDe(reste.join(" ")) });

const MOTS_IGNORES = new Set(["mg", "ml", "de", "du", "des", "le", "la", "les", "et", "en", "of", "the", "and", "un", "une", "au"]);

/** Une lettre d'écart au plus avec le début du mot. */
const uneLettre = (a: string, b: string) => b.length >= a.length - 1 && [a.length - 1, a.length, a.length + 1].some((longueur) => distance(a, b.slice(0, longueur), 1) <= 1);

/**
 * Éléments qui contiennent tous les mots tapés (début de mot, sans accents) : le nom exact d'abord, puis ceux qui
 * commencent par la recherche. Rien d'exact : noms proches, et `approche` le dit, car deux médicaments peuvent se ressembler.
 */
export function chercher<T extends Cherchable>(elements: T[], terme: string): { trouves: T[]; approche: boolean } {
  const tous = racinesDe(terme);
  const utiles = tous.filter((mot) => !MOTS_IGNORES.has(mot));
  const mots = utiles.length > 0 ? utiles : tous;
  if (mots.length === 0) return { trouves: [], approche: false };
  const classer = (egal: (mot: string, candidat: string) => boolean) => {
    const rangs: { element: T; rang: number }[] = [];
    for (const element of elements) {
      const { nom, reste } = element.mots;
      const dansNom = mots.filter((mot) => nom.some((candidat) => egal(mot, candidat)));
      if (dansNom.length < mots.length && !mots.every((mot) => dansNom.includes(mot) || reste.some((candidat) => egal(mot, candidat)))) continue;
      rangs.push({ element, rang: nom.join(" ") === tous.join(" ") ? 0 : nom[0] && egal(mots[0], nom[0]) ? 1 : dansNom.length > 0 ? 2 : 3 });
    }
    // Tri stable : à rang égal, l'ordre de la liste reste.
    return rangs.sort((a, b) => a.rang - b.rang).map(({ element }) => element);
  };
  const exacts = classer((mot, candidat) => candidat.startsWith(mot));
  if (exacts.length > 0) return { trouves: exacts, approche: false };
  // D'abord ce qui se prononce pareil (« dolyprane »), sinon une seule lettre d'écart. Jamais pour un nombre ou un mot court.
  const flou = (mot: string) => !/\d/.test(mot) && prononciation(mot).length >= 5;
  let proches = classer((mot, candidat) => candidat.startsWith(mot) || (flou(mot) && prononciation(candidat).startsWith(prononciation(mot))));
  if (proches.length === 0) proches = classer((mot, candidat) => candidat.startsWith(mot) || (flou(mot) && uneLettre(prononciation(mot), prononciation(candidat))));
  return { trouves: proches, approche: proches.length > 0 };
}

export interface Activite extends Cherchable {
  code: string;
  nom: string;
  /** Même activité en arabe (en français sur la page arabe). */
  autreNom: string;
  autreLangue: "ar" | "fr";
  domaine: string;
  nomDomaine: string;
}

const texte = (valeur: unknown): string => (valeur === null || valeur === undefined ? "" : String(valeur).trim());

/** Activités ouvertes à l'auto-entrepreneur, cherchées dans les trois langues à la fois. */
export function activitesDesLignes(lignes: Ligne[], langue: "fr" | "en" | "ar"): Activite[] {
  return lignes
    .filter((ligne) => texte(ligne.code) && texte(ligne.label_fr))
    .map((ligne) => {
      const code = texte(ligne.code).padStart(6, "0");
      const nom = texte(ligne[`label_${langue}`]) || texte(ligne.label_fr);
      return {
        code,
        nom,
        autreNom: langue === "ar" ? texte(ligne.label_fr) : texte(ligne.label_ar),
        autreLangue: langue === "ar" ? ("fr" as const) : ("ar" as const),
        domaine: texte(ligne.domain_code),
        nomDomaine: texte(ligne[`domain_${langue}`]) || texte(ligne.domain_fr),
        mots: motsCherchables(nom, [code, texte(ligne.label_fr), texte(ligne.label_en), texte(ligne.label_ar)]),
      };
    });
}

/** Domaines présents et leur nombre d'activités, le plus fourni d'abord. */
export function domainesActivites(activites: Activite[]): { code: string; nom: string; nombre: number }[] {
  const domaines = new Map<string, { code: string; nom: string; nombre: number }>();
  for (const { domaine, nomDomaine } of activites) {
    const connu = domaines.get(domaine);
    if (connu) connu.nombre++;
    else domaines.set(domaine, { code: domaine, nom: nomDomaine, nombre: 1 });
  }
  return [...domaines.values()].sort((a, b) => b.nombre - a.nombre);
}
