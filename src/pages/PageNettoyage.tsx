import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { School } from "lucide-react";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";
import { EtatErreur } from "@/components/EtatErreur";
import type { Couche } from "@/components/fiche/GlobeDonnees";
import { useZoneCarte } from "@/components/fiche/ZoneCarte";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { Navbar } from "@/components/Navbar";
import { EnTeteNettoyage } from "@/components/nettoyage/EnTeteNettoyage";
import { LigneBareme } from "@/components/nettoyage/DonneeUtilisee";
import { LogoTwiza } from "@/components/nettoyage/LogoTwiza";
import { FicheDepot, ListePriorites } from "@/components/nettoyage/PanneauDepots";
import { useLangue } from "@/hooks/use-langue";
import { usePageAffichee } from "@/hooks/use-page-affichee";
import {
  BAREME_NETTOYAGE,
  CATEGORIE_NETTOYAGE,
  chargerCarteNettoyage,
  CLE_CARTE_NETTOYAGE,
  compterPriorites,
  COULEURS_PRIORITE,
  depotsDeCouche,
  depotsEnGeoJSON,
  filtrerDepots,
  PRIORITES,
  SANS_FILTRE,
  type DepotTwiza,
  type PrioriteDepot,
} from "@/lib/carte-twiza";
import { chargerCategories } from "@/lib/catalogue";
import { localeNombres } from "@/lib/fichiers";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const CarteDepots = lazyAvecRechargement(() => import("@/components/nettoyage/CarteDepots"));
const AUCUN: DepotTwiza[] = [];

/** « Près d'une école » : dans la barre sur grand écran, sous le pouce en bas de la carte sur téléphone. */
const FiltreEcole = ({ actif, onChanger, className }: { actif: boolean; onChanger: () => void; className?: string }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onChanger}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors lg:h-10",
        actif ? "border-blue-700 bg-blue-700 text-white" : "bg-background hover:bg-gray-100 dark:hover:bg-white/10",
        className
      )}
    >
      <School className="h-4 w-4" aria-hidden />
      {t("nettoyage.presEcole")}
    </button>
  );
};

