import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ArrowLeft, Code2, ExternalLink, GraduationCap, Inbox, Loader2, Pencil, PencilLine, Rocket, Search, SlidersHorizontal, Trash2, Users, XCircle } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { LogoPlateforme } from "@/components/reutilisations/LogoPlateforme";
import { AvatarMembre } from "@/components/AvatarMembre";
import { EtatErreur } from "@/components/EtatErreur";
import { BadgeStatutReutilisation } from "@/components/reutilisations/BadgeStatutReutilisation";
import { MessageAuth } from "@/components/auth/MessageAuth";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexte/ContexteAuth";
import { usePermissions } from "@/hooks/use-roles";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import { cleErreur } from "@/lib/erreurs";
import { localeNombres } from "@/lib/fichiers";
import {
  chargerToutesReutilisations,
  deciderReutilisation,
  nomEtablissement,
  plateformeCode,
  projetsAGerer,
  STATUTS_REUTILISATION,
  supprimerReutilisation,
  tableAbsente,
  type DecisionReutilisation,
  type Reutilisation,
  type StatutReutilisation,
} from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

const estStatut = (valeur: string | null): valeur is StatutReutilisation => STATUTS_REUTILISATION.includes(valeur as StatutReutilisation);
const LONGUEUR_MAX_COMMENTAIRE = 1000;

