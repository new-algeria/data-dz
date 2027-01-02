/**
 * Nom d'une catégorie en un mot, pour les badges des petites cartes :
 * « Culture & tourisme » → « Culture », « Services du quotidien » → « Services ».
 * En anglais, le mot qui compte est le dernier : « Public safety » → « Safety ».
 */
export function nomCategorieCourt(nom: string, langue: string): string {
  const [debut] = nom.split(/\s*&\s*/);
  const mots = debut.trim().split(/\s+/).filter(Boolean);
  if (mots.length < 2) return mots[0] ?? nom;
  if (!langue.startsWith("en")) return mots[0];
  const dernier = mots[mots.length - 1];
  return dernier.charAt(0).toUpperCase() + dernier.slice(1);
}
