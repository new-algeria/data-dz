import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { ArrowLeft, Building2, ChevronDown, Maximize2, ExternalLink, FileArchive, Globe2, Info, MapPinned, SearchX } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags, URL_SITE_PUBLIC } from "@/components/MetaTags";
import { descriptionMeta, jsonLdDataset, jsonLdFilAriane } from "@/lib/donnees-structurees";
import { urlIllustration } from "@/lib/illustrations";
import CustomMarkdown from "@/components/CustomMarkdown";
import { EtatErreur } from "@/components/EtatErreur";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TableauColonnes } from "@/components/fiche/TableauColonnes";
import { ApercuDonnees } from "@/components/fiche/ApercuDonnees";
import { BlocAttribution } from "@/components/fiche/BlocAttribution";
import { BlocLicence } from "@/components/fiche/BlocLicence";
import { InfosSource } from "@/components/fiche/InfosSource";
import { aDesInfosSource } from "@/lib/couverture";
import { actionVisuelle, estRestreinte } from "@/lib/carte-catalogue";
import { genreRecherche } from "@/lib/genre-recherche";
import { EnTeteFiche } from "@/components/fiche/EnTeteFiche";
import { NavigationFiche } from "@/components/fiche/NavigationFiche";
import { estTelechargeable, sectionsFiche } from "@/lib/fiche";
import { useDjazaiFerme } from "@/hooks/use-djazai";
import { LigneQuestionsDonnee, QuestionsDonnee } from "@/components/fiche/QuestionsDonnee";
import { noterConsultee } from "@/lib/consultees";
import { BadgeCategorie } from "@/components/BadgeCategorie";
import { PourDeveloppeurs } from "@/components/fiche/PourDeveloppeurs";
import { EteintEnApercu } from "@/components/fiche/EteintEnApercu";
import { useApercuFiche } from "@/contexte/ContexteApercu";
import { ListeFichiers } from "@/components/fiche/ListeFichiers";
import { DonneesReliees } from "@/components/fiche/DonneesReliees";
import { DonneesSimilaires } from "@/components/fiche/DonneesSimilaires";
import { DonneesUtiles } from "@/components/fiche/DonneesUtiles";
import { ReutilisationsDonnee } from "@/components/reutilisations/BlocsReutilisations";
import { SectionCommentaires } from "@/components/communaute/SectionCommentaires";
import { VisuelDonnee } from "@/components/fiche/visuel/VisuelDonnee";
import { choisirFichierCarte } from "@/lib/detecterVisuel";
import { chargerFicheDonnee, enregistrerVueDonnee } from "@/lib/catalogue";
import { texteTraduit } from "@/lib/traduction";
import { localeNombres, trierFichiers } from "@/lib/fichiers";
import { useLangue } from "@/hooks/use-langue";
import type { Donnee } from "@/lib/types";
import { urlApercu } from "@/lib/api";
import { nouvelEssai } from "@/lib/nouvel-essai";
import { routes } from "@/lib/routes";
import { fichiersExplorables, PARAMETRE_EXPLORER } from "@/lib/explorateur";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";

// MapLibre n'est chargé que sur les fiches qui affichent un globe.
const GlobeDonnees = lazyAvecRechargement(() => import("@/components/fiche/GlobeDonnees"));
// L'explorateur plein écran n'est chargé qu'à la première ouverture.
const ExplorateurDonnees = lazyAvecRechargement(() => import("@/components/fiche/ExplorateurDonnees"));

const Section = ({
  id,
  ancre,
  titre,
  icone: Icone,
  children,
}: {
  id: string;
  /** Ancre de la section (barre de sections du téléphone). */
  ancre?: string;
  titre: string;
  icone: typeof Info;
  children: ReactNode;
}) => (
  <motion.section
    id={ancre}
    aria-labelledby={id}
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-40px" }}
    transition={{ duration: 0.45, ease: "easeOut" }}
    className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-gray-800 p-5 md:p-6 shadow-sm"
  >
    <h2 id={id} className="mb-4 flex items-center gap-2 text-lg font-semibold">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
        <Icone className="h-4 w-4" aria-hidden />
      </span>
      {titre}
    </h2>
    {children}
  </motion.section>
);

