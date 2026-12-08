import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { GraduationCap, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { EtatErreur } from "@/components/EtatErreur";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { cleErreur } from "@/lib/erreurs";
import { enregistrerEtablissement, supprimerEtablissement, tableAbsente, type Etablissement } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";

interface Brouillon {
  id?: string;
  nom: string;
  sigle: string;
  ville: string;
  actif: boolean;
}

const vide: Brouillon = { nom: "", sigle: "", ville: "", actif: true };

/**
 * /admin/schools (admin) : établissements proposés dans le formulaire des réutilisations. Seul le nom est affiché sur
 * le site, jamais de logo. Un établissement masqué reste sur les projets déjà publiés ; supprimé, ses projets
 * perdent leur établissement (on delete set null).
 */
const GestionEtablissements = () => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const requete = useEtablissements(true);
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const rafraichir = () => client.invalidateQueries({ queryKey: ["etablissements"] });

  const enregistrer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    if (!brouillon) return;
    const nom = brouillon.nom.trim();
    if (nom.length < 2) {
      setErreur(t("reutilisations.etablissements.nomTropCourt"));
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await enregistrerEtablissement({ ...brouillon, nom, sigle: brouillon.sigle.trim(), ville: brouillon.ville.trim() });
      await rafraichir();
      toast.success(t("reutilisations.etablissements.enregistre"));
      setBrouillon(null);
    } catch (e) {
      setErreur(t(cleErreur(e)));
    } finally {
      setEnCours(false);
    }
  };

  const supprimer = async (e: Etablissement) => {
    if (!window.confirm(t("reutilisations.etablissements.confirmerSuppression", { nom: e.nom }))) return;
    try {
      await supprimerEtablissement(e.id);
      await rafraichir();
      toast.success(t("reutilisations.etablissements.supprime"));
    } catch (err) {
      toast.error(t(cleErreur(err)));
    }
  };

  return (
    <MiseEnPage
      titre={t("reutilisations.etablissements.titre")}
      sousTitre={t("reutilisations.etablissements.sousTitre")}
      chemin={routes.adminEtablissements}
      actions={
        <Button className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => (setErreur(null), setBrouillon({ ...vide }))}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("reutilisations.etablissements.ajouter")}
        </Button>
      }
    >
      {requete.isPending ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : requete.isError ? (
        tableAbsente(requete.error) ? (
          <MessageAuth type="info">{t("reutilisations.migrationAbsente")}</MessageAuth>
        ) : (
          <EtatErreur message={t(cleErreur(requete.error))} onReessayer={() => requete.refetch()} />
        )
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:divide-white/10 dark:border-white/10 dark:bg-gray-800">
          {requete.data.map((e) => (
            <li key={e.id} className="flex items-center gap-3 p-4">
              <GraduationCap className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {e.sigle && <span className="me-2 font-bold">{e.sigle}</span>}
                  {e.nom}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[e.ville, e.actif ? null : t("reutilisations.etablissements.masque")].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("reutilisations.etablissements.modifier")}
                onClick={() => (setErreur(null), setBrouillon({ id: e.id, nom: e.nom, sigle: e.sigle ?? "", ville: e.ville ?? "", actif: e.actif }))}
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </Button>
              <Button size="icon" variant="ghost" className="text-red-600 hover:text-red-700" aria-label={t("reutilisations.etablissements.supprimer")} onClick={() => void supprimer(e)}>
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={Boolean(brouillon)} onOpenChange={(ouvert) => !ouvert && setBrouillon(null)}>
        <DialogContent>
          {brouillon && (
            <form onSubmit={enregistrer} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{t(brouillon.id ? "reutilisations.etablissements.modifier" : "reutilisations.etablissements.ajouter")}</DialogTitle>
                <DialogDescription>{t("reutilisations.etablissements.aide")}</DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor="etablissement-nom">{t("reutilisations.etablissements.nom")}</Label>
                <Input id="etablissement-nom" value={brouillon.nom} maxLength={150} onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })} dir="auto" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="etablissement-sigle">{t("reutilisations.etablissements.sigle")}</Label>
                  <Input id="etablissement-sigle" value={brouillon.sigle} maxLength={20} onChange={(e) => setBrouillon({ ...brouillon, sigle: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="etablissement-ville">{t("reutilisations.etablissements.ville")}</Label>
                  <Input id="etablissement-ville" value={brouillon.ville} maxLength={80} onChange={(e) => setBrouillon({ ...brouillon, ville: e.target.value })} dir="auto" />
                </div>
              </div>
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={brouillon.actif} onCheckedChange={(actif) => setBrouillon({ ...brouillon, actif })} />
                {t("reutilisations.etablissements.actif")}
              </label>
              {erreur && <MessageAuth type="erreur">{erreur}</MessageAuth>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setBrouillon(null)}>
                  {t("reutilisations.annuler")}
                </Button>
                <Button type="submit" disabled={enCours} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
                  {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  {t("reutilisations.etablissements.enregistrer")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </MiseEnPage>
  );
};

export default GestionEtablissements;
