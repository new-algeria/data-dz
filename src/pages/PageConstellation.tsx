import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react";
import logo from "@/assets/img/data_dz_logo_icon.png";
import { CustomMetaTags } from "@/components/MetaTags";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";
import { CielDonnees } from "@/components/constellation/CielDonnees";
import { chargerCatalogue } from "@/lib/catalogue";
import { COULEURS_FAMILLES, construireConstellation, FAMILLES_SOURCE, nomEtoile, type FamilleSource } from "@/lib/constellation";
import { calculeeAvec, utiliseePar, type LienDonnees } from "@/lib/liens-donnees";
import { rechercherDonnees } from "@/lib/recherche-rapide";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { ResumeDonnee } from "@/lib/types";
import { useLangue } from "@/hooks/use-langue";
import { cn } from "@/lib/utils";

const AUCUNE_MARGE = { gauche: 0, droite: 0, bas: 0 };

const Pastille = ({ famille }: { famille: FamilleSource }) => (
  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COULEURS_FAMILLES[famille], boxShadow: `0 0 10px ${COULEURS_FAMILLES[famille]}` }} aria-hidden />
);

/**
 * La constellation : chaque donnée est une étoile, reliée à celles qui ont servi à la calculer (`LIENS_DONNEES`).
 * Page un peu cachée : ouverte depuis « Données reliées » d'une fiche, absente des menus, du sitemap et des moteurs.
 */
