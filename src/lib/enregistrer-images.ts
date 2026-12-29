// Enregistrer une image dans l'album Photos d'un iPhone ou d'un iPad. Un site n'a pas le droit d'y écrire lui-même, et
// un téléchargement ordinaire va dans l'appli Fichiers : on ouvre donc le menu de partage d'Apple, qui propose
// « Enregistrer l'image ». Ailleurs (Android, ordinateur), le téléchargement ordinaire convient : l'image rejoint déjà
// la galerie ou le dossier Téléchargements.

/** iPhone, iPod ou iPad (un iPad récent se présente comme un Mac, mais il a un écran tactile). */
export const estAppareilApple = (agent: string, pointsTactiles: number): boolean =>
  /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && pointsTactiles > 1);

/** Type d'une image d'après son nom ; null pour un autre fichier. */
export function typeImage(nom: string): string | null {
  const extension = nom.split(".").pop()?.toLowerCase();
  if (extension === "png" || extension === "webp") return `image/${extension}`;
  return extension === "jpg" || extension === "jpeg" ? "image/jpeg" : null;
}

/** Le menu de partage de cet appareil sait-il enregistrer des images dans Photos ? À appeler dans un effet ou un clic. */
export function albumPossible(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare || !navigator.share) return false;
  if (!estAppareilApple(navigator.userAgent, navigator.maxTouchPoints ?? 0)) return false;
  return navigator.canShare({ files: [new File([""], "image.png", { type: "image/png" })] });
}

export interface ImageAEnregistrer {
  url: string;
  nom: string;
}

/** `partagee` : menu ouvert ; `annulee` : refermé ; `a-refaire` : images prêtes, un second geste suffit ; `impossible`. */
export type ResultatAlbum = "partagee" | "annulee" | "a-refaire" | "impossible";

const dejaChargees = new Map<string, File>();

async function chargerImage({ url, nom }: ImageAEnregistrer): Promise<File> {
  const gardee = dejaChargees.get(url);
  if (gardee) return gardee;
  const type = typeImage(nom);
  if (!type) throw new Error(`Pas une image : ${nom}`);
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(String(reponse.status));
  const fichier = new File([await reponse.blob()], nom, { type });
  dejaChargees.set(url, fichier);
  return fichier;
}

/**
 * Ouvre le menu de partage avec une ou plusieurs images. Safari ne l'accepte que juste après un geste : si le
 * chargement a été trop long, les images restent en mémoire et le toucher suivant l'ouvre tout de suite.
 */
export async function enregistrerDansAlbum(images: ImageAEnregistrer[]): Promise<ResultatAlbum> {
  try {
    const files = await Promise.all(images.map(chargerImage));
    await navigator.share({ files });
    return "partagee";
  } catch (raison) {
    const nom = (raison as Error)?.name;
    if (nom === "AbortError") return "annulee";
    return nom === "NotAllowedError" ? "a-refaire" : "impossible";
  }
}
