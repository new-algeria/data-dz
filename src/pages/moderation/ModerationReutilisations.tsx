import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ArrowLeft, Code2, ExternalLink, GraduationCap, Inbox, Loader2, PencilLine, Rocket, Users, XCircle } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { LogoPlateforme } from "@/components/reutilisations/LogoPlateforme";
import { AvatarMembre } from "@/components/AvatarMembre";
import { EtatErreur } from "@/components/EtatErreur";
import { BadgeStatutReutilisation } from "@/components/reutilisations/BadgeStatutReutilisation";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import { cleErreur } from "@/lib/erreurs";
import { localeNombres } from "@/lib/fichiers";
import {
  chargerFileReutilisations,
  deciderReutilisation,
  nomEtablissement,
  plateformeCode,
  STATUTS_REUTILISATION,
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

/** Un projet de la file, avec tout son contenu et, s'il attend une décision, le formulaire de revue. */
const ProjetAModerer = ({ r }: { r: Reutilisation }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const catalogue = useCatalogueParId();
  const [commentaire, setCommentaire] = useState("");
  const [enCours, setEnCours] = useState<DecisionReutilisation | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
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

      {r.statut !== "refusee" && (
        <div className="space-y-3 border-t border-gray-100 bg-gray-50/60 p-4 md:p-5 dark:border-white/10 dark:bg-gray-900/40">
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
            <Button size="sm" variant="outline" disabled={Boolean(enCours)} className="gap-1.5" onClick={() => void decider("modifications_demandees")}>
              {enCours === "modifications_demandees" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <PencilLine className="h-4 w-4" aria-hidden />}
              {t("reutilisations.moderation.demanderModifications")}
            </Button>
            <Button size="sm" variant="ghost" disabled={Boolean(enCours)} className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400" onClick={() => void decider("refusee")}>
              {enCours === "refusee" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <XCircle className="h-4 w-4" aria-hidden />}
              {t(r.statut === "publiee" ? "reutilisations.moderation.retirer" : "reutilisations.moderation.refuser")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};

/** /moderation/reuses : file des projets proposés, par statut (?status=), décision avec commentaire. */
const ModerationReutilisations = () => {
  const { t } = useTranslation();
  const [parametres, setParametres] = useSearchParams();
  const brut = parametres.get("status");
  const statut: StatutReutilisation = estStatut(brut) ? brut : "en_attente";
  const file = useQuery({
    queryKey: ["moderation", "reutilisations", statut],
    queryFn: async () => {
      try {
        return { liste: await chargerFileReutilisations(statut), absente: false };
      } catch (erreur) {
        if (tableAbsente(erreur)) return { liste: [], absente: true };
        throw erreur;
      }
    },
  });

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
      <div role="tablist" aria-label={t("moderation.filtrerStatut")} className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {STATUTS_REUTILISATION.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={s === statut}
            onClick={() => setParametres(s === "en_attente" ? {} : { status: s }, { replace: true })}
            className={cn(
              "inline-flex shrink-0 items-center rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              s === statut
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-emerald-500/60 dark:border-white/10 dark:bg-gray-800 dark:text-gray-200"
            )}
          >
            {t(`reutilisations.statuts.${s}`)}
          </button>
        ))}
      </div>

      {file.isPending ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : file.isError ? (
        <EtatErreur message={t(cleErreur(file.error))} onReessayer={() => file.refetch()} />
      ) : file.data.absente ? (
        <MessageAuth type="info">{t("reutilisations.migrationAbsente")}</MessageAuth>
      ) : file.data.liste.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-white px-4 py-14 text-center dark:bg-gray-800">
          <Inbox className="h-10 w-10 text-muted-foreground" aria-hidden />
          <p className="text-muted-foreground">{t("moderation.fileVide")}</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {file.data.liste.map((r) => (
            <ProjetAModerer key={r.id} r={r} />
          ))}
        </ul>
      )}
    </MiseEnPage>
  );
};

export default ModerationReutilisations;
