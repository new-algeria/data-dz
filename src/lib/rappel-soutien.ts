import { toast } from "sonner";
import type { TFunction } from "i18next";
import { CLE_RAPPEL_SOUTIEN, etatApresTelechargement, rappelSoutienDu, URL_KOFI } from "./soutien";

/**
 * Après un téléchargement du site : un petit message discret « Ces données t'ont aidé ? Soutiens data-dz »,
 * jamais au premier téléchargement, puis une fois tous les 30 jours au plus (voir src/lib/soutien.ts).
 * Stockage bloqué : rien n'est montré.
 */
export function rappelerSoutien(t: TFunction): void {
  try {
    const etat = window.localStorage.getItem(CLE_RAPPEL_SOUTIEN);
    const montrer = rappelSoutienDu(etat);
    window.localStorage.setItem(CLE_RAPPEL_SOUTIEN, etatApresTelechargement(etat, montrer));
    if (!montrer) return;
    // Après les confettis, pour ne pas couvrir le téléchargement qui démarre.
    window.setTimeout(
      () =>
        toast(t("soutien.rappel.titre"), {
          description: t("soutien.rappel.texte"),
          duration: 9000,
          action: { label: t("soutien.rappel.bouton"), onClick: () => window.open(URL_KOFI, "_blank", "noopener,noreferrer") },
        }),
      1800
    );
  } catch {
    // Stockage indisponible : pas de rappel.
  }
}
