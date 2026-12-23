import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, MessageCircleQuestion, SearchX, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";
import { AvatarDjazAI, ImagesDjazAI, NomDjazAI, ReponseMarkdown, SourcesDjazAI } from "@/components/djazai/ContenuDjazAI";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { useEstModerateur } from "@/hooks/use-moderateur";
import { ErreurApi } from "@/lib/api";
import { chargerPartage, retirerPartage, urlImagePartage } from "@/lib/djazai";
import { localeNombres } from "@/lib/fichiers";
import { routes } from "@/lib/routes";

/**
 * Réponse de DjazAI partagée (`/djazai/answers/:id`) : la question, la réponse telle qu'elle a été donnée, sa date et
 * ses sources. Jamais indexée par les moteurs ; l'équipe peut la retirer.
 */
export default function PageReponseDjazAI() {
  const { id = "" } = useParams();
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const { data: moderateur } = useEstModerateur();
  const cle = ["reponse-partagee", id];
  const { data: partage, isPending, error, refetch } = useQuery({
    queryKey: cle,
    queryFn: () => chargerPartage(id),
    staleTime: 10 * 60 * 1000,
    retry: (essais, erreur) => !(erreur instanceof ErreurApi && erreur.statut < 500) && essais < 2,
  });
  const retrait = useMutation({
    mutationFn: () => retirerPartage(id),
    onSuccess: () => {
      toast.success(t("reponsePartagee.retiree"));
      client.removeQueries({ queryKey: cle });
    },
    onError: () => toast.error(t("reponsePartagee.erreurRetrait")),
  });
  const absente = retrait.isSuccess || (error instanceof ErreurApi && error.statut === 404);
  const date = partage ? new Date(partage.cree_le).toLocaleDateString(localeNombres(langue), { day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <>
      <CustomMetaTags
        title={partage && !absente ? `${partage.question} · DjazAI` : t("reponsePartagee.metaTitre")}
        description={t("reponsePartagee.metaDescription")}
        path={routes.reponsePartagee(id)}
        image={partage && !absente ? urlImagePartage(id) : undefined}
        indexable={false}
      />
      <Navbar />
      <main className="min-h-[70vh] bg-muted/40 px-4 pb-36 pt-24 sm:pt-28">
        <div className="mx-auto max-w-2xl">
          {absente || (error && !partage) ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <SearchX className="h-10 w-10 text-muted-foreground" aria-hidden />
              <h1 className="text-xl font-bold text-foreground">{t(absente ? "reponsePartagee.absenteTitre" : "reponsePartagee.erreurTitre")}</h1>
              <p className="max-w-md text-muted-foreground">{t(absente ? "reponsePartagee.absenteTexte" : "reponsePartagee.erreurTexte")}</p>
              {absente ? (
                <Button asChild className="mt-2 h-11 bg-[#1f6fd6] text-white hover:bg-[#195db5]"><Link to={`${routes.djazai}#chat`}>{t("reponsePartagee.poser")}</Link></Button>
              ) : (
                <Button type="button" variant="outline" onClick={() => void refetch()} className="mt-2 h-11">{t("ia.reessayer")}</Button>
              )}
            </div>
          ) : isPending || !partage ? (
            <ChargementDataDz taille="bloc" className="h-96" />
          ) : (
            <>
              <article className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
                <div className="h-1 bg-[#2f80ed]" aria-hidden />
                <div className="space-y-5 p-5 sm:p-8">
                  <div className="flex items-center gap-2.5 text-sm">
                    <AvatarDjazAI className="h-8 w-8" />
                    <NomDjazAI className="font-bold text-foreground" />
                    <span className="text-muted-foreground">{t("reponsePartagee.date", { date })}</span>
                  </div>
                  <h1 dir="auto" className="text-balance break-words text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-3xl">{partage.question}</h1>
                  <div className="text-foreground [&_.prose]:text-base"><ReponseMarkdown contenu={partage.answer_markdown} /></div>
                  <ImagesDjazAI images={partage.images ?? []} zone={partage.zone} />
                  <SourcesDjazAI sources={partage.sources} zone={partage.zone} />
                  <p className="text-xs leading-relaxed text-muted-foreground">{t(partage.ia ? "reponsePartagee.mentionIA" : "reponsePartagee.mentionCalcul")}</p>
                </div>
              </article>
              <div className="mt-6 flex flex-col items-center gap-3 text-center">
                <p className="text-lg font-bold text-foreground">{t("reponsePartagee.inviter")}</p>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <Button asChild className="h-11 gap-2 bg-[#1f6fd6] text-white hover:bg-[#195db5]">
                    <Link to={`${routes.djazai}#chat`}>
                      <MessageCircleQuestion className="h-4 w-4" aria-hidden />
                      {t("reponsePartagee.poser")}
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="h-11 gap-2">
                    <Link to={routes.catalogue}>
                      {t("reponsePartagee.catalogue")}
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </Link>
                  </Button>
                </div>
                {moderateur && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={retrait.isPending}
                    onClick={() => window.confirm(t("reponsePartagee.confirmerRetrait")) && retrait.mutate()}
                    className="mt-2 gap-2 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    {t("reponsePartagee.retirer")}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
