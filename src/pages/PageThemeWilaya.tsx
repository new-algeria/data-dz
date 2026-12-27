import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Download, Info, MapPin, Map as IconeCarte, TrendingDown, TrendingUp, Users } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { EtatErreur } from "@/components/EtatErreur";
import { Skeleton } from "@/components/ui/skeleton";
import { PastilleDonnee } from "@/components/wilayas/PastilleDonnee";
import { CarteChoroplethe } from "@/components/wilayas/CarteChoroplethe";
import { useChiffresWilayas } from "@/hooks/use-wilayas";
import { useLangue } from "@/hooks/use-langue";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";
import {
  autourDansClassement,
  chargerCommunesTheme,
  chiffreTheme,
  classementTheme,
  indexable,
  THEMES_WILAYA,
  themeDepuisId,
  type LigneClassement,
} from "@/lib/themes-wilaya";
import { classeDeValeur, codeDepuisIdentifiant, deNom, estimee, identifiantWilaya, NB_WILAYAS, nomWilaya, seuilsQuantiles, titreSansPays, WILAYAS_CONNUES } from "@/lib/wilayas";
import { jsonLdFilAriane } from "@/lib/donnees-structurees";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";

const formateur = (langue: string, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(langue === "ar" ? "ar-DZ" : langue, options);

/** Communes affichées avant « Afficher les N communes ». */
const COMMUNES_VISIBLES = 12;

/** /wilayas/:wilaya/:theme : un thème (pharmacies, écoles…) dans une wilaya, avec son rang, ses communes et sa place parmi les 69. */
const PageThemeWilaya = () => {
  const { wilaya: identifiant, theme: idTheme } = useParams();
  const { t } = useTranslation();
  const langue = useLangue();
  const naviguer = useNavigate();
  const { search } = useLocation();
  const code = codeDepuisIdentifiant(identifiant);
  const theme = themeDepuisId(idTheme);
  const { data: chiffres, isPending, isError, refetch } = useChiffresWilayas();

  // Noms fournis avec le site : le titre s'affiche tout de suite, sans attendre l'API.
  const wilaya = WILAYAS_CONNUES.find((w) => w.code === code);
  const chiffre = chiffres && code && theme ? chiffreTheme(chiffres, theme.slug, code) : null;
  const classement = useMemo(() => (chiffres && theme ? classementTheme(chiffres, theme.slug) : []), [chiffres, theme]);

  // Une URL incomplète (« /wilayas/31/pharmacies ») passe à l'identifiant lisible.
  useEffect(() => {
    if (wilaya && theme && identifiant !== identifiantWilaya(wilaya)) naviguer(`${routes.wilayaTheme(identifiantWilaya(wilaya), theme.id)}${search}`, { replace: true });
  }, [wilaya, theme, identifiant, naviguer, search]);

  if (!code) return <Navigate to={routes.wilayas} replace />;
  if (!theme) return <Navigate to={routes.wilaya(identifiant ?? code)} replace />;

  const nom = wilaya ? nomWilaya(wilaya, langue) : code;
  const ident = wilaya ? identifiantWilaya(wilaya) : code;
  const nombre = formateur(langue);
  const decimal = formateur(langue, { maximumFractionDigits: 1 });
  const titre = t(`themesWilaya.themes.${theme.id}.titre`, { wilaya: nom });
  const unite = (n: number) => t(`themesWilaya.themes.${theme.id}.unite`, { count: n });
  const rangTexte = chiffre ? t("wilayas.rangSur", { count: chiffre.rang, ordinal: true, total: NB_WILAYAS }) : "";
  // Avant les chiffres : seules les données OpenStreetMap n'ont pas de liste de communes.
  const estime = chiffre ? estimee(chiffre.donnee) : !theme.communes;

  const description = chiffre
    ? t("themesWilaya.metaDescription", {
        nombre: nombre.format(chiffre.nombre),
        unite: unite(chiffre.nombre),
        code,
        wilaya: nom,
        rang: rangTexte,
        pour100k: chiffre.pour100k !== null ? decimal.format(chiffre.pour100k) : "—",
      })
    : titre;

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags
        title={chiffre ? t("themesWilaya.metaTitre", { titre, nombre: nombre.format(chiffre.nombre), unite: unite(chiffre.nombre) }) : titre}
        description={description}
        path={routes.wilayaTheme(ident, theme.id)}
        // Tant que les chiffres ne sont pas là, on ne décide rien ; ensuite, pas d'indexation sous le seuil.
        indexable={!chiffre || indexable(chiffre.nombre)}
        donneesStructurees={jsonLdFilAriane([
          { nom: t("wilayas.titre"), chemin: routes.wilayas },
          { nom, chemin: routes.wilaya(ident) },
          { nom: t(`themesWilaya.themes.${theme.id}.nom`), chemin: routes.wilayaTheme(ident, theme.id) },
        ])}
      />
      <Navbar />
      <main className="flex-1 pb-16 pt-20">
        <section className="border-b border-emerald-900/10 bg-gradient-to-b from-emerald-50 to-gray-50 dark:border-white/5 dark:from-emerald-950/40 dark:to-gray-900">
          <div className="container mx-auto max-w-6xl px-4 py-8 md:py-12">
            <nav className="mb-5 flex min-w-0 items-center gap-1 text-sm text-muted-foreground" aria-label={t("themesWilaya.filAriane")}>
              <Link to={routes.wilayas} className="shrink-0 hover:text-emerald-700 dark:hover:text-emerald-400">
                {t("wilayas.titre")}
              </Link>
              <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden />
              <Link to={routes.wilaya(ident)} className="truncate hover:text-emerald-700 dark:hover:text-emerald-400">
                {nom}
              </Link>
              <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden />
              <span className="truncate text-foreground">{t(`themesWilaya.themes.${theme.id}.nom`)}</span>
            </nav>

            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">{t("themesWilaya.surTitre", { code, wilaya: nom })}</p>
            <h1 className="mt-2 flex items-center gap-3 text-3xl font-extrabold tracking-tight text-gray-900 md:gap-4 md:text-5xl dark:text-white">
              <PastilleDonnee slug={theme.slug} categorie={chiffre?.donnee.categorie_slug} taille="grande" className="md:h-14 md:w-14 md:rounded-2xl" />
              <span className="min-w-0">{titre}</span>
            </h1>

            {chiffre || isPending ? (
              <>
                {/* Pendant le chargement : mêmes lignes, invisibles, pour que rien ne saute à l'arrivée des chiffres (CLS). */}
                <p className={cn("mt-4 flex flex-wrap items-baseline gap-x-3", !chiffre && "invisible")}>
                  <span className="text-5xl font-extrabold tabular-nums tracking-tight text-emerald-700 md:text-6xl dark:text-emerald-400">{chiffre ? nombre.format(chiffre.nombre) : "000"}</span>
                  <span className="text-xl font-semibold text-gray-900 dark:text-white">
                    {unite(chiffre?.nombre ?? 100)}
                    {estime && <span className="ms-1.5 text-sm font-normal text-muted-foreground">({t("wilayas.estimes")})</span>}
                  </span>
                </p>
                <p className={cn("mt-3 max-w-2xl text-base text-muted-foreground md:text-lg", !chiffre && "invisible")}>
                  {!chiffre || chiffre.nombre > 0
                    ? t(estime ? "themesWilaya.introEstimee" : "themesWilaya.intro", {
                        code,
                        wilaya: nom,
                        nombre: chiffre ? nombre.format(chiffre.nombre) : "000",
                        unite: unite(chiffre?.nombre ?? 100),
                        part: chiffre ? decimal.format(chiffre.part) : "0,0",
                      })
                    : t("themesWilaya.aucun")}
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Link
                    to={routes.donnee(theme.slug, code)}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                  >
                    <IconeCarte className="h-4 w-4" aria-hidden />
                    {t("themesWilaya.voirCarte")}
                  </Link>
                  <Link
                    to={routes.donnee(theme.slug)}
                    className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium hover:border-emerald-500 dark:border-white/10 dark:bg-gray-800"
                  >
                    <Download className="h-4 w-4" aria-hidden />
                    {t("themesWilaya.telecharger")}
                  </Link>
                </div>
              </>
            ) : null}
          </div>
        </section>

        <div className="container mx-auto max-w-6xl px-4">
          {isError ? (
            <div className="mt-10">
              <EtatErreur message={t("wilayas.erreur")} onReessayer={() => void refetch()} />
            </div>
          ) : isPending ? (
            // Toute la hauteur de l'écran : le pied de page n'apparaît pas pour être repoussé ensuite.
            <div className="min-h-[100svh]">
              <ChargementDataDz taille="bloc" className="h-72" />
            </div>
          ) : chiffre ? (
            <>
              {/* Trois chiffres clés */}
              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Tuile libelle={t("themesWilaya.rang")} valeur={rangTexte} />
                {chiffre.pour100k !== null && (
                  <Tuile
                    libelle={t("themesWilaya.pour100k")}
                    valeur={decimal.format(chiffre.pour100k)}
                    detail={chiffre.pour100kNational !== null ? t("themesWilaya.moyenne", { valeur: decimal.format(chiffre.pour100kNational) }) : undefined}
                    tendance={chiffre.pour100kNational === null || chiffre.nombre === 0 ? undefined : chiffre.pour100k >= chiffre.pour100kNational ? "plus" : "moins"}
                  />
                )}
                {chiffre.habitantsParLieu !== null && (
                  <Tuile libelle={t("themesWilaya.habitantsParLieu")} valeur={t("themesWilaya.habitants", { valeur: nombre.format(chiffre.habitantsParLieu) })} icone />
                )}
              </div>

              <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
                {theme.communes && chiffre.nombre > 0 ? <Communes slug={theme.slug} fichier={chiffre.donnee.fichier} code={code} /> : null}
                <Classement classement={classement} code={code} nom={nom} theme={theme.id} />
              </div>

              {/* Carte : le thème dans les 69 wilayas ; un clic mène à la même page pour une autre wilaya. */}
              <CarteTheme classement={classement} code={code} theme={theme.id} />

              {/* Liens : autres thèmes de la wilaya, puis toute la wilaya */}
              <section className="mt-12" aria-labelledby="titre-autres-themes">
                <h2 id="titre-autres-themes" className="text-xl font-bold tracking-tight">
                  {t("themesWilaya.autresThemes", { wilaya: nom })}
                </h2>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {THEMES_WILAYA.filter((autre) => autre.id !== theme.id).map((autre) => (
                    <li key={autre.id}>
                      <Link
                        to={routes.wilayaTheme(ident, autre.id)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white py-1.5 pe-4 ps-1.5 text-sm font-medium shadow-sm hover:border-emerald-500 dark:border-white/10 dark:bg-gray-800"
                      >
                        <PastilleDonnee slug={autre.slug} categorie={chiffres.donnees.find((d) => d.slug === autre.slug)?.categorie_slug} className="rounded-xl" />
                        {t(`themesWilaya.themes.${autre.id}.nom`)}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      to={routes.wilaya(ident)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700 dark:bg-white dark:text-gray-900"
                    >
                      {t("themesWilaya.voirWilaya", { wilaya: nom, deWilaya: deNom(nom) })}
                      <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                    </Link>
                  </li>
                </ul>
              </section>

              <section className="mt-10 rounded-2xl border border-gray-200/80 bg-white p-5 text-sm text-muted-foreground shadow-sm dark:border-white/10 dark:bg-gray-800">
                <p className="flex gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                  <span>
                    {t("themesWilaya.methode", {
                      fichier: chiffre.donnee.fichier,
                      titre: titreSansPays(texteTraduit(chiffre.donnee.titre, langue)),
                      annee: chiffres.population_source?.annee ?? "",
                    })}
                  </span>
                </p>
                {estime && (
                  <p className="mt-2 flex gap-2">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    <span>{t("wilayas.estimations")}</span>
                  </p>
                )}
              </section>

              {/* Le même thème dans toutes les wilayas : maillage interne pour les moteurs et raccourci pour les visiteurs. */}
              <section className="mt-10" aria-labelledby="titre-toutes-wilayas">
                <h2 id="titre-toutes-wilayas" className="text-xl font-bold tracking-tight">
                  {t("themesWilaya.autresWilayas", { theme: t(`themesWilaya.themes.${theme.id}.nom`) })}
                </h2>
                <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3 lg:grid-cols-4">
                  {chiffres.wilayas.map((autre) => (
                    <li key={autre.code} className="min-w-0">
                      <Link
                        to={routes.wilayaTheme(identifiantWilaya(autre), theme.id)}
                        aria-current={autre.code === code ? "page" : undefined}
                        className={cn(
                          "block truncate hover:text-emerald-700 dark:hover:text-emerald-400",
                          autre.code === code ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"
                        )}
                      >
                        <span className="tabular-nums">{autre.code}</span> {nomWilaya(autre, langue)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <div className="mt-10">
              <EtatErreur message={t("wilayas.erreur")} onReessayer={() => void refetch()} />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

const Tuile = ({ libelle, valeur, detail, tendance, icone }: { libelle: string; valeur: string; detail?: string; tendance?: "plus" | "moins"; icone?: boolean }) => {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">
      <p className="text-sm text-muted-foreground">{libelle}</p>
      <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold tabular-nums tracking-tight">
        {icone && <Users className="h-5 w-5 text-emerald-600" aria-hidden />}
        {valeur}
      </p>
      {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
      {tendance && (
        <p className={cn("mt-1 flex items-center gap-1 text-xs font-medium", tendance === "plus" ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300")}>
          {tendance === "plus" ? <TrendingUp className="h-3.5 w-3.5" aria-hidden /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden />}
          {t(tendance === "plus" ? "themesWilaya.plusQueMoyenne" : "themesWilaya.moinsQueMoyenne")}
        </p>
      )}
    </div>
  );
};

/** Répartition par commune, lue par l'API publique (`/data?wilaya=`), barres relatives à la commune la plus fournie. */
const Communes = ({ slug, fichier, code }: { slug: string; fichier: string; code: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [tout, setTout] = useState(false);
  const { data, isPending, isError } = useQuery({
    queryKey: ["communes-theme", slug, code],
    queryFn: () => chargerCommunesTheme(slug, fichier, code),
    staleTime: 30 * 60 * 1000,
  });
  if (isError) return <p className="rounded-2xl bg-white p-5 text-sm text-muted-foreground shadow-sm dark:bg-gray-800">{t("themesWilaya.communes.erreur")}</p>;
  if (!isPending && data.length === 0) return null;
  const visibles = tout ? data : data?.slice(0, COMMUNES_VISIBLES);
  const maximum = data?.[0]?.nombre ?? 1;

  return (
    <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800" aria-labelledby="titre-communes">
      <h2 id="titre-communes" className="text-xl font-bold tracking-tight">
        {t("themesWilaya.communes.titre")}
      </h2>
      {isPending ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{t("themesWilaya.communes.aide", { count: data.length })}</p>
          <ul className="mt-4 space-y-2">
            {visibles!.map((ligne) => (
              <li key={ligne.commune}>
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{ligne.commune}</span>
                  <span className="shrink-0 font-bold tabular-nums">{formateur(langue).format(ligne.nombre)}</span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                  <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(2, (ligne.nombre / maximum) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
          {!tout && data.length > COMMUNES_VISIBLES && (
            <button type="button" onClick={() => setTout(true)} className="mt-4 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              {t("themesWilaya.communes.toutAfficher", { count: data.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
};

/** La wilaya dans le classement : le top 3, puis ses voisines de rang. */
const Classement = ({ classement, code, nom, theme }: { classement: LigneClassement[]; code: string; nom: string; theme: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const autour = autourDansClassement(classement, code, 2);
  const top = classement.slice(0, 3).filter((ligne) => !autour.includes(ligne));
  const decimal = formateur(langue, { maximumFractionDigits: 1 });

  const Ligne = ({ ligne }: { ligne: LigneClassement }) => {
    const courante = ligne.wilaya.code === code;
    return (
      <tr className={cn("border-t border-gray-100 dark:border-white/5", courante && "bg-emerald-50 font-semibold dark:bg-emerald-500/10")}>
        <td className="py-2 pe-2 tabular-nums text-muted-foreground">{t("wilayas.rangCourt", { count: ligne.rang, ordinal: true })}</td>
        <td className="min-w-0 py-2 pe-2">
          <Link to={routes.wilayaTheme(identifiantWilaya(ligne.wilaya), theme)} className="hover:text-emerald-700 dark:hover:text-emerald-400" aria-current={courante ? "page" : undefined}>
            {nomWilaya(ligne.wilaya, langue)}
          </Link>
        </td>
        <td className="py-2 pe-2 text-end tabular-nums">{formateur(langue).format(ligne.nombre)}</td>
        <td className="py-2 text-end tabular-nums text-muted-foreground">{ligne.pour100k !== null ? decimal.format(ligne.pour100k) : "—"}</td>
      </tr>
    );
  };

  return (
    <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800" aria-labelledby="titre-classement">
      <h2 id="titre-classement" className="text-xl font-bold tracking-tight">
        {t("themesWilaya.classement.titre", { wilaya: nom })}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("themesWilaya.classement.aide")}</p>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-start text-xs text-muted-foreground">
            <th scope="col" className="pb-2 pe-2 text-start font-medium">
              #
            </th>
            <th scope="col" className="pb-2 pe-2 text-start font-medium">
              {t("themesWilaya.classement.colWilaya")}
            </th>
            <th scope="col" className="pb-2 pe-2 text-end font-medium">
              {t("themesWilaya.classement.colNombre")}
            </th>
            <th scope="col" className="pb-2 text-end font-medium">
              {t("themesWilaya.classement.colPour100k")}
            </th>
          </tr>
        </thead>
        <tbody>
          {top.map((ligne) => (
            <Ligne key={ligne.wilaya.code} ligne={ligne} />
          ))}
          {top.length > 0 && (
            <tr aria-hidden>
              <td colSpan={4} className="py-1 text-center text-muted-foreground">
                ⋯
              </td>
            </tr>
          )}
          {autour.map((ligne) => (
            <Ligne key={ligne.wilaya.code} ligne={ligne} />
          ))}
        </tbody>
      </table>
    </section>
  );
};

/** Carte des 69 wilayas colorée selon le nombre pour 100 000 habitants ; un clic ouvre le même thème dans une autre wilaya. */
const CarteTheme = ({ classement, code, theme }: { classement: LigneClassement[]; code: string; theme: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const naviguer = useNavigate();
  const decimal = formateur(langue, { maximumFractionDigits: 1 });
  const parCode = useMemo(() => new Map(classement.map((ligne) => [ligne.wilaya.code, ligne])), [classement]);
  const classes = useMemo(() => {
    const valeurs = classement.map((ligne) => ligne.pour100k ?? 0);
    const seuils = seuilsQuantiles(valeurs);
    return Object.fromEntries(classement.map((ligne) => [ligne.wilaya.code, classeDeValeur(ligne.pour100k ?? 0, seuils)]));
  }, [classement]);

  return (
    <section className="mt-10 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800" aria-labelledby="titre-carte-theme">
      <h2 id="titre-carte-theme" className="text-xl font-bold tracking-tight">
        {t("themesWilaya.toutesWilayas", { theme: t(`themesWilaya.themes.${theme}.nom`) })}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("themesWilaya.pour100k")}</p>
      <CarteChoroplethe
        className="mx-auto mt-4 max-w-xl"
        classes={classes}
        choisie={code}
        onChoisir={(autre) => {
          const ligne = parCode.get(autre);
          if (ligne && autre !== code) naviguer(routes.wilayaTheme(identifiantWilaya(ligne.wilaya), theme));
        }}
        nom={(autre) => {
          const ligne = parCode.get(autre);
          return ligne ? nomWilaya(ligne.wilaya, langue) : autre;
        }}
        bulle={(autre) => {
          const ligne = parCode.get(autre);
          return {
            titre: ligne ? nomWilaya(ligne.wilaya, langue) : autre,
            detail: ligne ? `${formateur(langue).format(ligne.nombre)} · ${ligne.pour100k !== null ? decimal.format(ligne.pour100k) : "—"} ${t("themesWilaya.pour100kCourt")}` : "",
          };
        }}
      />
    </section>
  );
};

export default PageThemeWilaya;
