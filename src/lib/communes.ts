import { distance, prononciation } from "./moteur-recherche";
import { motsDe } from "./recherche-rapide";
import { slugTexte, WILAYAS_CONNUES } from "./wilayas";

/**
 * Communes dans la recherche : taper « Nedroma » propose « Tlemcen › Nédroma » et mène à la page de la wilaya, qui dit
 * que la commune en fait partie (`?town=nedroma`). Liste `communes.json` écrite par `scripts/communes.mjs`, chargée à la
 * demande. Fonctions pures, testées.
 */

export interface Commune {
  /** Code de la wilaya (« 13 »). */
  code: string;
  nom: { fr: string; ar: string };
  /** Population estimée en 2025 (WorldPop). */
  population: number;
}

/** Paramètre d'adresse de la page d'une wilaya : commune d'où vient le visiteur. */
export const PARAMETRE_COMMUNE = "town";
export const ANNEE_POPULATION_COMMUNES = 2025;
/** Pas de commune avant trois lettres : presque tout y correspondrait. */
const LONGUEUR_MIN = 3;

export const depuisListe = (lignes: (string | number)[][]): Commune[] =>
  lignes.map(([code, fr, ar, population]) => ({ code: String(code), nom: { fr: String(fr), ar: String(ar) }, population: Number(population) }));

export const chargerCommunes = async (): Promise<Commune[]> => depuisListe((await import("./communes.json")).default as (string | number)[][]);

export const nomCommune = (commune: Pick<Commune, "nom">, langue: string) => (langue === "ar" ? commune.nom.ar : commune.nom.fr);

export const slugCommune = (commune: Pick<Commune, "nom">) => slugTexte(commune.nom.fr);

/** Zone de la carte d'une fiche (`?zone=13-nedroma`, voir `zoneDepuisIdentifiant()`). */
export const zoneCommune = (commune: Commune) => `${commune.code}-${slugCommune(commune)}`;

const SLUGS_WILAYAS = new Map(WILAYAS_CONNUES.map((wilaya) => [wilaya.code, slugTexte(wilaya.nom.fr)]));
/** « Tlemcen » dans la wilaya de Tlemcen : la wilaya est déjà proposée, « Tlemcen › Tlemcen » n'apprendrait rien. */
const porteLeNomDeSaWilaya = (commune: Commune) => slugCommune(commune) === SLUGS_WILAYAS.get(commune.code);

/** Clé de prononciation du nom entier, sans espaces (« Bab Ezzouar », « bab-ezouar » → même clé). */
const cleDe = (mots: string[]) => prononciation(mots.join(""));

interface Entree {
  commune: Commune;
  noms: string[][];
  cle: string;
}
const index = new WeakMap<Commune[], Entree[]>();
function indexDe(communes: Commune[]): Entree[] {
  let entrees = index.get(communes);
  if (!entrees) {
    entrees = communes
      .filter((commune) => !porteLeNomDeSaWilaya(commune))
      .map((commune) => ({ commune, noms: [motsDe(commune.nom.fr), motsDe(commune.nom.ar)], cle: cleDe(motsDe(commune.nom.fr)) }));
    index.set(communes, entrees);
  }
  return entrees;
}

/** 0 : nom exact (article « El » facultatif) ; 1 : le nom commence par la recherche ; 2 : un autre mot commence ainsi. */
function rang(noms: string[][], recherche: string[]): number | null {
  const tape = recherche.join(" ");
  let meilleur: number | null = null;
  for (const mots of noms) {
    if (!recherche.every((mot) => mots.some((candidat) => candidat.startsWith(mot)))) continue;
    const nom = mots.join(" ");
    const valeur = nom === tape || nom.replace(/^el /, "") === tape ? 0 : nom.startsWith(tape) ? 1 : 2;
    meilleur = Math.min(meilleur ?? valeur, valeur);
  }
  return meilleur;
}

/**
 * Communes dont chaque mot tapé commence un mot du nom (français ou arabe, sans accents) ; à rang égal, la plus peuplée
 * d'abord (« El Eulma » : Sétif avant Annaba). `approche` : rien trouvé ailleurs, on tolère une autre écriture
 * (« babezzouar », « nadroma »).
 */
export function chercherCommunes(communes: Commune[], terme: string, { max = 3, approche = false } = {}): Commune[] {
  const recherche = motsDe(terme);
  if (recherche.join("").length < LONGUEUR_MIN || /^\d+$/.test(recherche.join(""))) return [];
  const entrees = indexDe(communes);
  const classer = (note: (entree: Entree) => number | null) =>
    entrees
      .flatMap((entree) => {
        const valeur = note(entree);
        return valeur === null ? [] : [{ commune: entree.commune, valeur }];
      })
      .sort((a, b) => a.valeur - b.valeur || b.commune.population - a.commune.population)
      .slice(0, max)
      .map((resultat) => resultat.commune);
  const exactes = classer((entree) => rang(entree.noms, recherche));
  if (exactes.length > 0 || !approche) return exactes;
  const cle = cleDe(recherche);
  if (cle.length < 5) return [];
  return classer(({ cle: candidat }) => {
    if (candidat === cle) return 0;
    if (candidat.startsWith(cle)) return 1;
    return distance(cle, candidat, 1) <= 1 ? 2 : null;
  });
}

/** Commune de l'adresse (`?town=nedroma`), seulement si elle est bien dans la wilaya affichée. */
export const communeDeLAdresse = (communes: Commune[], code: string, slug: string | null): Commune | null =>
  slug ? communes.find((commune) => commune.code === code && slugCommune(commune) === slug && !porteLeNomDeSaWilaya(commune)) ?? null : null;
