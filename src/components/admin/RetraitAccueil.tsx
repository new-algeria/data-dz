import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageOff, ImagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { chargerRetraitAccueil, retirerDeLAccueil } from "@/lib/accueil-communaute";

/** Fiche admin d'un membre : retirer (ou remettre) sa photo de la sélection de l'accueil. Rien sans la migration. */
export const RetraitAccueil = ({ idMembre }: { idMembre: string }) => {
  const { t } = useTranslation();
  const clientRequetes = useQueryClient();
  const cle = ["admin", "membres", "accueil", idMembre];
  const { data: retiree } = useQuery({ queryKey: cle, queryFn: () => chargerRetraitAccueil(idMembre), retry: false });
  if (retiree === null || retiree === undefined) return null;

  const changer = async () => {
    try {
      await retirerDeLAccueil(idMembre, !retiree);
      clientRequetes.setQueryData(cle, !retiree);
      await clientRequetes.invalidateQueries({ queryKey: ["accueil-communaute"] });
      toast.success(t(retiree ? "admin.membres.fiche.accueil.remise" : "admin.membres.fiche.accueil.retiree"));
    } catch {
      toast.error(t("admin.membres.fiche.accueil.erreur"));
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
      <span className="text-muted-foreground">{t(retiree ? "admin.membres.fiche.accueil.etatRetiree" : "admin.membres.fiche.accueil.etat")}</span>
      <Button type="button" size="sm" variant="outline" onClick={changer} className="gap-1.5">
        {retiree ? <ImagePlus className="h-4 w-4" aria-hidden /> : <ImageOff className="h-4 w-4" aria-hidden />}
        {t(retiree ? "admin.membres.fiche.accueil.remettre" : "admin.membres.fiche.accueil.retirer")}
      </Button>
    </div>
  );
};
