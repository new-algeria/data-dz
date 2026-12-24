import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Eye } from "lucide-react";
import { CLASSES_REGLAGE } from "@/components/profil/classes";
import { Switch } from "@/components/ui/switch";
import { chargerVisibiliteAccueil, enregistrerVisibiliteAccueil } from "@/lib/accueil-communaute";

/** « Apparaître sur l'accueil », dans les réglages de /profile (cochée par défaut ; masquée sans la migration). */
export const VisibiliteAccueil = ({ idMembre }: { idMembre: string }) => {
  const { t } = useTranslation();
  const clientRequetes = useQueryClient();
  const cle = ["accueil-visible", idMembre];
  const { data: visible } = useQuery({ queryKey: cle, queryFn: () => chargerVisibiliteAccueil(idMembre), retry: false });
  if (visible === null || visible === undefined) return null;

  const changer = async (valeur: boolean) => {
    clientRequetes.setQueryData(cle, valeur);
    try {
      await enregistrerVisibiliteAccueil(valeur);
      await clientRequetes.invalidateQueries({ queryKey: ["accueil-communaute"] });
    } catch {
      clientRequetes.setQueryData(cle, !valeur);
      toast.error(t("profil.accueil.erreur"));
    }
  };

  return (
    <label htmlFor="visibilite-accueil" className={`${CLASSES_REGLAGE} cursor-pointer`}>
      <Eye className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
      <span className="flex-1">
        <span className="block">{t("profil.accueil.titre")}</span>
        <span className="block text-xs font-normal text-muted-foreground">{t("profil.accueil.texte")}</span>
      </span>
      <Switch id="visibilite-accueil" checked={visible} onCheckedChange={changer} />
    </label>
  );
};
