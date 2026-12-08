import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Code2, ExternalLink, GraduationCap, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

/**
 * Page /reuses sans aucun projet publié : invitation à être le premier (fennec codeur) et, à côté, l'aperçu d'une carte
 * de projet aux textes génériques (« Ton projet ici »), clairement présentée comme un aperçu : jamais un faux projet.
 */
export const PremierProjet = () => {
  const { t } = useTranslation();

  return (
    <div className="mx-auto grid max-w-5xl items-center gap-8 rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 via-white to-white p-6 shadow-sm md:grid-cols-[1.1fr_1fr] md:p-10 dark:border-emerald-400/20 dark:from-emerald-400/10 dark:via-gray-800 dark:to-gray-800">
      <div className="text-center md:text-start">
        <img
          src="/mascotte/fennec-codeur.webp"
          alt=""
          width={140}
          height={140}
          loading="lazy"
          className="mx-auto mb-4 h-32 w-auto drop-shadow-md md:mx-0 motion-safe:animate-[bounce_2.4s_ease-in-out_3]"
        />
        <span className="inline-flex rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold text-white">{t("reutilisations.vide.badge")}</span>
        <p className="mt-3 text-2xl font-bold tracking-tight">{t("reutilisations.vide.titre")}</p>
        <p className="mt-2 text-muted-foreground">{t("reutilisations.vide.texte")}</p>
        <Button asChild size="lg" className="mt-6 gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
          <Link to={routes.proposerReutilisation}>
            <Plus className="h-5 w-5" aria-hidden />
            {t("reutilisations.proposer")}
          </Link>
        </Button>
      </div>

      <figure className="mx-auto w-full max-w-sm">
        <figcaption className="mb-2 text-center text-xs font-medium text-muted-foreground">{t("reutilisations.vide.apercu")}</figcaption>
        <div
          aria-hidden
          className="overflow-hidden rounded-2xl border-2 border-dashed border-emerald-300 bg-white shadow-lg rtl:-rotate-1 ltr:rotate-1 dark:border-emerald-400/40 dark:bg-gray-800"
        >
          <div className="relative flex aspect-[5/3] items-center justify-center bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-400/20 dark:to-gray-900">
            <Code2 className="h-12 w-12 text-emerald-700/50 dark:text-emerald-300/60" />
            <span className="absolute start-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-gray-800 shadow-sm">
              {t("reutilisations.types.carte")}
            </span>
          </div>
          <div className="space-y-3 p-4">
            <div className="space-y-1.5">
              <p className="text-lg font-bold leading-snug">{t("reutilisations.vide.exemple.titre")}</p>
              <p className="text-sm text-muted-foreground">{t("reutilisations.vide.exemple.texte")}</p>
            </div>
            <div className="space-y-1.5 text-sm">
              <p className="flex items-center gap-2 font-medium text-gray-800 dark:text-gray-200">
                <GraduationCap className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                {t("reutilisations.vide.exemple.ecole")}
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Users className="h-4 w-4" />
                {t("reutilisations.vide.exemple.auteurs")}
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3.5 py-2 text-sm font-semibold text-white dark:bg-white dark:text-gray-900">
                <Code2 className="h-4 w-4" />
                {t("reutilisations.code")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 px-3.5 py-2 text-sm font-semibold dark:border-white/20">
                <ExternalLink className="h-4 w-4" />
                {t("reutilisations.demo")}
              </span>
            </div>
          </div>
        </div>
      </figure>
    </div>
  );
};
