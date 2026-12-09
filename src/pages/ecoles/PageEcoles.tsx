import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, GraduationCap, Plus } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { useEtablissements, useReutilisationsPubliees } from "@/hooks/use-reutilisations";
import { ecolesAvecProjets, identifiantsEcoles } from "@/lib/ecoles";
import { cleErreur } from "@/lib/erreurs";
import { routes } from "@/lib/routes";

/**
 * /schools : écoles dont des étudiants ont publié un projet avec les données (établissement déclaré dans le formulaire
 * des réutilisations). Une carte par école, la plus active d'abord, vers sa page. Sans projet : invitation à être le premier.
 */
const PageEcoles = () => {
  const { t } = useTranslation();
  const etablissements = useEtablissements();
  const projets = useReutilisationsPubliees();
  const liste = etablissements.data ?? [];
  const identifiants = identifiantsEcoles(liste);
  const ecoles = ecolesAvecProjets(liste, projets.data ?? []);
  const erreur = etablissements.error ?? projets.error;

  return (
    <>
      <CustomMetaTags title={t("ecoles.metaTitre")} description={t("ecoles.metaDescription")} path={routes.ecoles} />
      <Navbar />
      <main className="min-h-screen bg-gray-50 px-4 pb-20 pt-28 dark:bg-gray-900 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <header className="mx-auto mb-10 max-w-3xl text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700 rtl:tracking-normal dark:text-emerald-400">{t("ecoles.surtitre")}</p>
            <h1 className="text-[clamp(2rem,6vw,3rem)] font-extrabold leading-[1.08] tracking-tight">{t("ecoles.titre")}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">{t("ecoles.texte")}</p>
          </header>

          {etablissements.isPending || projets.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-28 rounded-2xl" />
              ))}
            </div>
          ) : erreur ? (
            <MessageAuth type="erreur">{t(cleErreur(erreur))}</MessageAuth>
          ) : ecoles.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 rounded-3xl border border-dashed border-emerald-300 bg-white p-8 text-center dark:border-emerald-400/30 dark:bg-gray-800">
              <img src="/mascotte/fennec-codeur.webp" alt="" width={112} height={112} loading="lazy" className="h-24 w-auto drop-shadow-md" />
              <p className="text-lg font-bold">{t("ecoles.videTitre")}</p>
              <p className="text-muted-foreground">{t("ecoles.videTexte")}</p>
              <Button asChild className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                <Link to={routes.proposerReutilisation}>
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("reutilisations.proposer")}
                </Link>
              </Button>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ecoles.map(({ ecole, projets: nombre }) => (
                <li key={ecole.id}>
                  <Link
                    to={routes.ecole(identifiants.get(ecole.id) ?? ecole.id)}
                    className="group flex h-full items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800"
                  >
                    <LogoEtablissement etablissement={ecole} taille="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{ecole.sigle || ecole.nom}</span>
                      {ecole.sigle && (
                        <span className="block truncate text-sm text-muted-foreground" title={ecole.nom}>
                          {ecole.nom}
                        </span>
                      )}
                      <span className="mt-1 block text-sm font-medium text-emerald-700 dark:text-emerald-400">{t("ecoles.projets", { count: nombre })}</span>
                    </span>
                    <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <GraduationCap className="h-4 w-4 shrink-0" aria-hidden />
            {t("ecoles.mention")}
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default PageEcoles;