/** Un projet avec tout son contenu, « Modifier » et « Supprimer » ; le formulaire de revue est ouvert s'il attend une décision, sinon derrière « Changer le statut ». */
const ProjetAModerer = ({ r, onSupprimer }: { r: Reutilisation; onSupprimer: () => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const catalogue = useCatalogueParId();
  const [commentaire, setCommentaire] = useState("");
  const [enCours, setEnCours] = useState<DecisionReutilisation | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [revueOuverte, setRevueOuverte] = useState(r.statut === "en_attente");
  const { utilisateur } = useAuth();
  const { admin } = usePermissions();
  // La base refuse à un modérateur de décider de son propre projet ou de le corriger ici ; un admin le peut.
  const permis = admin || r.auteur_id !== utilisateur?.id;
  const etablissement = nomEtablissement(r);
  const hebergeur = plateformeCode(r.url_code);
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium", timeStyle: "short" });

  const decider = async (decision: DecisionReutilisation) => {
    setErreur(null);
    const texte = commentaire.trim();
    if (decision !== "publiee" && !texte) {
      setErreur(t("reutilisations.moderation.commentaireObligatoire"));
      return;
    }
    setEnCours(decision);
    try {
      await deciderReutilisation(r.id, decision, texte || null);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["moderation"] }),
        client.invalidateQueries({ queryKey: ["reutilisations"] }),
      ]);
      toast.success(t(`reutilisations.moderation.fait.${decision}`));
      setCommentaire("");
      setRevueOuverte(false);
    } catch (e) {
      setErreur(t(cleErreur(e)));
    } finally {
      setEnCours(null);
    }
  };

  return (
    <li className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-800">
      <div className="grid gap-4 p-4 md:grid-cols-[1fr_14rem] md:p-5">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <BadgeStatutReutilisation statut={r.statut} />
            <span className="text-xs text-muted-foreground">{t(`reutilisations.types.${r.type}`)}</span>
            <time className="text-xs text-muted-foreground" dateTime={r.cree_le}>
              · {formatDate.format(new Date(r.cree_le))}
            </time>
          </div>
          <h2 className="text-lg font-bold" dir="auto">
            {r.titre}
          </h2>
          <p className="whitespace-pre-line text-sm text-muted-foreground" dir="auto">
            {r.description}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {r.profils && (
              <Link to={routes.membre(r.profils.pseudo)} className="flex items-center gap-2 hover:underline">
                <AvatarMembre profil={r.profils} className="h-6 w-6 text-[10px]" />
                <span dir="ltr">@{r.profils.pseudo}</span>
              </Link>
            )}
            {etablissement && (
              <span className="flex items-center gap-1.5" title={etablissement.complet}>
                <GraduationCap className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden />
                {etablissement.court}
                {r.etablissement_autre && <span className="text-xs text-amber-700 dark:text-amber-400">({t("reutilisations.moderation.horsListe")})</span>}
              </span>
            )}
            {r.auteurs && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Users className="h-4 w-4" aria-hidden />
                <span dir="auto">{r.auteurs}</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {r.donnees.map(({ dataset_id }) => {
              const d = catalogue.parId.get(dataset_id);
              return d ? (
                <Link key={dataset_id} to={routes.donnee(d.slug)} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-300">
                  {texteTraduit(d.titre, langue)}
                </Link>
              ) : null;
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <a href={r.url_code} target="_blank" rel="noopener noreferrer">
                {hebergeur ? <LogoPlateforme plateforme={hebergeur} /> : <Code2 className="h-4 w-4" aria-hidden />}
                {hebergeur ? t("reutilisations.codeSur", { hebergeur: hebergeur.nom }) : t("reutilisations.code")}
              </a>
            </Button>
            {r.url_demo && (
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <a href={r.url_demo} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  {t("reutilisations.demo")}
                </a>
              </Button>
            )}
          </div>
          <p className="break-all text-xs text-muted-foreground" dir="ltr">
            {r.url_code}
          </p>
          {r.commentaire_moderation && (
            <p className="rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-900/60">
              <span className="font-semibold">{t("reutilisations.moderation.dernierCommentaire")} </span>
              <span dir="auto">{r.commentaire_moderation}</span>
            </p>
          )}
        </div>
        {r.image_url ? (
          <a href={r.image_url} target="_blank" rel="noopener noreferrer" className="block self-start overflow-hidden rounded-xl border">
            <img src={r.image_url} alt={t("reutilisations.formulaire.apercuCapture")} loading="lazy" className="aspect-[5/3] w-full object-cover" />
          </a>
        ) : (
          <p className="self-start rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">{t("reutilisations.moderation.sansCapture")}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-3 md:px-5 dark:border-white/10">
        {permis && (
          <>
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link to={routes.moderationReutilisation(r.id)}>
                <Pencil className="h-4 w-4" aria-hidden />
                {t("reutilisations.moderation.modifier")}
              </Link>
            </Button>
            {r.statut !== "en_attente" && (
              <Button size="sm" variant="outline" className="gap-1.5" aria-expanded={revueOuverte} aria-controls={`revue-${r.id}`} onClick={() => setRevueOuverte((o) => !o)}>
                <SlidersHorizontal className="h-4 w-4" aria-hidden />
                {t("reutilisations.moderation.changerStatut")}
              </Button>
            )}
          </>
        )}
        <Button size="sm" variant="ghost" className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400" onClick={onSupprimer}>
          <Trash2 className="h-4 w-4" aria-hidden />
          {t("reutilisations.moderation.supprimer")}
        </Button>
      </div>

      {permis && (revueOuverte || r.statut === "en_attente") && (
        <div id={`revue-${r.id}`} className="space-y-3 border-t border-gray-100 bg-gray-50/60 p-4 md:p-5 dark:border-white/10 dark:bg-gray-900/40">
          <Label htmlFor={`commentaire-${r.id}`}>{t("reutilisations.moderation.commentaire")}</Label>
          <Textarea
            id={`commentaire-${r.id}`}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            maxLength={LONGUEUR_MAX_COMMENTAIRE}
            rows={2}
            placeholder={t("reutilisations.moderation.aideCommentaire")}
            dir="auto"
          />
          {erreur && <MessageAuth type="erreur">{erreur}</MessageAuth>}
          <div className="flex flex-wrap gap-2">
            {r.statut !== "publiee" && (
              <Button size="sm" disabled={Boolean(enCours)} className="gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => void decider("publiee")}>
                {enCours === "publiee" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Rocket className="h-4 w-4" aria-hidden />}
                {t("reutilisations.moderation.publier")}
              </Button>
            )}
            {r.statut !== "modifications_demandees" && (
              <Button size="sm" variant="outline" disabled={Boolean(enCours)} className="gap-1.5" onClick={() => void decider("modifications_demandees")}>
                {enCours === "modifications_demandees" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <PencilLine className="h-4 w-4" aria-hidden />}
                {t("reutilisations.moderation.demanderModifications")}
              </Button>
            )}
            {r.statut !== "refusee" && (
              <Button size="sm" variant="ghost" disabled={Boolean(enCours)} className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400" onClick={() => void decider("refusee")}>
                {enCours === "refusee" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <XCircle className="h-4 w-4" aria-hidden />}
                {t(r.statut === "publiee" ? "reutilisations.moderation.retirer" : "reutilisations.moderation.refuser")}
              </Button>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

/**
 * /moderation/reuses : tous les projets des membres, ceux à relire en premier. Recherche, filtre par statut (?status=),
 * décision, modification (/moderation/reuses/:id) et suppression, y compris pour un projet déjà publié ou refusé.
 */
const ModerationReutilisations = () => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [parametres, setParametres] = useSearchParams();
  const brut = parametres.get("status");
  const statut = estStatut(brut) ? brut : null;
  const [recherche, setRecherche] = useState("");
  const [aSupprimer, setASupprimer] = useState<Reutilisation | null>(null);
  const [suppression, setSuppression] = useState(false);
  const projets = useQuery({
    queryKey: ["moderation", "reutilisations"],
    queryFn: async () => {
      try {
        return { liste: await chargerToutesReutilisations(), absente: false };
      } catch (erreur) {
        if (tableAbsente(erreur)) return { liste: [], absente: true };
        throw erreur;
      }
    },
  });
  const liste = projets.data?.liste ?? [];
  const affiches = projetsAGerer(liste, statut, recherche);

  const supprimer = async () => {
    if (!aSupprimer) return;
    setSuppression(true);
    try {
      await supprimerReutilisation(aSupprimer);
      await Promise.all(["moderation", "reutilisations", "mes-reutilisations"].map((cle) => client.invalidateQueries({ queryKey: [cle] })));
      toast.success(t("reutilisations.mes.supprime"));
      setASupprimer(null);
    } catch (erreur) {
      toast.error(t(cleErreur(erreur)));
    } finally {
      setSuppression(false);
    }
  };

  return (
    <MiseEnPage
      titre={t("reutilisations.moderation.titre")}
      sousTitre={t("reutilisations.moderation.sousTitre")}
      chemin={routes.moderationReutilisations}
      largeur="large"
      avant={
        <Link to={routes.moderation} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
          {t("moderation.titre")}
        </Link>
      }
    >
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder={t("reutilisations.moderation.rechercher")}
          aria-label={t("reutilisations.moderation.rechercher")}
          className="bg-white ps-9 text-base dark:bg-gray-800"
        />
      </div>
      <div role="group" aria-label={t("moderation.filtrerStatut")} className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {[null, ...STATUTS_REUTILISATION].map((s) => (
          <button
            key={s ?? "tous"}
            type="button"
            aria-pressed={s === statut}
            onClick={() => setParametres(s ? { status: s } : {}, { replace: true })}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              s === statut
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-emerald-500/60 dark:border-white/10 dark:bg-gray-800 dark:text-gray-200"
            )}
          >
            {t(s ? `reutilisations.statuts.${s}` : "reutilisations.moderation.tous")}
            {projets.data && <span className="text-xs tabular-nums opacity-70">{s ? liste.filter((r) => r.statut === s).length : liste.length}</span>}
          </button>
        ))}
      </div>

      {projets.isPending ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : projets.isError ? (
        <EtatErreur message={t(cleErreur(projets.error))} onReessayer={() => projets.refetch()} />
      ) : projets.data.absente ? (
        <MessageAuth type="info">{t("reutilisations.migrationAbsente")}</MessageAuth>
      ) : affiches.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-white px-4 py-14 text-center dark:bg-gray-800">
          <Inbox className="h-10 w-10 text-muted-foreground" aria-hidden />
          <p className="text-muted-foreground">{t("reutilisations.moderation.aucun")}</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {affiches.map((r) => (
            <ProjetAModerer key={r.id} r={r} onSupprimer={() => setASupprimer(r)} />
          ))}
        </ul>
      )}

      <AlertDialog open={Boolean(aSupprimer)} onOpenChange={(ouvert) => !ouvert && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("reutilisations.mes.confirmerTitre")}</AlertDialogTitle>
            <AlertDialogDescription>{t("reutilisations.moderation.supprimerTexte", { titre: aSupprimer?.titre ?? "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={suppression}>{t("reutilisations.annuler")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={suppression}
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={(e) => {
                e.preventDefault();
                void supprimer();
              }}
            >
              {t("reutilisations.moderation.supprimer")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MiseEnPage>
  );
};

export default ModerationReutilisations;
