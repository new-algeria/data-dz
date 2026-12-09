import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { ChoixEcole } from "@/components/ecole/ChoixEcole";
import { Button } from "@/components/ui/button";
import { useEcoleMembre } from "@/hooks/use-ecole-membre";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { aUneEcole, ecoleMembreDisponible, enregistrerEcole, QUESTIONS_DJAZAI, QUESTIONS_DJAZAI_ECOLE, saisieDepuis, valeursEcole, type SaisieEcole } from "@/lib/ecole-membre";

/** Carte « Mon école » de /profile : donner, changer, masquer ou retirer son école à tout moment (loi 18-07). */
export const MonEcole = ({ idMembre, carte }: { idMembre: string; carte: (titre: string, contenu: ReactNode) => ReactNode }) => {
  const { t } = useTranslation();
  const clientRequetes = useQueryClient();
  const ecole = useEcoleMembre(idMembre);
  const etablissements = useEtablissements();
  const [saisie, setSaisie] = useState<SaisieEcole>(saisieDepuis(null));
  const [envoi, setEnvoi] = useState<"enregistrer" | "retirer" | null>(null);

  useEffect(() => setSaisie(saisieDepuis(ecole.data)), [ecole.data]);
  if (ecole.isPending || !ecoleMembreDisponible()) return null;

  const renseignee = aUneEcole(ecole.data);
  const valeurs = valeursEcole(saisie);
  const changee = JSON.stringify(saisie) !== JSON.stringify(saisieDepuis(ecole.data));

  const envoyer = async (action: "enregistrer" | "retirer") => {
    setEnvoi(action);
    try {
      if (action === "retirer") await enregistrerEcole(null, null, true);
      else if (valeurs) await enregistrerEcole(valeurs.etablissementId, valeurs.autre, saisie.publique);
      await clientRequetes.invalidateQueries({ queryKey: ["ecole-membre", idMembre] });
      toast.success(t(action === "retirer" ? "ecoleMembre.retiree" : "ecoleMembre.enregistree"));
    } catch {
      toast.error(t("ecoleMembre.erreur"));
    } finally {
      setEnvoi(null);
    }
  };

  return carte(
    t("ecoleMembre.titre"),
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("ecoleMembre.explication", { base: QUESTIONS_DJAZAI, bonus: QUESTIONS_DJAZAI_ECOLE })}</p>
      <ChoixEcole id="mon-ecole" saisie={saisie} onChange={setSaisie} etablissements={etablissements.data ?? []} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void envoyer("enregistrer")} disabled={!valeurs || !changee || envoi !== null} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
          {envoi === "enregistrer" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {t("ecoleMembre.enregistrer")}
        </Button>
        {renseignee && (
          <Button variant="ghost" onClick={() => void envoyer("retirer")} disabled={envoi !== null} className="gap-2 text-red-600 hover:text-red-700 dark:text-red-400">
            {envoi === "retirer" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
            {t("ecoleMembre.retirer")}
          </Button>
        )}
      </div>
    </div>,
  );
};
