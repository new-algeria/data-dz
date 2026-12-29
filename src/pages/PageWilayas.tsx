import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowRight, ChevronRight, Search, ChartNoAxesColumnIncreasing, X } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { EtatErreur } from "@/components/EtatErreur";
import { Skeleton } from "@/components/ui/skeleton";
import { CarteChoroplethe } from "@/components/wilayas/CarteChoroplethe";
import { VignetteWilaya } from "@/components/wilayas/VignetteWilaya";
import { PastilleDonnee } from "@/components/wilayas/PastilleDonnee";
import { TEINTES_CLASSES, TEINTES_DELICATES, TEINTES_LEGENDE, TEINTES_LEGENDE_DELICATES } from "@/components/wilayas/teintes";
import { useChiffresWilayas } from "@/hooks/use-wilayas";
import { useCommunes } from "@/hooks/use-communes";
import { useLangue } from "@/hooks/use-langue";
import { chercherCommunes, nomCommune, type Commune } from "@/lib/communes";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";
import { urlPageFichier } from "@/lib/photos-wilayas";
import creditsVignettes from "@/lib/vignettes-wilayas.json";
import {
  classeDeValeur,
  classementMesure,
  codeDepuisIdentifiant,
  estDelicate,
  estimee,
  filtrerWilayas,
  identifiantWilaya,
  MESURE_POPULATION,
  MESURES_CARTE,
  NB_WILAYAS,
  nomWilaya,
  rangDe,
  seuilsQuantiles,
  titreSansPays,
  valeursMesure,
  type ChiffresWilayas,
  type ModeCarte,
  deNom,
  WILAYAS_CONNUES,
} from "@/lib/wilayas";