const Information = ({ libelle, children }: { libelle: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-gray-200 py-2 last:border-0 dark:border-white/10">
    <dt className="text-muted-foreground">{libelle}</dt>
    <dd className="text-end font-medium">{children}</dd>
  </div>
);

const ChargementCarte = () => {
  const { t } = useTranslation();
  return <ChargementDataDz taille="bloc" className="h-72" message={t("fiche.carteChargement")} />;
};

/** La fiche entière, partagée avec l'aperçu d'une donnée non publiée (`ApercuDonneeAdmin`, `useApercuFiche()`). */
export const ContenuFiche = ({ donnee }: { donnee: Donnee }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const apercu = useApercuFiche();
  const [nombreEvenementsCalendrier, setNombreEvenementsCalendrier] = useState<number | null>(null);
  const publierNombreEvenements = useCallback((nombre: number | null) => setNombreEvenementsCalendrier(nombre), []);

  // « Récemment consultées » de la recherche de l'en-tête (dans ce navigateur seulement).
  useEffect(() => {
    if (!apercu) noterConsultee(donnee.slug);
  }, [donnee.slug, apercu]);

  const [vuesEnregistrees, setVuesEnregistrees] = useState<{ slug: string; nombre: number } | null>(null);
  useEffect(() => {
    if (apercu) return;
    const slug = donnee.slug;
    const cle = `data-dz-vue:${slug}`;
    try {
      if (window.sessionStorage.getItem(cle)) return;
      window.sessionStorage.setItem(cle, "1");
    } catch {
      // Le suivi est facultatif si le navigateur bloque le stockage de session.
    }
    void enregistrerVueDonnee(slug)
      .then(({ nb_vues }) => setVuesEnregistrees({ slug, nombre: nb_vues }))
      .catch(() => {
        try { window.sessionStorage.removeItem(cle); } catch { /* stockage indisponible */ }
      });
  }, [donnee.slug, apercu]);
  const nombreVues = vuesEnregistrees?.slug === donnee.slug
    ? Math.max(vuesEnregistrees.nombre, donnee.nb_vues ?? 0)
    : donnee.nb_vues ?? 0;

  const titre = texteTraduit(donnee.titre, langue);
  const description = texteTraduit(donnee.description, langue);
  // Phrase de secours pour Google quand la description manque ou est trop courte.
  const complementSeo = t("fiche.seo.complement", { titre, source: donnee.sources?.nom ?? "data-dz" });
  // Chaque version linguistique (?lng=) garde une description dans sa langue : sans traduction, la phrase de secours.
  const descriptionSeo = donnee.description?.[langue]?.trim() || complementSeo;
  const version = donnee.versions;
  // Données non redistribuables : aucun fichier, aucun aperçu, pas de « Pour les développeurs » (l'API ne les sert pas).
  const djazaiFerme = useDjazaiFerme();
  const restreinte = estRestreinte(donnee);
  const fichiers = restreinte ? [] : trierFichiers(version?.fichiers ?? []);
  const explorables = restreinte ? [] : fichiersExplorables(donnee.ressources);
  // Explorateur plein écran ; `?explore=1` le rouvre au retour de la connexion, puis le paramètre est retiré.
  const location = useLocation();
  const naviguer = useNavigate();
  const [explorateurOuvert, setExplorateurOuvert] = useState(false);
  const [explorateurCharge, setExplorateurCharge] = useState(false);
  const ouvrirExplorateur = (ouvert: boolean) => {
    if (ouvert) setExplorateurCharge(true);
    setExplorateurOuvert(ouvert);
  };
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has(PARAMETRE_EXPLORER)) return;
    params.delete(PARAMETRE_EXPLORER);
    if (explorables.length > 0) {
      setExplorateurCharge(true);
      setExplorateurOuvert(true);
    }
    const recherche = params.toString();
    naviguer({ pathname: location.pathname, search: recherche ? `?${recherche}` : "", hash: location.hash }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'arrivée sur la fiche
  }, [location.search]);
  const estCalendrierICS = fichiers.some((fichier) => {
    const format = fichier.format.toLowerCase();
    const mime = fichier.type_mime?.toLowerCase() ?? "";
    return format === "ics" || mime.includes("calendar") || mime.includes("ical");
  });
  // Tous les fichiers spatiaux : la carte propose de choisir lequel afficher, ou de les superposer.
  const fichiersGeojson = fichiers.filter((fichier) => fichier.format.toLowerCase() === "geojson");
  // Les GeoJSON de plus de 8 Mo ne passent pas dans le visuel du haut : ils gardent leur carte plus bas (chargée sur demande).
  const globeSepare = fichiersGeojson.length > 0 && !choisirFichierCarte(fichiers);
  const colonnes = Array.isArray(version?.colonnes) ? version.colonnes : [];
  // Un calendrier, ou une donnée faite seulement de modèles 3D : pas d'onglets « Aperçu » et « Colonnes » vides.
  const sansTableau = estCalendrierICS || colonnes.length === 0;
  const formatDate = (style: "medium" | "long") =>
    version?.publie_le
      ? new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: style }).format(new Date(version.publie_le))
      : null;

  return (
    <>
      <CustomMetaTags
        title={`${titre} - data-dz`}
        description={descriptionMeta(descriptionSeo)}
        path={apercu ? null : routes.donnee(donnee.slug)}
        indexable={!apercu}
        image={urlApercu(donnee.slug, langue, donnee.mis_a_jour_le)}
        donneesStructurees={[jsonLdDataset(donnee, {
          titre,
          description: descriptionSeo,
          complement: complementSeo,
          url: `${URL_SITE_PUBLIC}${routes.donnee(donnee.slug)}`,
          image: urlIllustration(donnee),
          langue,
        }), jsonLdFilAriane([{ nom: t("catalogue.titre"), chemin: routes.accueil }, ...(donnee.categories ? [{ nom: texteTraduit(donnee.categories.nom, langue), chemin: routes.thematique(donnee.categories.slug) }] : []), { nom: titre, chemin: routes.donnee(donnee.slug) }])]}
      />

      <EnTeteFiche donnee={donnee} nombreEvenementsCalendrier={nombreEvenementsCalendrier} nombreVues={nombreVues} />
      <NavigationFiche
        donnee={donnee}
        telechargeable={!restreinte && estTelechargeable(donnee.ressources)}
        sections={sectionsFiche({
          visuel: actionVisuelle(donnee),
          restreinte,
          sansTableau,
          documentation: Boolean(donnee.readme),
          nbFichiers: fichiers.length,
        })}
      />

      <div className="container mx-auto px-4 pb-12">
        {/* Ancre des boutons « Voir la carte » / « Voir le graphique » de l'en-tête */}
        {!restreinte && (
          <div id="visuel" className="mt-6 relative scroll-mt-32">
            <VisuelDonnee recherche={genreRecherche((donnee.versions?.colonnes ?? []).map(({ nom }) => nom))} estimee={["openstreetmap", "osm"].includes(donnee.sources?.slug ?? "")} slug={donnee.slug} categorie={donnee.categorie_slug} titre={titre} source={donnee.sources?.nom ?? null} sourceUrl={donnee.sources?.url ?? donnee.url_source} fichiers={fichiers} onNombreEvenementsChange={publierNombreEvenements} />
          </div>
        )}


        {/* Attribution visible dès le haut de la fiche sur mobile, dans la colonne latérale sur grand écran. */}
        <div className="lg:hidden mt-6">
          <BlocAttribution donnee={donnee} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          <div className="lg:col-span-2 space-y-6 min-w-0">
            {!restreinte && !djazaiFerme && (
              <EteintEnApercu className="max-md:hidden">
                <QuestionsDonnee key={donnee.slug} donnee={donnee} />
              </EteintEnApercu>
            )}

            {globeSepare && (
              <Section id="titre-carte" titre={t("fiche.globe")} icone={Globe2}>
                <Suspense fallback={<ChargementCarte />}>
                  <GlobeDonnees fichiers={fichiersGeojson} />
                </Suspense>
              </Section>
            )}


            {!sansTableau && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                id="preview"
                className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-gray-800 p-5 md:p-6 shadow-sm"
              >
              <Tabs defaultValue={restreinte ? "colonnes" : "apercu"}>
                <TabsList className="mb-4 flex h-auto w-full max-w-full justify-start gap-1 overflow-x-auto bg-muted/70 p-1 sm:w-auto [&>*]:shrink-0">
                  {!restreinte && <TabsTrigger value="apercu">{t("fiche.ongletApercu")}</TabsTrigger>}
                  <TabsTrigger value="colonnes" className="gap-1.5">
                    {t("fiche.colonnes")}
                    <span className="rounded-full bg-emerald-100 px-1.5 text-xs text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                      {colonnes.length}
                    </span>
                  </TabsTrigger>
                  {donnee.readme && <TabsTrigger value="documentation">{t("fiche.readme")}</TabsTrigger>}
                </TabsList>
                {!restreinte && (
                  <TabsContent value="apercu">
                    <p className="mb-3 text-sm text-muted-foreground">{t("fiche.apercu")}</p>
                    <ApercuDonnees apercu={version?.apercu} colonnes={colonnes} />
                    {explorables.length > 0 && (
                      <Button variant="outline" className="mt-4 w-full gap-2 sm:w-auto" onClick={() => ouvrirExplorateur(true)}>
                        <Maximize2 className="h-4 w-4" aria-hidden />
                        {version?.nb_lignes
                          ? t("explorateur.ouvrirNombre", { count: version.nb_lignes, nombre: version.nb_lignes.toLocaleString(localeNombres(langue)) })
                          : t("explorateur.ouvrir")}
                      </Button>
                    )}
                    {explorateurCharge && (
                      <Suspense fallback={null}>
                        <ExplorateurDonnees
                          slug={donnee.slug}
                          titre={titre}
                          fichiers={explorables}
                          ressources={donnee.ressources ?? []}
                          ouvert={explorateurOuvert}
                          onOuvertChange={ouvrirExplorateur}
                        />
                      </Suspense>
                    )}
                  </TabsContent>
                )}
                <TabsContent value="colonnes">
                  <TableauColonnes colonnes={colonnes} />
                </TabsContent>
                {/* Toujours dans la page, masquée hors de son onglet : les moteurs de recherche lisent la documentation. */}
                {donnee.readme && (
                  <TabsContent value="documentation" forceMount className="data-[state=inactive]:hidden">
                    <div className="prose dark:prose-invert max-w-none" dir="auto">
                      <CustomMarkdown content={donnee.readme} />
                    </div>
                  </TabsContent>
                )}
              </Tabs>
              </motion.section>
            )}
            {sansTableau && donnee.readme && (
              // Repliée : sans tableau pour la ranger dans un onglet, elle prendrait tout l'écran avant les fichiers.
              <details id="documentation" className="group scroll-mt-32 rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-800">
                <summary className="flex cursor-pointer list-none items-center gap-2 p-5 text-lg font-semibold md:p-6 [&::-webkit-details-marker]:hidden">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <Info className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="flex-1">{t("fiche.readme")}</span>
                  <ChevronDown className="h-5 w-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="prose max-w-none border-t border-gray-100 p-5 dark:prose-invert dark:border-white/10 md:p-6" dir="auto">
                  <CustomMarkdown content={donnee.readme} />
                </div>
              </details>
            )}

            {!restreinte && fichiers.length > 0 && (
              <Section id="titre-fichiers" ancre="files" titre={t("fiche.fichiers")} icone={FileArchive}>
                <ListeFichiers fichiers={fichiers} ressources={donnee.ressources} slug={donnee.slug} />
              </Section>
            )}
            {!restreinte && !djazaiFerme && (
              <EteintEnApercu className="md:hidden">
                <LigneQuestionsDonnee key={`ligne-${donnee.slug}`} donnee={donnee} />
              </EteintEnApercu>
            )}
            <DonneesReliees key={`reliees-${donnee.slug}`} slug={donnee.slug} />
            {!restreinte && <PourDeveloppeurs donnee={donnee} />}
            <EteintEnApercu className="space-y-6">
              <ReutilisationsDonnee datasetId={donnee.id} slug={donnee.slug} />
              <DonneesUtiles datasetId={donnee.id} />
              <SectionCommentaires datasetId={donnee.id} slug={donnee.slug} />
            </EteintEnApercu>
          </div>

          <aside className="space-y-6 min-w-0">
            <BlocLicence donnee={donnee} />

            <div className="hidden lg:block">
              <BlocAttribution donnee={donnee} />
            </div>

            <Section id="titre-informations" titre={t("fiche.informations")} icone={Info}>
              <dl className="text-sm">
                {donnee.sources && (
                  <Information libelle={t("fiche.source")}>
                    {donnee.sources.url ? (
                      <a href={donnee.sources.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400">
                        <Building2 className="h-3.5 w-3.5" aria-hidden />
                        {donnee.sources.nom}
                      </a>
                    ) : (
                      donnee.sources.nom
                    )}
                  </Information>
                )}
                {donnee.categories && (
                  <Information libelle={t("fiche.categorie")}>
                    <BadgeCategorie nom={donnee.categories.nom} icone={donnee.categories.icone} />
                  </Information>
                )}
                {version && (
                  <Information libelle={t("fiche.version")}>
                    <span dir="ltr" className="font-mono">
                      v{version.numero}
                    </span>
                  </Information>
                )}
                {formatDate("long") && <Information libelle={t("fiche.publieLe")}>{formatDate("long")}</Information>}
                {donnee.mots_cles && donnee.mots_cles.length > 0 && (
                  <Information libelle={t("fiche.motsCles")}>
                    <span className="flex flex-wrap justify-end gap-1">
                      {donnee.mots_cles.slice(0, 5).map((motCle) => (
                        <span key={motCle} className="rounded-md bg-gray-900/5 px-2 py-0.5 text-xs font-normal dark:bg-white/10">
                          {motCle}
                        </span>
                      ))}
                    </span>
                  </Information>
                )}
                {donnee.url_source && (
                  <Information libelle={t("fiche.pageSource")}>
                    <a href={donnee.url_source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400">
                      {t("fiche.voirSource")}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </Information>
                )}
              </dl>
            </Section>

            {donnee.infos_source && aDesInfosSource(donnee.infos_source) && (
              <Section id="titre-couverture" titre={t("fiche.couverture")} icone={MapPinned}>
                <InfosSource infos={donnee.infos_source} />
              </Section>
            )}
          </aside>
        </div>
        {!restreinte && <DonneesSimilaires donnee={donnee} />}
      </div>
    </>
  );
};

