import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, GraduationCap, LineChart, MapPin, Plus } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { CarteReutilisation } from "@/components/reutilisations/CarteReutilisation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { useCatalogueParId, useEtablissements, useReutilisationsPubliees } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import { donneesDesProjets, ecoleDeIdentifiant, identifiantsEcoles, projetsDeLEcole } from "@/lib/ecoles";
import { cleErreur } from "@/lib/erreurs";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";

/** Donnée des moyennes minimales du BAC : lien depuis les écoles qui ont des codes MESRS. */
const SLUG_BAC = "moyennes-min-orientation-bac-2026";
const DONNEES_MAX = 6;

/**
 * /schools/:ecole : une école et les projets publiés de ses étudiants (établissement choisi par l'auteur dans le
 * formulaire, donc public). Données qu'ils ont utilisées, lien vers les moyennes du BAC, invitation à montrer son projet.
 * Sans projet : invitation seulement, page en noindex (absente du sitemap). Jamais d'email ni de nombre de membres.
 */
const PageEcole = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { ecole: identifiant = "" } = useParams();
  const etablissements = useEtablissements();
  const projets = useReutilisationsPubliees();
  const catalogue = useCatalogueParId();

  const liste = etablissements.data ?? [];
  const ecole = ecoleDeIdentifiant(identifiant, liste);
  const adresse = ecole ? identifiantsEcoles(liste).get(ecole.id) ?? identifiant : identifiant;
  const sesProjets = ecole ? projetsDeLEcole(projets.data ?? [], ecole.id) : [];
  const donnees = donneesDesProjets(sesProjets)
    .map(({ dataset_id, nombre }) => ({ donnee: catalogue.parId.get(dataset_id), nombre }))
    .filter((d): d is { donnee: NonNullable<typeof d.donnee>; nombre: number } => Boolean(d.donnee))
    .slice(0, DONNEES_MAX);
  const bac = ecole?.codes_mesrs?.length ? (catalogue.data ?? []).find((d) => d.slug === SLUG_BAC) : undefined;
  const nomCourt = ecole ? ecole.sigle || ecole.nom : "";

  const chargement = etablissements.isPending || projets.isPending;
  const erreur = etablissements.error ?? projets.error;

  return (
    <>
      {ecole && (
        <CustomMetaTags
          title={t("ecoles.page.metaTitre", { ecole: nomCourt })}
          description={t("ecoles.page.metaDescription", { ecole: ecole.nom })}
          path={routes.ecole(adresse)}
          indexable={sesProjets.length > 0}
        />
      )}
      <Navbar />
      <main className="min-h-screen bg-gray-50 px-4 pb-20 pt-24 dark:bg-gray-900 sm:pt-28">
        <div className="mx-auto max-w-6xl">
          <Link to={routes.ecoles} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
            {t("ecoles.page.retour")}
          </Link>

          {chargement ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : erreur ? (
            <MessageAuth type="erreur">{t(cleErreur(erreur))}</MessageAuth>
          ) : !ecole ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <CustomMetaTags title={t("ecoles.page.introuvable")} description={t("ecoles.metaDescription")} path={routes.ecoles} indexable={false} />
              <GraduationCap className="h-10 w-10 text-muted-foreground" aria-hidden />
              <h1 className="text-2xl font-bold">{t("ecoles.page.introuvable")}</h1>
              <Button asChild variant="outline">
                <Link to={routes.ecoles}>{t("ecoles.page.voirEcoles")}</Link>
              </Button>
            </div>
          ) : (
            <>
              {/* En-tête */}
              <header className="flex flex-col gap-5 rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-gray-800 sm:flex-row sm:items-center sm:p-8">
                <LogoEtablissement etablissement={ecole} taille="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700 rtl:tracking-normal dark:text-emerald-400">
                    {t("ecoles.page.surtitre")}
                  </p>
                  <h1 className="mt-1 text-[clamp(1.6rem,4vw,2.4rem)] font-extrabold leading-tight tracking-tight" dir="auto">
                    {ecole.sigle ? `${ecole.sigle} · ${ecole.nom}` : ecole.nom}
                  </h1>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {ecole.ville && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4" aria-hidden />
                        {ecole.ville}
                      </span>
                    )}
                    {sesProjets.length > 0 && <span>{t("ecoles.projets", { count: sesProjets.length })}</span>}
                  </p>
                </div>
                <Button asChild className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                  <Link to={routes.proposerReutilisationEcole(ecole.id)}>
                    <Plus className="h-4 w-4" aria-hidden />
                    {t("ecoles.page.montrer", { ecole: nomCourt })}
                  </Link>
                </Button>
              </header>

              {/* Projets */}
              <section aria-labelledby="ecole-projets" className="mt-10">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="ecole-projets" className="text-xl font-bold tracking-tight">
                    {t("ecoles.page.projetsTitre", { ecole: nomCourt })}
                  </h2>
                  {sesProjets.length > 0 && (
                    <Link to={`${routes.reutilisations}?school=${encodeURIComponent(ecole.id)}`} className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                      {t("ecoles.page.voirTous")}
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </Link>
                  )}
                </div>
                {sesProjets.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-emerald-300 bg-gradient-to-br from-emerald-50 via-white to-white p-8 text-center dark:border-emerald-400/30 dark:from-emerald-400/10 dark:via-gray-800 dark:to-gray-800 sm:flex-row sm:text-start">
                    <img src="/mascotte/fennec-codeur.webp" alt="" width={112} height={112} loading="lazy" className="h-24 w-auto drop-shadow-md" />
                    <div className="flex-1">
                      <p className="text-lg font-bold">{t("ecoles.page.videTitre", { ecole: nomCourt })}</p>
                      <p className="mt-1 text-muted-foreground">{t("ecoles.page.videTexte")}</p>
                    </div>
                    <Button asChild className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                      <Link to={routes.proposerReutilisationEcole(ecole.id)}>
                        <Plus className="h-4 w-4" aria-hidden />
                        {t("reutilisations.proposer")}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {sesProjets.map((r) => (
                      <CarteReutilisation key={r.id} reutilisation={r} catalogue={catalogue.parId} />
                    ))}
                  </div>
                )}
              </section>

              {/* Données utilisées */}
              {donnees.length > 0 && (
                <section aria-labelledby="ecole-donnees" className="mt-10">
                  <h2 id="ecole-donnees" className="mb-4 text-xl font-bold tracking-tight">
                    {t("ecoles.page.donneesTitre", { ecole: nomCourt })}
                  </h2>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {donnees.map(({ donnee, nombre }) => (
                      <li key={donnee.id}>
                        <Link
                          to={routes.donnee(donnee.slug)}
                          className="flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800"
                        >
                          <MiniatureDonnee donnee={donnee} className="h-10 w-16" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{texteTraduit(donnee.titre, langue)}</span>
                            <span className="block text-xs text-muted-foreground">{t("ecoles.projets", { count: nombre })}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Moyennes du BAC */}
              {bac && (
                <section className="mt-10 flex flex-col gap-4 rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-gray-800 sm:flex-row sm:items-center">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300">
                    <LineChart className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="flex-1">
                    <p className="font-semibold">{t("ecoles.page.bacTitre", { ecole: nomCourt })}</p>
                    <p className="text-sm text-muted-foreground">{t("ecoles.page.bacTexte")}</p>
                  </div>
                  <Button asChild variant="outline" className="rounded-xl">
                    <Link to={`${routes.donnee(bac.slug)}#visuel`}>{t("ecoles.page.bacLien")}</Link>
                  </Button>
                </section>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default PageEcole;
