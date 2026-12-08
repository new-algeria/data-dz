import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Code2, ExternalLink, Inbox, Pencil, Plus, Trash2 } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { BadgeStatutReutilisation } from "@/components/reutilisations/BadgeStatutReutilisation";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexte/ContexteAuth";
import { useLangue } from "@/hooks/use-langue";
import { cleErreur } from "@/lib/erreurs";
import { localeNombres } from "@/lib/fichiers";
import {
  chargerMesReutilisations,
  LIMITE_EN_ATTENTE,
  STATUTS_MODIFIABLES,
  supprimerReutilisation,
  tableAbsente,
  type Reutilisation,
} from "@/lib/reutilisations";
import { routes } from "@/lib/routes";

/** /my-reuses : les projets proposés par le membre, leur statut, le mot de l'équipe, modification et suppression. */
const MesReutilisations = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const { utilisateur } = useAuth();
  const [aSupprimer, setASupprimer] = useState<Reutilisation | null>(null);
  const [suppression, setSuppression] = useState(false);
  const requete = useQuery({
    queryKey: ["mes-reutilisations", utilisateur?.id],
    queryFn: async () => {
      try {
        return await chargerMesReutilisations(utilisateur!.id);
      } catch (erreur) {
        if (tableAbsente(erreur)) return [];
        throw erreur;
      }
    },
    enabled: Boolean(utilisateur),
  });
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium" });
  const enCours = requete.data?.filter((r) => STATUTS_MODIFIABLES.includes(r.statut)).length ?? 0;

  const supprimer = async () => {
    if (!aSupprimer) return;
    setSuppression(true);
    try {
      await supprimerReutilisation(aSupprimer);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["mes-reutilisations"] }),
        client.invalidateQueries({ queryKey: ["reutilisations"] }),
        client.invalidateQueries({ queryKey: ["moderation"] }),
      ]);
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
      titre={t("reutilisations.mesTitre")}
      sousTitre={t("reutilisations.mes.sousTitre")}
      chemin={routes.mesReutilisations}
      actions={
        <Button asChild className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
          <Link to={routes.proposerReutilisation}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("reutilisations.proposer")}
          </Link>
        </Button>
      }
    >
      {requete.isPending ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : requete.isError ? (
        <MessageAuth type="erreur">{t(cleErreur(requete.error))}</MessageAuth>
      ) : requete.data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-white px-4 py-16 text-center dark:bg-gray-800">
          <Inbox className="h-10 w-10 text-muted-foreground" aria-hidden />
          <p className="font-medium">{t("reutilisations.mes.vide")}</p>
          <p className="max-w-sm text-sm text-muted-foreground">{t("reutilisations.mes.videTexte")}</p>
          <Button asChild className="mt-2 bg-emerald-700 text-white hover:bg-emerald-800">
            <Link to={routes.proposerReutilisation}>{t("reutilisations.proposer")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{t("reutilisations.mes.compteur", { nombre: enCours, max: LIMITE_EN_ATTENTE })}</p>
          <ul className="space-y-3">
            {requete.data.map((r) => {
              const modifiable = STATUTS_MODIFIABLES.includes(r.statut);
              return (
                <li key={r.id} className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <BadgeStatutReutilisation statut={r.statut} />
                    <span className="text-xs text-muted-foreground">{t(`reutilisations.types.${r.type}`)}</span>
                    <time className="text-xs text-muted-foreground" dateTime={r.cree_le}>
                      · {t("reutilisations.mes.envoyeLe", { date: formatDate.format(new Date(r.cree_le)) })}
                    </time>
                  </div>
                  <p className="mt-2 font-semibold" dir="auto">
                    {r.titre}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t(`reutilisations.explications.${r.statut}`)}</p>
                  {r.commentaire_moderation && r.statut !== "publiee" && (
                    <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
                      <span className="font-semibold">{t("reutilisations.motEquipe")} </span>
                      <span dir="auto">{r.commentaire_moderation}</span>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline" className="gap-1.5">
                      <a href={r.url_code} target="_blank" rel="noopener noreferrer">
                        <Code2 className="h-4 w-4" aria-hidden />
                        {t("reutilisations.code")}
                      </a>
                    </Button>
                    {r.statut === "publiee" && (
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <Link to={routes.reutilisations}>
                          <ExternalLink className="h-4 w-4" aria-hidden />
                          {t("reutilisations.mes.voirPublie")}
                        </Link>
                      </Button>
                    )}
                    {modifiable && (
                      <Button asChild size="sm" className="gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800">
                        <Link to={routes.modifierReutilisation(r.id)}>
                          <Pencil className="h-4 w-4" aria-hidden />
                          {t(r.statut === "modifications_demandees" ? "reutilisations.mes.corriger" : "reutilisations.mes.modifier")}
                        </Link>
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400" onClick={() => setASupprimer(r)}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                      {t("reutilisations.mes.supprimer")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <AlertDialog open={Boolean(aSupprimer)} onOpenChange={(ouvert) => !ouvert && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("reutilisations.mes.confirmerTitre")}</AlertDialogTitle>
            <AlertDialogDescription>{t("reutilisations.mes.confirmerTexte", { titre: aSupprimer?.titre ?? "" })}</AlertDialogDescription>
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
              {t("reutilisations.mes.supprimer")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MiseEnPage>
  );
};

export default MesReutilisations;
