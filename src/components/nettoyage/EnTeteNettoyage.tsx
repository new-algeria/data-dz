import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronRight, Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { BadgeCategorie } from "@/components/BadgeCategorie";
import { BoutonPartager, ChiffreCle } from "@/components/fiche/EnTeteFiche";
import { LogoTwiza } from "@/components/nettoyage/LogoTwiza";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { useVueComptee } from "@/hooks/use-vue-comptee";
import { BOUTONS_VISUEL } from "@/lib/action-visuelle";
import { compteurVisible } from "@/lib/carte-catalogue";
import { chargerResumeNettoyage, CLE_RESUME_NETTOYAGE, enregistrerVueNettoyage, ILLUSTRATION_NETTOYAGE } from "@/lib/carte-twiza";
import { formaterNombre } from "@/lib/fichiers";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { Categorie } from "@/lib/types";

const IconeCarte = BOUTONS_VISUEL.carte.icone;

/** Même en-tête que la fiche d'une donnée (`EnTeteFiche`) : fil d'Ariane, photo, titre, résumé, chiffres clés, actions. */
export const EnTeteNettoyage = ({ categorie }: { categorie?: Categorie }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data, isError } = useQuery({ queryKey: CLE_RESUME_NETTOYAGE, queryFn: chargerResumeNettoyage, staleTime: 30 * 60 * 1000 });
  const vues = Math.max(useVueComptee("cleanup", enregistrerVueNettoyage) ?? 0, data?.nb_vues ?? 0);
  const titre = t("nettoyage.titre");
  const chiffres: [number | undefined, string][] = [
    [data?.depots, t("nettoyage.unite")],
    [data?.priorite_haute, t("nettoyage.chiffres.haute")],
    [data?.wilayas, t("nettoyage.chiffres.wilayas")],
  ];

  return (
    <section className="border-b border-emerald-900/5 bg-gradient-to-b from-emerald-50 via-white to-gray-50 pt-16 dark:border-white/5 dark:from-[#03140f] dark:via-gray-900 dark:to-gray-900">
      <div className="container mx-auto px-4 pb-10 pt-6 md:pb-12">
        <nav aria-label={t("fiche.filAriane")} className="mb-5 flex min-h-5 items-center gap-1.5 text-sm text-muted-foreground">
          <Link to={routes.catalogue} className="hover:text-foreground">
            {t("fiche.catalogue")}
          </Link>
          {categorie && (
            <>
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
              <Link to={routes.thematique(categorie.slug)} className="hover:text-foreground">
                {texteTraduit(categorie.nom, langue)}
              </Link>
            </>
          )}
        </nav>
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-12">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }} className="-mx-4 sm:mx-0 lg:order-last">
            <img src={ILLUSTRATION_NETTOYAGE.grande} alt={t("nettoyage.photo")} width={893} height={536} decoding="async" className="aspect-[5/3] h-auto w-full object-cover sm:rounded-2xl" />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="min-w-0">
            <div className="flex min-h-7 flex-wrap items-center gap-2">
              {categorie && (
                <Link to={routes.thematique(categorie.slug)} className="transition-opacity hover:opacity-80">
                  <BadgeCategorie nom={categorie.nom} icone={categorie.icone} taille="md" />
                </Link>
              )}
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-gray-900 md:text-5xl dark:text-white">{titre}</h1>
            <p className="mt-4 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{t("nettoyage.resume")}</p>
            <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
              {t("nettoyage.partenariat")}
              <LogoTwiza className="h-10 px-0 mix-blend-multiply dark:px-2 dark:mix-blend-normal" />
            </p>
            {!isError && (
              <div className="mt-6 grid max-w-xl grid-cols-3 gap-4 border-y border-gray-200/80 py-4 dark:border-white/10">
                {chiffres.map(([valeur, libelle]) => (
                  <ChiffreCle key={libelle} valeur={valeur === undefined ? "\u00a0" : formaterNombre(valeur, langue)} libelle={libelle} />
                ))}
              </div>
            )}
            {compteurVisible(vues) && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Eye className="h-4 w-4" aria-hidden />
                <span className="font-semibold tabular-nums text-foreground">{formaterNombre(vues, langue)}</span>
                {t("fiche.entete.vues", { count: vues })}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Button asChild size="lg" className="gap-2 rounded-lg bg-emerald-700 text-white shadow-lg shadow-emerald-700/20 hover:bg-emerald-800 max-sm:px-4">
                <a href="#visuel">
                  <IconeCarte className="h-5 w-5" aria-hidden />
                  {t(BOUTONS_VISUEL.carte.entete)}
                </a>
              </Button>
              <BoutonPartager titre={titre} />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
