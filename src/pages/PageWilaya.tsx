import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ChevronRight, Info, MapPin, Share2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags, URL_SITE_PUBLIC } from "@/components/MetaTags";
import { jsonLdFilAriane, jsonLdWilaya } from "@/lib/donnees-structurees";
import { EtatErreur } from "@/components/EtatErreur";
import { DrapeauAlgerie } from "@/components/DrapeauAlgerie";
import { CarteWilayas } from "@/components/wilayas/CarteWilayas";
import { ClimatWilaya } from "@/components/wilayas/ClimatWilaya";
import { VilleEn3D } from "@/components/wilayas/VilleEn3D";
import { CreditImage, SectionCarrousel, SpecialitesWilaya } from "@/components/wilayas/SpecialitesWilaya";
import { GaleriePhotosWilaya } from "@/components/wilayas/GaleriePhotosWilaya";
import { useChiffresWilayas, useContoursWilayas } from "@/hooks/use-wilayas";
import { useCommunes } from "@/hooks/use-communes";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLangue } from "@/hooks/use-langue";
import { URL_API } from "@/lib/api";
import { chargerCatalogue, chargerCategories } from "@/lib/catalogue";
import { ANNEE_POPULATION_COMMUNES, communeDeLAdresse, nomCommune, PARAMETRE_COMMUNE, zoneCommune, type Commune } from "@/lib/communes";
import { devinerUnite } from "@/lib/deviner-unite";
import { urlIllustration } from "@/lib/illustrations";
import { routes } from "@/lib/routes";
import { couvertureWilaya, specialitesIllustrees } from "@/lib/specialites-wilayas";
import { themeDeLaDonnee } from "@/lib/themes-wilaya";
import { texteTraduit } from "@/lib/traduction";
import type { Categorie } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  chiffresDeLaWilaya,
  chiffresEssentiels,
  codeDepuisIdentifiant,
  estDelicate,
  estimee,
  faitsMarquants,
  identifiantWilaya,
  NB_WILAYAS,
  nomWilaya,
  populationDeLaWilaya,
  titreSansPays,
  voisines,
  WILAYAS_CONNUES,
  type ChiffreWilaya,
  deNom,
} from "@/lib/wilayas";

/** Texte blanc posé sur une photo : une ombre douce le garde lisible sur un ciel clair, sans assombrir la photo. */
const OMBRE_TEXTE = "[text-shadow:0_1px_2px_rgba(0,0,0,0.55),0_0_16px_rgba(0,0,0,0.45)]";

