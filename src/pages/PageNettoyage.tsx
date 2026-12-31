import { Suspense, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { School } from "lucide-react";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";
import { EtatErreur } from "@/components/EtatErreur";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { Navbar } from "@/components/Navbar";
import { EnTeteNettoyage } from "@/components/nettoyage/EnTeteNettoyage";
import { LogoTwiza } from "@/components/nettoyage/LogoTwiza";
import { FicheDepot, ListePriorites } from "@/components/nettoyage/PanneauDepots";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLangue } from "@/hooks/use-langue";
import { usePageAffichee } from "@/hooks/use-page-affichee";
import {
  BAREME_NETTOYAGE,
  CATEGORIE_NETTOYAGE,
  chargerCarteNettoyage,
  CLE_CARTE_NETTOYAGE,
  compterPriorites,
  COULEURS_PRIORITE,
  filtrerDepots,
  nomLieu,
  PRIORITES,
  SANS_FILTRE,
  wilayasDesDepots,
  type DepotTwiza,
  type PrioriteDepot,
} from "@/lib/carte-twiza";
import { chargerCategories } from "@/lib/catalogue";
import { localeNombres } from "@/lib/fichiers";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const CarteDepots = lazyAvecRechargement(() => import("@/components/nettoyage/CarteDepots"));
const TOUTES = "toutes";
const AUCUN: DepotTwiza[] = [];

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
  const visibles = useMemo(() => filtrerDepots(points, filtres), [points, filtres]);
  const comptes = useMemo(() => compterPriorites(points, filtres), [points, filtres]);
  const wilayas = useMemo(() => wilayasDesDepots(points), [points]);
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
          <div className="flex h-[min(46rem,calc(100svh-7rem))] min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900">
          <div className="border-b px-4 py-3">
            <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <Select value={filtres.wilaya ?? TOUTES} onValueChange={(valeur) => changer({ wilaya: valeur === TOUTES ? null : valeur })}>
                <SelectTrigger className="h-10 w-44 shrink-0 rounded-full" aria-label={t("nettoyage.wilaya")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TOUTES}>{t("nettoyage.toutesWilayas")}</SelectItem>
                  {wilayas.map((wilaya) => (
                    <SelectItem key={wilaya.code} value={wilaya.code}>
                      {wilaya.code} · {nomLieu(wilaya, langue)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                aria-pressed={filtres.presEcole}
                onClick={() => changer({ presEcole: !filtres.presEcole })}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                  filtres.presEcole ? "border-blue-700 bg-blue-700 text-white" : "bg-background hover:bg-gray-100 dark:hover:bg-white/10"
                )}
              >
                <School className="h-4 w-4" aria-hidden />
                {t("nettoyage.presEcole")}
              </button>
              {PRIORITES.map((priorite) => {
                const active = filtres.priorites.includes(priorite);
                return (
                  <button
                    key={priorite}
                    type="button"
                    aria-pressed={active}
                    onClick={() => basculer(priorite)}
                    className={cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-full border bg-background px-3.5 text-sm font-medium transition-colors hover:bg-gray-100 dark:hover:bg-white/10", !active && "text-muted-foreground line-through opacity-60")}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: COULEURS_PRIORITE[priorite] }} aria-hidden />
                    {t(`nettoyage.priorite.${priorite}`)}
                    <span className="min-w-[2ch] tabular-nums text-muted-foreground">{data ? nombre(comptes[priorite]) : ""}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1">
            <div className="relative min-w-0 flex-1 bg-[#dfe6e2] dark:bg-gray-800">
              {data && affichee ? (
                <Suspense fallback={<ChargementDataDz taille="bloc" />}>
                  <CarteDepots tous={points} visibles={visibles} choisi={choisi} onChoisir={setChoisi} cadrage={filtres.wilaya ?? ""} />
                </Suspense>
              ) : (
                <div className="flex h-full items-center justify-center p-6">{isError ? <EtatErreur message={t("nettoyage.erreur")} onReessayer={() => void refetch()} /> : <ChargementDataDz taille="bloc" />}</div>
              )}
              <div className="pointer-events-none absolute right-3 top-3 z-10 flex flex-col items-center rounded-2xl bg-white px-3 pb-2 pt-1.5 shadow-lg">
                <span className="text-[11px] font-medium text-gray-600">{t("nettoyage.partenariat")}</span>
                <LogoTwiza className="h-10 p-0 md:h-12" />
              </div>
            </div>

            {data && (
              <aside
                className={cn(
                  "overflow-y-auto overscroll-contain bg-white dark:bg-gray-900 lg:static lg:block lg:max-h-none lg:w-[23rem] lg:shrink-0 lg:rounded-none lg:border-s lg:shadow-none",
                  choisi ? "absolute inset-x-0 bottom-0 z-20 max-h-[62%] rounded-t-3xl shadow-2xl" : "hidden"
                )}
              >
                {choisi ? <FicheDepot key={`${choisi.lon}:${choisi.lat}`} depot={choisi} carte={data} onFermer={fermer} /> : <ListePriorites depots={visibles} onChoisir={setChoisi} />}
              </aside>
            )}
          </div>
          </div>
        </section>

        <section className="container mx-auto px-4 pb-40 pt-12" aria-labelledby="titre-bareme">
          <h2 id="titre-bareme" className="text-2xl font-bold tracking-tight">
            {t("nettoyage.bareme.titre")}
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">{t("nettoyage.bareme.texte")}</p>
          <dl className="mt-6 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {BAREME_NETTOYAGE.map(({ cle, points: maximum }) => (
              <div key={cle} className="flex items-baseline justify-between gap-4 border-b py-3">
                <dt>{t(`nettoyage.bareme.${cle}`)}</dt>
                <dd className="shrink-0 font-bold tabular-nums">{t("nettoyage.bareme.points", { nombre: maximum })}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-10 text-lg font-bold">{t("nettoyage.savoir.titre")}</h2>
          <ul className="mt-2 max-w-3xl list-disc space-y-1.5 ps-5 text-sm text-muted-foreground">
            <li>{t("nettoyage.savoir.classement")}</li>
            <li>{t("nettoyage.savoir.risque")}</li>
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
