import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link2, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { filtrerEcoles, type EcoleAutre } from "@/lib/ecole-membre";
import { cleErreur } from "@/lib/erreurs";
import type { Etablissement } from "@/lib/reutilisations";

/**
 * /admin/schools, clic sur une école tapée par des membres : la relier à une école de la liste (les membres y sont
 * rattachés), ou la créer. `onRattacher` fait l'appel et ferme ; une erreur s'affiche ici.
 */
export const DialogueRattachement = ({
  ecole,
  etablissements,
  onRattacher,
  onCreer,
  onFermer,
}: {
  ecole: EcoleAutre;
  etablissements: Etablissement[];
  onRattacher: (etablissement: Etablissement) => Promise<void>;
  onCreer: () => void;
  onFermer: () => void;
}) => {
  const { t } = useTranslation();
  const [terme, setTerme] = useState("");
  const [enCours, setEnCours] = useState<string | null>(null);
  const trouvees = filtrerEcoles(etablissements, terme);

  const choisir = async (e: Etablissement) => {
    setEnCours(e.id);
    try {
      await onRattacher(e);
    } catch (erreur) {
      toast.error(t(cleErreur(erreur)));
      setEnCours(null);
    }
  };

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="break-words">
            <bdi>{ecole.nom}</bdi>
          </DialogTitle>
          <DialogDescription>{t("etablissements.autres.aide", { count: ecole.membres })}</DialogDescription>
        </DialogHeader>
        <Input
          type="search"
          value={terme}
          onChange={(e) => setTerme(e.target.value)}
          placeholder={t("etablissements.autres.chercher")}
          aria-label={t("etablissements.autres.chercher")}
          dir="auto"
          className="text-base sm:text-sm"
        />
        <ul className="max-h-72 min-w-0 space-y-1 overflow-y-auto">
          {trouvees.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                disabled={enCours !== null}
                onClick={() => void choisir(e)}
                className="flex w-full min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-start text-sm transition-colors hover:bg-muted disabled:opacity-60"
              >
                <LogoEtablissement etablissement={e} taille="sm" />
                <span className="min-w-0 flex-1" dir="auto">
                  {e.sigle && <span className="me-1.5 font-semibold">{e.sigle}</span>}
                  <span className="text-muted-foreground">{e.nom}</span>
                </span>
                {enCours === e.id ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
              </button>
            </li>
          ))}
          {trouvees.length === 0 && <li className="px-2 py-4 text-center text-sm text-muted-foreground">{t("etablissements.autres.introuvable")}</li>}
        </ul>
        <Button type="button" variant="outline" className="gap-2" disabled={enCours !== null} onClick={onCreer}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("etablissements.autres.creer")}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
