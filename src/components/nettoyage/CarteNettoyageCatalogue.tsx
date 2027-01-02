import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { BadgeCategorie } from "@/components/BadgeCategorie";
import { LogoTwiza } from "@/components/nettoyage/LogoTwiza";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLangue } from "@/hooks/use-langue";
import { BOUTONS_VISUEL } from "@/lib/action-visuelle";
import { compteurVisible, ilYA } from "@/lib/carte-catalogue";
import { chargerResumeNettoyage, CLE_RESUME_NETTOYAGE, ILLUSTRATION_NETTOYAGE } from "@/lib/carte-twiza";
import { formaterNombre } from "@/lib/fichiers";
import { routes } from "@/lib/routes";
import type { Categorie } from "@/lib/types";

const IconeCarte = BOUTONS_VISUEL.carte.icone;

/**
 * « Où nettoyer en premier ? » au milieu des données, avec la même allure que `CarteDonnee` (mêmes tailles, mêmes styles :
 * un changement là-bas se reporte ici). Ce n'est pas une donnée du catalogue : ni étoile, ni téléchargement, un seul bouton.
 */
export const CarteNettoyageCatalogue = ({ categorie }: { categorie?: Categorie }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data, isError } = useQuery({ queryKey: CLE_RESUME_NETTOYAGE, queryFn: chargerResumeNettoyage, staleTime: 30 * 60 * 1000 });
  const fraicheur = data ? ilYA(data.lu_le, langue) : null;

  return (
    <div className="relative h-full w-full">
      <Card className="group relative isolate flex h-full flex-col overflow-hidden bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-900/10 focus-within:ring-2 focus-within:ring-emerald-500 dark:bg-gray-800">
        <BorderBeam size={300} duration={20} colorFrom="#1a365d" colorTo="#10b981" className="opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <div className="relative [container-type:inline-size] h-[125px] w-full shrink-0 overflow-hidden bg-muted sm:h-[150px]">
          <img
            src={ILLUSTRATION_NETTOYAGE.petite}
            alt=""
            aria-hidden
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-[50%_15%] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/35 to-transparent" aria-hidden />
          {categorie && (
            <div className="absolute inset-x-3 top-3 flex items-start">
              <BadgeCategorie nom={categorie.nom} icone={categorie.icone} court className="shadow-sm dark:bg-gray-900/85" />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4 md:p-5">
          <div className="space-y-1.5">
            <h3 className="line-clamp-2 text-lg font-semibold leading-snug">
              <Link to={routes.nettoyage} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
                {t("nettoyage.titre")}
              </Link>
            </h3>
            <p className="line-clamp-1 text-sm text-gray-600 dark:text-gray-400 sm:line-clamp-2">{t("nettoyage.resume")}</p>
          </div>

          {/* La ligne du chiffre garde sa place pendant le chargement : rien ne bouge. */}
          {!isError && (
            <p className="flex min-h-9 flex-wrap items-baseline gap-x-2">
              {data && (
                <>
                  <span className="text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formaterNombre(data.depots, langue)}</span>
                  <span className="text-gray-600 dark:text-gray-300">{t("nettoyage.unite")}</span>
                </>
              )}
            </p>
          )}

          <div className="mt-auto space-y-1 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5">
              {t("nettoyage.partenariat")}
              <LogoTwiza className="h-8 px-0 dark:px-2" />
            </p>
            {compteurVisible(data?.nb_vues) && (
              <p className="flex items-center gap-1.5 tabular-nums">
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {formaterNombre(data.nb_vues, langue)} {t("catalogue.carte.vues", { count: data.nb_vues })}
              </p>
            )}
            <p className="min-h-4">{fraicheur && t("catalogue.carte.misAJour", { quand: fraicheur })}</p>
          </div>

          <div className="relative z-10 grid grid-cols-1 pt-1">
            <Button asChild className="min-w-0 gap-1.5 bg-emerald-700 px-2 text-[13px] text-white hover:bg-emerald-800 md:gap-2 md:px-4 md:text-sm">
              <Link to={routes.nettoyage}>
                <IconeCarte className="h-4 w-4" aria-hidden />
                {t(BOUTONS_VISUEL.carte.carte)}
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
