import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { chargerVisibiliteAccueil, enregistrerVisibiliteAccueil } from "@/lib/accueil-communaute";

/** Case « Apparaître sur l'accueil » de /profile (cochée par défaut ; masquée sans la migration). */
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
    <div className="mt-4 flex items-start justify-between gap-4 rounded-lg border p-3">
      <label htmlFor="visibilite-accueil" className="text-sm">
        <span className="font-medium">{t("profil.accueil.titre")}</span>
        <span className="mt-0.5 block text-muted-foreground">{t("profil.accueil.texte")}</span>
      </label>
      <Switch id="visibilite-accueil" checked={visible} onCheckedChange={changer} />
    </div>
  );
};
