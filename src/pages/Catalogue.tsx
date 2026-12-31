import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRechercheSansResultat } from "@/hooks/use-recherche-sans-resultat";
import { CarteReponseRecherche } from "@/components/djazai/ReponseRecherche";
import { useReponseRecherche } from "@/hooks/use-reponse-recherche";
import { chargerLicencesApi } from "@/lib/admin-donnees";
import { versDjazai } from "@/lib/djazai";
import { useDjazaiFerme } from "@/hooks/use-djazai";
import { motion } from "framer-motion";
import { ArrowDown, ArrowDownWideNarrow, ArrowRight, ArrowUp, Compass, FileText, LayoutGrid, MapPin, RotateCcw, Rows3, Search, SearchX, SlidersHorizontal, Sparkles, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { EtatErreur } from "@/components/EtatErreur";
// Tuiles de chiffres masquées pour l'instant (remplacées par le bandeau des sources) : à réactiver plus tard.
// import { Statistiques } from "@/components/catalogue/Statistiques";
import { BoutonBalade } from "@/components/accueil/BoutonBalade";
import { LigneCommunaute } from "@/components/accueil/LigneCommunaute";
import { BandeauSources } from "@/components/accueil/BandeauSources";
import { CarteDonnee, CarteDonneeSquelette } from "@/components/catalogue/CarteDonnee";
import { CaseRangee, RangeeCatalogue } from "@/components/catalogue/RangeeCatalogue";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { BandeauRessourcesIA } from "@/components/ressources-ia/BandeauRessourcesIA";
import { GlobeAccueil } from "@/components/accueil/GlobeAccueil";
import { RechercheHero } from "@/components/accueil/RechercheHero";
import { EVENEMENT_RECHERCHE } from "@/components/RechercheNavbar";
import { SectionNouveautes } from "@/components/accueil/SectionNouveautes";
import { CarteNettoyageCatalogue } from "@/components/nettoyage/CarteNettoyageCatalogue";
import { CATEGORIE_NETTOYAGE } from "@/lib/carte-twiza";
import { EncartMaWilaya } from "@/components/wilayas/EncartMaWilaya";
import { IconeCategorie } from "@/components/BadgeCategorie";
import { DrapeauAlgerie } from "@/components/DrapeauAlgerie";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { chargerCatalogue, chargerCategories, chargerStatistiques } from "@/lib/catalogue";
import { chargerWilayas } from "@/lib/referentiels";
import { estTri, TRI_PAR_DEFAUT, TRIS, trierDonnees, type Tri } from "@/lib/communaute";
import { recentsEnPremier } from "@/lib/recents";
import { RESSOURCES_IA, ressourcesCorrespondantes } from "@/lib/ressources-ia";
import { useSeuilNouveautes } from "@/hooks/use-nouveautes";
import { texteTraduit } from "@/lib/traduction";
import { analyserRecherche } from "@/lib/moteur-recherche";
import { identifiantWilaya } from "@/lib/wilayas";
import { routes } from "@/lib/routes";
import { useLangue } from "@/hooks/use-langue";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import { telechargementsRessource } from "@/lib/fiche";
import { useThematiques } from "@/hooks/use-thematiques";
import {
  cartesVues,
  modeCatalogue,
  noterPosition,
  PARAMETRE_VUE,
  plusTelechargees,
  positionNotee,
  progression,
  RANGEES_VISIBLES,
  rangeesParCategorie,
  VUE_GRILLE,
} from "@/lib/navigation-catalogue";

const TOUTES_CATEGORIES = "toutes";
const TOUTES_WILAYAS = "toutes";
const TOUS_FORMATS = "tous";
const TAILLE_PAGE = 12;

const Catalogue = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [parametres, setParametres] = useSearchParams();

  // Recherche et catégorie sont gardées dans l'URL pour pouvoir partager un lien filtré.
  // « category » ; l'ancien paramètre « categorie » reste lu pour les liens déjà partagés.
  const categorie = parametres.get("category") ?? parametres.get("categorie");
  const wilaya = parametres.get("wilaya");
  const format = parametres.get("format")?.toLowerCase() ?? null;
  const triDemande = parametres.get("sort");
  const tri: Tri = estTri(triDemande) ? triDemande : TRI_PAR_DEFAUT;
  const [saisie, setSaisie] = useState(parametres.get("q") ?? "");
  const terme = useValeurDifferee(saisie.trim());
  // Wilaya citée dans la recherche (« pharmacies oran ») : l'API la retire des mots, les fiches s'ouvrent dessus.
  /** « combien d'écoles à Sétif » : réponse calculée sans IA, au-dessus des résultats. */
  const reponseRecherche = useReponseRecherche(terme);
  const djazaiFerme = useDjazaiFerme();
  const wilayaRecherche = useMemo(() => analyserRecherche(terme).wilaya, [terme]);
  // Retour depuis une fiche (bouton « Précédent ») : même nombre de cartes et même défilement qu'au départ.
  const typeNavigation = useNavigationType();
  const [positionRetour] = useState(() => (typeNavigation === "POP" && typeof window !== "undefined" ? positionNotee(window.location.search) : null));
  const [nbVisibles, setNbVisibles] = useState(() => Math.max(TAILLE_PAGE, positionRetour?.nbVisibles ?? 0));
  const vue = parametres.get(PARAMETRE_VUE);
  const [toutesRangees, setToutesRangees] = useState(false);
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  /** Grille affichée : sert à compter les cartes déjà passées (indicateur de position). */
  const grille = useRef<HTMLDivElement>(null);
  const [nbVues, setNbVues] = useState(0);
  const [hautVisible, setHautVisible] = useState(false);
  /** Repère sous la grille : quand il approche de l'écran, la page suivante s'affiche toute seule. */
  const sentinelle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        if (terme) suivants.set("q", terme);
        else suivants.delete("q");
        return suivants;
      },
      { replace: true }
    );
  }, [terme, setParametres]);

  // Nouveaux filtres : on repart des 12 premières cartes. Au premier rendu, on garde celles retrouvées au retour d'une fiche.
  const cleFiltres = JSON.stringify([terme, categorie, wilaya, format, vue]);
  const filtresPrecedents = useRef(cleFiltres);
  useEffect(() => {
    if (filtresPrecedents.current === cleFiltres) return;
    filtresPrecedents.current = cleFiltres;
    setNbVisibles(TAILLE_PAGE);
  }, [cleFiltres]);

  const requeteCategories = useQuery({
    queryKey: ["categories"],
    queryFn: chargerCategories,
    staleTime: 60 * 60 * 1000,
  });
  const requeteWilayas = useQuery({
    queryKey: ["wilayas"],
    queryFn: chargerWilayas,
    staleTime: 24 * 60 * 60 * 1000,
  });

  const requeteCatalogue = useQuery({
    queryKey: ["catalogue", terme, categorie],
    queryFn: () => chargerCatalogue({ terme, categorie }),
    placeholderData: keepPreviousData,
  });

  // Même clé que les tuiles de chiffres : une seule requête pour les deux.
  const { data: statistiques } = useQuery({ queryKey: ["statistiques"], queryFn: chargerStatistiques });
  // Lues par les cartes : demandées en même temps que le catalogue, pas après lui.
  useQuery({ queryKey: ["licences-api"], queryFn: chargerLicencesApi, staleTime: 60 * 60 * 1000 });

  const rechercherDepuisHero = (valeur: string) => {
    setSaisie(valeur);
    document.getElementById("catalog")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  // Recherche de l'en-tête lancée depuis l'accueil : même effet que celle du hero, sans recharger la page.
  useEffect(() => {
    const surRecherche = (evenement: Event) => {
      setSaisie((evenement as CustomEvent<string>).detail);
      document.getElementById("catalog")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    };
    window.addEventListener(EVENEMENT_RECHERCHE, surRecherche);
    return () => window.removeEventListener(EVENEMENT_RECHERCHE, surRecherche);
  }, []);

  // Lien vers « /…#catalog » (thématique, recherche depuis une autre page) : on descend jusqu'au catalogue.
  const emplacement = useLocation();
  useEffect(() => {
    // Au retour d'une fiche, la position notée l'emporte sur l'ancre.
    if (emplacement.hash !== "#catalog" || positionRetour) return;
    const minuteur = window.setTimeout(
      () =>
        document.getElementById("catalog")?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        }),
      50
    );
    return () => window.clearTimeout(minuteur);
  }, [emplacement.key, emplacement.hash, positionRetour]);

  const categoriesParSlug = useMemo(
    () => new Map((requeteCategories.data ?? []).map((cat) => [cat.slug, cat])),
    [requeteCategories.data]
  );

  const choisirCategorie = (valeur: string) => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        suivants.delete("categorie");
        if (valeur === TOUTES_CATEGORIES) suivants.delete("category");
        else suivants.set("category", valeur);
        return suivants;
      },
      { replace: true }
    );
  };

  const choisirFiltre = (cle: "wilaya" | "format", valeur: string, valeurToutes: string) => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        if (valeur === valeurToutes) suivants.delete(cle);
        else suivants.set(cle, valeur);
        return suivants;
      },
      { replace: true }
    );
  };

  const choisirTri = (valeur: string) => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        if (valeur === TRI_PAR_DEFAUT) suivants.delete("sort");
        else suivants.set("sort", valeur);
        return suivants;
      },
      { replace: true }
    );
  };

  const reinitialiser = () => {
    setSaisie("");
    // On garde le tri choisi ; recherche, thème, wilaya et format sont remis à zéro.
    setParametres(tri === TRI_PAR_DEFAUT ? {} : { sort: tri }, { replace: true });
  };

  const defilerAuCatalogue = () => {
    document.getElementById("catalog")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  // Les filtres de couverture et de format s'appliquent aux métadonnées déjà chargées du catalogue.
  const formatsDisponibles = useMemo(
    () =>
      [...new Set((requeteCatalogue.data ?? []).flatMap((donnee) =>
        (donnee.ressources ?? []).flatMap((ressource) =>
          telechargementsRessource(ressource).map((telechargement) => telechargement.format.toLowerCase())
        )
      ))].sort(),
    [requeteCatalogue.data]
  );
  const seuil = useSeuilNouveautes();
  const listeDonnees = useMemo(() => {
    const filtrees = (requeteCatalogue.data ?? []).filter((donnee) => {
      const wilayas = (donnee.wilayas ?? []).map((code) => String(code).padStart(2, "0"));
      const formats = (donnee.ressources ?? []).flatMap((ressource) =>
        telechargementsRessource(ressource).map((telechargement) => telechargement.format.toLowerCase())
      );
      return (!wilaya || wilayas.includes(wilaya)) && (!format || formats.includes(format));
    });
    return recentsEnPremier(trierDonnees(filtrees, tri, langue), seuil);
  }, [requeteCatalogue.data, wilaya, format, tri, langue, seuil]);
  const filtresActifs = Boolean(saisie.trim() || categorie || wilaya || format);
  const nbFiltres = [categorie, wilaya, format].filter(Boolean).length + (tri === TRI_PAR_DEFAUT ? 0 : 1);
  const mode = modeCatalogue({ filtresActifs, triChoisi: tri !== TRI_PAR_DEFAUT, vue });
  const { thematiques } = useThematiques(0);
  const rangees = useMemo(
    () => (mode === "rangees" ? rangeesParCategorie(listeDonnees, requeteCategories.data ?? []) : []),
    [mode, listeDonnees, requeteCategories.data]
  );
  const populaires = useMemo(() => (mode === "rangees" ? plusTelechargees(listeDonnees) : []), [mode, listeDonnees]);

  const voirGrille = () => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        suivants.set(PARAMETRE_VUE, VUE_GRILLE);
        return suivants;
      },
      { replace: true }
    );
    defilerAuCatalogue();
  };
  const voirRangees = () => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        suivants.delete(PARAMETRE_VUE);
        return suivants;
      },
      { replace: true }
    );
    defilerAuCatalogue();
  };
  const voirCategorie = (slug: string) => {
    choisirCategorie(slug);
    defilerAuCatalogue();
  };

  // Position notée juste avant d'ouvrir une fiche depuis une carte du catalogue.
  const noterAvantFiche = (evenement: { target: EventTarget }) => {
    if (!(evenement.target as HTMLElement).closest("[data-carte-catalogue] a")) return;
    noterPosition({ recherche: window.location.search, nbVisibles, defilement: window.scrollY });
  };

  // Retour d'une fiche : une fois le catalogue affiché, on redescend où l'on était (après le ScrollToTop du routeur).
  const positionRestauree = useRef(false);
  useEffect(() => {
    if (!positionRetour || positionRestauree.current || !requeteCatalogue.isSuccess) return;
    positionRestauree.current = true;
    const minuteurs = [0, 120, 400].map((delai) =>
      window.setTimeout(() => window.scrollTo({ top: positionRetour.defilement, behavior: "auto" }), delai)
    );
    return () => minuteurs.forEach((minuteur) => window.clearTimeout(minuteur));
  }, [positionRetour, requeteCatalogue.isSuccess]);

  // Indicateur de position (« 36 / 210 ») et bouton « Haut du catalogue » : recalculés au défilement, une fois par image.
  useEffect(() => {
    let image = 0;
    const mesurer = () => {
      image = 0;
      const catalogue = document.getElementById("catalog");
      setHautVisible(Boolean(catalogue && catalogue.getBoundingClientRect().top < -1.5 * window.innerHeight));
      const cartes = grille.current?.querySelectorAll<HTMLElement>("[data-carte-catalogue]");
      setNbVues(cartes ? cartesVues([...cartes].map((carte) => carte.getBoundingClientRect().top), window.innerHeight) : 0);
    };
    const demander = () => {
      if (!image) image = window.requestAnimationFrame(mesurer);
    };
    mesurer();
    window.addEventListener("scroll", demander, { passive: true });
    window.addEventListener("resize", demander);
    return () => {
      window.removeEventListener("scroll", demander);
      window.removeEventListener("resize", demander);
      if (image) window.cancelAnimationFrame(image);
    };
  }, [mode, nbVisibles, listeDonnees]);
  // Recherche seule (sans autre filtre), réponse reçue et vide : le terme est noté, anonymement, pour /admin/analytics.
  useRechercheSansResultat(
    terme,
    Boolean(terme) && !categorie && !wilaya && !format && requeteCatalogue.isSuccess && !requeteCatalogue.isPlaceholderData && listeDonnees.length === 0 && !reponseRecherche
  );

  // Ressources mondiales pour l'IA : jamais dans la grille (le catalogue reste algérien), seulement un bandeau discret
  // vers /ai-datasets quand une recherche ou une catégorie correspond. Sans objet avec un filtre wilaya ou format.
  const ressourcesIA = useMemo(
    () =>
      wilaya || format || (!terme && !categorie)
        ? []
        : ressourcesCorrespondantes(RESSOURCES_IA, { terme, categorie }, (ressource) => [
            t(`ressourcesIA.ressources.${ressource.id}.description`),
            t(`ressourcesIA.domaines.${ressource.domaine}.nom`),
          ]),
    [terme, categorie, wilaya, format, t]
  );

  // Défilement infini : dès que le bas de la grille approche (600 px avant), on affiche la page suivante.
  // L'observateur est recréé après chaque ajout : si le repère est encore visible, la suite se charge aussi.
  // Le bouton « Afficher plus » reste en secours (clavier, navigateur sans IntersectionObserver).
  const resteAAfficher = nbVisibles < listeDonnees.length;
  useEffect(() => {
    const element = sentinelle.current;
    if (!element || !resteAAfficher || typeof IntersectionObserver === "undefined") return;
    const observateur = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((entree) => entree.isIntersecting)) setNbVisibles((nombre) => nombre + TAILLE_PAGE);
      },
      { rootMargin: "0px 0px 600px 0px" }
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [resteAAfficher, nbVisibles]);

  // Thème, wilaya, format et tri : en ligne à partir de « xl », dans le panneau « Filtres » en dessous.
  const selecteurs = (
    <>
            <Select value={categorie ?? TOUTES_CATEGORIES} onValueChange={choisirCategorie}>
              <SelectTrigger className="min-w-0 w-full bg-white text-start dark:bg-gray-900 xl:w-44" aria-label={t("catalogue.categorie")}>
                <div className="flex min-w-0 items-center gap-2">
                  <IconeCategorie icone={categorie ? categoriesParSlug.get(categorie)?.icone ?? null : null} />
                  <SelectValue className="min-w-0 truncate">
                    {categorie
                      ? texteTraduit(categoriesParSlug.get(categorie)?.nom, langue) || categorie
                      : t("catalogue.categorie")}
                  </SelectValue>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TOUTES_CATEGORIES}>
                  <span className="flex min-w-0 items-center gap-2">
                    <IconeCategorie icone={null} />
                    <span className="truncate">{t("catalogue.toutesCategories")}</span>
                  </span>
                </SelectItem>
                {requeteCategories.data?.map((cat) => (
                  <SelectItem key={cat.slug} value={cat.slug}>
                    <span className="flex min-w-0 items-center gap-2">
                      <IconeCategorie icone={cat.icone} />
                      <span className="truncate">{texteTraduit(cat.nom, langue)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={wilaya ?? TOUTES_WILAYAS} onValueChange={(valeur) => choisirFiltre("wilaya", valeur, TOUTES_WILAYAS)}>
              <SelectTrigger className="min-w-0 w-full bg-white text-start dark:bg-gray-900 xl:w-40" aria-label={t("catalogue.filtrerWilaya")}>
                <div className="flex min-w-0 items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <SelectValue className="min-w-0 truncate">
                    {wilaya
                      ? texteTraduit(requeteWilayas.data?.find((item) => item.code === wilaya)?.nom, langue) || wilaya
                      : t("catalogue.filtrerWilaya")}
                  </SelectValue>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TOUTES_WILAYAS}>{t("catalogue.toutesWilayas")}</SelectItem>
                {requeteWilayas.data?.map((item) => (
                  <SelectItem key={item.code} value={item.code}>
                    {texteTraduit(item.nom, langue) || item.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={format ?? TOUS_FORMATS} onValueChange={(valeur) => choisirFiltre("format", valeur, TOUS_FORMATS)}>
              <SelectTrigger className="min-w-0 w-full bg-white text-start dark:bg-gray-900 xl:w-32" aria-label={t("catalogue.filtrerFormat")}>
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <SelectValue className="min-w-0 truncate">{format ? format.toUpperCase() : t("catalogue.filtrerFormat")}</SelectValue>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TOUS_FORMATS}>{t("catalogue.tousFormats")}</SelectItem>
                {formatsDisponibles.map((valeur) => (
                  <SelectItem key={valeur} value={valeur}>{valeur.toUpperCase()}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={tri} onValueChange={choisirTri}>
              <SelectTrigger className="min-w-0 w-full bg-white dark:bg-gray-900 xl:w-36" aria-label={t("catalogue.tri.libelle")}>
                {/* div et non span : le déclencheur force ses span directs sur une seule ligne (line-clamp). */}
                <div className="flex min-w-0 items-center gap-2 text-start">
                  <ArrowDownWideNarrow className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">
                    <SelectValue>{t(`catalogue.tri.court.${tri}`)}</SelectValue>
                  </span>
                </div>
              </SelectTrigger>
              <SelectContent>
                {TRIS.map((valeur) => (
                  <SelectItem key={valeur} value={valeur}>
                    {t(`catalogue.tri.${valeur}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col dark:bg-[#020817]">
      <CustomMetaTags title={t("accueil.metaTitre")} description={t("accueil.metaDescription")} />
      <Navbar />

      {/* Hero : toute la hauteur de l'écran (svh : barre d'adresse mobile comprise), le catalogue n'apparaît qu'au défilement. */}
      <section className="relative flex min-h-[100svh] flex-col overflow-visible pt-16 bg-gradient-to-b from-emerald-50 via-white to-white dark:from-[#03140f] dark:via-[#020817] dark:to-[#020817]">
        {/* Fond animé : bulles floues aux couleurs du drapeau et grille légère. */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="absolute -top-32 -start-32 h-[28rem] w-[28rem] rounded-full bg-emerald-300/40 dark:bg-emerald-600/20 blur-3xl animate-flotter" />
          <div className="absolute top-40 end-[-10rem] h-[24rem] w-[24rem] rounded-full bg-teal-200/50 dark:bg-teal-500/10 blur-3xl animate-flotter-lent" />
          <div className="absolute bottom-[-8rem] start-1/3 h-72 w-72 rounded-full bg-rose-200/40 dark:bg-rose-600/10 blur-3xl animate-flotter" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(16,185,129,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(16,185,129,0.08)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        </div>

        {/* Écrans peu hauts (portables) : espacements et titre resserrés pour que tout tienne sans défiler. */}
        <div className="relative container mx-auto flex-1 px-4 py-8 md:py-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-8 lg:gap-6 items-center [@media(max-height:820px)]:py-5">
          <div className="text-center lg:text-start">
            <motion.span
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-600/20 bg-white/70 dark:bg-white/5 backdrop-blur px-3 py-1 text-sm font-medium text-emerald-800 dark:text-emerald-300"
            >
              <DrapeauAlgerie className="h-5 w-[1.875rem]" titre={t("drapeau")} />
              {t("accueil.badge")}
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 text-4xl md:text-5xl xl:text-[3.5rem] font-extrabold tracking-tight text-gray-900 dark:text-white leading-[1.1] [@media(min-width:768px)_and_(max-height:820px)]:text-[2.6rem]"
            >
              {/* « Toute l'Algérie 🇩🇿 en chiffres et en cartes » : drapeau en SVG (l'émoji s'affiche « DZ » sous Windows). */}
              {t("accueil.titre")}{" "}
              <DrapeauAlgerie
                className="inline-block h-[0.62em] w-[0.93em] -translate-y-[0.06em] rounded-[0.08em] align-middle shadow-sm"
                titre={t("drapeau")}
              />{" "}
              {/* À partir de 560 px, la fin du titre passe entière sur sa propre ligne : la partie soulignée n'est jamais coupée en deux. */}
              <span className="min-[560px]:block">
                {t("accueil.titreLiaison") && <>{t("accueil.titreLiaison")} </>}
                <span className="bg-gradient-to-r from-emerald-600 via-green-500 to-teal-500 dark:from-emerald-400 dark:via-green-300 dark:to-teal-300 bg-clip-text text-transparent animate-gradient bg-[length:200%_auto] [--bg-size:200%] underline decoration-wavy decoration-emerald-400/60 decoration-2 underline-offset-[0.2em] [text-decoration-skip-ink:none]">
                  {t("accueil.titreSurligne")}
                </span>
              </span>
              {t("accueil.titreFin") && <> {t("accueil.titreFin")}</>}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="mt-4 text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-xl mx-auto lg:mx-0"
            >
              {t("accueil.sousTitre")}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="relative z-20 mt-6 max-w-xl mx-auto lg:mx-0 text-start [@media(max-height:820px)]:mt-5"
            >
              <RechercheHero onRechercher={rechercherDepuisHero} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="mt-5 flex flex-wrap gap-3 justify-center lg:justify-start"
            >
              <Button type="button" size="lg" onClick={defilerAuCatalogue} className="bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg shadow-emerald-700/25 group h-auto min-h-11 max-w-full whitespace-normal py-2.5 max-sm:px-4">
                <Compass />
                {statistiques ? t("accueil.explorerNombre", { count: statistiques.nbDonnees }) : t("accueil.explorer")}
                <ArrowDown className="transition-transform group-hover:translate-y-0.5" />
              </Button>
              <BoutonBalade />
            </motion.div>

            <LigneCommunaute />

            {/* Tuiles de chiffres (jeux de données, catégories, lignes, membres) masquées temporairement.
            <div className="mt-6 max-w-xl mx-auto lg:mx-0 [@media(max-height:820px)]:mt-5">
              <Statistiques />
            </div>
            */}
            <div className="mt-8 max-w-xl mx-auto lg:mx-0 [@media(max-height:820px)]:mt-6">
              <BandeauSources />
            </div>
          </div>

          {/* Le globe ne dépasse jamais la hauteur disponible (écran moins l'en-tête et les marges). */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-[min(22rem,100%)] sm:max-w-[min(28rem,100%)] lg:max-w-[min(560px,100%,calc(100svh-8rem))]"
          >
            <GlobeAccueil />
          </motion.div>
        </div>
      </section>

      <div className="bg-accent dark:bg-inherit">
        <SectionNouveautes />
        <EncartMaWilaya />
      </div>

      <section id="catalog" onClickCapture={noterAvantFiche} className="scroll-mt-16 py-14 px-4 bg-accent dark:bg-inherit flex-1">
        <div className="max-w-7xl mx-auto">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-3xl font-bold mb-8 text-center"
          >
            {t("catalogue.titre")}
          </motion.h2>

          {/* Barre collante sous l'en-tête : recherche et filtres toujours à portée, avec la position dans la grille.
              Sous « xl » : recherche, bouton « Filtres » (panneau par le bas) et pastilles des thématiques. */}
          <div className="sticky top-16 z-30 -mx-4 mb-6 bg-accent/95 px-4 pb-3 pt-3 backdrop-blur supports-[backdrop-filter]:bg-accent/80 dark:bg-[#020817]/90">
            <div className="flex items-center gap-3">
              <div className="relative min-w-0 flex-1 xl:w-80 xl:flex-none">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
                <Input
                  type="search"
                  value={saisie}
                  onChange={(event) => setSaisie(event.target.value)}
                  placeholder={t("navbar.rechercher")}
                  aria-label={t("catalogue.rechercheLabel")}
                  className="ps-9 bg-white dark:bg-gray-900"
                />
              </div>
              <div className="hidden xl:contents">
                {selecteurs}
                {filtresActifs && (
                  <Button type="button" variant="outline" size="icon" onClick={reinitialiser} title={t("catalogue.reinitialiser")} aria-label={t("catalogue.reinitialiser")}>
                    <RotateCcw className="h-4 w-4" aria-hidden />
                  </Button>
                )}
              </div>
              <Sheet open={filtresOuverts} onOpenChange={setFiltresOuverts}>
                <SheetTrigger asChild>
                  <Button type="button" variant="outline" className="relative shrink-0 bg-white dark:bg-gray-900 xl:hidden">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden />
                    <span className="max-[380px]:sr-only">{t("catalogue.navigation.filtres")}</span>
                    {nbFiltres > 0 && (
                      <span className="absolute -top-2 -end-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-xs font-bold text-white">
                        {nbFiltres}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto rounded-t-2xl">
                  <SheetHeader className="text-start">
                    <SheetTitle>{t("catalogue.navigation.filtres")}</SheetTitle>
                    <SheetDescription>{t("catalogue.resultats", { count: listeDonnees.length })}</SheetDescription>
                  </SheetHeader>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">{selecteurs}</div>
                  <div className="mt-6 flex gap-3">
                    {filtresActifs && (
                      <Button type="button" variant="outline" onClick={reinitialiser} className="flex-1">
                        <RotateCcw className="h-4 w-4" aria-hidden />
                        {t("catalogue.reinitialiser")}
                      </Button>
                    )}
                    <Button type="button" onClick={() => setFiltresOuverts(false)} className="flex-1 bg-emerald-700 text-white hover:bg-emerald-800">
                      {t("catalogue.navigation.voirResultats", { count: listeDonnees.length })}
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
              {mode === "grille" && listeDonnees.length > 0 && (
                <span className="shrink-0 whitespace-nowrap text-sm font-medium tabular-nums text-muted-foreground xl:ms-auto" aria-hidden>
                  {t("catalogue.navigation.position", { vus: Math.min(nbVues, listeDonnees.length), total: listeDonnees.length })}
                </span>
              )}
            </div>
            {thematiques.length > 0 && (
              <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] xl:hidden">
                <button
                  type="button"
                  onClick={() => choisirCategorie(TOUTES_CATEGORIES)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${!categorie ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white dark:bg-gray-900"}`}
                  aria-pressed={!categorie}
                >
                  {t("catalogue.toutesCategories")}
                </button>
                {thematiques.map(({ categorie: cat, nb }) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => choisirCategorie(cat.slug)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium ${categorie === cat.slug ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white dark:bg-gray-900"}`}
                    aria-pressed={categorie === cat.slug}
                  >
                    <IconeCategorie icone={cat.icone} />
                    {texteTraduit(cat.nom, langue)}
                    <span className="opacity-70 tabular-nums">{nb}</span>
                  </button>
                ))}
                <Link
                  to={routes.thematiques}
                  className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  {t("catalogue.navigation.toutesThematiques")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                </Link>
              </div>
            )}
            {mode === "grille" && listeDonnees.length > 0 && (
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-emerald-600/10" aria-hidden>
                <div
                  className="h-full bg-emerald-600 transition-[width] duration-200 ease-out"
                  style={{ width: `${progression(nbVues, listeDonnees.length) * 100}%` }}
                />
              </div>
            )}
          </div>

          {requeteCatalogue.isError && !requeteCatalogue.data ? (
            <EtatErreur message={t("catalogue.erreur")} onReessayer={() => requeteCatalogue.refetch()} />
          ) : requeteCatalogue.isPending ? (
            <div className="grid grid-cols-1 min-[560px]:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6" aria-busy="true">
              {Array.from({ length: 6 }, (_, indice) => (
                <CarteDonneeSquelette key={indice} />
              ))}
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-gray-600 dark:text-gray-400" aria-live="polite">
                  {mode === "rangees"
                    ? t("catalogue.navigation.resume", { count: listeDonnees.length, themes: rangees.length })
                    : t("catalogue.resultats", { count: listeDonnees.length })}
                </p>
                {mode === "rangees" ? (
                  <Button type="button" variant="outline" size="sm" onClick={voirGrille} className="bg-white dark:bg-gray-900">
                    <LayoutGrid className="h-4 w-4" aria-hidden />
                    {t("catalogue.navigation.voirGrille")}
                  </Button>
                ) : (
                  !filtresActifs &&
                  vue === VUE_GRILLE && (
                    <Button type="button" variant="outline" size="sm" onClick={voirRangees} className="bg-white dark:bg-gray-900">
                      <Rows3 className="h-4 w-4" aria-hidden />
                      {t("catalogue.navigation.voirRangees")}
                    </Button>
                  )
                )}
              </div>

              {wilayaRecherche && (
                <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                  <span className="min-w-0 flex-1">
                    {t("catalogue.wilayaRecherche", { wilaya: (langue === "ar" && wilayaRecherche.nom.ar) || wilayaRecherche.nom.fr })}
                  </span>
                  <Link
                    to={routes.wilaya(identifiantWilaya(wilayaRecherche))}
                    className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    {t("catalogue.wilayaChiffres", { wilaya: (langue === "ar" && wilayaRecherche.nom.ar) || wilayaRecherche.nom.fr })}
                  </Link>
                </div>
              )}

              {reponseRecherche && <CarteReponseRecherche reponse={reponseRecherche} question={terme} className="mb-4 rounded-lg" />}

              {ressourcesIA.length > 0 && <BandeauRessourcesIA ressources={ressourcesIA} recherche={terme} />}

              {mode === "rangees" && listeDonnees.length > 0 ? (
                // Sans filtre : une rangée par thématique (les plus téléchargées d'abord) au lieu d'une grille sans fin.
                <div ref={grille}>
                  {populaires.length > 0 && (
                    <RangeeCatalogue
                      titre={t("catalogue.navigation.plusTelechargees")}
                      icone={<Star className="h-5 w-5 shrink-0 text-amber-500" aria-hidden />}
                      voirTout={t("catalogue.navigation.voirTout", { count: listeDonnees.length })}
                      onVoirTout={voirGrille}
                    >
                      {populaires.map((donnee) => (
                        <CaseRangee key={donnee.slug}>
                          <div data-carte-catalogue className="h-full">
                            <CarteDonnee donnee={donnee} categorie={donnee.categorie_slug ? categoriesParSlug.get(donnee.categorie_slug) : undefined} />
                          </div>
                        </CaseRangee>
                      ))}
                    </RangeeCatalogue>
                  )}
                  {(toutesRangees ? rangees : rangees.slice(0, RANGEES_VISIBLES)).map((rangee) => {
                    const cat = categoriesParSlug.get(rangee.categorie);
                    return (
                      <RangeeCatalogue
                        key={rangee.categorie}
                        titre={<>{texteTraduit(cat?.nom, langue) || rangee.categorie} <span className="font-normal text-muted-foreground">({rangee.total})</span></>}
                        icone={<IconeCategorie icone={cat?.icone ?? null} />}
                        voirTout={rangee.total > rangee.donnees.length ? t("catalogue.navigation.voirTout", { count: rangee.total }) : undefined}
                        onVoirTout={() => voirCategorie(rangee.categorie)}
                      >
                        {rangee.categorie === CATEGORIE_NETTOYAGE && (
                          <CaseRangee>
                            <CarteNettoyageCatalogue categorie={cat} />
                          </CaseRangee>
                        )}
                        {rangee.donnees.map((donnee) => (
                          <CaseRangee key={donnee.slug}>
                            <div data-carte-catalogue className="h-full">
                              <CarteDonnee donnee={donnee} categorie={cat} />
                            </div>
                          </CaseRangee>
                        ))}
                      </RangeeCatalogue>
                    );
                  })}
                  <div className="flex flex-wrap justify-center gap-3">
                    {!toutesRangees && rangees.length > RANGEES_VISIBLES && (
                      <Button type="button" variant="outline" onClick={() => setToutesRangees(true)} className="bg-white dark:bg-gray-900">
                        {t("catalogue.navigation.autresThemes", { count: rangees.length - RANGEES_VISIBLES })}
                      </Button>
                    )}
                    <Button type="button" onClick={voirGrille} className="bg-emerald-700 text-white hover:bg-emerald-800">
                      <LayoutGrid className="h-4 w-4" aria-hidden />
                      {t("catalogue.navigation.voirToutCatalogue", { count: listeDonnees.length })}
                    </Button>
                  </div>
                </div>
              ) : listeDonnees.length === 0 ? (
                <div className="flex flex-col items-center text-center gap-3 py-16">
                  <SearchX className="h-10 w-10 text-muted-foreground" aria-hidden />
                  <p className="text-lg font-medium">{t("catalogue.aucunResultat")}</p>
                  <p className="text-muted-foreground">{t("catalogue.aucunResultatAide")}</p>
                  {terme.length >= 3 && !djazaiFerme && !reponseRecherche && (
                    <Button asChild className="h-11 gap-2 bg-[#1f6fd6] text-white hover:bg-[#195db5]">
                      <Link {...versDjazai(terme)}>
                        <Sparkles className="h-4 w-4" aria-hidden />
                        {t("navbar.demanderDjazai")}
                      </Link>
                    </Button>
                  )}
                  {filtresActifs && (
                    <Button variant="outline" onClick={reinitialiser}>
                      {t("catalogue.reinitialiser")}
                    </Button>
                  )}
                </div>
              ) : (
                <div
                  ref={grille}
                  className={`grid grid-cols-1 min-[560px]:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 transition-opacity ${
                    requeteCatalogue.isPlaceholderData ? "opacity-60" : ""
                  }`}
                >
                  {listeDonnees.slice(0, nbVisibles).map((donnee, indice) => (
                    <motion.div
                      key={donnee.slug}
                      data-carte-catalogue
                      initial={{ opacity: 0, y: 28 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.45, delay: (indice % 3) * 0.08, ease: "easeOut" }}
                    >
                      <CarteDonnee
                        donnee={donnee}
                        categorie={donnee.categorie_slug ? categoriesParSlug.get(donnee.categorie_slug) : undefined}
                        zone={wilayaRecherche?.code}
                      />
                    </motion.div>
                  ))}
                </div>
              )}

              {mode === "grille" && resteAAfficher && (
                <div ref={sentinelle} className="flex justify-center mt-8">
                  <Button onClick={() => setNbVisibles((nombre) => nombre + TAILLE_PAGE)}>
                    {t("catalogue.afficherPlus")}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Retour en haut du catalogue après un long défilement (côté opposé à la bulle DjazAI). */}
      <Button
        type="button"
        onClick={defilerAuCatalogue}
        className={`fixed bottom-4 start-4 z-40 h-11 rounded-full bg-white px-4 text-gray-900 shadow-lg ring-1 ring-black/10 transition-all hover:bg-gray-50 dark:bg-gray-900 dark:text-white dark:ring-white/15 sm:bottom-6 sm:start-6 ${
          hautVisible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
        aria-hidden={!hautVisible}
        tabIndex={hautVisible ? 0 : -1}
      >
        <ArrowUp className="h-4 w-4" aria-hidden />
        <span className="max-sm:sr-only">{t("catalogue.navigation.haut")}</span>
      </Button>

      <Footer />
    </div>
  );
};

export default Catalogue;
