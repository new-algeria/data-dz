import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CalendarClock, Eye, EyeOff, ExternalLink, FileSearch, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { EtatErreur } from "@/components/EtatErreur";
import { ChoixPublication } from "@/components/admin/ChoixPublication";
import { DialogueDonnee } from "@/components/admin/DialogueDonnee";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLangue } from "@/hooks/use-langue";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import { chargerDonneesAdmin, modifierDonnee, STATUTS_DONNEE, supprimerDonnee, type ChampsDonnee, type DonneeAdmin, type StatutDonnee } from "@/lib/admin-donnees";
import { formaterNombre, localeNombres } from "@/lib/fichiers";
import { urlIllustration } from "@/lib/illustrations";
import { dateValide, formaterPublication, instantAlger, publicationInitiale, type ValeurPublication } from "@/lib/publication";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

const TOUS = "tous";

const couleursStatut: Record<StatutDonnee, string> = {
  publie: "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300",
  brouillon: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
  en_revue: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300",
  archive: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300",
};

/** Actions d'une donnée : vrais boutons avec leur texte sur téléphone, icônes (texte au survol) à partir de `sm`. */
const ACTION = "max-sm:h-11 max-sm:w-full max-sm:gap-2 max-sm:border max-sm:border-input max-sm:bg-background";

