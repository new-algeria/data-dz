import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useRechercheSansResultat } from "@/hooks/use-recherche-sans-resultat";
import { ArrowRight, ChevronRight, History, MapPin, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AvatarMembre } from "@/components/AvatarMembre";
import { AvatarDjazAI } from "@/components/djazai/ContenuDjazAI";
import { CarteReponseRecherche } from "@/components/djazai/ReponseRecherche";
import { useReponseRecherche } from "@/hooks/use-reponse-recherche";
import { versDjazai } from "@/lib/djazai";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { chargerCatalogue, chargerCategories } from "@/lib/catalogue";
import { LONGUEUR_MIN_RECHERCHE_MEMBRE, nettoyerRechercheMembre, rechercherMembres } from "@/lib/profils";
import { rechercherDonnees, rechercherWilayas, type WilayaRecherche } from "@/lib/recherche-rapide";
import { analyserRecherche } from "@/lib/moteur-recherche";
import { effacerConsultees, lireConsultees } from "@/lib/consultees";
import { chercherCommunes, nomCommune, slugCommune, type Commune } from "@/lib/communes";
import { chargerWilayas } from "@/lib/referentiels";
import { deNom, identifiantWilaya, nomWilaya, WILAYAS_CONNUES } from "@/lib/wilayas";
import { VignetteWilaya } from "@/components/wilayas/VignetteWilaya";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { useLangue } from "@/hooks/use-langue";
import { useCommunes } from "@/hooks/use-communes";
import { useDjazaiFerme } from "@/hooks/use-djazai";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import { cn } from "@/lib/utils";

/** Intitulé d'un groupe de résultats (« Données », « Membres »). */
const TitreGroupe = ({ children }: { children: string }) => (
  <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground" aria-hidden>
    {children}
  </p>
);

/** Évènement écouté par l'accueil : remplit la recherche du catalogue sans recharger la page. */
export const EVENEMENT_RECHERCHE = "data-dz:rechercher";

/**
 * Recherche de l'en-tête : résultats sous le champ pendant la frappe (catalogue déjà chargé, même clé React Query
 * que l'accueil), flèches et Entrée au clavier ; Entrée sans choix → catalogue filtré (`?q=`).
 */
