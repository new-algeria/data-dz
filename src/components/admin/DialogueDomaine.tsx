import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Building2, ExternalLink, GraduationCap, Loader2, MailX, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePermissions } from "@/hooks/use-roles";
import { classerDomaine, GENRES_CLASSABLES, LONGUEUR_MAX_NOM_DOMAINE, type DomaineEmail, type GenreClasse } from "@/lib/domaines-email";
import { cleErreur } from "@/lib/erreurs";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const ICONES = { organisme: Building2, academique: GraduationCap, personnel: MailX };

/** Classer un domaine d'email (bandeau « Domaines à découvrir ») : nom, genre, retour au classement automatique, école. */
export const DialogueDomaine = ({ domaine, onFermer }: { domaine: DomaineEmail | null; onFermer: () => void }) => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { admin } = usePermissions();
  const [nom, setNom] = useState(domaine?.nom ?? "");
  const [genre, setGenre] = useState<GenreClasse>(domaine?.genre ?? "organisme");
  const [enCours, setEnCours] = useState(false);
  if (!domaine) return null;

  const enregistrer = async (nouveau: GenreClasse | null) => {
    setEnCours(true);
    try {
      await classerDomaine(domaine.domaine, nouveau, nouveau === "personnel" ? null : nom);
      await client.invalidateQueries({ queryKey: ["admin", "membres"] });
      toast.success(t("admin.membres.domaines.enregistre"));
      onFermer();
    } catch (e) {
      toast.error(t(cleErreur(e)));
      setEnCours(false);
    }
  };

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <DialogContent>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void enregistrer(genre);
          }}
        >
          <DialogHeader>
            <DialogTitle className="break-all">
              <bdi dir="ltr">{domaine.domaine}</bdi>
            </DialogTitle>
            <DialogDescription>{t("admin.membres.domaines.aide")}</DialogDescription>
          </DialogHeader>
          <a
            href={`https://${domaine.domaine}`}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {t("admin.membres.domaines.voirSite")}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{t("admin.membres.domaines.genre")}</legend>
            {GENRES_CLASSABLES.map((valeur) => {
              const Icone = ICONES[valeur];
              return (
                <label
                  key={valeur}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring",
                    genre === valeur ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-500/10" : "border-gray-200 hover:bg-muted dark:border-white/10"
                  )}
                >
                  <input type="radio" name="genre-domaine" value={valeur} checked={genre === valeur} onChange={() => setGenre(valeur)} className="sr-only" />
                  <Icone className="h-4 w-4 shrink-0" aria-hidden />
                  {t(`admin.membres.domaines.choix.${valeur}`)}
                </label>
              );
            })}
          </fieldset>
          {genre !== "personnel" && (
            <div className="space-y-1.5">
              <Label htmlFor="nom-domaine">{t("admin.membres.domaines.nom")}</Label>
              <Input id="nom-domaine" value={nom} maxLength={LONGUEUR_MAX_NOM_DOMAINE} onChange={(e) => setNom(e.target.value)} dir="auto" className="text-base sm:text-sm" />
            </div>
          )}
          {admin && genre === "academique" && (
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link to={routes.adminAjouterEcole(domaine.domaine)}>
                <Plus className="h-4 w-4" aria-hidden />
                {t("admin.membres.domaines.ajouterEcole")}
              </Link>
            </Button>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            {domaine.classe && (
              <Button type="button" variant="ghost" disabled={enCours} onClick={() => void enregistrer(null)} className="text-muted-foreground sm:me-auto">
                {t("admin.membres.domaines.automatique")}
              </Button>
            )}
            <Button type="submit" disabled={enCours} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
              {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {t("reutilisations.etablissements.enregistrer")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
