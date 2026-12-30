import { appelerApi, cheminDonnee, ErreurApi, urlTelechargement } from "./api";
import { FORMAT_PAQUET } from "./paquet";
import { routes } from "./routes";

/**
 * Vérifie le lien avant d'ouvrir le téléchargement : l'API répond 302 (fichier prêt, éventuellement converti)
 * ou une erreur lisible (ex. pas de coordonnées pour un GeoJSON). Sans cette étape, l'erreur s'afficherait
 * en JSON brut dans un nouvel onglet.
 */
export async function verifierLien(url: string): Promise<void> {
  const reponse = await fetch(url, { redirect: "manual" });
  if (reponse.type === "opaqueredirect" || (reponse.status >= 300 && reponse.status < 400)) return;
  const corps = await reponse.json().catch(() => null);
  throw new ErreurApi(reponse.status, corps?.code ?? "http_error", corps?.title ?? `HTTP ${reponse.status}`);
}

/** Paramètre d'URL d'une fiche qui rouvre le dialogue de téléchargement sur un fichier (retour de connexion). */
export const PARAMETRE_TELECHARGEMENT = "download";

/**
 * Page où revenir après la connexion demandée pour télécharger : la fiche de la donnée, qui rouvre le dialogue
 * sur le fichier choisi. Même chemin depuis le catalogue, la liste des fichiers ou l'en-tête de la fiche.
 */
export const lienRetourTelechargement = (slug: string, nom: string) =>
  `${routes.donnee(slug)}?${PARAMETRE_TELECHARGEMENT}=${encodeURIComponent(nom)}`;

/** Fichier à rouvrir d'après la valeur du paramètre, s'il fait bien partie de la donnée ; sinon `null`. */
export function fichierDemande(valeur: string | null, noms: string[]): string | null {
  return valeur && noms.includes(valeur) ? valeur : null;
}

/**
 * Lien de téléchargement pour le bouton du site : `POST /v1/datasets/<slug>/download-link` renvoie le lien signé
 * en JSON et enregistre un seul téléchargement, avec le compte du membre connecté (session jointe).
 * Tant que l'API n'a pas cette route (404 / 405), on revient à l'ancien chemin : vérification de `/download`
 * puis ce même lien. Une conversion impossible lève `ErreurApi` 422, comme avant.
 * `apercu` : donnée non publiée, par la route de l'équipe, qui ne compte rien.
 */
export async function lienTelechargementSite(slug: string, nom: string, format: string, apercu = false): Promise<string> {
  // Paquet complet : tous les fichiers, donc pas de `file`, et pas d'ancien chemin de repli.
  const paquet = format === FORMAT_PAQUET;
  const params = new URLSearchParams(paquet ? { format } : { format, file: nom });
  try {
    const { url } = await appelerApi<{ url: string }>(`${cheminDonnee(slug, apercu)}/download-link?${params}`, {
      method: "POST",
      authentifie: true,
    });
    return url;
  } catch (erreur) {
    if (paquet || apercu || !(erreur instanceof ErreurApi) || (erreur.statut !== 404 && erreur.statut !== 405)) throw erreur;
    const ancien = urlTelechargement(slug, nom, format);
    await verifierLien(ancien);
    return ancien;
  }
}

/**
 * Clé du message d'erreur d'un téléchargement du site : format impossible (422), compte bloqué par un
 * administrateur (403 `member_blocked`, voir /admin/users), paquet trop lourd (413 `package_too_large`), limite du jour atteinte (429 `daily_download_limit` :
 * « fais une pause, reviens demain »), sinon erreur générique.
 */
export function cleErreurTelechargement(erreur: unknown): string {
  if (!(erreur instanceof ErreurApi)) return "telechargement.erreur";
  if (erreur.statut === 422) return "telechargement.indisponible";
  if (erreur.code === "package_too_large") return "telechargement.paquet.tropGros";
  if (erreur.code === "member_blocked") return "telechargement.bloque";
  if (erreur.code === "daily_download_limit") return "telechargement.pause";
  return "telechargement.erreur";
}
