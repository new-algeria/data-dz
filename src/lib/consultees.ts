/**
 * « Récemment consultées » de la recherche de l'en-tête : slugs des dernières fiches ouvertes, gardés dans ce
 * navigateur seulement (jamais envoyés au serveur). Lecture tolérante : stockage bloqué ou JSON abîmé = liste vide.
 */
export const CLE_CONSULTEES = "data-dz:consultees:v1";
export const MAX_CONSULTEES = 8;

/** Place le slug en tête, sans doublon, en gardant au plus `max` éléments. */
export function ajouterConsultee(liste: readonly string[], slug: string, max = MAX_CONSULTEES): string[] {
  if (!slug) return [...liste];
  return [slug, ...liste.filter((s) => s !== slug)].slice(0, max);
}

/** Valeur lue dans le stockage : ne garde que des chaînes non vides. */
export function analyserConsultees(brut: string | null): string[] {
  if (!brut) return [];
  try {
    const valeur: unknown = JSON.parse(brut);
    return Array.isArray(valeur) ? valeur.filter((s): s is string => typeof s === "string" && s.length > 0).slice(0, MAX_CONSULTEES) : [];
  } catch {
    return [];
  }
}

export function lireConsultees(): string[] {
  try {
    return analyserConsultees(localStorage.getItem(CLE_CONSULTEES));
  } catch {
    return [];
  }
}

export function noterConsultee(slug: string): void {
  try {
    localStorage.setItem(CLE_CONSULTEES, JSON.stringify(ajouterConsultee(lireConsultees(), slug)));
  } catch {
    // Stockage bloqué (navigation privée…) : tant pis, rien ne casse.
  }
}

export function effacerConsultees(): void {
  try {
    localStorage.removeItem(CLE_CONSULTEES);
  } catch {
    // idem
  }
}
