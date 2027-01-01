import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, FileSearch, Plus, TriangleAlert } from "lucide-react";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import type { DonneeAdmin } from "@/lib/admin-donnees";
import { aVenir, casesDuMois, heureAlger, jourAlger, joursAvant, moisVoisin, publicationsParJour, sansDate } from "@/lib/calendrier-publications";
import { localeNombres } from "@/lib/fichiers";
import { urlIllustration } from "@/lib/illustrations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

/** Données publiées montrées dans une case ; le reste est compté (le premier import a tout publié le même jour). */
const PUBLIEES_PAR_CASE = 2;
const enRetard = (donnee: DonneeAdmin) => Date.parse(donnee.publication_prevue ?? "") < Date.now();

interface Props {
  donnees: DonneeAdmin[];
  /** Ouvre « Publier » sur cette donnée ; `jour` propose cette date. */
  onPlanifier: (donnee: DonneeAdmin, jour?: string) => void;
}

/** Les publications prévues et passées, mois par mois, puis ce qui n'a pas encore de date. */
export const CalendrierPublications = ({ donnees, onPlanifier }: Props) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const aujourdhui = jourAlger(Date.now());
  const [mois, setMois] = useState(aujourdhui.slice(0, 7));
  const jours = useMemo(() => publicationsParJour(donnees), [donnees]);
  const prochaines = useMemo(() => aVenir(donnees), [donnees]);
  const aPlanifier = useMemo(() => sansDate(donnees), [donnees]);
  const format = useMemo(() => {
    const locale = localeNombres(langue);
    const jour = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    return { mois: jour({ month: "long", year: "numeric" }), semaine: jour({ weekday: "short" }), jour: jour({ weekday: "long", day: "numeric", month: "long" }), relatif: new Intl.RelativeTimeFormat(locale, { numeric: "auto" }) };
  }, [langue]);
  const titre = (donnee: DonneeAdmin) => texteTraduit(donnee.titre, langue);
  const date = (jour: string) => new Date(`${jour}T00:00:00Z`);
  const cases = casesDuMois(mois);
  const prochaine = prochaines[0];
  const agenda = cases.filter(({ jour, dansMois }) => dansMois && jours.has(jour));

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-800">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-gray-200 dark:border-white/10 p-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
            <Button variant="ghost" size="icon" onClick={() => setMois(moisVoisin(mois, -1))} aria-label={t("adminDonnees.calendrier.moisPrecedent")}>
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden />
            </Button>
            <h2 className="min-w-40 text-center text-lg font-bold first-letter:uppercase" aria-live="polite">
              {format.mois.format(date(`${mois}-01`))}
            </h2>
            <Button variant="ghost" size="icon" onClick={() => setMois(moisVoisin(mois, 1))} aria-label={t("adminDonnees.calendrier.moisSuivant")}>
              <ChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden />
            </Button>
          </div>
          {!aujourdhui.startsWith(mois) && (
            <Button variant="outline" size="sm" onClick={() => setMois(aujourdhui.slice(0, 7))}>
              {t("adminDonnees.calendrier.aujourdhui")}
            </Button>
          )}
          <p className="min-w-0 flex-1 text-start text-sm text-muted-foreground max-sm:basis-full max-sm:px-1 sm:text-end">
            {prochaine ? (
              <button type="button" onClick={() => setMois(jourAlger(prochaine.publication_prevue!).slice(0, 7))} className="max-w-full rounded text-start underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:text-end">
                {t("adminDonnees.calendrier.prochaine", { quand: format.relatif.format(joursAvant(prochaine.publication_prevue!), "day") })}{" "}
                <span className="font-semibold text-foreground">{titre(prochaine)}</span>
              </button>
            ) : (
              t("adminDonnees.calendrier.rienDePrevu")
            )}
          </p>
        </div>

        <div className="grid grid-cols-7">
          {cases.slice(0, 7).map(({ jour, weekend }) => (
            <div key={jour} className={cn("border-b border-gray-200 dark:border-white/10 py-2 text-center text-xs font-medium text-muted-foreground", weekend && "bg-gray-50 dark:bg-black/15")}>
              {format.semaine.format(date(jour))}
            </div>
          ))}
          {cases.map(({ jour, dansMois, weekend }, index) => {
            const { prevues = [], publiees = [] } = jours.get(jour) ?? {};
            const reste = publiees.length - PUBLIEES_PAR_CASE;
            return (
              <div
                key={jour}
                className={cn(
                  "group/case relative flex min-h-14 min-w-0 flex-col gap-1 border-gray-200 dark:border-white/10 p-1 sm:min-h-28 sm:p-1.5",
                  index % 7 !== 6 && "border-e",
                  index < cases.length - 7 && "border-b",
                  weekend && "bg-gray-50 dark:bg-black/15",
                  !dansMois && "opacity-40"
                )}
              >
                <div className="flex h-6 items-center justify-between max-sm:justify-center">
                  <span className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs tabular-nums", jour === aujourdhui ? "bg-emerald-700 font-bold text-white" : jour < aujourdhui ? "text-muted-foreground" : "font-medium")}>
                    {Number(jour.slice(8))}
                  </span>
                  {jour >= aujourdhui && aPlanifier.length > 0 && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={t("adminDonnees.calendrier.planifierLe", { date: format.jour.format(date(jour)) })}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-emerald-100 hover:text-emerald-800 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 group-hover/case:opacity-100 data-[state=open]:opacity-100 max-sm:hidden dark:hover:bg-emerald-400/15 dark:hover:text-emerald-300"
                      >
                        <Plus className="h-4 w-4" aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="max-h-80 w-72 overflow-y-auto">
                        <DropdownMenuLabel>{t("adminDonnees.calendrier.planifierLe", { date: format.jour.format(date(jour)) })}</DropdownMenuLabel>
                        {aPlanifier.map((donnee) => (
                          <DropdownMenuItem key={donnee.id} onSelect={() => onPlanifier(donnee, jour)} className="gap-2.5">
                            <MiniatureDonnee donnee={donnee} className="h-7 w-11" />
                            <span className="line-clamp-2 text-sm">{titre(donnee)}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                {/* Téléphone : un repère par genre, le détail est dans la liste sous le calendrier. */}
                <div className="flex justify-center gap-1 sm:hidden" aria-hidden>
                  {prevues.length > 0 && <span className="rounded-full bg-sky-600 px-1.5 text-[11px] font-bold leading-4 text-white">{prevues.length}</span>}
                  {publiees.length > 0 && <span className="mt-1 h-2 w-2 rounded-full bg-emerald-500" />}
                </div>

                <ul className="space-y-1 max-sm:hidden">
                  {prevues.map((donnee) => (
                    <li key={donnee.id}>
                      <button
                        type="button"
                        onClick={() => onPlanifier(donnee)}
                        title={titre(donnee)}
                        className={cn(
                          "block w-full overflow-hidden rounded-lg text-start text-xs transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                          enRetard(donnee) ? "bg-amber-100 text-amber-950 dark:bg-amber-400/20 dark:text-amber-100" : "bg-sky-100 text-sky-950 dark:bg-sky-400/20 dark:text-sky-50"
                        )}
                      >
                        {prevues.length === 1 && <img src={urlIllustration(donnee, "petite")} alt="" loading="lazy" className="h-12 w-full bg-white object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />}
                        <span className="block px-1.5 py-1">
                          <span className="flex items-center gap-1 font-bold tabular-nums">
                            {enRetard(donnee) && <TriangleAlert className="h-3 w-3 shrink-0" aria-label={t("adminDonnees.publication.sansFichier")} />}
                            {heureAlger(donnee.publication_prevue!)}
                          </span>
                          <span className="line-clamp-2 leading-snug">{titre(donnee)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {publiees.slice(0, PUBLIEES_PAR_CASE).map((donnee) => (
                    <li key={donnee.id}>
                      <Link to={routes.donnee(donnee.slug)} title={titre(donnee)} className="flex items-start gap-1 rounded px-1 py-0.5 text-xs leading-snug text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                        <span className="line-clamp-2 min-w-0">{titre(donnee)}</span>
                      </Link>
                    </li>
                  ))}
                  {reste > 0 && (
                    <li className="px-1 text-xs text-muted-foreground" title={publiees.slice(PUBLIEES_PAR_CASE).map(titre).join("\n")}>
                      {t("adminDonnees.calendrier.autres", { count: reste })}
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>

        <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-gray-200 dark:border-white/10 px-4 py-3 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600" aria-hidden />
            {t("adminDonnees.calendrier.legendePrevue")}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden />
            {t("adminDonnees.calendrier.legendePubliee")}
          </li>
          <li>{t("adminDonnees.calendrier.heure")}</li>
        </ul>
      </section>

      {agenda.length > 0 && (
        <section className="space-y-4 sm:hidden">
          {agenda.map(({ jour }) => (
            <div key={jour}>
              <h3 className="mb-2 text-start text-sm font-semibold first-letter:uppercase">{format.jour.format(date(jour))}</h3>
              <ul className="space-y-2">
                {jours.get(jour)!.prevues.map((donnee) => (
                  <li key={donnee.id}>
                    <button type="button" onClick={() => onPlanifier(donnee)} className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-start", enRetard(donnee) ? "bg-amber-100 text-amber-950 dark:bg-amber-400/20 dark:text-amber-100" : "bg-sky-100 text-sky-950 dark:bg-sky-400/20 dark:text-sky-50")}>
                      <MiniatureDonnee donnee={donnee} className="h-12 w-20" />
                      <span className="min-w-0">
                        <span className="block text-sm font-bold tabular-nums">{heureAlger(donnee.publication_prevue!)}</span>
                        <span className="line-clamp-2 text-sm leading-snug">{titre(donnee)}</span>
                      </span>
                    </button>
                  </li>
                ))}
                {jours.get(jour)!.publiees.slice(0, 5).map((donnee) => (
                  <li key={donnee.id}>
                    <Link to={routes.donnee(donnee.slug)} className="flex items-start gap-2 px-2 py-1 text-sm text-muted-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                      <span className="min-w-0">{titre(donnee)}</span>
                    </Link>
                  </li>
                ))}
                {jours.get(jour)!.publiees.length > 5 && <li className="px-2 text-sm text-muted-foreground">{t("adminDonnees.calendrier.autres", { count: jours.get(jour)!.publiees.length - 5 })}</li>}
              </ul>
            </div>
          ))}
        </section>
      )}

      {aPlanifier.length > 0 && (
        <section>
          <h2 className="text-start text-lg font-bold">{t("adminDonnees.calendrier.sansDate", { nombre: aPlanifier.length })}</h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {aPlanifier.map((donnee) => (
              <li key={donnee.id} className="flex items-center gap-3 rounded-xl border border-gray-200/80 bg-white p-2 dark:border-white/10 dark:bg-gray-800">
                <MiniatureDonnee donnee={donnee} className="h-12 w-20" />
                <p className="line-clamp-2 min-w-0 flex-1 text-start text-sm font-medium leading-snug">{titre(donnee)}</p>
                <div className="flex shrink-0">
                  <Button asChild size="icon" variant="ghost" title={t("adminDonnees.apercuPrive.ouvrir")}>
                    <Link to={routes.adminDonneeApercu(donnee.slug)} aria-label={t("adminDonnees.apercuPrive.ouvrir")}>
                      <FileSearch className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => onPlanifier(donnee, "")} title={t("adminDonnees.calendrier.planifier")} aria-label={`${t("adminDonnees.calendrier.planifier")} : ${titre(donnee)}`} className="text-sky-700 dark:text-sky-300">
                    <CalendarPlus className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

/** Pendant le chargement : la même grille, vide. */
export const SqueletteCalendrier = () => (
  <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-800">
    <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 p-4">
      <Skeleton className="bg-gray-200/70 dark:bg-white/10 h-7 w-44" />
      <Skeleton className="bg-gray-200/70 dark:bg-white/10 h-5 w-64 max-sm:hidden" />
    </div>
    <div className="grid grid-cols-7">
      {Array.from({ length: 35 }, (_, index) => (
        <div key={index} className={cn("min-h-14 border-gray-200 dark:border-white/10 p-1.5 sm:min-h-28", index % 7 !== 6 && "border-e", index < 28 && "border-b")}>
          <Skeleton className="bg-gray-200/70 dark:bg-white/10 h-5 w-5 rounded-full max-sm:mx-auto" />
          {index % 5 === 2 && <Skeleton className="bg-gray-200/70 dark:bg-white/10 mt-2 h-14 w-full rounded-lg max-sm:hidden" />}
        </div>
      ))}
    </div>
  </div>
);
