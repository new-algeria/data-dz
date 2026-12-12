import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Award, CalendarDays, Code2, Database, Flag, FolderGit2, Hourglass, Megaphone, Send, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { CarteReutilisation } from "@/components/reutilisations/CarteReutilisation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDefis, usePrixDefis } from "@/hooks/use-defis";
import { useLangue } from "@/hooks/use-langue";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { cleErreur } from "@/lib/erreurs";
import { localeNombres } from "@/lib/fichiers";
import { dateDefi, defiMisEnAvant, etatDefi, joursRestants, lignesRegles, prixTries, type Defi, type EtatDefi } from "@/lib/defis";
import { chargerReutilisationsDefi } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

const ETAPES: LucideIcon[] = [Database, Code2, Send, Trophy];
const RECOMPENSES: [string, LucideIcon][] = [
  ["miseEnAvant", Sparkles],
  ["badge", Award],
  ["reseaux", Megaphone],
];

const COULEURS_ETAT: Record<EtatDefi, string> = {
  a_venir: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300",
  en_cours: "bg-emerald-600 text-white",
  jury: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  termine: "bg-gray-200 text-gray-800 dark:bg-white/10 dark:text-gray-200",
};

const Section = ({ id, titre, icone: Icone, children }: { id?: string; titre: string; icone: LucideIcon; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-24 px-4 pb-14" aria-labelledby={id ? `${id}-titre` : undefined}>
    <div className="mx-auto max-w-6xl">
      <h2 id={id ? `${id}-titre` : undefined} className="mb-5 flex items-center gap-2 text-2xl font-bold tracking-tight">
        <Icone className="h-6 w-6 text-amber-500" aria-hidden />
        {titre}
      </h2>
      {children}
    </div>
  </section>
);

/**
 * /challenges et /challenges/:slug : défis data-dz pour les écoles. Sans identifiant, le défi en cours (sinon le
 * prochain, sinon le dernier). Thème, période, règles, données conseillées, récompenses (mise en avant, badge, post
 * sur les réseaux de New Algeria : rien d'autre n'est promis), lauréats choisis par le jury de l'équipe, projets.
 */
const PageDefi = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { slug } = useParams();
  const defis = useDefis();
  const catalogue = useCatalogueParId();
  const maintenant = Date.now();

  const defi: Defi | null = useMemo(() => {
    const liste = defis.data ?? [];
    return slug ? (liste.find((d) => d.slug === slug) ?? null) : defiMisEnAvant(liste);
  }, [defis.data, slug]);

  const projets = useQuery({
    queryKey: ["reutilisations", "defi", defi?.id],
    queryFn: () => chargerReutilisationsDefi(defi!.id),
    enabled: Boolean(defi),
  });
  const prix = usePrixDefis(defi?.id, Boolean(defi));

  const parSlug = useMemo(() => new Map((catalogue.data ?? []).map((d) => [d.slug, d])), [catalogue.data]);
  const formatNombre = new Intl.NumberFormat(localeNombres(langue));

  const chemin = slug ? routes.defi(slug) : routes.defis;
  const meta = (
    <CustomMetaTags
      title={defi ? `${texteTraduit(defi.titre, langue)} - data-dz` : t("defis.metaTitre")}
      description={defi ? texteTraduit(defi.description, langue).slice(0, 160) || t("defis.metaDescription") : t("defis.metaDescription")}
      path={chemin}
    />
  );
  const cadre = (contenu: React.ReactNode) => (
    <>
      {meta}
      <Navbar />
      <main className="min-h-screen bg-gray-50 pb-24 dark:bg-gray-900 sm:pb-28">{contenu}</main>
      <Footer />
    </>
  );

  if (defis.isPending) {
    return cadre(
      <div className="mx-auto max-w-5xl px-4 pt-28">
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    );
  }
  if (defis.isError) {
    return cadre(
      <div className="mx-auto max-w-3xl px-4 pt-28">
        <MessageAuth type="erreur">{t(cleErreur(defis.error))}</MessageAuth>
      </div>
    );
  }
  if (!defi) {
    return cadre(
      <div className="mx-auto flex max-w-2xl flex-col items-center px-4 pb-20 pt-32 text-center">
        <img src="/mascotte/fennec-diplome.webp" alt="" width={160} height={160} className="h-36 w-auto drop-shadow-md" />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">{t(slug ? "defis.introuvable" : "defis.vide.titre")}</h1>
        <p className="mt-3 text-muted-foreground">{t("defis.vide.texte")}</p>
        <Button asChild size="lg" className="mt-7 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
          <Link to={slug ? routes.defis : routes.reutilisations}>{t(slug ? "defis.voirDefis" : "defis.vide.reutilisations")}</Link>
        </Button>
      </div>
    );
  }

  const listePrix = prixTries(prix.data ?? []);
  const etat = etatDefi(defi, listePrix.length, maintenant);
  const jours = joursRestants(defi, maintenant);
  const regles = lignesRegles(texteTraduit(defi.regles, langue));
  const donneesConseillees = defi.donnees.map((s) => parSlug.get(s)).filter((d) => d !== undefined);
  const parProjet = new Map((projets.data ?? []).map((r) => [r.id, r]));
  const primes = listePrix.filter((p) => parProjet.has(p.reutilisation_id));
  const idsPrimes = new Set(primes.map((p) => p.reutilisation_id));
  const autresProjets = (projets.data ?? []).filter((r) => !idsPrimes.has(r.id));
  const autresDefis = (defis.data ?? []).filter((d) => d.id !== defi.id);

  return cadre(
    <>
      {/* Hero */}
      <section className="relative overflow-hidden px-4 pb-12 pt-28 sm:pt-32">
        <div className="pointer-events-none absolute -top-24 start-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-amber-300/25 blur-3xl rtl:translate-x-1/2" aria-hidden />
        <div className="relative mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[1fr_auto]">
          <div className="text-center md:text-start">
            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 rtl:tracking-normal dark:text-amber-400">
              <Flag className="h-4 w-4" aria-hidden />
              {t("defis.surtitre")}
            </p>
            <h1 className="text-[clamp(2rem,6vw,3.25rem)] font-extrabold leading-[1.08] tracking-tight" dir="auto">
              {texteTraduit(defi.titre, langue)}
            </h1>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 md:justify-start">
              <span className={cn("rounded-full px-3 py-1 text-sm font-semibold", COULEURS_ETAT[etat])}>{t(`defis.etats.${etat}`)}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm text-muted-foreground shadow-sm dark:bg-gray-800">
                <CalendarDays className="h-4 w-4" aria-hidden />
                {t("defis.periode", { debut: dateDefi(defi.debut, langue), fin: dateDefi(defi.fin, langue) })}
              </span>
              {etat === "en_cours" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">
                  <Hourglass className="h-4 w-4" aria-hidden />
                  {t("defis.joursRestants", { count: jours, nombre: formatNombre.format(jours) })}
                </span>
              )}
              {etat === "jury" && defi.resultats_le && (
                <span className="rounded-full bg-white px-3 py-1 text-sm text-muted-foreground shadow-sm dark:bg-gray-800">
                  {t("defis.resultats", { date: dateDefi(defi.resultats_le, langue) })}
                </span>
              )}
            </div>
            {texteTraduit(defi.description, langue) && (
              <p className="mt-6 max-w-2xl whitespace-pre-line text-lg leading-relaxed text-muted-foreground md:max-w-none" dir="auto">
                {texteTraduit(defi.description, langue)}
              </p>
            )}
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              {etat === "en_cours" && (
                <Button asChild size="lg" className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                  <Link to={routes.participerDefi(defi.slug)}>
                    <Flag className="h-5 w-5" aria-hidden />
                    {t("defis.participer")}
                  </Link>
                </Button>
              )}
              {etat === "a_venir" && <p className="text-sm font-medium text-sky-800 dark:text-sky-300">{t("defis.ouverture", { date: dateDefi(defi.debut, langue) })}</p>}
              <Button asChild size="lg" variant="outline" className="rounded-xl">
                <a href={etat === "termine" ? "#laureats" : "#comment"}>{t(etat === "termine" ? "defis.voirLaureats" : "defis.commentParticiper")}</a>
              </Button>
            </div>
          </div>
          <img src="/mascotte/fennec-diplome.webp" alt="" width={220} height={220} className="mx-auto hidden h-56 w-auto drop-shadow-lg md:block" />
        </div>
      </section>

      {/* Lauréats */}
      {primes.length > 0 && (
        <Section id="laureats" titre={t("defis.laureats")} icone={Trophy}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {primes.map((p) => (
              <CarteReutilisation key={p.reutilisation_id} reutilisation={parProjet.get(p.reutilisation_id)!} catalogue={catalogue.parId} prix={p} />
            ))}
          </div>
        </Section>
      )}

      {/* Comment participer */}
      {etat !== "termine" && (
        <section id="comment" className="scroll-mt-24 px-4 pb-14">
          <div className="mx-auto max-w-6xl rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm md:p-10 dark:border-white/10 dark:bg-gray-800">
            <h2 className="text-center text-2xl font-bold tracking-tight">{t("defis.etapes.titre")}</h2>
            <ol className="mt-6 grid gap-3 md:mt-8 md:grid-cols-4 md:gap-4">
              {ETAPES.map((Icone, i) => (
                <li key={i} className="flex gap-3 rounded-2xl bg-gray-50 p-4 md:block md:p-5 dark:bg-gray-900/60">
                  <div className="flex shrink-0 items-center gap-3 md:mb-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">{i + 1}</span>
                    <Icone className="hidden h-5 w-5 text-emerald-700 md:block dark:text-emerald-400" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{t(`defis.etapes.${i}.titre`)}</p>
                    <p className="mt-1 text-sm leading-snug text-muted-foreground">{t(`defis.etapes.${i}.texte`)}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {regles.length > 0 && (
                <div>
                  <h3 className="mb-3 font-semibold">{t("defis.regles")}</h3>
                  <ul className="space-y-2 text-sm">
                    {regles.map((regle, i) => (
                      <li key={i} className="flex gap-2" dir="auto">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" aria-hidden />
                        {regle}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h3 className="mb-3 font-semibold">{t("defis.recompenses.titre")}</h3>
                <ul className="space-y-3">
                  {RECOMPENSES.map(([cle, Icone]) => (
                    <li key={cle} className="flex gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
                        <Icone className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0 text-sm">
                        <span className="block font-semibold">{t(`defis.recompenses.${cle}.titre`)}</span>
                        <span className="text-muted-foreground">{t(`defis.recompenses.${cle}.texte`)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Données conseillées */}
      {etat !== "termine" && (
        <Section titre={t("defis.donneesConseillees")} icone={Database}>
          {donneesConseillees.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {donneesConseillees.map((d) => (
                <li key={d.id}>
                  <Link
                    to={routes.donnee(d.slug)}
                    className="flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800"
                  >
                    <MiniatureDonnee donnee={d} className="h-12 w-20" />
                    <span className="line-clamp-2 text-sm font-medium">{texteTraduit(d.titre, langue)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">
              {t("defis.toutCatalogue")}{" "}
              <Link to={routes.catalogue} className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
                {t("defis.voirCatalogue")}
              </Link>
            </p>
          )}
        </Section>
      )}

      {/* Projets */}
      <Section titre={t("defis.projets", { count: projets.data?.length ?? 0 })} icone={FolderGit2}>
        {projets.isPending ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-96 rounded-2xl" />
            ))}
          </div>
        ) : projets.isError ? (
          <MessageAuth type="erreur">{t(cleErreur(projets.error))}</MessageAuth>
        ) : autresProjets.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {autresProjets.map((r) => (
              <CarteReutilisation key={r.id} reutilisation={r} catalogue={catalogue.parId} />
            ))}
          </div>
        ) : (
          primes.length === 0 && (
            <div className="rounded-2xl border-2 border-dashed border-gray-300 px-6 py-10 text-center dark:border-white/15">
              <p className="font-medium">{t(etat === "en_cours" ? "defis.aucunProjet" : "defis.aucunProjetFerme")}</p>
              {etat === "en_cours" && (
                <Button asChild className="mt-4 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                  <Link to={routes.participerDefi(defi.slug)}>{t("defis.participer")}</Link>
                </Button>
              )}
            </div>
          )
        )}
      </Section>

      {/* Autres défis */}
      {autresDefis.length > 0 && (
        <Section titre={t("defis.autres")} icone={Flag}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {autresDefis.map((d) => {
              const etatAutre = etatDefi(d, 1, maintenant);
              return (
                <li key={d.id}>
                  <Link
                    to={routes.defi(d.slug)}
                    className="flex h-full flex-col gap-1 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800"
                  >
                    <span className="font-semibold" dir="auto">
                      {texteTraduit(d.titre, langue)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t("defis.periode", { debut: dateDefi(d.debut, langue), fin: dateDefi(d.fin, langue) })}
                      {etatAutre !== "termine" && ` · ${t(`defis.etats.${etatAutre}`)}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </>
  );
};

export default PageDefi;
