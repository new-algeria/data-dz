import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileJson, Package, Search, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { BadgeCategorie } from "@/components/BadgeCategorie";
import { EtatErreur } from "@/components/EtatErreur";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import { useThematiques } from "@/hooks/use-thematiques";
import { urlApiDonnee } from "@/lib/api";
import { estRestreinte, sourceCarte, sourceCourte } from "@/lib/carte-catalogue";
import { chargerCatalogue } from "@/lib/catalogue";
import { filtrerGalerie, PAS_GALERIE } from "@/lib/galerie-api";
import { urlIllustration } from "@/lib/illustrations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { Categorie, ResumeDonnee } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BoutonCopier } from "./BoutonCopier";

/** Carte d'une donnée vue par l'API : illustration, titre (vers la fiche), adresse à copier et JSON. */
const CarteApi = ({ donnee, categorie }: { donnee: ResumeDonnee; categorie?: Categorie }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const titre = texteTraduit(donnee.titre, langue);
  const url = urlApiDonnee(donnee.slug);
  const source = sourceCarte(donnee);
  return (
    <li className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition-[transform,box-shadow] duration-300 focus-within:ring-2 focus-within:ring-violet-500 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-violet-900/10 motion-reduce:transform-none dark:border-white/10 dark:bg-gray-800">
      <div className="relative aspect-[5/2.4] overflow-hidden bg-violet-50 dark:bg-gray-900">
        <img
          src={urlIllustration(donnee, "petite")}
          alt=""
          aria-hidden
          loading="lazy"
          decoding="async"
          onError={(evenement) => (evenement.currentTarget.style.display = "none")}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
        />
        {categorie && <BadgeCategorie nom={categorie.nom} icone={categorie.icone} className="absolute start-3 top-3 shadow-sm dark:bg-gray-900/85" />}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="line-clamp-2 font-semibold leading-snug text-gray-900 dark:text-white">
            {/* Le lien couvre toute la carte ; les boutons passent au-dessus. */}
            <Link to={routes.donnee(donnee.slug)} className="after:absolute after:inset-0 focus-visible:outline-none">{titre}</Link>
          </h3>
          {source?.nom && <p className="mt-0.5 truncate text-xs text-muted-foreground">{sourceCourte(source.nom)}</p>}
        </div>
        {estRestreinte(donnee) ? (
          // Non redistribuable : ni URL d'API ni JSON, seulement le paquet de la source.
          <div className="relative z-10 mt-auto flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {donnee.lien_paquet && (
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <a href={donnee.lien_paquet} target="_blank" rel="noopener noreferrer">
                  <Package className="h-4 w-4" aria-hidden />
                  {t("fiche.restreinte.bouton")}
                </a>
              </Button>
            )}
            <span>{t("pageApi.nonRedistribuable")}</span>
          </div>
        ) : (
          <div className="mt-auto space-y-2">
            {/* Seulement la fin de l'adresse, celle qui change : le bouton copie l'adresse entière. */}
            <code className="block truncate rounded-lg bg-violet-50 px-2.5 py-1.5 text-left font-mono text-xs text-violet-900 dark:bg-violet-500/10 dark:text-violet-200" dir="ltr" title={url}>/{donnee.slug}</code>
            <div className="relative z-10 grid grid-cols-2 gap-2">
              <BoutonCopier texte={url} libelle={t("pageApi.galerie.copierDe", { titre })} className="bg-violet-700 px-2 text-white hover:bg-violet-800 hover:text-white dark:bg-violet-600 dark:text-white dark:hover:bg-violet-500">
                {t("pageApi.galerie.copier")}
              </BoutonCopier>
              <Button asChild size="sm" variant="outline" className="gap-1.5 border-violet-500/30 px-2 text-violet-800 hover:bg-violet-50 dark:bg-transparent dark:text-violet-200 dark:hover:bg-violet-500/10">
                <a href={`${url}/data?limit=100`} target="_blank" rel="noopener noreferrer">
                  <FileJson className="h-4 w-4" aria-hidden />
                  {t("pageApi.voirJson")}
                </a>
              </Button>
            </div>
          </div>
        )}
      </div>
    </li>
  );
};

