import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowRight, Code2, Flag, FolderGit2, Link2, Plus, SearchX, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { CarteReutilisation } from "@/components/reutilisations/CarteReutilisation";
import { IdeesProjets } from "@/components/reutilisations/IdeesProjets";
import { PremierProjet } from "@/components/reutilisations/PremierProjet";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import { useDefis } from "@/hooks/use-defis";
import { dateDefi, defiMisEnAvant, etatDefi, joursRestants } from "@/lib/defis";
import { cleErreur } from "@/lib/erreurs";
import { localeNombres } from "@/lib/fichiers";
import {
  chargerReutilisationsPubliees,
  chiffresReutilisations,
  etablissementsPresents,
  filtrerReutilisations,
  tableAbsente,
  TYPES_REUTILISATION,
  type TypeReutilisation,
} from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { animationsReduites } from "@/lib/confettis";
import { cn } from "@/lib/utils";

const TOUS = "tous";
const ETAPES = [FolderGit2, Link2, ShieldCheck] as const;

/** Filtres dans l'adresse : ?type=carte&school=<id ou nom>&dataset=<id>. */
const PARAMETRES = { type: "type", etablissement: "school", donnee: "dataset" } as const;

/**
 * /reuses : projets open source faits avec les données de data-dz (analyses, cartes, applications…), proposés par
 * les membres et publiés par l'équipe de modération. L'établissement est affiché avec son logo et son nom.
 */
