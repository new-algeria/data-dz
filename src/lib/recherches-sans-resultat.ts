import { supabase } from "./supabase";

/**
 * Recherches sans résultat (migration 20261207000046) : seul le terme nettoyé part, avec la langue affichée.
 * Ni compte ni adresse IP n'est enregistré (fonction security definer, table agrégée par jour, gardée 12 mois).
 */

export const LONGUEUR_MIN_RECHERCHE = 2;
export const LONGUEUR_MAX_RECHERCHE = 80;
/** Le terme doit rester stable ce temps-là avant d'être noté (pas les étapes de la frappe). */
export const DELAI_NOTE_MS = 1500;

const CLE_SESSION = "data-dz:recherches-notees:v1";

/** Terme tel qu'il est enregistré : minuscules, espaces réduits. `null` s'il est trop court ou trop long. */
export function termeANoter(terme: string): string | null {
  const propre = terme.replace(/\s+/g, " ").trim().toLowerCase();
  if (propre.length < LONGUEUR_MIN_RECHERCHE || propre.length > LONGUEUR_MAX_RECHERCHE) return null;
  // Une adresse email ou un numéro de téléphone n'a rien à faire dans les statistiques.
  if (/@|\d{6,}/.test(propre.replace(/[\s.-]/g, ""))) return null;
  return propre;
}

const lireNotes = (): Set<string> => {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(CLE_SESSION) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
};

const memoire = new Set<string>();

/** Note une recherche sans résultat, une seule fois par terme et par visite. Les erreurs sont ignorées. */
export async function noterRechercheSansResultat(terme: string, langue: string): Promise<void> {
  const propre = termeANoter(terme);
  if (!propre) return;
  const cle = `${langue}|${propre}`;
  const notes = lireNotes();
  if (memoire.has(cle) || notes.has(cle)) return;
  memoire.add(cle);
  try {
    sessionStorage.setItem(CLE_SESSION, JSON.stringify([...notes, cle].slice(-200)));
  } catch {
    // Stockage bloqué : la mémoire de la page suffit.
  }
  try {
    await supabase.rpc("noter_recherche_sans_resultat", { p_terme: propre, p_langue: ["fr", "en", "ar"].includes(langue) ? langue : "fr" });
  } catch {
    // Statistique seulement : rien ne doit casser la recherche.
  }
}