/** /cleanup : l'en-tête d'une fiche, puis une carte des dépôts sauvages signalés sur Twiza, rangés par priorité d'après nos données. */
const PageNettoyage = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const affichee = usePageAffichee();
  const { data, isError, refetch } = useQuery({ queryKey: CLE_CARTE_NETTOYAGE, queryFn: chargerCarteNettoyage, staleTime: 30 * 60 * 1000 });
  const categories = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, staleTime: 60 * 60 * 1000 });
  const categorie = categories.data?.find((cat) => cat.slug === CATEGORIE_NETTOYAGE);
  const [filtres, setFiltres] = useState(SANS_FILTRE);
  const [choisi, setChoisi] = useState<DepotTwiza | null>(null);

  const points = data?.points ?? AUCUN;
  // Même recherche de wilaya ou de commune que sur les cartes des fiches (`?zone=31`).
  const toutesCouches = useMemo<Couche[]>(() => [{ id: "depots", nom: "depots", couleur: COULEURS_PRIORITE.haute, donnees: depotsEnGeoJSON(filtrerDepots(points, filtres), points) }], [points, filtres]);
  const { couches, zone, barre } = useZoneCarte({ couches: toutesCouches, unite: t("nettoyage.unite"), estimee: false });
  const dansLaZone = useMemo(() => depotsDeCouche(couches[0].donnees, points), [couches, points]);
  const comptes = useMemo(() => compterPriorites(points, filtres), [points, filtres]);
  const nombre = (n: number) => new Intl.NumberFormat(localeNombres(langue)).format(n);
  const changer = (nouveaux: Partial<typeof filtres>) => {
    setFiltres((avant) => ({ ...avant, ...nouveaux }));
    setChoisi(null);
  };
  /** La dernière priorité affichée ne se décoche pas : la carte serait vide sans raison visible. */
  const basculer = (priorite: PrioriteDepot) => {
    const reste = filtres.priorites.filter((p) => p !== priorite);
    if (reste.length > 0) changer({ priorites: reste.length === filtres.priorites.length ? [...reste, priorite] : reste });
  };
  const changerEcole = () => changer({ presEcole: !filtres.presEcole });
  const cadre = useRef<HTMLDivElement>(null);
  const reduit = useReducedMotion();
  // Une autre zone : la fiche ouverte n'en fait peut-être pas partie.
  const cleZone = zone?.cle;
  useEffect(() => setChoisi(null), [cleZone]);
  const fermer = useCallback(() => setChoisi(null), []);

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags title={t("nettoyage.metaTitre")} description={t("nettoyage.metaDescription")} path={routes.nettoyage} />
      <Navbar />
      <main className="flex-1">
        <EnTeteNettoyage categorie={categorie} />

        <section id="visuel" className="container mx-auto scroll-mt-14 px-4 pt-8" aria-labelledby="titre-carte">
          <h2 id="titre-carte" className="sr-only">
            {t("nettoyage.carteTitre")}
          </h2>
          {/* La hauteur laisse toujours un peu de page autour de la carte, pour pouvoir continuer à défiler. */}
          <div
            ref={cadre}
            className="-mx-4 flex h-[74svh] min-h-[28rem] flex-col overflow-hidden border-y border-gray-200/80 bg-white shadow-sm sm:mx-0 sm:rounded-2xl sm:border lg:h-[min(46rem,calc(100svh-7rem))] lg:min-h-[32rem] dark:border-white/10 dark:bg-gray-900"
          >
            {/* Téléphone : les trois priorités tiennent sur une ligne, rien à faire défiler. */}
            <div className="grid shrink-0 grid-cols-[auto_auto_auto] gap-1.5 border-b p-2 sm:flex sm:gap-2 sm:px-4 sm:py-3">
              {PRIORITES.map((priorite) => {
                const active = filtres.priorites.includes(priorite);
                return (
                  <button
                    key={priorite}
                    type="button"
                    aria-pressed={active}
                    onClick={() => basculer(priorite)}
                    className={cn(
                      "inline-flex h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border bg-background px-2 text-[13px] font-medium transition-colors hover:bg-gray-100 sm:h-10 sm:gap-2 sm:px-3.5 sm:text-sm dark:hover:bg-white/10",
                      !active && "border-dashed text-muted-foreground opacity-60"
                    )}
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: COULEURS_PRIORITE[priorite] }} aria-hidden />
                    <span className="sm:hidden">{t(`nettoyage.prioriteCourte.${priorite}`)}</span>
                    <span className="max-sm:hidden">{t(`nettoyage.priorite.${priorite}`)}</span>
                    {/* Nombres de tout le pays : sans objet quand une zone est choisie (sa pastille donne le sien). */}
                    {!zone && <span className="min-w-[2ch] tabular-nums text-muted-foreground max-[339px]:hidden">{data ? nombre(comptes[priorite]) : ""}</span>}
                  </button>
                );
              })}
              <FiltreEcole actif={filtres.presEcole} onChanger={changerEcole} className="max-lg:hidden" />
            </div>

            <div className="relative flex min-h-0 flex-1">
              <div className="relative min-w-0 flex-1 bg-[#dfe6e2] dark:bg-gray-800">
                {data && affichee ? (
                  <Suspense fallback={<ChargementDataDz taille="bloc" />}>
                    <CarteDepots tous={points} points={couches[0].donnees} choisi={choisi} onChoisir={setChoisi} zone={zone} cadre={cadre} />
                  </Suspense>
                ) : (
                  <div className="flex h-full items-center justify-center p-6">{isError ? <EtatErreur message={t("nettoyage.erreur")} onReessayer={() => void refetch()} /> : <ChargementDataDz taille="bloc" />}</div>
                )}
                {/* Recherche à gauche et logo à droite, même en arabe. Pendant la saisie, la recherche passe devant le logo. */}
                {affichee && <div className={cn("pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-start rtl:justify-end", choisi && "max-lg:hidden")}>{barre}</div>}
                <div className={cn("pointer-events-none absolute right-3 top-3 z-10 flex-col items-center rounded-2xl bg-white px-2.5 pb-1.5 pt-1 shadow-lg sm:flex md:px-3 md:pb-2 md:pt-1.5", zone && !choisi ? "hidden" : "flex")}>
                  <span className="text-[10px] font-medium text-gray-600 md:text-[11px]">{t("nettoyage.partenariat")}</span>
                  <LogoTwiza className="h-8 p-0 md:h-12" />
                </div>
                {data && !choisi && <FiltreEcole actif={filtres.presEcole} onChanger={changerEcole} className="absolute bottom-[5.25rem] left-3 z-10 shadow-lg lg:hidden" />}
              </div>

              {data && (
                // Coins arrondis et défilement sur deux éléments : ensemble, Chrome efface la carte derrière le panneau.
                <aside
                  className={cn(
                    "flex-col bg-white dark:bg-gray-900 lg:static lg:flex lg:h-auto lg:w-[23rem] lg:shrink-0 lg:rounded-none lg:border-s lg:pt-0 lg:shadow-none",
                    choisi ? "absolute inset-x-0 bottom-0 z-30 flex max-h-[58%] rounded-t-3xl pt-2 shadow-2xl" : "hidden"
                  )}
                >
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {choisi ? <FicheDepot key={`${choisi.lon}:${choisi.lat}`} depot={choisi} carte={data} onFermer={fermer} /> : <ListePriorites depots={dansLaZone} onChoisir={setChoisi} />}
                  </div>
                </aside>
              )}
            </div>
          </div>
          {/* Téléphone : la liste sous la carte ; choisir un dépôt y remonte. */}
          {data && (
            <div className="-mx-4 sm:mx-0 lg:hidden">
              <ListePriorites
                depots={dansLaZone}
                parPage={5}
                onChoisir={(depot) => {
                  setChoisi(depot);
                  cadre.current?.scrollIntoView({ block: "center", behavior: reduit ? "auto" : "smooth" });
                }}
              />
            </div>
          )}
        </section>

        <section className="container mx-auto px-4 pb-40 pt-12" aria-labelledby="titre-bareme">
          <h2 id="titre-bareme" className="text-2xl font-bold tracking-tight">
            {t("nettoyage.bareme.titre")}
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">{t("nettoyage.bareme.texte")}</p>
          <ul className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {BAREME_NETTOYAGE.map(({ cle, points: maximum }) => (
              <LigneBareme key={cle} utilisee={cle} points={t("nettoyage.bareme.points", { nombre: maximum })} />
            ))}
            <LigneBareme utilisee="population" points={t("nettoyage.bareme.sansPoints")} />
          </ul>
          <h2 className="mt-10 text-lg font-bold">{t("nettoyage.savoir.titre")}</h2>
          <ul className="mt-2 max-w-3xl list-disc space-y-1.5 ps-5 text-sm text-muted-foreground">
            <li>{t("nettoyage.savoir.classement")}</li>
            <li>{t("nettoyage.savoir.risque")}</li>
            <li>{t("nettoyage.savoir.film")}</li>
            <li>{t("nettoyage.savoir.feux")}</li>
            {data && <li>{t("nettoyage.savoir.date", { date: new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "long", timeZone: "Africa/Algiers" }).format(new Date(data.lu_le)) })}</li>}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">{t("nettoyage.sources")}</p>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default PageNettoyage;
