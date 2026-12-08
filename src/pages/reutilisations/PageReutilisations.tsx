import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Code2, FolderGit2, Link2, Plus, Rocket, SearchX, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { CarteReutilisation } from "@/components/reutilisations/CarteReutilisation";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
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

const TOUS = "tous";
const ETAPES = [FolderGit2, Link2, ShieldCheck] as const;

/** Filtres dans l'adresse : ?type=carte&school=<id ou nom>&dataset=<id>. */
const PARAMETRES = { type: "type", etablissement: "school", donnee: "dataset" } as const;

/**
 * /reuses : projets open source faits avec les données de data-dz (analyses, cartes, applications…), proposés par
 * les membres et publiés par l'équipe de modération. L'établissement est affiché par son nom, jamais par son logo.
 */
const PageReutilisations = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [parametres, setParametres] = useSearchParams();
  const catalogue = useCatalogueParId();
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
      .map((d) => ({ id: d.id, titre: texteTraduit(d.titre, langue) }))
      .sort((a, b) => a.titre.localeCompare(b.titre, langue));
  }, [liste, catalogue.parId, langue]);
  const formatNombre = new Intl.NumberFormat(localeNombres(langue));
  const filtreActif = Boolean(filtres.type || filtres.etablissement || filtres.donnee);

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
                <a href="#proposer">{t("reutilisations.commentCaMarche")}</a>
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
                        {e.nom}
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
                        {d.titre}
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
              <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center dark:border-white/15 dark:bg-gray-800">
                <Rocket className="h-10 w-10 text-emerald-700 dark:text-emerald-400" aria-hidden />
                <p className="text-lg font-semibold">{t("reutilisations.vide.titre")}</p>
                <p className="text-sm text-muted-foreground">{t("reutilisations.vide.texte")}</p>
                <Button asChild className="mt-2 bg-emerald-700 text-white hover:bg-emerald-800">
                  <Link to={routes.proposerReutilisation}>{t("reutilisations.proposer")}</Link>
                </Button>
              </div>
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
                  <CarteReutilisation key={r.id} reutilisation={r} catalogue={catalogue.parId} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Comment proposer */}
        <section id="proposer" className="scroll-mt-24 px-4 pb-20" aria-labelledby="reutilisations-etapes">
          <div className="mx-auto max-w-5xl rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm md:p-10 dark:border-white/10 dark:bg-gray-800">
            <h2 id="reutilisations-etapes" className="text-center text-2xl font-bold tracking-tight">
              {t("reutilisations.etapes.titre")}
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">{t("reutilisations.etapes.texte")}</p>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {ETAPES.map((Icone, i) => (
                <li key={i} className="rounded-2xl bg-gray-50 p-5 dark:bg-gray-900/60">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">{i + 1}</span>
                    <Icone className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
                  </div>
                  <p className="font-semibold">{t(`reutilisations.etapes.${i}.titre`)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`reutilisations.etapes.${i}.texte`)}</p>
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
