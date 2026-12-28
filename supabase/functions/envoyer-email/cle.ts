/** Nom de la clé secrète réservée à cette fonction (Supabase → Settings → API Keys). */
export const NOM_CLE = "data_dz_emails_production";

/**
 * Clé secrète de la fonction, lue dans `SUPABASE_SECRET_KEYS` : un objet JSON { nom: clé } que Supabase fournit
 * à chaque fonction. `null` si elle manque : jamais de repli sur une autre clé, qui cacherait l'oubli.
 */
export function cleSecrete(cles: string | undefined, nom = NOM_CLE): string | null {
  try {
    const cle = (JSON.parse(cles ?? "") as Record<string, unknown> | null)?.[nom];
    return typeof cle === "string" && cle.startsWith("sb_secret_") ? cle : null;
  } catch {
    return null;
  }
}