export const SqueletteFiche = () => {
  const { t } = useTranslation();
  return (
    <div className="container mx-auto px-4 pt-24 space-y-4" aria-busy="true">
      <span className="sr-only" role="status">
        {t("fiche.chargement")}
      </span>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-6 w-28 rounded-full" />
      <Skeleton className="h-12 w-2/3" />
      <Skeleton className="h-5 w-full max-w-2xl" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
        {Array.from({ length: 4 }, (_, indice) => (
          <Skeleton key={indice} className="h-20 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        <Skeleton className="h-72 lg:col-span-2 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
};

const FicheDonnee = () => {
  const { t } = useTranslation();
  const { slug = "" } = useParams();
  const emplacement = useLocation();

  const requete = useQuery({
    queryKey: ["fiche", slug],
    queryFn: () => chargerFicheDonnee(slug),
    enabled: Boolean(slug),
    retry: nouvelEssai,
  });

  const retour = (
    <Button variant="outline" asChild>
      <Link to="/">
        <ArrowLeft className="rtl:rotate-180" />
        {t("fiche.retour")}
      </Link>
    </Button>
  );

  // Donnée renommée : l'API a suivi la redirection de l'ancien identifiant, l'URL prend le nouveau.
  if (requete.data && requete.data.slug !== slug) {
    return <Navigate to={`${routes.donnee(requete.data.slug)}${emplacement.search}${emplacement.hash}`} replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar donnee={requete.data ?? undefined} />
      <main className="flex-grow">
        {requete.isPending ? (
          <SqueletteFiche />
        ) : requete.isError && !requete.data ? (
          // Avec une donnée, c'est un simple rafraîchissement qui a échoué : la fiche reste.
          <div className="container mx-auto px-4 pt-28 pb-12 space-y-6">
            <EtatErreur message={t("fiche.erreur")} onReessayer={() => requete.refetch()} />
            <div className="text-center">{retour}</div>
          </div>
        ) : !requete.data ? (
          <div className="container mx-auto min-h-[100svh] px-4 pt-28 pb-12 flex flex-col items-center text-center gap-3">
            <CustomMetaTags title={t("introuvable.metaTitre")} description={t("fiche.introuvable")} path={null} indexable={false} />
            <SearchX className="h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="font-mono text-lg" dir="ltr">
              {slug}
            </p>
            <h1 className="text-lg">{t("fiche.introuvable")}</h1>
            {retour}
          </div>
        ) : (
          <ContenuFiche donnee={requete.data} />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default FicheDonnee;