export const RechercheNavbar = ({
  autoFocus = false,
  onTermine,
  className,
  variante = "entete",
  placeholder,
  ariaLabel,
  onRechercher,
}: {
  autoFocus?: boolean;
  onTermine?: () => void;
  className?: string;
  variante?: "entete" | "hero";
  placeholder?: string;
  ariaLabel?: string;
  onRechercher?: (terme: string) => void;
}) => {
  const estHero = variante === "hero";
  const { t } = useTranslation();
  const langue = useLangue();
  const naviguer = useNavigate();
  const { pathname } = useLocation();
  const idListe = useId();
  const [saisie, setSaisie] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const [utilise, setUtilise] = useState(autoFocus);
  const champ = useRef<HTMLInputElement>(null);
  // Dernières fiches ouvertes, relues à chaque focus (une fiche visitée entre-temps apparaît).
  const [consultees, setConsultees] = useState<string[]>([]);

  // Chargé seulement quand le champ sert : l'en-tête ne télécharge pas le catalogue sur toutes les pages.
  const { data: catalogue = [] } = useQuery({
    queryKey: ["catalogue", "", null],
    queryFn: () => chargerCatalogue({ terme: "", categorie: null }),
    enabled: utilise,
    staleTime: 5 * 60 * 1000,
  });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, enabled: utilise, staleTime: 60 * 60 * 1000 });
  const icones = useMemo(() => new Map(categories.map((categorie) => [categorie.slug, categorie.icone])), [categories]);
  // Noms des wilayas : même clé que l'accueil et les propositions (liste légère, lue une fois).
  const { data: listeWilayas = [] } = useQuery({ queryKey: ["wilayas"], queryFn: chargerWilayas, enabled: utilise, staleTime: 24 * 60 * 60 * 1000 });
  const wilayas = useMemo(() => rechercherWilayas(listeWilayas, saisie), [listeWilayas, saisie]);
  // Wilaya citée (« pharmacies oran ») : les fiches proposées s'ouvrent sur sa carte (`?zone=31`).
  const analyse = useMemo(() => analyserRecherche(saisie), [saisie]);
  const resultats = useMemo(() => rechercherDonnees(catalogue, saisie, langue, 6, analyse), [catalogue, saisie, langue, analyse]);
  // Communes (« Tlemcen › Nédroma ») ; une écriture approchée seulement quand rien d'autre ne correspond.
  const listeCommunes = useCommunes(utilise);
  const rienTrouve = wilayas.length === 0 && resultats.length === 0;
  const communes = useMemo(() => chercherCommunes(listeCommunes, saisie, { approche: rienTrouve }), [listeCommunes, saisie, rienTrouve]);
  const nomWilayaRecherche = analyse.wilaya ? (langue === "ar" && analyse.wilaya.nom.ar) || analyse.wilaya.nom.fr : null;
  const terme = saisie.trim();
  // Membres : interrogés dans la base, 300 ms après la dernière frappe et à partir de 2 caractères.
  const termeMembres = useValeurDifferee(nettoyerRechercheMembre(terme));
  const { data: membres = [] } = useQuery({
    queryKey: ["recherche-membres", termeMembres],
    queryFn: () => rechercherMembres(termeMembres),
    enabled: utilise && termeMembres.length >= LONGUEUR_MIN_RECHERCHE_MEMBRE,
    staleTime: 60 * 1000,
  });
  const membresAffiches = termeMembres.length >= LONGUEUR_MIN_RECHERCHE_MEMBRE ? membres : [];
  // Une seule liste pour le clavier : wilayas, communes, données, membres, puis « Voir tous les résultats ».
  const debutCommunes = wilayas.length;
  const debutDonnees = debutCommunes + communes.length;
  const debutMembres = debutDonnees + resultats.length;
  const nbOptions = debutMembres + membresAffiches.length;
  // Champ vide : « Récemment consultées » (données encore au catalogue, 5 au plus).
  const recentes = useMemo(() => {
    if (terme) return [];
    const parSlug = new Map(catalogue.map((donnee) => [donnee.slug, donnee]));
    return consultees.flatMap((slug) => parSlug.get(slug) ?? []).slice(0, 5);
  }, [terme, catalogue, consultees]);
  const montrerRecentes = ouvert && !terme && recentes.length > 0;
  const montrer = ouvert && terme.length > 0;
  // « pharmacies oran » : la réponse (calculée sans IA) s'affiche au-dessus des résultats.
  const reponse = useReponseRecherche(montrer ? terme : "");
  const djazaiFerme = useDjazaiFerme();
  // DjazAI est proposé quand rien ne correspond, ou pour une vraie phrase que la recherche ne sait pas traiter.
  const proposerDjazai = !djazaiFerme && !reponse && catalogue.length > 0 && terme.length >= 3 && (nbOptions === 0 || terme.split(/\s+/).length >= 3);
  // Ni donnée, ni wilaya, ni commune pour ce terme (catalogue chargé) : noté anonymement pour /admin/analytics.
  useRechercheSansResultat(terme, catalogue.length > 0 && rienTrouve && communes.length === 0 && !reponse);

  const fermer = () => {
    setOuvert(false);
    setActif(-1);
    onTermine?.();
  };

  const allerAuCatalogue = () => {
    if (!terme) return;
    if (onRechercher) onRechercher(terme);
    else if (pathname === routes.accueil) window.dispatchEvent(new CustomEvent(EVENEMENT_RECHERCHE, { detail: terme }));
    else naviguer(`/?q=${encodeURIComponent(terme)}#catalog`);
    setSaisie("");
    champ.current?.blur();
    fermer();
  };

  const demanderDjazai = () => {
    const { to, state } = versDjazai(terme);
    naviguer(to, { state });
    setSaisie("");
    champ.current?.blur();
    fermer();
  };

  const ouvrirMembre = (pseudo: string) => {
    naviguer(routes.membre(pseudo));
    setSaisie("");
    champ.current?.blur();
    fermer();
  };

  const ouvrirWilaya = (wilaya: WilayaRecherche) => {
    naviguer(routes.wilaya(identifiantWilaya({ code: wilaya.code, nom: { fr: wilaya.nom.fr ?? wilaya.code, ar: wilaya.nom.ar ?? null } })));
    setSaisie("");
    champ.current?.blur();
    fermer();
  };

  const ouvrirCommune = (commune: Commune) => {
    const wilaya = WILAYAS_CONNUES.find((w) => w.code === commune.code);
    if (!wilaya) return;
    naviguer(routes.wilayaCommune(identifiantWilaya(wilaya), slugCommune(commune)));
    setSaisie("");
    champ.current?.blur();
    fermer();
  };

  const ouvrirDonnee = (slug: string) => {
    naviguer(routes.donnee(slug, analyse.wilaya?.code));
    setSaisie("");
    champ.current?.blur();
    fermer();
  };

  const surTouche = (evenement: KeyboardEvent<HTMLInputElement>) => {
    if (montrerRecentes && (evenement.key === "ArrowDown" || evenement.key === "ArrowUp" || evenement.key === "Enter")) {
      evenement.preventDefault();
      if (evenement.key === "ArrowDown") setActif((indice) => Math.min(indice + 1, recentes.length - 1));
      else if (evenement.key === "ArrowUp") setActif((indice) => Math.max(indice - 1, -1));
      else if (actif >= 0) ouvrirDonnee(recentes[actif].slug);
      return;
    }
    if (evenement.key === "ArrowDown") {
      evenement.preventDefault();
      setOuvert(true);
      setActif((indice) => Math.min(indice + 1, nbOptions + (proposerDjazai ? 1 : 0)));
    } else if (evenement.key === "ArrowUp") {
      evenement.preventDefault();
      setActif((indice) => Math.max(indice - 1, -1));
    } else if (evenement.key === "Enter") {
      evenement.preventDefault();
      if (actif >= 0 && actif < debutCommunes) ouvrirWilaya(wilayas[actif]);
      else if (actif >= debutCommunes && actif < debutDonnees) ouvrirCommune(communes[actif - debutCommunes]);
      else if (actif >= debutDonnees && actif < debutMembres) ouvrirDonnee(resultats[actif - debutDonnees].slug);
      else if (actif >= debutMembres && actif < nbOptions) ouvrirMembre(membresAffiches[actif - debutMembres].pseudo);
      else if (actif === nbOptions + 1 && proposerDjazai) demanderDjazai();
      else allerAuCatalogue();
    } else if (evenement.key === "Escape") {
      fermer();
      champ.current?.blur();
    }
  };

  return (
    <div
      role={estHero ? "search" : undefined}
      aria-label={estHero ? ariaLabel : undefined}
      className={cn("relative w-full", estHero && "rounded-xl", className)}
    >
      <Search className={cn("pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground", estHero ? "start-4" : "start-3.5")} aria-hidden />
      <input
        ref={champ}
        type="search"
        role="combobox"
        aria-expanded={montrer || montrerRecentes}
        aria-controls={idListe}
        aria-autocomplete="list"
        aria-activedescendant={(montrer || montrerRecentes) && actif >= 0 ? `${idListe}-${actif}` : undefined}
        aria-label={ariaLabel ?? t("navbar.rechercher")}
        placeholder={placeholder ?? t("navbar.rechercher")}
        autoFocus={autoFocus}
        value={saisie}
        onChange={(e) => {
          setSaisie(e.target.value);
          setOuvert(true);
          setActif(-1);
        }}
        onFocus={() => {
          setUtilise(true);
          setOuvert(true);
          setConsultees(lireConsultees());
        }}
        onBlur={() => window.setTimeout(() => setOuvert(false), 150)}
        onKeyDown={surTouche}
        // Plugin Flowbite : les « ! » remplacent son style imposé aux input ; 16 px pour éviter le zoom d'iOS.
        className={cn(
          "!w-full !rounded-full !border !border-gray-200 !bg-white/90 !text-base !text-gray-900 shadow-sm !outline-none transition-colors placeholder:text-gray-400 focus:!border-emerald-500 focus:!ring-2 focus:!ring-emerald-500/20 dark:!border-white/10 dark:!bg-gray-900/80 dark:!text-white md:!text-sm",
          estHero ? "!h-11 !pe-12 !ps-12 !py-2" : "!h-10 !pe-4 !ps-10"
        )}
      />
      {estHero && (
        <button
          type="button"
          onClick={allerAuCatalogue}
          aria-label={t("accueil.recherche.bouton")}
          className="absolute end-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg bg-emerald-700 text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
        >
          <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
        </button>
      )}

      {montrerRecentes && (
        <div
          id={idListe}
          role="listbox"
          aria-label={t("navbar.recentes")}
          className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-gray-200 bg-popover py-1 text-popover-foreground shadow-xl dark:border-white/10"
        >
          <div className="flex items-center justify-between gap-2 pe-2">
            <TitreGroupe>{t("navbar.recentes")}</TitreGroupe>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                effacerConsultees();
                setConsultees([]);
                setActif(-1);
              }}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-3 w-3" aria-hidden />
              {t("navbar.effacerRecentes")}
            </button>
          </div>
          <ul>
            {recentes.map((donnee, indice) => (
              <li key={donnee.slug} id={`${idListe}-${indice}`} role="option" aria-selected={actif === indice}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => ouvrirDonnee(donnee.slug)}
                  onMouseEnter={() => setActif(indice)}
                  className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-start", actif === indice && "bg-accent")}
                >
                  <MiniatureDonnee donnee={donnee} icone={donnee.categorie_slug ? icones.get(donnee.categorie_slug) : null} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{texteTraduit(donnee.titre, langue)}</span>
                  <History className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {montrer && (
        <div
          id={idListe}
          role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-2xl border border-gray-200 bg-popover text-popover-foreground shadow-xl dark:border-white/10"
        >
          {/* Le clic garde le champ actif : sinon la liste se fermerait avant d'ouvrir le lien. */}
          {reponse && (
            <div onMouseDown={(e) => e.preventDefault()}>
              <CarteReponseRecherche reponse={reponse} question={terme} onOuvrir={() => { setSaisie(""); fermer(); }} />
            </div>
          )}
          {nbOptions === 0 ? (
            !reponse && <p className="px-4 py-3 text-sm text-muted-foreground">{catalogue.length === 0 ? t("navbar.rechercheChargement") : t("navbar.aucunResultat")}</p>
          ) : (
            <div className="max-h-96 overflow-y-auto py-1">
              {wilayas.length > 0 && (
                <>
                  <TitreGroupe>{t("navbar.groupeWilayas")}</TitreGroupe>
                  <ul>
                    {wilayas.map((wilaya, indice) => (
                      <li key={wilaya.code} id={`${idListe}-${indice}`} role="option" aria-selected={actif === indice}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => ouvrirWilaya(wilaya)}
                          onMouseEnter={() => setActif(indice)}
                          className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-start", actif === indice && "bg-accent")}
                        >
                          <VignetteWilaya code={wilaya.code} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {(langue === "ar" && wilaya.nom.ar) || wilaya.nom.fr} <span className="ms-1 text-xs font-normal tabular-nums text-muted-foreground">{wilaya.code}</span>
                            </span>
                            <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                              {t("navbar.voirWilaya")}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {communes.length > 0 && (
                <>
                  <TitreGroupe>{t("navbar.groupeCommunes")}</TitreGroupe>
                  <ul>
                    {communes.map((commune, position) => {
                      const indice = debutCommunes + position;
                      const wilaya = WILAYAS_CONNUES.find((w) => w.code === commune.code);
                      const nom = wilaya ? nomWilaya(wilaya, langue) : commune.code;
                      return (
                        <li key={`${commune.code}-${commune.nom.fr}`} id={`${idListe}-${indice}`} role="option" aria-selected={actif === indice}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => ouvrirCommune(commune)}
                            onMouseEnter={() => setActif(indice)}
                            className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-start", actif === indice && "bg-accent")}
                          >
                            <VignetteWilaya code={commune.code} />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1 text-sm">
                                <span className="min-w-0 truncate text-muted-foreground">{nom}</span>
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
                                <span className="max-w-[65%] shrink-0 truncate font-medium">{nomCommune(commune, langue)}</span>
                              </span>
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                                <span className="truncate">{t("navbar.communeDe", { nom, deNom: deNom(nom) })}</span>
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              {resultats.length > 0 && (
                <>
                  {(membresAffiches.length > 0 || debutDonnees > 0) && <TitreGroupe>{t("navbar.groupeDonnees")}</TitreGroupe>}
                  <ul>
                    {resultats.map((donnee, position) => (
                      <li key={donnee.slug} id={`${idListe}-${debutDonnees + position}`} role="option" aria-selected={actif === debutDonnees + position}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => ouvrirDonnee(donnee.slug)}
                          onMouseEnter={() => setActif(debutDonnees + position)}
                          className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-start", actif === debutDonnees + position && "bg-accent")}
                        >
                          <MiniatureDonnee donnee={donnee} icone={donnee.categorie_slug ? icones.get(donnee.categorie_slug) : null} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{texteTraduit(donnee.titre, langue)}</span>
                            {nomWilayaRecherche ? (
                              <span className="block truncate text-xs text-emerald-700 dark:text-emerald-400">
                                {t("navbar.surLaCarte", { wilaya: nomWilayaRecherche })}
                              </span>
                            ) : (
                              donnee.sources?.nom && <span className="block truncate text-xs text-muted-foreground">{donnee.sources.nom}</span>
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {membresAffiches.length > 0 && (
                <>
                  <TitreGroupe>{t("navbar.groupeMembres")}</TitreGroupe>
                  <ul>
                    {membresAffiches.map((membre, position) => {
                      const indice = debutMembres + position;
                      return (
                        <li key={membre.pseudo} id={`${idListe}-${indice}`} role="option" aria-selected={actif === indice}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => ouvrirMembre(membre.pseudo)}
                            onMouseEnter={() => setActif(indice)}
                            className={cn("flex w-full items-center gap-3 px-4 py-2 text-start", actif === indice && "bg-accent")}
                          >
                            <AvatarMembre profil={membre} className="h-8 w-8 text-xs" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium" dir="auto">
                                {membre.nom_affiche || membre.pseudo}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                                @{membre.pseudo}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          )}
          <button
            type="button"
            id={`${idListe}-${nbOptions}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={allerAuCatalogue}
            onMouseEnter={() => setActif(nbOptions)}
            className={cn(
              "flex w-full items-center justify-between gap-2 border-t px-4 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-400",
              actif === nbOptions && "bg-accent"
            )}
          >
            <span className="truncate">{t("navbar.voirTousResultats", { terme })}</span>
            <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden />
          </button>
          {proposerDjazai && (
            <button
              type="button"
              id={`${idListe}-${nbOptions + 1}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={demanderDjazai}
              onMouseEnter={() => setActif(nbOptions + 1)}
              className={cn("flex w-full items-center gap-2.5 border-t px-4 py-2.5 text-start text-sm font-medium text-[#1f6fd6] dark:text-[#7db4ff]", actif === nbOptions + 1 && "bg-accent")}
            >
              <AvatarDjazAI className="h-6 w-6" />
              <span className="truncate">{t("navbar.demanderDjazai")}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