const formateur = (langue: string, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(langue === "ar" ? "ar-DZ" : langue, options);

/**
 * /wilayas : grande carte des 69 wilayas, colorée selon une mesure (population, écoles, pharmacies…, au total ou pour
 * 100 000 habitants), recherche, et fiche de la wilaya choisie. La wilaya, la mesure et le mode sont dans l'URL
 * (`?wilaya=16&mesure=pharmacies&mode=habitants`) pour pouvoir partager une vue.
 */
const PageWilayas = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [params, setParams] = useSearchParams();
  const { data: chiffres, isPending, isError, refetch } = useChiffresWilayas();

  const mesures = useMemo(() => {
    const disponibles = new Set(chiffres?.donnees.map((donnee) => donnee.slug) ?? []);
    return [MESURE_POPULATION, ...MESURES_CARTE.filter((slug) => disponibles.has(slug))];
  }, [chiffres]);
  const mesure = mesures.includes(params.get("mesure") ?? "") ? params.get("mesure")! : MESURE_POPULATION;
  const mode: ModeCarte = params.get("mode") === "habitants" && mesure !== MESURE_POPULATION ? "habitants" : "total";
  const choisie = codeDepuisIdentifiant(params.get("wilaya") ?? undefined);
  const fiche = useRef<HTMLElement>(null);
  const resume = useRef<HTMLDivElement>(null);

  const changer = (valeurs: Record<string, string | null>) =>
    setParams(
      (avant) => {
        const suite = new URLSearchParams(avant);
        for (const [cle, valeur] of Object.entries(valeurs)) {
          if (valeur) suite.set(cle, valeur);
          else suite.delete(cle);
        }
        return suite;
      },
      { replace: true }
    );

  const defiler = (element: HTMLElement | null, bloc: ScrollLogicalPosition) => {
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: bloc });
  };

  // Sur un écran étroit, la fiche est sous la carte : un résumé collé à la carte donne le chiffre sans la quitter.
  const choisir = (code: string) => {
    changer({ wilaya: code });
    if (window.matchMedia("(max-width: 1023px)").matches) window.requestAnimationFrame(() => defiler(resume.current, "nearest"));
  };

  const valeurs = useMemo(() => (chiffres ? valeursMesure(chiffres, mesure, mode) : {}), [chiffres, mesure, mode]);
  const seuils = useMemo(() => seuilsQuantiles(Object.values(valeurs)), [valeurs]);
  const classes = useMemo(() => Object.fromEntries(Object.entries(valeurs).map(([code, valeur]) => [code, classeDeValeur(valeur, seuils)])), [valeurs, seuils]);

  const libelleMesure = (slug: string) => {
    if (slug === MESURE_POPULATION) return t("wilayas.carte.population");
    const donnee = chiffres?.donnees.find((d) => d.slug === slug);
    return donnee ? titreSansPays(texteTraduit(donnee.titre, langue)) : slug;
  };
  const donneeMesure = chiffres?.donnees.find((d) => d.slug === mesure);
  const mesureDelicate = estDelicate(mesure);
  const mesureEstimee = donneeMesure ? estimee(donneeMesure) : false;
  const formatValeur = (valeur: number) =>
    mode === "habitants" ? formateur(langue, { maximumFractionDigits: 1 }).format(valeur) : valeur >= 100_000 ? formateur(langue, { notation: "compact", maximumFractionDigits: 1 }).format(valeur) : formateur(langue).format(Math.round(valeur));
  const unite = mesure === MESURE_POPULATION ? t("wilayas.carte.uniteHabitants") : mode === "habitants" ? t("wilayas.carte.unitePour100k") : "";

  const nom = (code: string) => {
    const wilaya = chiffres?.wilayas.find((w) => w.code === code);
    return wilaya ? nomWilaya(wilaya, langue) : code;
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags title={t("wilayas.metaTitreListe")} description={t("wilayas.sousTitre")} path={routes.wilayas} />
      <Navbar />
      <main className="container mx-auto max-w-7xl flex-1 px-4 pb-16 pt-20 lg:pt-24">
        <div className="grid grid-cols-1 items-end gap-3 min-[560px]:grid-cols-[auto_minmax(0,1fr)] min-[560px]:items-center min-[560px]:gap-5 lg:items-end lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight lg:text-4xl">{t("wilayas.titre")}</h1>
            <p className="mt-1 max-w-2xl text-base text-muted-foreground max-lg:sr-only">{t("wilayas.carte.sousTitre")}</p>
          </div>
          {/* Noms fournis avec le site : la recherche est là tout de suite, rien ne saute à l'arrivée des chiffres. */}
          <RechercheWilaya onChoisir={choisir} />
        </div>

        {isError ? (
          <div className="mt-8">
            <EtatErreur message={t("wilayas.erreur")} onReessayer={() => void refetch()} />
          </div>
        ) : (
          <>
            <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:mt-6 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label={t("wilayas.carte.colorerSelon")}>
              {isPending
                ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-11 w-32 shrink-0 rounded-2xl" />)
                : mesures.map((slug) => {
                    const donnee = chiffres?.donnees.find((d) => d.slug === slug);
                    return (
                      <button
                        key={slug}
                        type="button"
                        aria-pressed={slug === mesure}
                        onClick={() => changer({ mesure: slug === MESURE_POPULATION ? null : slug })}
                        className={cn(
                          "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border py-1.5 pe-4 ps-1.5 text-sm font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                          slug === mesure
                            ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900"
                            : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 dark:border-white/10 dark:bg-gray-800 dark:text-gray-200"
                        )}
                      >
                        <PastilleDonnee slug={slug} categorie={donnee?.categorie_slug} className="rounded-xl" />
                        <span>
                          {libelleMesure(slug)}
                          {donnee && estimee(donnee) && <span className="ms-1 opacity-60">*</span>}
                        </span>
                      </button>
                    );
                  })}
            </div>

            <div className="mt-1 grid grid-cols-1 items-start gap-5 lg:mt-3 lg:grid-cols-[minmax(0,1fr)_380px]">
              <section className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-5 dark:border-white/10 dark:bg-gray-800" aria-label={t("wilayas.carteLibelle")}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-0.5 dark:border-white/10 dark:bg-gray-900" role="group" aria-label={t("wilayas.carte.mode")}>
                    {(["total", "habitants"] as const).map((valeur) => (
                      <button
                        key={valeur}
                        type="button"
                        aria-pressed={mode === valeur}
                        disabled={valeur === "habitants" && mesure === MESURE_POPULATION}
                        onClick={() => changer({ mode: valeur === "habitants" ? valeur : null })}
                        className={cn(
                          "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          mode === valeur ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white" : "text-muted-foreground"
                        )}
                      >
                        {t(valeur === "total" ? "wilayas.carte.nombre" : "wilayas.carte.pour100k")}
                      </button>
                    ))}
                  </div>
                  {seuils.length > 0 && (
                    <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                      <span>{t("wilayas.carte.moins")}</span>
                      <span className="flex overflow-hidden rounded" aria-hidden>
                        {(mesureDelicate ? TEINTES_LEGENDE_DELICATES : TEINTES_LEGENDE).map((teinte) => (
                          <i key={teinte} className={cn("h-2.5 w-5", teinte)} />
                        ))}
                      </span>
                      <span>{t("wilayas.carte.plus")}</span>
                    </div>
                  )}
                </div>
                {isPending ? (
                  <Skeleton className="aspect-square w-full rounded-xl" />
                ) : (
                  <CarteChoroplethe
                    classes={classes}
                    choisie={choisie}
                    onChoisir={choisir}
                    nom={nom}
                    teintes={mesureDelicate ? TEINTES_DELICATES : TEINTES_CLASSES}
                    hauteurMax="max-lg:max-h-[max(17rem,calc(100svh-22rem))]"
                    bulle={(code) => ({
                      titre: `${code} · ${nom(code)}`,
                      detail: `${libelleMesure(mesure)} : ${formatValeur(valeurs[code] ?? 0)}${unite ? ` ${unite}` : ""}`,
                    })}
                  />
                )}
                {/* Marge de fin : place de la bulle DjazAI, qui flotte dans ce coin. */}
                <div ref={resume} className="mt-3 flex min-h-[3.75rem] scroll-mb-4 items-center gap-3 rounded-xl bg-gray-50 py-2 pe-14 ps-3 md:pe-32 lg:hidden dark:bg-gray-900/60" aria-live="polite">
                  {choisie && chiffres ? (
                    <>
                      <span className="shrink-0 max-[359px]:hidden">
                        <VignetteWilaya code={choisie} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {nom(choisie)} <span className="font-normal tabular-nums text-muted-foreground">{choisie}</span>
                        </p>
                        <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
                          <span className={cn("text-lg font-extrabold leading-tight tabular-nums", mesureDelicate ? "text-[#7a4016] dark:text-[#f0b57e]" : "text-emerald-700 dark:text-emerald-400")}>{formatValeur(valeurs[choisie] ?? 0)}</span>
                          <span>
                            {unite || libelleMesure(mesure).toLocaleLowerCase(langue)}
                            {mesureEstimee && ` (${t("wilayas.estimes")})`}
                          </span>
                          {(valeurs[choisie] ?? 0) > 0 && !mesureDelicate && (
                            <span className="font-semibold text-foreground">
                              · {t("wilayas.rangSur", { count: rangDe(valeurs, choisie, chiffres.wilayas.map((w) => w.code)), ordinal: true, total: NB_WILAYAS })}
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => defiler(fiche.current, "start")}
                        aria-label={t("wilayas.carte.tousChiffres")}
                        className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                      >
                        <span className="max-[419px]:hidden">{t("wilayas.carte.tousChiffres")}</span>
                        <ArrowDown className="h-4 w-4" aria-hidden />
                      </button>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("wilayas.carte.aideCourte")}</p>
                  )}
                </div>
              </section>

              <aside ref={fiche} className="scroll-mt-20 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm lg:sticky lg:top-24 dark:border-white/10 dark:bg-gray-800" aria-live="polite">
                {isPending || !chiffres ? (
                  <div className="space-y-3">
                    <Skeleton className="h-8 w-2/3" />
                    {Array.from({ length: 8 }, (_, i) => (
                      <Skeleton key={i} className="h-6 w-full" />
                    ))}
                  </div>
                ) : choisie ? (
                  <FicheWilaya chiffres={chiffres} code={choisie} mesure={mesure} onFermer={() => changer({ wilaya: null })} />
                ) : (
                  <Classement
                    chiffres={chiffres}
                    mesure={mesure}
                    mode={mode}
                    titre={libelleMesure(mesure)}
                    formatValeur={formatValeur}
                    onChoisir={choisir}
                  />
                )}
              </aside>
            </div>

            {chiffres && <ToutesLesWilayas chiffres={chiffres} />}
            <p className="mt-6 text-xs text-muted-foreground">{t("wilayas.carte.note")}</p>
            {chiffres && <CreditsPhotos chiffres={chiffres} />}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

/** Recherche par nom (fr / ar, sans accents) ou numéro, avec suggestions au clavier ; une commune mène à sa wilaya. */
const RechercheWilaya = ({ onChoisir }: { onChoisir: (code: string) => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [terme, setTerme] = useState("");
  const [actif, setActif] = useState(0);
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLInputElement>(null);
  const [utilise, setUtilise] = useState(false);
  const communes = useCommunes(utilise);
  const resultats = useMemo(() => {
    if (!terme.trim()) return [];
    const wilayas: { wilaya: (typeof WILAYAS_CONNUES)[number]; commune?: Commune }[] = filtrerWilayas(WILAYAS_CONNUES, terme).slice(0, 8).map((wilaya) => ({ wilaya }));
    const trouvees = chercherCommunes(communes, terme, { max: 4, approche: wilayas.length === 0 });
    return [...wilayas, ...trouvees.flatMap((commune) => WILAYAS_CONNUES.filter((w) => w.code === commune.code).map((wilaya) => ({ wilaya, commune })))];
  }, [terme, communes]);

  const valider = (code: string) => {
    onChoisir(code);
    setTerme("");
    setOuvert(false);
    champ.current?.blur();
  };
  const surTouche = (evenement: KeyboardEvent<HTMLInputElement>) => {
    if (evenement.key === "ArrowDown") {
      evenement.preventDefault();
      setActif((i) => Math.min(i + 1, resultats.length - 1));
    } else if (evenement.key === "ArrowUp") {
      evenement.preventDefault();
      setActif((i) => Math.max(i - 1, 0));
    } else if (evenement.key === "Enter" && resultats[actif]) {
      evenement.preventDefault();
      valider(resultats[actif].wilaya.code);
    } else if (evenement.key === "Escape") {
      setTerme("");
      setOuvert(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor="recherche-wilaya" className="sr-only">
        {t("wilayas.rechercher")}
      </label>
      <Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id="recherche-wilaya"
        ref={champ}
        type="search"
        role="combobox"
        aria-expanded={ouvert && terme.trim().length > 0}
        aria-controls="suggestions-wilayas"
        aria-autocomplete="list"
        autoComplete="off"
        value={terme}
        placeholder={t(typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches ? "wilayas.rechercherCourt" : "wilayas.rechercher")}
        onChange={(evenement) => {
          setTerme(evenement.target.value);
          setActif(0);
          setOuvert(true);
        }}
        onFocus={() => {
          setUtilise(true);
          setOuvert(true);
        }}
        onBlur={() => window.setTimeout(() => setOuvert(false), 150)}
        onKeyDown={surTouche}
        className="!m-0 h-12 w-full !rounded-full !border !border-gray-200 !bg-white !pe-4 !ps-12 text-base shadow-sm focus:!border-emerald-500 focus:!ring-2 focus:!ring-emerald-500/20 dark:!border-white/10 dark:!bg-gray-800"
      />
      {ouvert && terme.trim() && (
        <ul id="suggestions-wilayas" role="listbox" className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-auto rounded-2xl border border-gray-200 bg-popover p-1.5 text-popover-foreground shadow-xl dark:border-white/10">
          {resultats.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-muted-foreground">{t("wilayas.aucune")}</li>
          ) : (
            resultats.map(({ wilaya, commune }, indice) => (
              <li key={`${wilaya.code}-${commune?.nom.fr ?? ""}`} role="option" aria-selected={indice === actif}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActif(indice)}
                  onClick={() => valider(wilaya.code)}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-sm", indice === actif && "bg-accent")}
                >
                  <VignetteWilaya code={wilaya.code} />
                  {commune ? (
                    <span className="flex min-w-0 flex-1 items-center gap-1">
                      <span className="min-w-0 truncate text-muted-foreground">{nomWilaya(wilaya, langue)}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
                      <span className="max-w-[65%] shrink-0 truncate font-medium">{nomCommune(commune, langue)}</span>
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {nomWilaya(wilaya, langue)} <span className="ms-1 text-xs font-normal tabular-nums text-muted-foreground">{wilaya.code}</span>
                    </span>
                  )}
                  {!commune && langue !== "ar" && wilaya.nom.ar && (
                    <span className="shrink-0 text-xs text-muted-foreground" lang="ar">
                      {wilaya.nom.ar}
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

/** Sans wilaya choisie : les 10 wilayas les mieux placées pour la mesure affichée. */
const Classement = ({
  chiffres,
  mesure,
  mode,
  titre,
  formatValeur,
  onChoisir,
}: {
  chiffres: ChiffresWilayas;
  mesure: string;
  mode: ModeCarte;
  titre: string;
  formatValeur: (valeur: number) => string;
  onChoisir: (code: string) => void;
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const lignes = classementMesure(chiffres, mesure, mode, 10);
  const maximum = lignes[0]?.valeur ?? 0;
  return (
    <>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <ChartNoAxesColumnIncreasing className="h-4 w-4 text-muted-foreground" aria-hidden />
        {t("wilayas.carte.classement")}
      </p>
      <h2 className="mt-2 flex items-center gap-3 text-xl font-bold leading-tight">
        <PastilleDonnee slug={mesure} categorie={chiffres.donnees.find((d) => d.slug === mesure)?.categorie_slug} taille="grande" />
        <span className="min-w-0">
          {titre}
          {mode === "habitants" && <span className="block text-sm font-medium text-muted-foreground">{t("wilayas.carte.unitePour100k")}</span>}
        </span>
      </h2>
      <ol className="mt-4 space-y-1">
        {lignes.map(({ wilaya, valeur }, indice) => (
          <li key={wilaya.code}>
            <button type="button" onClick={() => onChoisir(wilaya.code)} className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1 text-start hover:bg-gray-50 dark:hover:bg-white/5">
              <span className="w-4 shrink-0 text-center text-xs tabular-nums text-muted-foreground">{indice + 1}</span>
              <VignetteWilaya code={wilaya.code} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium group-hover:text-emerald-700 dark:group-hover:text-emerald-400">{nomWilaya(wilaya, langue)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatValeur(valeur)}</span>
                </span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                  <span className={cn("block h-full rounded-full", estDelicate(mesure) ? "bg-[#cc7430]" : "bg-emerald-500")} style={{ width: `${maximum > 0 ? (valeur / maximum) * 100 : 0}%` }} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">{t("wilayas.carte.aide")}</p>
    </>
  );
};

/** Wilaya choisie : population et rang, chiffres de chaque mesure avec leur rang, lien vers la page complète. */
const FicheWilaya = ({ chiffres, code, mesure, onFermer }: { chiffres: ChiffresWilayas; code: string; mesure: string; onFermer: () => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const wilaya = chiffres.wilayas.find((w) => w.code === code);
  if (!wilaya) return null;
  const codes = chiffres.wilayas.map((w) => w.code);
  const populations = Object.fromEntries(chiffres.wilayas.map((w) => [w.code, w.population?.valeur ?? 0]));
  const nombre = formateur(langue);
  const lignes = MESURES_CARTE.map((slug) => chiffres.donnees.find((d) => d.slug === slug)).filter((d): d is NonNullable<typeof d> => Boolean(d));

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-lg bg-gray-900 px-2.5 py-1 text-sm font-bold tabular-nums text-white dark:bg-white dark:text-gray-900">{wilaya.code}</span>
        <button type="button" onClick={onFermer} aria-label={t("wilayas.carte.fermer")} className="rounded-full p-1.5 text-muted-foreground hover:bg-gray-100 dark:hover:bg-white/10">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <h2 className="mt-3 text-3xl font-bold tracking-tight">{nomWilaya(wilaya, langue)}</h2>
      {langue !== "ar" && wilaya.nom.ar && (
        <p className="text-lg font-semibold text-muted-foreground">
          <span lang="ar" dir="rtl">
            {wilaya.nom.ar}
          </span>
        </p>
      )}
      {wilaya.population && (
        <div className="mt-4 flex items-center gap-3 border-y border-gray-100 py-3 dark:border-white/10">
          <PastilleDonnee slug={MESURE_POPULATION} taille="grande" />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold tabular-nums">{nombre.format(wilaya.population.valeur)}</p>
            <p className="text-xs text-muted-foreground">{t("wilayas.habitants", { annee: wilaya.population.annee })}</p>
          </div>
          <span className="text-sm font-semibold">{t("wilayas.rangSur", { count: rangDe(populations, code, codes), ordinal: true, total: NB_WILAYAS })}</span>
        </div>
      )}
      <ul className="mt-3 space-y-1">
        {lignes.map((donnee) => {
          const n = donnee.comptes[code] ?? 0;
          const rang = rangDe(donnee.comptes, code, codes);
          const delicate = estDelicate(donnee.slug);
          const top = rang <= 3 && n > 0 && !delicate;
          return (
            <li key={donnee.slug} className={cn("flex items-center gap-2.5 rounded-xl p-1.5 text-sm", donnee.slug === mesure && "bg-gray-100 dark:bg-white/10")}>
              <PastilleDonnee slug={donnee.slug} categorie={donnee.categorie_slug} />
              <span className="min-w-0 flex-1 truncate">
                {titreSansPays(texteTraduit(donnee.titre, langue))}
                {estimee(donnee) && <span className="ms-1 text-xs text-muted-foreground">({t("wilayas.estimes")})</span>}
              </span>
              <span className="font-semibold tabular-nums">{nombre.format(n)}</span>
              <span
                className={cn(
                  "w-[4.5rem] shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums",
                  top
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                    : n > 0 && !delicate && "bg-gray-100 text-muted-foreground dark:bg-white/10"
                )}
              >
                {n > 0 && !delicate && t("wilayas.rangSur", { count: rang, ordinal: true, total: NB_WILAYAS })}
              </span>
            </li>
          );
        })}
      </ul>
      <Link
        to={routes.wilaya(identifiantWilaya(wilaya))}
        className="mt-5 flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
      >
        {t("wilayas.carte.voirPage", { nom: nomWilaya(wilaya, langue), deNom: deNom(nomWilaya(wilaya, langue)) })}
        <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
      </Link>
    </>
  );
};

/** Liens vers les 69 pages (clavier, lecteurs d'écran, moteurs de recherche). */
const ToutesLesWilayas = ({ chiffres }: { chiffres: ChiffresWilayas }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  return (
    <section className="mt-10" aria-labelledby="titre-toutes-wilayas">
      <h2 id="titre-toutes-wilayas" className="text-lg font-semibold">
        {t("wilayas.carte.toutes")}
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {chiffres.wilayas.map((wilaya) => (
          <li key={wilaya.code} className="min-w-0">
            <Link to={routes.wilaya(identifiantWilaya(wilaya))} className="flex gap-2 truncate rounded py-1 text-gray-700 hover:text-emerald-700 dark:text-gray-300 dark:hover:text-emerald-400">
              <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{wilaya.code}</span>
              <span className="truncate">{nomWilaya(wilaya, langue)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** Auteur et licence de chaque petite photo (obligatoires), repliés en bas de page. */
const CreditsPhotos = ({ chiffres }: { chiffres: ChiffresWilayas }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const credits: Record<string, { fichier: string; auteur?: string | null; licence?: string | null }> = creditsVignettes;
  return (
    <details className="mt-2 text-xs text-muted-foreground">
      <summary className="cursor-pointer font-medium">{t("wilayas.carte.credits")}</summary>
      <ul className="mt-2 columns-1 gap-6 sm:columns-2 lg:columns-3">
        {chiffres.wilayas.map((wilaya) => {
          const credit = credits[wilaya.code];
          return (
            credit && (
              <li key={wilaya.code} className="break-inside-avoid py-0.5">
                {nomWilaya(wilaya, langue)} :{" "}
                <a href={urlPageFichier(credit.fichier)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground" dir="auto">
                  {[credit.auteur, credit.licence].filter(Boolean).join(" · ")}
                </a>
              </li>
            )
          );
        })}
      </ul>
    </details>
  );
};

export default PageWilayas;
