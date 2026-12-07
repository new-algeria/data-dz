import { analyserRecherche, correspond, indexerDonnee, pertinence, type AnalyseRecherche } from "./moteur-recherche";
import type { ResumeDonnee } from "./types";

/**
 * Recherche de l'en-tête : filtre le catalogue déjà chargé, sans appel à l'API, pendant la frappe, avec le même
 * moteur que l'API (`moteur-recherche.ts` : accents, pluriels, synonymes, wilaya citée).
 * Chaque mot doit apparaître (début de mot, ou synonyme en mot entier) dans le titre (toutes langues), les mots-clés,
 * la source ou l'identifiant. Les titres qui commencent par la recherche passent devant.
 */

export const normaliser = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Mots du texte (lettres, signes arabes et chiffres), normalisés. */
export const motsDe = (texte: string): string[] => normaliser(texte).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** Index de chaque donnée, recalculé seulement quand la liste change (le catalogue est en cache). */
const indexParListe = new WeakMap<ResumeDonnee[], Map<string, { index: string[]; titre: string[] }>>();

function indexDe(liste: ResumeDonnee[], donnee: ResumeDonnee) {
  let index = indexParListe.get(liste);
  if (!index) {
    index = new Map();
    indexParListe.set(liste, index);
  }
  let entree = index.get(donnee.slug);
  if (!entree) {
    const titres = Object.values(donnee.titre ?? {}).filter((titre): titre is string => Boolean(titre));
    entree = {
      index: indexerDonnee([...titres, ...(donnee.mots_cles ?? []), donnee.sources?.nom, donnee.slug]),
      titre: indexerDonnee(titres),
    };
    index.set(donnee.slug, entree);
  }
  return entree;
}

export function rechercherDonnees(
  liste: ResumeDonnee[],
  terme: string,
  langue: string,
  max = 6,
  analyse: AnalyseRecherche = analyserRecherche(terme)
): ResumeDonnee[] {
  if (motsDe(terme).length === 0) return [];
  // Une wilaya seule (« oran ») : le groupe « Wilayas » suffit, pas de données au hasard.
  if (analyse.mots.length === 0 && analyse.wilaya) return [];
  const debut = motsDe(terme).join(" ");
  const resultats: { donnee: ResumeDonnee; rang: number }[] = [];
  for (const donnee of liste) {
    const { index, titre } = indexDe(liste, donnee);
    if (!correspond(analyse, index)) continue;
    const titreAffiche = normaliser(donnee.titre?.[langue as "fr"] ?? donnee.titre?.fr ?? "");
    // 0 : le titre affiché commence par la recherche ; ensuite `pertinence()` + 1 (mot exact, début de mot, synonyme, ailleurs).
    const rang = !analyse.wilaya && titreAffiche.startsWith(debut) ? 0 : pertinence(analyse, titre) + 1;
    resultats.push({ donnee, rang });
  }
  return resultats
    .sort((a, b) => a.rang - b.rang || normaliser(a.donnee.titre?.fr ?? "").localeCompare(normaliser(b.donnee.titre?.fr ?? "")))
    .slice(0, max)
    .map((resultat) => resultat.donnee);
}

/** Wilaya telle que la liste des noms la donne (`chargerWilayas()`). */
export interface WilayaRecherche {
  code: string;
  nom: { fr?: string; en?: string; ar?: string };
}

/**
 * Wilayas pour la recherche de l'en-tête : numéro (« 16 », « 9 ») ou début des mots du nom, dans toutes les langues,
 * sans casse ni accents (« bordj bou », « bejaia », « وهران »). Les noms qui commencent par la recherche passent devant.
 */
export function rechercherWilayas(wilayas: WilayaRecherche[], terme: string, max = 3): WilayaRecherche[] {
  const brut = terme.trim();
  if (!brut) return [];
  if (/^\d{1,2}$/.test(brut)) {
    const code = brut.padStart(2, "0");
    return wilayas.filter((wilaya) => wilaya.code === code && wilaya.nom.fr).slice(0, 1);
  }
  const recherche = motsDe(brut);
  if (recherche.length === 0) return [];
  const resultats: { wilaya: WilayaRecherche; rang: number }[] = [];
  for (const wilaya of wilayas) {
    if (!wilaya.nom.fr) continue;
    const noms = Object.values(wilaya.nom).filter((nom): nom is string => Boolean(nom));
    const mots = noms.flatMap(motsDe);
    if (!recherche.every((mot) => mots.some((candidat) => candidat.startsWith(mot)))) continue;
    const debut = noms.some((nom) => normaliser(nom).replace(/['’-]/g, " ").startsWith(recherche.join(" ")));
    resultats.push({ wilaya, rang: debut ? 0 : 1 });
  }
  return resultats
    .sort((a, b) => a.rang - b.rang || a.wilaya.code.localeCompare(b.wilaya.code))
    .slice(0, max)
    .map((resultat) => resultat.wilaya);
}
