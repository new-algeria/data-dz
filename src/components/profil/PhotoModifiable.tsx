import { useRef, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexte/ContexteAuth";
import { cleErreur } from "@/lib/erreurs";
import { envoyerAvatar, retirerAvatar, TYPES_AVATAR, verifierFichierAvatar, type Profil } from "@/lib/profils";

const CLASSES_BOUTON =
  "absolute -bottom-1 -end-1 inline-flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white bg-emerald-700 text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-70 dark:border-gray-900";

/**
 * Appareil photo posé sur la photo de profil : sans photo, ouvre directement le choix du fichier ; sinon, menu
 * « Changer / Retirer ». Envoi vers avatars/<uid>/, type et taille contrôlés avant l'envoi.
 */
export const PhotoModifiable = ({ profil }: { profil: Profil }) => {
  const { t } = useTranslation();
  const { rechargerProfil } = useAuth();
  const clientRequetes = useQueryClient();
  const champFichier = useRef<HTMLInputElement>(null);
  const [enCours, setEnCours] = useState(false);

  const executer = async (action: () => Promise<unknown>, cleSucces: string) => {
    setEnCours(true);
    try {
      await action();
      await rechargerProfil();
      clientRequetes.invalidateQueries({ queryKey: ["membre"] });
      toast.success(t(cleSucces));
    } catch (e) {
      toast.error(t(cleErreur(e)));
    } finally {
      setEnCours(false);
    }
  };

  const choisirFichier = (evenement: ChangeEvent<HTMLInputElement>) => {
    const fichier = evenement.target.files?.[0];
    evenement.target.value = "";
    if (!fichier) return;
    const probleme = verifierFichierAvatar(fichier);
    if (probleme) {
      toast.error(t(probleme === "format" ? "erreurs.formatImage" : "erreurs.imageTropLourde"));
      return;
    }
    void executer(() => envoyerAvatar(profil.id, fichier, profil.avatar_url), "profil.avatarEnregistre");
  };

  const ouvrir = () => champFichier.current?.click();
  const icone = enCours ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />;

  return (
    <>
      <input ref={champFichier} type="file" accept={TYPES_AVATAR.join(",")} className="sr-only" onChange={choisirFichier} aria-hidden tabIndex={-1} />
      {profil.avatar_url ? (
        <DropdownMenu>
          <DropdownMenuTrigger className={CLASSES_BOUTON} disabled={enCours} aria-label={t("profil.changerPhoto")}>
            {icone}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={ouvrir} className="gap-2 py-2.5">
              <Camera className="h-4 w-4" aria-hidden />
              {t("profil.changerPhoto")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void executer(() => retirerAvatar(profil.id, profil.avatar_url), "profil.avatarRetire")}
              className="gap-2 py-2.5 text-red-600 focus:text-red-700 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {t("profil.retirerPhoto")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button type="button" onClick={ouvrir} disabled={enCours} className={CLASSES_BOUTON} aria-label={t("profil.changerPhoto")}>
          {icone}
        </button>
      )}
    </>
  );
};
