import { useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useInView } from "framer-motion";
import { useTranslation } from "react-i18next";
import { ArrowRight, Sparkles, Waypoints } from "lucide-react";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { chargerCatalogue } from "@/lib/catalogue";
import { calculeeAvec, estReliee, utiliseePar, type LienDonnees } from "@/lib/liens-donnees";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { useLangue } from "@/hooks/use-langue";
import type { ResumeDonnee } from "@/lib/types";

/** Données affichées dans « Sert à calculer » ; les autres se voient dans la constellation. */
const MAX_AFFICHEES = 6;

const Rangee = ({ donnee, raison }: { donnee: ResumeDonnee; raison?: string }) => {
  const langue = useLangue();
  return (
    <Link to={routes.donnee(donnee.slug)} className="group flex h-full items-center gap-3 rounded-xl border border-gray-200/80 p-2.5 transition-colors hover:border-emerald-600/40 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-white/10 dark:hover:bg-emerald-900/20">
      <MiniatureDonnee donnee={donnee} />
      <span className="min-w-0">
        <span dir="auto" className="line-clamp-2 text-sm font-medium leading-snug group-hover:text-emerald-700 dark:group-hover:text-emerald-300">{texteTraduit(donnee.titre, langue)}</span>
        {raison && <span className="mt-0.5 block text-xs text-muted-foreground">{raison}</span>}
      </span>
    </Link>
  );
};

/**
 * « Données reliées » : ce qui a servi à calculer cette donnée, et ce qu'elle a permis de calculer (`LIENS_DONNEES`).
 * Rien pour une donnée sans lien. Le catalogue (titres, images) n'est demandé qu'à l'approche du bloc.
 */
export const DonneesReliees = ({ slug }: { slug: string }) => {
  const { t } = useTranslation();
  const bloc = useRef<HTMLElement>(null);
  const proche = useInView(bloc, { once: true, margin: "600px 0px" });
  const reliee = estReliee(slug);
  const { data, isError } = useQuery({
    queryKey: ["catalogue", "", null],
    queryFn: () => chargerCatalogue({ terme: "", categorie: null }),
    enabled: reliee && proche,
  });
  if (!reliee || isError) return null;

  const donnees = new Map((data ?? []).map((donnee) => [donnee.slug, donnee]));
  const lire = (liens: LienDonnees[], cote: "source" | "cible") =>
    liens.flatMap((lien) => {
      const donnee = donnees.get(lien[cote]);
      return donnee ? [{ donnee, type: lien.type }] : [];
    });
  const avec = lire(calculeeAvec(slug), "source");
  const par = lire(utiliseePar(slug), "cible").sort((a, b) => (b.donnee.nb_telechargements ?? 0) - (a.donnee.nb_telechargements ?? 0));
  if (data && avec.length + par.length === 0) return null;

  const constellation = `${routes.constellation}?dataset=${encodeURIComponent(slug)}`;
  return (
    <section ref={bloc} aria-labelledby="titre-reliees" className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800 md:p-6">
      <h2 id="titre-reliees" className="flex items-center gap-2 text-lg font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
          <Waypoints className="h-4 w-4" aria-hidden />
        </span>
        {t("liens.titre")}
      </h2>
      {!data && <div className="mt-4 h-24 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" aria-hidden />}
      {avec.length > 0 && (
        <>
          <h3 className="mb-2 mt-4 text-sm font-medium text-muted-foreground">{t("liens.calculeeAvec")}</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {avec.map(({ donnee, type }) => (
              <li key={donnee.slug}><Rangee donnee={donnee} raison={t(`liens.raisons.${type}`)} /></li>
            ))}
          </ul>
        </>
      )}
      {par.length > 0 && (
        <>
          <h3 className="mb-2 mt-4 text-sm font-medium text-muted-foreground">{t("liens.utiliseePar", { count: par.length })}</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {par.slice(0, MAX_AFFICHEES).map(({ donnee }) => (
              <li key={donnee.slug}><Rangee donnee={donnee} /></li>
            ))}
          </ul>
        </>
      )}
      {data && (
        <Link to={constellation} className="group mt-4 inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-emerald-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-400">
          <Sparkles className="h-4 w-4" aria-hidden />
          {par.length > MAX_AFFICHEES ? t("liens.voirToutes", { count: par.length }) : t("liens.voirConstellation")}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
        </Link>
      )}
    </section>
  );
};