export default function PageConstellation() {
  // À côté du nom, le champ est court sur téléphone : le texte entier serait coupé.
  const ecranEtroit = window.matchMedia("(max-width: 479px)").matches;
  const { t, i18n } = useTranslation();
  const langue = useLangue();
  const navigate = useNavigate();
  const [parametres, setParametres] = useSearchParams();
  const [famille, setFamille] = useState<FamilleSource | null>(null);
  const [terme, setTerme] = useState("");
  const panneau = useRef<HTMLElement>(null);
  const [marges, setMarges] = useState(AUCUNE_MARGE);

  const catalogue = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const donnees = useMemo(() => new Map((catalogue.data ?? []).map((donnee) => [donnee.slug, donnee])), [catalogue.data]);
  const constellation = useMemo(() => construireConstellation(catalogue.data ?? []), [catalogue.data]);
  const noms = useMemo(
    () => constellation.etoiles.map(({ slug }) => nomEtoile(texteTraduit(donnees.get(slug)?.titre ?? {}, langue))),
    [constellation, donnees, langue]
  );

  const slug = parametres.get("dataset");
  const indice = constellation.etoiles.findIndex((etoile) => etoile.slug === slug);
  const selection = indice < 0 ? null : indice;
  const choisie = selection === null ? undefined : donnees.get(constellation.etoiles[selection].slug);

  const choisir = useCallback(
    (nouveau: string | null) => {
      setTerme("");
      setFamille(null);
      setParametres(
        (avant) => {
          const suite = new URLSearchParams(avant);
          if (nouveau) suite.set("dataset", nouveau);
          else suite.delete("dataset");
          return suite;
        },
        { replace: true }
      );
    },
    [setParametres]
  );
  const surSelection = useCallback((i: number | null) => choisir(i === null ? null : constellation.etoiles[i].slug), [choisir, constellation]);

  // Le ciel se centre dans la place laissée par le panneau : à côté sur grand écran, au-dessus sur téléphone.
  useEffect(() => {
    const element = panneau.current;
    if (!element) return;
    const mesurer = () => {
      const cadre = element.getBoundingClientRect();
      if (window.innerWidth < 768) setMarges({ gauche: 0, droite: 0, bas: window.innerHeight - cadre.top });
      else if (cadre.left < window.innerWidth / 2) setMarges({ gauche: cadre.right, droite: 0, bas: 0 });
      else setMarges({ gauche: 0, droite: window.innerWidth - cadre.left, bas: 0 });
    };
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(element);
    window.addEventListener("resize", mesurer);
    return () => {
      observateur.disconnect();
      window.removeEventListener("resize", mesurer);
    };
  }, [catalogue.isSuccess, langue]);

  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") choisir(null);
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [choisir]);

  const suggestions = useMemo(() => rechercherDonnees(catalogue.data ?? [], terme, langue, 5), [catalogue.data, terme, langue]);
  const Retour = i18n.dir() === "rtl" ? ArrowRight : ArrowLeft;
  const quitter = () => (window.history.length > 1 ? navigate(-1) : navigate(routes.accueil));

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#060b1a] text-white" style={{ background: "radial-gradient(120% 90% at 50% 40%, #0f1d3d 0%, #0a1228 45%, #05080f 100%)", colorScheme: "dark" } as CSSProperties}>
      <CustomMetaTags title={`${t("constellation.titre")} - data-dz`} description={t("constellation.metaDescription")} path={routes.constellation} indexable={false} />

      <main className="absolute inset-0">
        {catalogue.isSuccess && (
          <CielDonnees
            constellation={constellation}
            noms={noms}
            selection={selection}
            onSelection={surSelection}
            famille={famille}
            marges={marges}
            description={t("constellation.description", { donnees: constellation.etoiles.length, liens: constellation.calculs.length })}
          />
        )}
        {catalogue.isPending && <ChargementDataDz taille="page" className="absolute inset-0" />}
        {catalogue.isError && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
            <p>{t("constellation.erreur")}</p>
            <button type="button" onClick={() => void catalogue.refetch()} className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900">
              {t("constellation.reessayer")}
            </button>
          </div>
        )}
      </main>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start gap-3 p-3 md:p-5">
        <button
          type="button"
          onClick={quitter}
          aria-label={t("constellation.retour")}
          className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Retour className="h-5 w-5" aria-hidden />
        </button>
        <Link to={routes.accueil} dir="ltr" aria-label="data-dz" className="pointer-events-auto flex h-10 shrink-0 items-center gap-2 text-base font-bold tracking-tight max-[359px]:hidden sm:text-lg">
          <img src={logo} alt="" className="h-8 w-8" />
          <span className="whitespace-nowrap">data<span className="text-emerald-400">-dz</span></span>
        </Link>

        <div className="pointer-events-auto relative ms-auto w-full min-w-0 max-w-[17rem]">
          <Search className="pointer-events-none absolute start-3.5 top-3 z-10 h-4 w-4 text-white/70" aria-hidden />
          <input
            type="search"
            value={terme}
            onChange={(e) => setTerme(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && suggestions[0]) choisir(suggestions[0].slug);
            }}
            placeholder={t(ecranEtroit ? "constellation.chercherCourt" : "constellation.chercher")}
            aria-label={t("constellation.chercher")}
            className="!h-10 !w-full !rounded-full !border !border-white/15 !bg-white/10 !py-0 !pe-4 !ps-10 !text-base !text-white backdrop-blur placeholder:!text-white/60 focus:!border-white/50 focus:!ring-0"
          />
          {terme.trim() !== "" && (
            <ul className="absolute end-0 top-12 w-[min(17rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#0d1730] py-1 shadow-xl">
              {suggestions.map((donnee) => (
                <li key={donnee.slug}>
                  <button type="button" onClick={() => choisir(donnee.slug)} className="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none">
                    <MiniatureDonnee donnee={donnee} className="h-7 w-[46px] border-0" />
                    <span className="line-clamp-2 min-w-0" dir="auto">{texteTraduit(donnee.titre, langue)}</span>
                  </button>
                </li>
              ))}
              {suggestions.length === 0 && <li className="px-4 py-2.5 text-sm text-white/70">{t("constellation.rien")}</li>}
            </ul>
          )}
        </div>
      </header>

      {catalogue.isSuccess && (
        <section
          ref={panneau}
          className={cn(
            "absolute z-10 flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0b1428]/85 shadow-2xl backdrop-blur-md",
            "inset-x-3 bottom-3 max-h-[46svh] md:inset-x-auto md:bottom-6 md:start-6 md:max-h-[calc(100svh-8rem)] md:w-[21.5rem]"
          )}
        >
          {choisie ? (
            <FicheEtoile donnee={choisie} famille={constellation.etoiles[indice].famille} donnees={donnees} onChoisir={choisir} />
          ) : (
            <div className="p-4 md:p-6">
              <h1 className="text-xl font-extrabold tracking-tight md:text-3xl">{t("constellation.titre")}</h1>
              <p className="mt-1.5 text-sm text-white/80 md:mt-3">{t("constellation.intro")}</p>
              <p className="mt-2 text-sm text-white/80 max-md:hidden">{t("constellation.traits")}</p>
              <p className="mt-3 text-sm font-semibold tabular-nums">
                {t("constellation.compteDonnees", { count: constellation.etoiles.length })} · {t("constellation.compteLiens", { count: constellation.calculs.length })}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t("constellation.familles.titre")}>
                {FAMILLES_SOURCE.map((cle) => (
                  <button
                    key={cle}
                    type="button"
                    aria-pressed={famille === cle}
                    onClick={() => setFamille(famille === cle ? null : cle)}
                    className={cn(
                      "flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                      famille === cle ? "border-white/60 bg-white/20" : "border-white/15 hover:bg-white/10"
                    )}
                  >
                    <Pastille famille={cle} />
                    {t(`constellation.familles.${cle}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

const ListeLiens = ({ titre, liens, cote, donnees, onChoisir }: { titre: string; liens: LienDonnees[]; cote: "source" | "cible"; donnees: Map<string, ResumeDonnee>; onChoisir: (slug: string) => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  if (liens.length === 0) return null;
  return (
    <div className="mt-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-white/60 rtl:tracking-normal">{titre}</h2>
      <ul className="-mx-2 mt-1">
        {liens.map((lien) => {
          const autre = donnees.get(lien[cote]);
          if (!autre) return null;
          return (
            <li key={autre.slug}>
              <button type="button" onClick={() => onChoisir(autre.slug)} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-start hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <MiniatureDonnee donnee={autre} className="h-7 w-[46px] border-0" />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm font-medium leading-snug" dir="auto">{texteTraduit(autre.titre, langue)}</span>
                  {cote === "source" && <span className="block text-xs text-white/65">{t(`liens.raisons.${lien.type}`)}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/** Donnée choisie : ce qui a servi à la calculer, ce qu'elle a permis de calculer, et sa fiche. */
const FicheEtoile = ({ donnee, famille, donnees, onChoisir }: { donnee: ResumeDonnee; famille: FamilleSource; donnees: Map<string, ResumeDonnee>; onChoisir: (slug: string | null) => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const publies = (liens: LienDonnees[], cote: "source" | "cible") => liens.filter((lien) => donnees.has(lien[cote]));
  const avec = publies(calculeeAvec(donnee.slug), "source");
  const par = publies(utiliseePar(donnee.slug), "cible");
  return (
    <>
      <div className="flex items-start gap-3 p-4 pb-3 md:p-5 md:pb-3">
        <MiniatureDonnee key={donnee.slug} donnee={donnee} className="h-10 w-[66px] border-0" />
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-3 font-bold leading-snug" dir="auto">{texteTraduit(donnee.titre, langue)}</h1>
          {donnee.sources && (
            <p className="mt-1 flex items-center gap-2 text-xs text-white/75">
              <Pastille famille={famille} />
              <span className="min-w-0 truncate">{donnee.sources.nom}</span>
            </p>
          )}
        </div>
        <button type="button" onClick={() => onChoisir(null)} aria-label={t("constellation.fermer")} className="-me-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-white/10 px-4 pb-3 md:px-5" tabIndex={-1}>
        <ListeLiens titre={t("liens.calculeeAvec")} liens={avec} cote="source" donnees={donnees} onChoisir={onChoisir} />
        <ListeLiens titre={t("liens.utiliseePar", { count: par.length })} liens={par} cote="cible" donnees={donnees} onChoisir={onChoisir} />
        {avec.length + par.length === 0 && <p className="mt-3 text-sm text-white/75">{t("constellation.seule")}</p>}
      </div>
      <div className="p-4 pt-2 md:p-5 md:pt-2">
        <Link to={routes.donnee(donnee.slug)} className="flex h-10 items-center justify-center rounded-full bg-emerald-500 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          {t("constellation.ouvrir")}
        </Link>
      </div>
    </>
  );
};
