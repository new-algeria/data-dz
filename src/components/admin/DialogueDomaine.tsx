import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Building2, ExternalLink, GraduationCap, ImageUp, Loader2, MailX, Plus, X } from "lucide-react";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePermissions } from "@/hooks/use-roles";
import { classerDomaine, dossierLogoDomaine, GENRES_CLASSABLES, identiteDomaine, LONGUEUR_MAX_NOM_DOMAINE, reglerAccueilOrganisme, SEUIL_ORGANISME_ACCUEIL, type DomaineEmail, type GenreClasse } from "@/lib/domaines-email";
import { cleErreur } from "@/lib/erreurs";
import { envoyerLogo, problemeLogo, supprimerLogo } from "@/lib/etablissements";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const CHOIX_ACCUEIL = [
  { cle: "auto", valeur: null },
  { cle: "toujours", valeur: true },
  { cle: "jamais", valeur: false },
] as const;
const ICONES = { organisme: Building2, academique: GraduationCap, personnel: MailX };

/** Classer un domaine d'email (bandeau « Domaines à découvrir ») : nom, genre, retour au classement automatique, école. */
export const DialogueDomaine = ({ domaine, onFermer }: { domaine: DomaineEmail | null; onFermer: () => void }) => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { admin } = usePermissions();
  const [nom, setNom] = useState(domaine?.nom ?? "");
  const [genre, setGenre] = useState<GenreClasse>(domaine?.genre ?? "organisme");
  const [surAccueil, setSurAccueil] = useState<boolean | null>(domaine?.sur_accueil ?? null);
  const [enCours, setEnCours] = useState(false);
  // Logo : fichier à déposer à l'enregistrement, son aperçu, ou logo actuel retiré.
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [retire, setRetire] = useState(false);
  const champLogo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!fichier) return setApercu(null);
    const url = URL.createObjectURL(fichier);
    setApercu(url);
    return () => URL.revokeObjectURL(url);
  }, [fichier]);
  if (!domaine) return null;

  const enregistrer = async (nouveau: GenreClasse | null) => {
    setEnCours(true);
    try {
      const ancien = domaine.logo_url ?? null;
      const envoye = nouveau === "organisme" && fichier ? await envoyerLogo(dossierLogoDomaine(domaine.domaine), fichier) : null;
      const logo = nouveau === "organisme" ? (envoye ?? (retire ? null : ancien)) : null;
      try {
        await classerDomaine(domaine.domaine, nouveau, nouveau === "personnel" ? null : nom, logo);
      } catch (e) {
        await supprimerLogo(envoye).catch(() => undefined);
        throw e;
      }
      if (admin && nouveau === "organisme" && "sur_accueil" in domaine && surAccueil !== (domaine.sur_accueil ?? null)) {
        await reglerAccueilOrganisme(domaine.domaine, surAccueil);
        await client.invalidateQueries({ queryKey: ["accueil-communaute"] });
      }
      if (ancien && ancien !== logo) await supprimerLogo(ancien).catch(() => undefined);
      await client.invalidateQueries({ queryKey: ["admin", "membres"] });
      toast.success(t("admin.membres.domaines.enregistre"));
      onFermer();
    } catch (e) {
      toast.error(t(cleErreur(e)));
      setEnCours(false);
    }
  };

  const choisirLogo = (evenement: ChangeEvent<HTMLInputElement>) => {
    const choisi = evenement.target.files?.[0];
    evenement.target.value = "";
    if (!choisi) return;
    const probleme = problemeLogo(choisi);
    if (probleme) return void toast.error(t(`etablissements.logo.erreur.${probleme}`));
    setFichier(choisi);
    setRetire(false);
  };
  const logoAffiche = apercu ?? (retire ? null : (domaine.logo_url ?? null));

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
          {/* Le dépôt est réservé aux admins par le stockage ; sans la migration 20270124000094, pas de colonne logo. */}
          {admin && genre === "organisme" && "logo_url" in domaine && (
            <div className="space-y-2">
              <Label>{t("etablissements.logo.titre")}</Label>
              <div className="flex flex-wrap items-center gap-3">
                <LogoEtablissement key={logoAffiche ?? "aucun"} etablissement={identiteDomaine({ domaine: domaine.domaine, nom: nom.trim() || null, logo_url: logoAffiche })} taille="lg" />
                <input ref={champLogo} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={choisirLogo} />
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => champLogo.current?.click()}>
                  <ImageUp className="h-4 w-4" aria-hidden />
                  {t(logoAffiche ? "etablissements.logo.changer" : "etablissements.logo.ajouter")}
                </Button>
                {logoAffiche && (
                  <Button type="button" variant="ghost" size="sm" className="gap-1 text-red-600 hover:text-red-700" onClick={() => (setFichier(null), setRetire(true))}>
                    <X className="h-4 w-4" aria-hidden />
                    {t("etablissements.logo.retirer")}
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{t("admin.membres.organismes.aideLogo")}</p>
            </div>
          )}
          {admin && genre === "organisme" && "sur_accueil" in domaine && (
            <div className="space-y-1.5">
              <Label htmlFor="accueil-domaine">{t("admin.membres.organismes.accueil.titre")}</Label>
              <select
                id="accueil-domaine"
                value={String(surAccueil)}
                onChange={(e) => setSurAccueil(CHOIX_ACCUEIL.find((c) => String(c.valeur) === e.target.value)?.valeur ?? null)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-base text-foreground sm:text-sm"
              >
                {CHOIX_ACCUEIL.map(({ cle, valeur }) => (
                  <option key={cle} value={String(valeur)}>
                    {t(`admin.membres.organismes.accueil.${cle}`, { nombre: SEUIL_ORGANISME_ACCUEIL })}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">{t("admin.membres.organismes.accueil.aide")}</p>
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