const formateur = (langue: string, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(langue === "ar" ? "ar-DZ" : langue, options);

/** /wilayas/:wilaya : tout ce que data-dz sait d'une wilaya, avec son rang parmi les 69. */
const PageWilaya = () => {
  const { wilaya: identifiant } = useParams();
  const { t } = useTranslation();
  const langue = useLangue();
  const naviguer = useNavigate();
  const code = codeDepuisIdentifiant(identifiant);
  const mobile = useIsMobile();
  // Venu de la recherche d'une commune (« Nédroma ») : la page dit qu'elle fait partie de cette wilaya.
  const [parametres] = useSearchParams();
  const slugCommuneCherchee = parametres.get(PARAMETRE_COMMUNE);
  const communes = useCommunes(Boolean(slugCommuneCherchee));
  const commune = code ? communeDeLAdresse(communes, code, slugCommuneCherchee) : null;
  // Même requête que la carte : elle n'apparaît, en fondu, qu'une fois dessinée.
  const { data: contours } = useContoursWilayas();
  const { data: chiffres, isPending, isError, refetch } = useChiffresWilayas();
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, staleTime: 60 * 60 * 1000 });

  // Noms fournis avec le site : le titre et les wilayas voisines s'affichent tout de suite, sans attendre l'API.
  const wilaya = WILAYAS_CONNUES.find((w) => w.code === code);
  const liste = useMemo(() => (chiffres && code ? chiffresDeLaWilaya(chiffres, code) : []), [chiffres, code]);
  const population = chiffres && code ? populationDeLaWilaya(chiffres, code) : null;
  const autour = code ? voisines(WILAYAS_CONNUES, code) : null;

  // Une URL incomplète ou ancienne (« /wilayas/16 ») passe à l'identifiant lisible (« /wilayas/16-alger »).
  useEffect(() => {
    if (wilaya && identifiant !== identifiantWilaya(wilaya)) naviguer(`${routes.wilaya(identifiantWilaya(wilaya))}${window.location.search}`, { replace: true });
  }, [wilaya, identifiant, naviguer]);

  if (!code) return <Navigate to={routes.wilayas} replace />;

  const nom = wilaya ? nomWilaya(wilaya, langue) : code;
  const couverture = couvertureWilaya(code);
  const illustrees = specialitesIllustrees(code);
  // Avec une photo en en-tête, la carte passe dessous sur téléphone (une seule carte dessinée).

  const nombre = formateur(langue);
  const titrePage = t("wilayas.metaTitre", { nom });

  const partager = async () => {
    const url = window.location.href.split("#")[0];
    try {
      if (navigator.share) await navigator.share({ title: titrePage, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("wilayas.lienCopie"));
      }
    } catch {
      // Partage annulé : rien à faire.
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags
        title={titrePage}
        description={t("wilayas.metaDescription", { nom, deNom: deNom(nom) })}
        path={wilaya ? routes.wilaya(identifiantWilaya(wilaya)) : routes.wilayas}
        donneesStructurees={
          wilaya
            ? [jsonLdWilaya(wilaya, {
                nom,
                url: `${URL_SITE_PUBLIC}${routes.wilaya(identifiantWilaya(wilaya))}`,
                description: t("wilayas.metaDescription", { nom, deNom: deNom(nom) }),
              }), jsonLdFilAriane([{ nom: t("wilayas.titre"), chemin: routes.wilayas }, { nom, chemin: routes.wilaya(identifiantWilaya(wilaya)) }])]
            : undefined
        }
      />
      <Navbar wilaya={{ code, nom }} />
      <main className="flex-1 pb-36 pt-16">
        {/* En-tête : grande photo de la wilaya si on en a une belle, sinon fond clair ; nom, population, carte de situation. */}
        <section
          className={cn(
            "relative isolate overflow-hidden border-b",
            couverture
              ? "border-transparent bg-gray-900 text-white"
              : "border-emerald-900/10 bg-gradient-to-b from-emerald-50 to-gray-50 dark:border-white/5 dark:from-emerald-950/40 dark:to-gray-900",
          )}
        >
          {couverture && (
            <>
              <img
                src={couverture.image}
                alt={t("wilayas.photos.alt", { nom, deNom: deNom(nom) })}
                className="absolute inset-0 -z-10 h-full w-full object-cover"
                style={{ objectPosition: couverture.cadrage }}
                fetchPriority="high"
              />
              <div
                className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/25 to-black/30 md:bg-gradient-to-r md:from-black/65 md:via-black/15 md:to-transparent rtl:md:bg-gradient-to-l"
                aria-hidden
              />
              <div className="absolute inset-x-0 bottom-0 -z-10 hidden h-1/2 bg-gradient-to-t from-black/60 to-transparent md:block" aria-hidden />
              <CreditImage {...couverture} />
            </>
          )}
          <div className={cn("container mx-auto max-w-6xl px-4", couverture ? "flex min-h-[540px] flex-col py-6 md:min-h-[600px] md:py-8" : "py-8 md:py-12")}>
            <nav className={cn("flex items-center gap-1 text-sm", couverture ? cn("mb-auto text-white/90", OMBRE_TEXTE) : "mb-5 text-muted-foreground")} aria-label={t("wilayas.filAriane")}>
              <Link to={routes.wilayas} className="hover:underline">
                {t("wilayas.titre")}
              </Link>
              <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
              <span className={cn("truncate", couverture ? "text-white" : "text-foreground")}>{nom}</span>
              {commune && (
                <>
                  <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden />
                  <span className={cn("truncate", couverture ? "text-white" : "text-foreground")}>{nomCommune(commune, langue)}</span>
                </>
              )}
            </nav>
            <div className={cn("grid grid-cols-1 gap-8 md:grid-cols-[1fr_minmax(0,320px)]", couverture ? "items-end pb-4 pt-10" : "items-center")}>
              <div className="min-w-0">
                {commune && <CommuneCherchee commune={commune} nom={nom} surPhoto={Boolean(couverture)} />}
                <div className="flex items-center gap-3">
                  <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-lg font-bold tabular-nums text-white shadow-sm">{code}</span>
                  <DrapeauAlgerie className="h-6 w-9 rounded shadow-sm ring-1 ring-black/10" />
                  {population && (
                    <span
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums",
                        couverture ? "bg-black/30 text-white ring-1 ring-white/30 backdrop-blur-md" : "bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
                      )}
                    >
                      {t("wilayas.rangPopulation", { count: population.rang, ordinal: true, total: NB_WILAYAS })}
                    </span>
                  )}
                </div>
                  <h1 id="titre-wilaya" className={cn("mt-4 text-5xl font-extrabold tracking-tight md:text-7xl", couverture ? OMBRE_TEXTE : "text-gray-900 dark:text-white")}>
                    {nom}
                    {/* Espace : sans lui, le titre lu par les moteurs colle les deux noms (« Algerالجزائر »). */}
                    {wilaya?.nom.ar && langue !== "ar" && " "}
                    {wilaya?.nom.ar && langue !== "ar" && (
                      <span className={cn("mt-1 block text-2xl font-bold md:text-3xl", couverture ? "text-white/90" : "text-emerald-700 dark:text-emerald-400")}>
                        <span lang="ar" dir="rtl">
                          {wilaya.nom.ar}
                        </span>
                      </span>
                    )}
                  </h1>
                {/* Place gardée pendant le chargement : rien ne bouge quand le chiffre arrive. */}
                {isPending && (
                  <p className="invisible mt-4 text-base md:text-lg" aria-hidden>
                    0
                  </p>
                )}
                {population && (
                  <p className={cn("mt-4 text-base md:text-lg", couverture ? cn("text-white/95", OMBRE_TEXTE) : "text-muted-foreground")}>
                    <strong className={cn("font-bold tabular-nums", couverture ? "text-white" : "text-foreground")}>{nombre.format(population.valeur)}</strong>{" "}
                    {t("wilayas.habitants", { annee: population.annee })}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void partager()}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                  >
                    <Share2 className="h-4 w-4" aria-hidden />
                    {t("wilayas.partager")}
                  </button>
                  {autour &&
                    ([autour.precedente, autour.suivante] as const).map((voisine, indice) => (
                      <Link
                        key={voisine.code}
                        to={routes.wilaya(identifiantWilaya(voisine))}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors",
                          couverture
                            ? "border-white/30 bg-black/30 backdrop-blur-sm hover:bg-black/50"
                            : "border-gray-200 bg-white hover:border-emerald-500 dark:border-white/10 dark:bg-gray-800",
                        )}
                      >
                        {indice === 0 && <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />}
                        <span className="tabular-nums">{voisine.code}</span> {nomWilaya(voisine, langue)}
                        {indice === 1 && <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />}
                      </Link>
                    ))}
                </div>
              </div>
              <div
                className={cn(
                  "mx-auto w-full max-w-[300px] transition-opacity duration-500 md:max-w-none",
                  !contours && "opacity-0",
                  couverture && "hidden rounded-2xl bg-white/90 p-4 shadow-xl backdrop-blur md:block dark:bg-gray-900/85",
                )}
              >
                {!(couverture && mobile) && <CarteWilayas surbrillance={code} />}
              </div>
            </div>
          </div>
        </section>

        <div className="container mx-auto max-w-6xl px-4">
          {/* Place gardée par le CSS dès le premier affichage : `mobile` n'est connu qu'après (sinon la suite saute). */}
          {couverture && (
            <div className={cn("mx-auto mt-8 min-h-[345px] max-w-[300px] transition-opacity duration-500 md:hidden", !contours && "opacity-0")}>
              {mobile && <CarteWilayas surbrillance={code} />}
            </div>
          )}
          {/* Anecdotes sans photo : la galerie passe au-dessus, pour commencer par des images. */}
          {!illustrees && <GaleriePhotosWilaya key={code} code={code} nom={nom} />}
          <SpecialitesWilaya code={code} nom={nom} />
          {isError ? (
            <div className="mt-10">
              <EtatErreur message={t("wilayas.erreur")} onReessayer={() => void refetch()} />
            </div>
          ) : isPending ? (
            // Rien à la place des chiffres : des rectangles vides donnaient l'impression d'un bug.
            <div className="min-h-screen" role="status" aria-label={t("chargement.aria")} />
          ) : (
            <Contenu liste={liste} categories={categories ?? []} nom={nom} code={code} identifiant={wilaya ? identifiantWilaya(wilaya) : code} complet={chiffres.complet} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

/** « Nédroma fait partie de la wilaya de Tlemcen » : réponse à la recherche d'une commune, avec ses cartes. */
const CommuneCherchee = ({ commune, nom, surPhoto }: { commune: Commune; nom: string; surPhoto: boolean }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const zone = zoneCommune(commune);
  return (
    <div
      className={cn(
        "mb-5 max-w-xl rounded-2xl p-4",
        surPhoto ? "bg-black/45 text-white ring-1 ring-white/25 backdrop-blur-md" : "border border-emerald-600/20 bg-white shadow-sm dark:bg-gray-800",
      )}
    >
      <p className="flex items-start gap-2 text-base font-semibold leading-snug md:text-lg">
        <MapPin className={cn("mt-0.5 h-5 w-5 shrink-0", surPhoto ? "text-emerald-300" : "text-emerald-600")} aria-hidden />
        <span>{t("wilayas.commune.appartient", { commune: nomCommune(commune, langue), nom, deNom: deNom(nom) })}</span>
      </p>
      <p className={cn("mt-1 ps-7 text-sm", surPhoto ? "text-white/85" : "text-muted-foreground")}>
        {t("wilayas.commune.population", { valeur: formateur(langue).format(commune.population), annee: ANNEE_POPULATION_COMMUNES })}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 ps-7 text-sm font-semibold">
        {(["population-communes", "pharmacies"] as const).map((slug) => (
          <Link key={slug} to={routes.donnee(slug, zone)} className={cn("underline underline-offset-4", surPhoto ? "decoration-white/50 hover:decoration-white" : "text-emerald-700 dark:text-emerald-400")}>
            {t(slug === "pharmacies" ? "wilayas.commune.pharmacies" : "wilayas.commune.carte")}
          </Link>
        ))}
      </p>
    </div>
  );
};

const Contenu = ({
  liste,
  categories,
  nom,
  code,
  identifiant,
  complet,
}: {
  liste: ChiffreWilaya[];
  categories: Categorie[];
  nom: string;
  code: string;
  identifiant: string;
  complet: boolean;
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const essentiels = chiffresEssentiels(liste);
  const faits = faitsMarquants(liste);
  // Illustrations choisies par l'équipe : dans le catalogue, déjà en cache si le visiteur vient de l'accueil.
  const { data: catalogue } = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const photos = useMemo(() => new Map((catalogue ?? []).map((donnee) => [donnee.slug, urlIllustration(donnee, "petite")])), [catalogue]);
  const parCategorie = useMemo(() => {
    const groupes = new Map<string, ChiffreWilaya[]>();
    for (const chiffre of [...liste].sort((a, b) => b.nombre - a.nombre)) {
      const cle = chiffre.donnee.categorie_slug ?? "autre";
      groupes.set(cle, [...(groupes.get(cle) ?? []), chiffre]);
    }
    const ordre = new Map(categories.map((categorie, indice) => [categorie.slug, indice]));
    return [...groupes.entries()].sort((a, b) => (ordre.get(a[0]) ?? 99) - (ordre.get(b[0]) ?? 99));
  }, [liste, categories]);
  const categorie = (slug: string) => categories.find((c) => c.slug === slug);

  return (
    <>
      {!complet && (
        <p className="mt-6 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <Info className="h-4 w-4 shrink-0" aria-hidden />
          {t("wilayas.partiel")}
        </p>
      )}

      {faits.length > 0 && (
        <SectionCarrousel id="titre-faits" titre={t("wilayas.faitsMarquants")} className="mt-10" grille="md:grid-cols-4">
          {faits.map((fait) => (
            <li key={fait.donnee.slug} className="w-[52%] shrink-0 snap-start min-[480px]:w-[31%] md:w-auto">
              <Link
                to={routes.donnee(fait.donnee.slug)}
                className="group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-gray-800 p-4 text-white shadow-sm transition-shadow hover:shadow-lg"
              >
                <PhotoDonnee url={photos.get(fait.donnee.slug)} className="absolute inset-0 -z-10 h-full w-full transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/30 to-transparent" aria-hidden />
                <span className="absolute start-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-gray-900 shadow-sm">
                  {t("wilayas.rangSur", { count: fait.rang, ordinal: true, total: NB_WILAYAS })}
                </span>
                <span className="text-3xl font-extrabold tabular-nums tracking-tight md:text-4xl">{formateur(langue).format(fait.nombre)}</span>
                <span className="font-semibold leading-snug">
                  {titreDuFait(fait, langue)}
                  {estimee(fait.donnee) && " "}
                  {estimee(fait.donnee) && <span className="ms-1 text-xs font-normal text-white/80">({t("wilayas.estimes")})</span>}
                </span>
                <span className="mt-0.5 text-sm text-white/80">{t("wilayas.faitPart", { part: formateur(langue, { maximumFractionDigits: 1 }).format(fait.part) })}</span>
              </Link>
            </li>
          ))}
        </SectionCarrousel>
      )}

      <VilleEn3D code={code} catalogue={catalogue} />

      <ClimatWilaya code={code} nom={nom} />

      {essentiels.length > 0 && (
        <section className="mt-12" aria-labelledby="titre-essentiel">
          <h2 id="titre-essentiel" className="text-2xl font-bold tracking-tight md:text-3xl">
            {t("wilayas.essentiel", { nom })}
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {essentiels.map((chiffre) => (
              <CarteChiffre key={chiffre.donnee.slug} chiffre={chiffre} photo={photos.get(chiffre.donnee.slug)} identifiant={identifiant} />
            ))}
          </div>
        </section>
      )}

      {specialitesIllustrees(code) && <GaleriePhotosWilaya key={code} code={code} nom={nom} />}

      <section className="mt-12" aria-labelledby="titre-tout">
        <h2 id="titre-tout" className="text-2xl font-bold tracking-tight md:text-3xl">
          {t("wilayas.toutesDonnees")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("wilayas.toutesDonneesAide", { count: liste.length })}</p>
        <div className="mt-5 gap-4 lg:columns-2">
          {parCategorie.map(([slug, chiffres]) => {
            const cat = categorie(slug);
            const vides = chiffres.filter((chiffre) => chiffre.nombre === 0);
            return (
              <section key={slug} className="mb-4 break-inside-avoid rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-5 dark:border-white/10 dark:bg-gray-800">
                <h3 className="mb-2 text-lg font-bold">{cat ? texteTraduit(cat.nom, langue) : t("wilayas.autres")}</h3>
                <ul className="divide-y divide-gray-100 empty:hidden dark:divide-white/5">
                  {chiffres
                    .filter((chiffre) => chiffre.nombre > 0)
                    .map((chiffre) => (
                      <LigneChiffre key={chiffre.donnee.slug} chiffre={chiffre} />
                    ))}
                </ul>
                {vides.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("wilayas.nonRecenses", { liste: vides.map((chiffre) => titreSansPays(texteTraduit(chiffre.donnee.titre, langue))).join(", ") })}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </section>

      <section className="mt-10 max-w-4xl text-sm text-muted-foreground">
        <p>{t("wilayas.methode")}</p>
        <p className="mt-2">{t("wilayas.estimations")}</p>
        <p className="mt-2">
          {t("wilayas.api")}{" "}
          <a href={`${URL_API}/v1/wilayas/${code}`} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-violet-600 hover:underline dark:text-violet-400">
            {`${URL_API}/v1/wilayas/${code}`}
          </a>
        </p>
      </section>
    </>
  );
};

/** Grand chiffre d'une donnée essentielle : nombre, unité, rang, comparaison par habitant. */
const CarteChiffre = ({ chiffre, identifiant, photo }: { chiffre: ChiffreWilaya; identifiant: string; photo?: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const decimal = formateur(langue, { maximumFractionDigits: 1 });
  const auDessus = chiffre.pour100k !== null && chiffre.pour100kNational !== null && chiffre.pour100k >= chiffre.pour100kNational;
  // Les thèmes qui ont leur page (« Pharmacies à Oran ») y mènent ; les autres vont à la fiche.
  const theme = themeDeLaDonnee(chiffre.donnee.slug);

  return (
    <Link
      to={theme ? routes.wilayaTheme(identifiant, theme.id) : routes.donnee(chiffre.donnee.slug)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800"
    >
      <span className="relative block aspect-[2/1] overflow-hidden bg-gray-200 dark:bg-white/10">
        <PhotoDonnee url={photo} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
        {chiffre.nombre > 0 && (
          <span className="absolute end-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-xs font-semibold text-gray-900 shadow-sm">
            {t("wilayas.rangSur", { count: chiffre.rang, ordinal: true, total: NB_WILAYAS })}
          </span>
        )}
      </span>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-3xl font-extrabold tabular-nums tracking-tight text-emerald-700 dark:text-emerald-400">{formateur(langue).format(chiffre.nombre)}</p>
        <p className="font-medium leading-snug text-gray-900 dark:text-white">
          {titreSansPays(texteTraduit(chiffre.donnee.titre, langue))}
          {estimee(chiffre.donnee) && " "}
          {estimee(chiffre.donnee) && <span className="ms-1 text-xs font-normal text-muted-foreground">({t("wilayas.estimes")})</span>}
        </p>
        {chiffre.pour100k !== null && chiffre.pour100kNational !== null && (
          <p className={cn("mt-auto pt-3 text-xs", auDessus ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300")}>
            {t("wilayas.pour100k", { valeur: decimal.format(chiffre.pour100k), national: decimal.format(chiffre.pour100kNational) })}
          </p>
        )}
      </div>
    </Link>
  );
};

/** Photo d'illustration d'une donnée ; rien (fond gris) si elle manque ou ne se charge pas. */
const PhotoDonnee = ({ url, className }: { url?: string; className?: string }) => {
  const [echec, setEchec] = useState(false);
  return url && !echec ? <img src={url} alt="" loading="lazy" decoding="async" onError={() => setEchec(true)} className={cn("object-cover", className)} /> : null;
};

/** Nom sous le grand chiffre : « communes » plutôt que « Divisions administratives », sinon le titre de la donnée. */
const titreDuFait = (fait: ChiffreWilaya, langue: "fr" | "en" | "ar") =>
  fait.donnee.slug === "divisions-administratives" ? devinerUnite("", langue, fait.donnee.slug) : titreSansPays(texteTraduit(fait.donnee.titre, langue));

/** Ligne de « Toutes les données » : titre, barre relative à la wilaya la plus fournie, nombre et rang. */
const LigneChiffre = ({ chiffre }: { chiffre: ChiffreWilaya }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const delicate = estDelicate(chiffre.donnee.slug);
  const largeur = chiffre.maximum > 0 ? Math.max(2, (chiffre.nombre / chiffre.maximum) * 100) : 0;
  return (
    <li>
      <Link to={routes.donnee(chiffre.donnee.slug)} className="group flex items-center gap-3 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-sm font-medium group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
              {titreSansPays(texteTraduit(chiffre.donnee.titre, langue))}
              {estimee(chiffre.donnee) && <span className="ms-1 text-xs font-normal text-muted-foreground">({t("wilayas.estimes")})</span>}
            </span>
            <span className="shrink-0 text-sm font-bold tabular-nums">{formateur(langue).format(chiffre.nombre)}</span>
          </span>
          <span className="mt-1.5 flex items-center gap-3">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
              {chiffre.nombre > 0 && <span className={cn("block h-full rounded-full", delicate ? "bg-[#cc7430]" : "bg-emerald-500")} style={{ width: `${largeur}%` }} />}
            </span>
            <span className="w-16 shrink-0 text-end text-xs text-muted-foreground">
              {chiffre.nombre > 0 && !delicate && t("wilayas.rangSur", { count: chiffre.rang, ordinal: true, total: NB_WILAYAS })}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
};

export default PageWilaya;