const PageReutilisations = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [parametres, setParametres] = useSearchParams();
  const catalogue = useCatalogueParId();
  const defis = useDefis();
  // Bandeau : défi en cours, sinon le prochain (un défi clos a sa propre page, pas de bandeau).
  const bandeauDefi = useMemo(() => {
    const defi = defiMisEnAvant(defis.data ?? []);
    return defi && ["en_cours", "a_venir"].includes(etatDefi(defi, 0)) ? defi : null;
  }, [defis.data]);
  const etatBandeau = bandeauDefi ? etatDefi(bandeauDefi, 0) : null;
  const requete = useQuery({
    queryKey: ["reutilisations", "publiees"],
    queryFn: async () => {
      try {
        return await chargerReutilisationsPubliees();
      } catch (erreur) {
        if (tableAbsente(erreur)) return [];
        throw erreur;
      }
    },
  });

  const liste = useMemo(() => requete.data ?? [], [requete.data]);
  const typeChoisi = parametres.get(PARAMETRES.type);
  const filtres = {
    type: TYPES_REUTILISATION.includes(typeChoisi as TypeReutilisation) ? (typeChoisi as TypeReutilisation) : null,
    etablissement: parametres.get(PARAMETRES.etablissement),
    donnee: parametres.get(PARAMETRES.donnee),
  };
  const resultats = filtrerReutilisations(liste, filtres);
  const chiffres = chiffresReutilisations(liste);
  const etablissements = etablissementsPresents(liste);
  const typesPresents = TYPES_REUTILISATION.filter((type) => liste.some((r) => r.type === type));
  const donneesPresentes = useMemo(() => {
    const ids = new Set(liste.flatMap((r) => r.donnees.map((d) => d.dataset_id)));
    return [...ids]
      .map((id) => catalogue.parId.get(id))
      .filter((d) => d !== undefined)
      .map((d) => ({ id: d.id, slug: d.slug, illustration_url: d.illustration_url, titre: texteTraduit(d.titre, langue) }))
      .sort((a, b) => a.titre.localeCompare(b.titre, langue));
  }, [liste, catalogue.parId, langue]);
  const formatNombre = new Intl.NumberFormat(localeNombres(langue));
  const filtreActif = Boolean(filtres.type || filtres.etablissement || filtres.donnee);

  // « Comment ça marche ? » : défilement doux vers les étapes, puis halo vert quelques instants pour les repérer.
  const sectionEtapes = useRef<HTMLElement>(null);
  const [etapesEnAvant, setEtapesEnAvant] = useState(false);
  useEffect(() => {
    if (!etapesEnAvant) return;
    const minuteur = window.setTimeout(() => setEtapesEnAvant(false), 1800);
    return () => window.clearTimeout(minuteur);
  }, [etapesEnAvant]);
  const allerAuxEtapes = (evenement: MouseEvent<HTMLAnchorElement>) => {
    const section = sectionEtapes.current;
    if (!section) return;
    evenement.preventDefault();
    section.scrollIntoView({ behavior: animationsReduites() ? "auto" : "smooth", block: "start" });
    section.focus({ preventScroll: true });
    window.history.replaceState(null, "", "#proposer");
    setEtapesEnAvant(true);
  };

  const changerFiltre = (cle: keyof typeof PARAMETRES, valeur: string) => {
    const suivants = new URLSearchParams(parametres);
    if (valeur === TOUS) suivants.delete(PARAMETRES[cle]);
    else suivants.set(PARAMETRES[cle], valeur);
    setParametres(suivants, { replace: true });
  };

  return (
    <>
      <CustomMetaTags title={t("reutilisations.metaTitre")} description={t("reutilisations.metaDescription")} path={routes.reutilisations} />
      <Navbar />
      <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* Hero */}
        <section className="relative overflow-hidden px-4 pb-10 pt-28 sm:pt-32">
          <div className="pointer-events-none absolute -top-24 start-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl rtl:translate-x-1/2" aria-hidden />
          <div className="relative mx-auto max-w-3xl text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700 rtl:tracking-normal dark:text-emerald-400">
              {t("reutilisations.surtitre")}
            </p>
            <h1 className="text-[clamp(2rem,6vw,3.25rem)] font-extrabold leading-[1.08] tracking-tight">{t("reutilisations.titre")}</h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">{t("reutilisations.texte")}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                <Link to={routes.proposerReutilisation}>
                  <Plus className="h-5 w-5" aria-hidden />
                  {t("reutilisations.proposer")}
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-xl">
                <a href="#proposer" onClick={allerAuxEtapes}>
                  {t("reutilisations.commentCaMarche")}
                </a>
              </Button>
            </div>
            {chiffres.projets > 0 && (
              <dl className="mx-auto mt-10 grid max-w-xl grid-cols-3 gap-3">
                {(["projets", "etablissements", "donnees"] as const).map((cle) => (
                  <div key={cle} className="rounded-2xl border border-gray-200/80 bg-white px-3 py-4 shadow-sm dark:border-white/10 dark:bg-gray-800">
                    <dd className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">{formatNombre.format(chiffres[cle])}</dd>
                    <dt className="mt-0.5 text-xs text-muted-foreground">{t(`reutilisations.chiffres.${cle}`, { count: chiffres[cle] })}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        {/* Défi en cours ou à venir */}
        {bandeauDefi && (
          <section className="px-4 pb-8" aria-label={t("defis.bandeau.aria")}>
            <Link
              to={routes.defi(bandeauDefi.slug)}
              className="group mx-auto flex max-w-6xl flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 transition hover:border-amber-300 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/20 dark:bg-amber-400/10"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Flag className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    {etatBandeau === "en_cours"
                      ? t("defis.bandeau.enCours", { count: joursRestants(bandeauDefi), nombre: joursRestants(bandeauDefi) })
                      : t("defis.bandeau.aVenir", { date: dateDefi(bandeauDefi.debut, langue) })}
                  </span>
                  <span className="block truncate font-semibold text-gray-900 dark:text-white" dir="auto">
                    {texteTraduit(bandeauDefi.titre, langue)}
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300">
                {t("defis.bandeau.voir")}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </section>
        )}

        {/* Projets */}
        <section className="px-4 pb-16" aria-labelledby="reutilisations-projets">
          <div className="mx-auto max-w-6xl">
            <h2 id="reutilisations-projets" className="sr-only">
              {t("reutilisations.projets")}
            </h2>

            {liste.length > 0 && (
              <div className="mb-6 grid gap-3 sm:grid-cols-3">
                <Select value={filtres.type ?? TOUS} onValueChange={(v) => changerFiltre("type", v)}>
                  <SelectTrigger aria-label={t("reutilisations.filtres.type")} className="bg-white dark:bg-gray-800">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TOUS}>{t("reutilisations.filtres.tousTypes")}</SelectItem>
                    {typesPresents.map((type) => (
                      <SelectItem key={type} value={type}>
                        {t(`reutilisations.types.${type}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filtres.etablissement ?? TOUS} onValueChange={(v) => changerFiltre("etablissement", v)}>
                  <SelectTrigger aria-label={t("reutilisations.filtres.etablissement")} className="bg-white dark:bg-gray-800">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TOUS}>{t("reutilisations.filtres.tousEtablissements")}</SelectItem>
                    {etablissements.map((e) => (
                      <SelectItem key={e.valeur} value={e.valeur} title={e.complet}>
                        <span className="flex min-w-0 items-center gap-2">
                          {(e.sigle || e.logo) && <LogoEtablissement etablissement={{ nom: e.complet, sigle: e.sigle, logo_url: e.logo }} taille="xs" />}
                          <span className="truncate" dir="auto">
                            {e.nom}
                          </span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filtres.donnee ?? TOUS} onValueChange={(v) => changerFiltre("donnee", v)}>
                  <SelectTrigger aria-label={t("reutilisations.filtres.donnee")} className="bg-white dark:bg-gray-800">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TOUS}>{t("reutilisations.filtres.toutesDonnees")}</SelectItem>
                    {donneesPresentes.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span className="flex min-w-0 items-center gap-2">
                          <MiniatureDonnee donnee={d} className="h-6 w-10" />
                          <span className="truncate">{d.titre}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {requete.isPending ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-96 rounded-2xl" />
                ))}
              </div>
            ) : requete.isError ? (
              <MessageAuth type="erreur">{t(cleErreur(requete.error))}</MessageAuth>
            ) : liste.length === 0 ? (
              <PremierProjet />
            ) : resultats.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <SearchX className="h-9 w-9 text-muted-foreground" aria-hidden />
                <p className="font-medium">{t("reutilisations.aucunResultat")}</p>
                {filtreActif && (
                  <Button variant="outline" onClick={() => setParametres(new URLSearchParams(), { replace: true })}>
                    {t("reutilisations.filtres.effacer")}
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {resultats.map((r) => (
                  <CarteReutilisation key={r.id} reutilisation={r} catalogue={catalogue.parId} defi={r.defi_id ? defis.parId.get(r.defi_id) : null} />
                ))}
              </div>
            )}
          </div>
        </section>

        <IdeesProjets catalogue={catalogue.parId} />

        {/* Comment proposer */}
        <section id="proposer" ref={sectionEtapes} tabIndex={-1} className="scroll-mt-24 px-4 pb-20 outline-none" aria-labelledby="reutilisations-etapes">
          <div
            className={cn(
              "mx-auto max-w-5xl rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm ring-emerald-400/70 transition-[box-shadow] duration-500 md:p-10 dark:border-white/10 dark:bg-gray-800",
              etapesEnAvant && "shadow-lg ring-4"
            )}
          >
            <h2 id="reutilisations-etapes" className="text-center text-2xl font-bold tracking-tight">
              {t("reutilisations.etapes.titre")}
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">{t("reutilisations.etapes.texte")}</p>
            {/* Téléphone : liste compacte (numéro à côté du texte, sans icône) ; à partir de md : trois colonnes. */}
            <ol className="mt-6 grid gap-2.5 md:mt-8 md:grid-cols-3 md:gap-4">
              {ETAPES.map((Icone, i) => (
                <li key={i} className="flex gap-3 rounded-2xl bg-gray-50 p-3.5 md:block md:p-5 dark:bg-gray-900/60">
                  <div className="flex shrink-0 items-center gap-3 md:mb-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white md:h-9 md:w-9">{i + 1}</span>
                    <Icone className="hidden h-5 w-5 text-emerald-700 md:block dark:text-emerald-400" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{t(`reutilisations.etapes.${i}.titre`)}</p>
                    <p className="mt-0.5 text-sm leading-snug text-muted-foreground md:mt-1">{t(`reutilisations.etapes.${i}.texte`)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-col items-center gap-2">
              <Button asChild size="lg" className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                <Link to={routes.proposerReutilisation}>
                  <Code2 className="h-5 w-5" aria-hidden />
                  {t("reutilisations.proposer")}
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground">{t("reutilisations.etapes.compte")}</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
};

export default PageReutilisations;