/** /admin/datasets : créer, modifier, masquer et supprimer les données du catalogue (via l'API). */
const GestionDonnees = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const clientRequetes = useQueryClient();
  const [saisie, setSaisie] = useState("");
  const terme = useValeurDifferee(saisie.trim(), 300);
  const [filtre, setFiltre] = useState<StatutDonnee | typeof TOUS>(TOUS);
  const [edition, setEdition] = useState<{ donnee: DonneeAdmin | null } | null>(null);
  const [aSupprimer, setASupprimer] = useState<DonneeAdmin | null>(null);
  const [aPublier, setAPublier] = useState<DonneeAdmin | null>(null);
  const [publication, setPublication] = useState<ValeurPublication>(publicationInitiale);
  const [confirmation, setConfirmation] = useState("");
  const [enCours, setEnCours] = useState<string | null>(null);

  const requete = useQuery({
    queryKey: ["admin", "donnees", terme, filtre],
    queryFn: () => chargerDonneesAdmin(terme, filtre === TOUS ? null : filtre),
    placeholderData: keepPreviousData,
  });
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium" });

  /** Le site public lit l'API, dont le cache CDN dure 15 s : on rafraîchit tout de suite ce qu'on peut. */
  const rafraichir = async () => {
    await clientRequetes.invalidateQueries({ queryKey: ["admin", "donnees"] });
    for (const cle of ["catalogue", "fiche", "statistiques", "moderation"]) clientRequetes.invalidateQueries({ queryKey: [cle] });
  };

  const changer = async (donnee: DonneeAdmin, champs: Partial<ChampsDonnee>, message: string) => {
    setEnCours(donnee.id);
    try {
      await modifierDonnee(donnee.slug, champs);
      await rafraichir();
      toast.success(message);
    } catch (erreur) {
      toast.error(erreur instanceof Error ? erreur.message : t("adminDonnees.erreur"));
    } finally {
      setEnCours(null);
    }
  };

  const publier = (donnee: DonneeAdmin) => {
    const titre = texteTraduit(donnee.titre, langue);
    if (!publication.programmer) return changer(donnee, { statut: "publie", mise_en_avant: publication.nouveau }, t("adminDonnees.publiee", { titre }));
    const prevue = instantAlger(publication.date);
    return changer(donnee, { publication_prevue: prevue, mise_en_avant: publication.nouveau }, t("adminDonnees.publication.programmee", { titre, date: formaterPublication(prevue, langue) }));
  };

  const supprimer = async () => {
    if (!aSupprimer) return;
    const donnee = aSupprimer;
    setASupprimer(null);
    setConfirmation("");
    setEnCours(donnee.id);
    try {
      await supprimerDonnee(donnee.slug);
      await rafraichir();
      toast.success(t("adminDonnees.supprimee", { titre: texteTraduit(donnee.titre, langue) }));
    } catch (erreur) {
      toast.error(erreur instanceof Error ? erreur.message : t("adminDonnees.erreur"));
    } finally {
      setEnCours(null);
    }
  };

  return (
    <MiseEnPage titre={t("adminDonnees.titre")} sousTitre={t("adminDonnees.sousTitre")} chemin={routes.adminDonnees} largeur="large">
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
        <div className="relative min-w-0">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder={t("adminDonnees.rechercher")}
            aria-label={t("adminDonnees.rechercher")}
            className="ps-9 bg-white dark:bg-gray-900"
          />
        </div>
        <Select value={filtre} onValueChange={(valeur) => setFiltre(valeur as StatutDonnee | typeof TOUS)}>
          <SelectTrigger className="w-full bg-white dark:bg-gray-900" aria-label={t("adminDonnees.filtrerStatut")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TOUS}>{t("adminDonnees.tousStatuts")}</SelectItem>
            {STATUTS_DONNEE.map((statut) => (
              <SelectItem key={statut} value={statut}>
                {t(`adminDonnees.statuts.${statut}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => setEdition({ donnee: null })} className="w-full gap-2 bg-emerald-700 text-white hover:bg-emerald-800 sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden />
          {t("adminDonnees.nouvelle")}
        </Button>
      </div>

      {!requete.isPending && requete.isFetching && (
        <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t("adminDonnees.chargement")}
        </p>
      )}

      {requete.isPending ? (
        <div className="space-y-3" role="status" aria-live="polite">
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t("adminDonnees.chargement")}
          </p>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : requete.isError ? (
        <EtatErreur message={requete.error.message} onReessayer={() => requete.refetch()} />
      ) : requete.data.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">{t("adminDonnees.aucune")}</p>
      ) : (
        <ul aria-busy={requete.isFetching} className={cn("grid gap-3 transition-opacity", requete.isPlaceholderData && "opacity-60")}>
          {requete.data.map((donnee) => {
            const titre = texteTraduit(donnee.titre, langue);
            return (
              <li
                key={donnee.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-gray-800 sm:flex sm:gap-4"
              >
                <img
                  src={urlIllustration(donnee, "petite")}
                  alt=""
                  loading="lazy"
                  className="col-span-2 h-36 w-full rounded-lg object-cover sm:col-auto sm:h-16 sm:w-28 sm:shrink-0"
                  onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{titre}</p>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", couleursStatut[donnee.statut])}>
                      {t(`adminDonnees.statuts.${donnee.statut}`)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground" dir="ltr">
                    {donnee.slug}
                    {donnee.sources && ` · ${donnee.sources.nom}`}
                    {donnee.versions && ` · v${donnee.versions.numero}`}
                    {donnee.versions?.nb_lignes != null && ` · ${formaterNombre(donnee.versions.nb_lignes, langue)} ${t("fiche.lignes").toLowerCase()}`}
                  </p>
                  {donnee.publication_prevue && (
                    <p className="mt-0.5 flex items-start gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                      <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
                      {Date.parse(donnee.publication_prevue) < Date.now() && !donnee.versions
                        ? t("adminDonnees.publication.sansFichier")
                        : t("adminDonnees.publication.prevueLe", { date: formaterPublication(donnee.publication_prevue, langue) })}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">{t("adminDonnees.majLe", { date: formatDate.format(new Date(donnee.mis_a_jour_le)) })}</p>
                </div>
                <div className="col-span-2 grid grid-cols-2 items-center gap-2 sm:col-auto sm:flex sm:justify-end sm:gap-1">
                  {enCours === donnee.id && <Loader2 className="me-1 h-4 w-4 animate-spin text-muted-foreground max-sm:hidden" aria-hidden />}
                  {donnee.statut === "publie" ? (
                    <Button asChild size="icon" variant="ghost" title={t("adminDonnees.voir")} className={ACTION}>
                      <Link to={routes.donnee(donnee.slug)}>
                        <ExternalLink className="h-4 w-4" aria-hidden />
                        <span className="sm:sr-only">{t("adminDonnees.voir")}</span>
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild size="icon" variant="ghost" title={t("adminDonnees.apercuPrive.ouvrir")} className={ACTION}>
                      <Link to={routes.adminDonneeApercu(donnee.slug)}>
                        <FileSearch className="h-4 w-4" aria-hidden />
                        <span className="sm:sr-only">{t("adminDonnees.apercuPrive.bouton")}</span>
                      </Link>
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={enCours === donnee.id}
                    onClick={() => {
                      if (donnee.statut === "publie") return void changer(donnee, { statut: "archive" }, t("adminDonnees.masquee", { titre }));
                      setPublication(publicationInitiale(donnee));
                      setAPublier(donnee);
                    }}
                    title={donnee.statut === "publie" ? t("adminDonnees.masquer") : t("adminDonnees.publier")}
                    className={ACTION}
                  >
                    {enCours === donnee.id && <Loader2 className="h-4 w-4 animate-spin sm:hidden" aria-hidden />}
                    {donnee.statut === "publie" ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                    <span className="sm:sr-only">{donnee.statut === "publie" ? t("adminDonnees.masquerCourt") : t("adminDonnees.publier")}</span>
                  </Button>
                  <Button size="icon" variant="ghost" disabled={enCours === donnee.id} onClick={() => setEdition({ donnee })} title={t("adminDonnees.editer")} className={ACTION}>
                    <Pencil className="h-4 w-4" aria-hidden />
                    <span className="sm:sr-only">{t("adminDonnees.editer")}</span>
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={enCours === donnee.id}
                    onClick={() => setASupprimer(donnee)}
                    title={t("adminDonnees.supprimer")}
                    className={cn(ACTION, "text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10")}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    <span className="sm:sr-only">{t("adminDonnees.supprimer")}</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <DialogueDonnee
        ouvert={edition !== null}
        donnee={edition?.donnee ?? null}
        onFermer={() => setEdition(null)}
        onEnregistre={async (slug) => {
          setEdition(null);
          await rafraichir();
          toast.success(t("adminDonnees.enregistree", { slug }));
        }}
      />

      <AlertDialog open={aPublier !== null} onOpenChange={(ouvert) => !ouvert && setAPublier(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("adminDonnees.publierTitre")}</AlertDialogTitle>
            <AlertDialogDescription>{t("adminDonnees.publierTexte", { titre: aPublier ? texteTraduit(aPublier.titre, langue) : "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <ChoixPublication valeur={publication} onChange={setPublication} />
          <AlertDialogFooter>
            <AlertDialogCancel>{t("adminDonnees.annuler")}</AlertDialogCancel>
            {aPublier?.publication_prevue && (
              <AlertDialogAction
                onClick={() => void changer(aPublier, { publication_prevue: null }, t("adminDonnees.publication.annulee", { titre: texteTraduit(aPublier.titre, langue) }))}
                className="mt-2 border border-input bg-background text-foreground hover:bg-accent sm:mt-0"
              >
                {t("adminDonnees.publication.annuler")}
              </AlertDialogAction>
            )}
            <AlertDialogAction disabled={!dateValide(publication)} onClick={() => aPublier && void publier(aPublier)} className="bg-emerald-700 text-white hover:bg-emerald-800">
              {publication.programmer ? t("adminDonnees.publication.programmer") : t("adminDonnees.publier")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={aSupprimer !== null}
        onOpenChange={(ouvert) => {
          if (!ouvert) {
            setASupprimer(null);
            setConfirmation("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("adminDonnees.confirmerTitre")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("adminDonnees.confirmerTexte", { titre: aSupprimer ? texteTraduit(aSupprimer.titre, langue) : "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-1.5">
            <label htmlFor="confirmation-slug" className="text-sm">
              {t("adminDonnees.confirmerSaisie", { slug: aSupprimer?.slug ?? "" })}
            </label>
            <Input id="confirmation-slug" dir="ltr" autoComplete="off" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("adminDonnees.annuler")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={confirmation !== aSupprimer?.slug}
              onClick={supprimer}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {t("adminDonnees.supprimerDefinitivement")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MiseEnPage>
  );
};

export default GestionDonnees;