/** Toutes les données en images, les plus téléchargées d'abord : recherche, thèmes, puis 12 de plus à la demande. */
export const GalerieApi = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [saisie, setSaisie] = useState("");
  const [theme, setTheme] = useState<string | null>(null);
  const [visibles, setVisibles] = useState(PAS_GALERIE);
  const requete = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const { thematiques } = useThematiques();
  const categories = useMemo(() => new Map(thematiques.map(({ categorie }) => [categorie.slug, categorie])), [thematiques]);
  const donnees = useMemo(() => filtrerGalerie(requete.data ?? [], { terme: saisie, theme, langue }), [requete.data, saisie, theme, langue]);
  const reste = donnees.length - visibles;

  const pastille = (cle: string | null, nom: string, nb: number) => (
    <button
      key={cle ?? "tous"}
      type="button"
      aria-pressed={theme === cle}
      onClick={() => { setTheme(cle); setVisibles(PAS_GALERIE); }}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
        theme === cle ? "border-violet-700 bg-violet-700 text-white dark:border-violet-500 dark:bg-violet-600" : "border-gray-200 bg-white text-gray-700 hover:border-violet-400 dark:border-white/10 dark:bg-gray-800 dark:text-gray-200"
      )}
    >
      {nom}
      <span className={cn("text-xs tabular-nums", theme === cle ? "text-white/80" : "text-muted-foreground")}>{nb}</span>
    </button>
  );

  return (
    <section id="donnees" aria-labelledby="titre-donnees" className="scroll-mt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="titre-donnees" className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl dark:text-white">{t("pageApi.donnees")}</h2>
          <p className="mt-1 text-muted-foreground" aria-live="polite">
            {requete.data && (saisie.trim() || theme ? t("pageApi.galerie.resultats", { count: donnees.length }) : t("pageApi.nbDonnees", { count: requete.data.length }))}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={saisie} onChange={(evenement) => { setSaisie(evenement.target.value); setVisibles(PAS_GALERIE); }} placeholder={t("pageApi.filtrer")} aria-label={t("pageApi.filtrer")} className="bg-white ps-9 text-base dark:bg-gray-800" />
        </div>
      </div>

      {thematiques.length > 0 && requete.data && (
        <div role="group" aria-label={t("pageApi.galerie.themes")} className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
          {pastille(null, t("pageApi.galerie.tous"), requete.data.length)}
          {thematiques.map(({ categorie, nb }) => pastille(categorie.slug, texteTraduit(categorie.nom, langue), nb))}
        </div>
      )}

      {requete.isPending ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, indice) => <Skeleton key={indice} className="h-80 rounded-2xl" />)}
        </div>
      ) : requete.isError ? (
        <div className="mt-6"><EtatErreur message={t("catalogue.erreur")} onReessayer={() => requete.refetch()} /></div>
      ) : donnees.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center text-muted-foreground">
          <SearchX className="h-8 w-8" aria-hidden />
          {t("pageApi.aucune")}
        </div>
      ) : (
        <>
          <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {donnees.slice(0, visibles).map((donnee) => <CarteApi key={donnee.slug} donnee={donnee} categorie={categories.get(donnee.categorie_slug ?? "")} />)}
          </ul>
          {reste > 0 && (
            <div className="mt-8 text-center">
              <Button type="button" variant="outline" size="lg" onClick={() => setVisibles((nombre) => nombre + PAS_GALERIE)} className="border-violet-500/40 text-violet-900 hover:bg-violet-50 dark:bg-transparent dark:text-violet-100 dark:hover:bg-violet-500/10">
                {t("pageApi.galerie.plus", { count: Math.min(reste, PAS_GALERIE) })}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
