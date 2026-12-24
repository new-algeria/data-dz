import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronRight, Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CLASSES_REGLAGE } from "@/components/profil/classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmationValide, SuppressionImpossible, supprimerMonCompte } from "@/lib/compte";
import { routes } from "@/lib/routes";
import { EMAIL_CONTACT } from "@/lib/contact";

/** « Supprimer mon compte » (réglages de /profile) : confirmation en tapant son pseudo. */
export const SuppressionCompte = ({ idUtilisateur, pseudo }: { idUtilisateur: string; pseudo: string }) => {
  const { t } = useTranslation();
  const naviguer = useNavigate();
  const clientRequetes = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const supprimer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      await supprimerMonCompte(idUtilisateur);
      clientRequetes.clear();
      setOuvert(false);
      toast.success(t("compte.suppression.reussie"));
      naviguer(routes.accueil, { replace: true });
    } catch (probleme) {
      const raison = probleme instanceof SuppressionImpossible ? probleme.raison : "inconnue";
      setErreur(t(`compte.suppression.erreurs.${raison}`, { email: EMAIL_CONTACT }));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <AlertDialog
      open={ouvert}
      onOpenChange={(valeur) => {
        if (enCours) return;
        setOuvert(valeur);
        setSaisie("");
        setErreur(null);
      }}
    >
      <AlertDialogTrigger asChild>
        <button type="button" className={`${CLASSES_REGLAGE} text-destructive`}>
          <Trash2 className="h-5 w-5 shrink-0" aria-hidden />
          <span className="flex-1">{t("compte.suppression.bouton")}</span>
          <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("compte.suppression.confirmationTitre")}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2 text-start">
            <span className="block">{t("compte.suppression.detail")}</span>
            <span className="block">{t("compte.suppression.irreversible")}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="confirmation-suppression">{t("compte.suppression.tapePseudo", { pseudo })}</Label>
          <Input
            id="confirmation-suppression"
            value={saisie}
            onChange={(evenement) => setSaisie(evenement.target.value)}
            autoComplete="off"
            dir="ltr"
            className="text-base"
          />
          {erreur && <p className="text-sm text-destructive" role="alert">{erreur}</p>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={enCours}>{t("compte.suppression.annuler")}</AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={enCours || !confirmationValide(saisie, pseudo)} onClick={supprimer} className="gap-2">
            {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {t("compte.suppression.confirmer")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
