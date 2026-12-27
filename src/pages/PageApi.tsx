import { useTranslation } from "react-i18next";
import { BookOpen, Braces, ExternalLink, FileJson } from "lucide-react";
import { AssistantsApi } from "@/components/api/AssistantsApi";
import { BoutonCopier } from "@/components/api/BoutonCopier";
import { ChiffresApi } from "@/components/api/ChiffresApi";
import { EssaiApi } from "@/components/api/EssaiApi";
import { GalerieApi } from "@/components/api/GalerieApi";
import { HeroApi } from "@/components/api/HeroApi";
import { OutilsApi } from "@/components/api/OutilsApi";
import Footer from "@/components/Footer";
import { CustomMetaTags, URL_SITE_PUBLIC } from "@/components/MetaTags";
import { Button } from "@/components/ui/button";
import { URL_API } from "@/lib/api";
import { routes } from "@/lib/routes";

const URL_DOCS = `${URL_API}/docs`;
const URL_OPENAPI = `${URL_API}/openapi.json`;

// Routes publiques principales de l'API (référence complète : la documentation interactive).
const ROUTES_API = [
  { chemin: "/v1/datasets", cle: "liste" },
  { chemin: "/v1/datasets/{slug}", cle: "fiche" },
  { chemin: "/v1/datasets/{slug}/data", cle: "donnees" },
  { chemin: "/v1/datasets/{slug}/download?format=csv", cle: "telechargement" },
  { chemin: "/v1/categories", cle: "categories" },
  { chemin: "/v1/stats", cle: "stats" },
] as const;

/** Page /api : globe, essai en direct, outils, assistants IA et chiffres sur fond de nuit, puis adresse, routes et galerie des données. */
const PageApi = () => {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags title={`${t("pageApi.titre")} - data-dz`} description={t("pageApi.sousTitre")} path={routes.api} image={`${URL_SITE_PUBLIC}/og-api-v2.jpg`} />
      <main className="flex-1">
        <HeroApi urlDocs={URL_DOCS} />
        <div className="ea-nuit">
          <EssaiApi />
          <OutilsApi />
          <AssistantsApi />
          <ChiffresApi />
        </div>
        <div className="ea-aube" aria-hidden />

        <div className="px-4 pb-12 pt-4">
          <div className="mx-auto max-w-6xl space-y-14">
            {/* Adresse de base, documentation et routes principales */}
            <section id="routes" aria-labelledby="titre-routes" className="scroll-mt-6 rounded-3xl border border-violet-500/20 bg-white p-5 shadow-sm md:p-8 dark:bg-gray-800">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div className="min-w-0">
                  <h2 id="titre-routes" className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl dark:text-white">{t("pageApi.routes")}</h2>
                  <div className="mt-4 flex max-w-full items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-50/70 p-1.5 ps-3 dark:bg-violet-500/10">
                    <Braces className="h-4 w-4 shrink-0 text-violet-700 dark:text-violet-300" aria-hidden />
                    <code className="min-w-0 flex-1 truncate font-mono text-sm text-gray-900 dark:text-gray-100" dir="ltr">
                      {URL_API}/v1
                    </code>
                    <BoutonCopier texte={`${URL_API}/v1`} libelle={t("pageApi.copierBase")} />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{t("pageApi.limites")}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button asChild className="gap-2 bg-violet-700 text-white hover:bg-violet-800">
                    <a href={URL_DOCS} target="_blank" rel="noopener noreferrer">
                      <BookOpen className="h-4 w-4" aria-hidden />
                      {t("pageApi.docs")}
                      <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden />
                    </a>
                  </Button>
                  <Button asChild variant="outline" className="gap-2 border-violet-500/40 text-violet-900 hover:bg-violet-50 dark:bg-transparent dark:text-violet-100 dark:hover:bg-violet-500/10">
                    <a href={URL_OPENAPI} target="_blank" rel="noopener noreferrer">
                      <FileJson className="h-4 w-4" aria-hidden />
                      {t("pageApi.openapi")}
                    </a>
                  </Button>
                </div>
              </div>
              <ul className="mt-6 grid grid-cols-1 gap-x-10 border-t border-gray-100 pt-2 md:grid-cols-2 dark:border-white/10">
                {ROUTES_API.map((route) => (
                  <li key={route.chemin} className="min-w-0 py-3">
                    <p className="flex min-w-0 items-center gap-2" dir="ltr">
                      <span className="shrink-0 rounded bg-violet-600 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white dark:bg-violet-500">GET</span>
                      <code className="truncate font-mono text-sm text-gray-900 dark:text-gray-100">{route.chemin}</code>
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{t(`pageApi.routesDetail.${route.cle}`)}</p>
                  </li>
                ))}
              </ul>
            </section>

            <GalerieApi />

            <p className="text-center text-sm text-muted-foreground">{t("pageApi.licence")}</p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PageApi;
