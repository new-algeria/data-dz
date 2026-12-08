import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AppWindow, ArrowRight, BarChart3, BookOpen, FileText, Lightbulb, Map as IconeCarte, NotebookPen, Sparkles, type LucideIcon } from "lucide-react";
import { useLangue } from "@/hooks/use-langue";
import { ideesDisponibles } from "@/lib/idees-projets";
import type { TypeReutilisation } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { ResumeDonnee } from "@/lib/types";

const ICONES: Record<TypeReutilisation, LucideIcon> = {
  analyse: BarChart3,
  visualisation: Sparkles,
  carte: IconeCarte,
  application: AppWindow,
  notebook: NotebookPen,
  article: FileText,
  autre: BookOpen,
};

interface IdeesProjetsProps {
  /** Catalogue indexé par identifiant (useCatalogueParId) : seules les idées dont les données sont publiées s'affichent. */
  catalogue: Map<string, ResumeDonnee>;
}

/**
 * « Besoin d'une idée ? » : sujets de projets appuyés sur des données publiées, chacun avec ses données (liens vers les
 * fiches) et « Je me lance » qui ouvre le formulaire avec la donnée principale cochée. Rien tant que le catalogue manque.
 */
export const IdeesProjets = ({ catalogue }: IdeesProjetsProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const parSlug = useMemo(() => new Map([...catalogue.values()].map((d) => [d.slug, d])), [catalogue]);
  const idees = useMemo(() => ideesDisponibles(new Set(parSlug.keys())), [parSlug]);
  if (idees.length === 0) return null;

  return (
    <section className="px-4 pb-16" aria-labelledby="reutilisations-idees">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300">
            <Lightbulb className="h-6 w-6" aria-hidden />
          </span>
          <h2 id="reutilisations-idees" className="text-2xl font-bold tracking-tight">
            {t("reutilisations.idees.titre")}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-muted-foreground">{t("reutilisations.idees.texte")}</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {idees.map((idee) => {
            const Icone = ICONES[idee.type];
            return (
              <li
                key={idee.id}
                className="flex min-w-0 flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                    <Icone className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground rtl:tracking-normal">
                    {t(`reutilisations.types.${idee.type}`)}
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold leading-snug">{t(`reutilisations.idees.liste.${idee.id}.titre`)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`reutilisations.idees.liste.${idee.id}.texte`)}</p>
                </div>
                <div className="flex flex-wrap gap-1.5" aria-label={t("reutilisations.donneesUtilisees")}>
                  {idee.slugs.map((slug) => {
                    const donnee = parSlug.get(slug);
                    if (!donnee) return null;
                    return (
                      <Link
                        key={slug}
                        to={routes.donnee(slug)}
                        className="max-w-full truncate rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/15"
                      >
                        {texteTraduit(donnee.titre, langue)}
                      </Link>
                    );
                  })}
                </div>
                <Link
                  to={routes.proposerReutilisationAvec(idee.slugs[0])}
                  className="mt-auto inline-flex w-fit items-center gap-1.5 pt-1 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  {t("reutilisations.idees.lance")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};
