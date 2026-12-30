import { Suspense, useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";
import CustomMarkdown from "@/components/CustomMarkdown";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { MiseEnPage } from "@/components/MiseEnPage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { chargerDonneeAdmin, chargerFichierAdmin, chargerLicencesApi, chargerModeles3DAdmin, type FichierDonneeAdmin } from "@/lib/admin-donnees";
import { chargerCategories } from "@/lib/catalogue";
import { analyserReponseApercu, aUnApercu, LIGNES_APERCU, TAILLE_MAX_APERCU_JSON, type Apercu, type Cellule } from "@/lib/apercu";
import { formaterTaille, localeNombres } from "@/lib/fichiers";
import { urlIllustration } from "@/lib/illustrations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";

const Visionneuse3D = lazyAvecRechargement(() => import("@/components/fiche/visuel3d/Visionneuse3D"));

const Champ = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
    <dd className="mt-1 break-words text-sm">{children}</dd>
  </div>
);

const cellule = (valeur: Cellule) => (valeur === null ? "∅" : String(valeur));

const TableauApercu = ({ apercu }: { apercu: Apercu }) => {
  const { t } = useTranslation();
  if (apercu.lignes.length === 0) return <p className="p-3 text-sm text-muted-foreground">{t("adminDonnees.apercuPrive.vide")}</p>;
  return (
    <div className="space-y-2 p-3">
      <div className="max-h-80 overflow-auto rounded-lg border" dir="ltr">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 bg-gray-100 dark:bg-gray-700">
            <tr>
              <th className="border-b px-2 py-1.5 text-end font-mono text-muted-foreground">#</th>
              {apercu.colonnes.map((colonne, index) => (
                <th key={`${colonne}-${index}`} className="whitespace-nowrap border-b px-2 py-1.5 text-start font-semibold">{colonne}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {apercu.lignes.map((ligne, index) => (
              <tr key={index} className="odd:bg-white even:bg-gray-50 dark:odd:bg-gray-900 dark:even:bg-gray-800">
                <td className="border-b px-2 py-1 text-end font-mono text-muted-foreground">{index + 1}</td>
                {apercu.colonnes.map((_, colonne) => (
                  <td key={colonne} className="max-w-64 truncate border-b px-2 py-1" title={cellule(ligne[colonne] ?? null)}>
                    {cellule(ligne[colonne] ?? null)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        {apercu.tronque
          ? t("adminDonnees.apercuPrive.limite", { nombre: LIGNES_APERCU })
          : t("adminDonnees.apercuPrive.complet", { nombre: apercu.lignes.length })}
      </p>
    </div>
  );
};

const FichierApercu = ({
  slug,
  fichier,
  principal,
  langue,
}: {
  slug: string;
  fichier: FichierDonneeAdmin;
  principal: boolean;
  langue: string;
}) => {
  const { t } = useTranslation();
  const format = fichier.format.toLowerCase();
  const nom = fichier.nom ?? "";
  const supporte = aUnApercu(format) && Boolean(nom);
  // Un modèle 3D est déjà montré plus haut.
  const [ouvert, setOuvert] = useState(principal && format !== "3tz");
  const tropLourd = supporte && format !== "csv" && (fichier.taille_octets ?? 0) > TAILLE_MAX_APERCU_JSON;
  const requete = useQuery({
    queryKey: ["admin", "donnees", "apercu-fichier", slug, nom, format],
    queryFn: async () => analyserReponseApercu(await chargerFichierAdmin(slug, nom, format), format),
    enabled: ouvert && supporte && !tropLourd,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return (
    <li className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" dir="ltr">{nom || t("adminDonnees.apercuPrive.fichierSansNom")}</p>
          <p className="text-xs text-muted-foreground">
            <span dir="ltr">{format.toUpperCase()}</span>
            {fichier.taille_octets != null && ` · ${formaterTaille(fichier.taille_octets, langue)}`}
            {principal && <span> · {t("adminDonnees.apercuPrive.principal")}</span>}
          </p>
        </div>
        {tropLourd && !ouvert && (
          <p className="text-xs text-muted-foreground">{t("adminDonnees.apercuPrive.taille")}</p>
        )}
        {supporte && !tropLourd && (
          <Button
            type="button"
            size="sm"
            variant={ouvert ? "secondary" : "outline"}
            className="gap-1.5"
            aria-expanded={ouvert}
            onClick={() => setOuvert((valeur) => !valeur)}
          >
            {ouvert ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {t("adminDonnees.apercuPrive.apercuFichier")}
          </Button>
        )}
      </div>
      {ouvert && (
        <div className="border-t bg-muted/20">
          {!supporte ? (
            <p className="p-3 text-sm text-muted-foreground">{t("adminDonnees.apercuPrive.nonPrisEnCharge")}</p>
          ) : tropLourd ? (
            <p className="p-3 text-sm text-muted-foreground">{t("adminDonnees.apercuPrive.taille")}</p>
          ) : requete.isPending ? (
            <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t("adminDonnees.apercuPrive.charger")}
            </p>
          ) : requete.isError ? (
            <div className="p-3"><MessageAuth type="erreur">{t("adminDonnees.apercuPrive.erreur")}</MessageAuth></div>
          ) : (
            <TableauApercu apercu={requete.data} />
          )}
        </div>
      )}
    </li>
  );
};

/** Page de prévisualisation privée : la fiche est rendue avec les métadonnées et fichiers non publiés. */
export const ApercuDonneeAdmin = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { slug = "" } = useParams();
  const detail = useQuery({
    queryKey: ["admin", "donnees", "apercu", slug],
    queryFn: () => chargerDonneeAdmin(slug),
    enabled: Boolean(slug),
    staleTime: 0,
    retry: false,
  });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: chargerCategories });
  const { data: licences = [] } = useQuery({ queryKey: ["licences-api"], queryFn: chargerLicencesApi });
  const modeles = useQuery({
    queryKey: ["admin", "donnees", "apercu-3d", slug],
    queryFn: () => chargerModeles3DAdmin(slug),
    enabled: Boolean(detail.data && detail.data.statut !== "publie"),
    staleTime: 0,
    retry: false,
  });

  // Publiée entre-temps : sa vraie fiche vaut mieux qu'un aperçu.
  if (detail.data?.statut === "publie") return <Navigate to={routes.donnee(detail.data.slug)} replace />;

  const active = detail.data;
  const titre = active ? texteTraduit(active.titre, langue) || active.slug : t("adminDonnees.apercuPrive.titre");
  const description = active?.description ? texteTraduit(active.description, langue) : "";
  const categorie = categories.find((element) => element.slug === active?.categorie_slug);
  const licence = licences.find((element) => element.code === active?.licence_code);
  const fichiers = active?.versions?.fichiers ?? [];
  const fichierPrincipal = fichiers.find((fichier) => fichier.principal) ?? fichiers[0];
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium" });

  return (
    <>
      <MiseEnPage
        titre={titre}
        sousTitre={active?.slug}
        largeur="large"
        chemin={null}
        indexable={false}
        avant={
          <Button asChild size="sm" variant="outline">
            <Link to={routes.adminDonnees}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
              {t("adminDonnees.apercuPrive.retour")}
            </Link>
          </Button>
        }
      >
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100" role="status">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold">{t("adminDonnees.apercuPrive.banniereTitre")}</p>
            <p className="mt-1 text-sm leading-relaxed">{t("adminDonnees.apercuPrive.indication")}</p>
          </div>
        </div>

        {detail.isPending ? (
          <div className="space-y-4" aria-busy="true">
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
        ) : detail.isError || !active ? (
          <div className="space-y-4">
            <MessageAuth type="erreur">{t("adminDonnees.apercuPrive.erreur")}</MessageAuth>
            <p className="text-sm text-muted-foreground">{detail.error instanceof Error ? detail.error.message : ""}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-800">
              <div className="grid gap-0 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
                <img
                  src={urlIllustration(active)}
                  alt=""
                  className="h-52 w-full object-cover md:h-full md:min-h-64"
                  onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                />
                <div className="min-w-0 space-y-3 p-5 md:p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold">{titre}</h2>
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
                      {t("adminDonnees.statuts." + active.statut)}
                    </span>
                  </div>
                  {description && <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground" dir="auto">{description}</p>}
                  <p className="text-xs text-muted-foreground">
                    {t("adminDonnees.majLe", { date: formatDate.format(new Date(active.mis_a_jour_le)) })}
                    {active.versions && " · v" + active.versions.numero}
                    {active.versions?.nb_lignes != null && " · " + active.versions.nb_lignes.toLocaleString(localeNombres(langue)) + " " + t("fiche.lignes").toLowerCase()}
                  </p>
                  {active.mots_cles?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {active.mots_cles.map((mot) => <span key={mot} className="rounded-md bg-gray-900/5 px-2 py-1 text-xs dark:bg-white/10">{mot}</span>)}
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            {modeles.isError && <MessageAuth type="erreur">{t("adminDonnees.apercuPrive.erreurModele3D")}</MessageAuth>}
            {!modeles.isPending && !modeles.isError && (modeles.data?.length ?? 0) > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold">{t("adminDonnees.apercuPrive.visuel3D")}</h2>
                <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800 md:p-5">
                  <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-xl" />}>
                    <Visionneuse3D modeles={modeles.data!} source={active.sources?.nom ?? null} autoStart />
                  </Suspense>
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800 md:p-6">
              <h2 className="mb-4 text-lg font-semibold">{t("adminDonnees.apercuPrive.informations")}</h2>
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                <Champ label={t("adminDonnees.apercuPrive.categorie")}>
                  {categorie ? texteTraduit(categorie.nom, langue) : active.categorie_slug || t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.source")}>
                  {active.sources?.nom || t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.licence")}>
                  {licence?.nom || active.licence_code || t("adminDonnees.apercuPrive.pasRenseigne")}
                  {active.licence_details && <p className="mt-1 text-xs text-muted-foreground">{active.licence_details}</p>}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.urlSource")}>
                  {active.url_source ? <a href={active.url_source} target="_blank" rel="noopener noreferrer" className="break-all text-emerald-700 underline dark:text-emerald-300">{active.url_source}</a> : t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.wilayas")}>
                  {active.wilayas?.length ? active.wilayas.join(", ") : t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.frequence")}>
                  {active.frequence_maj || t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.lignes")}>
                  {active.versions?.nb_lignes != null ? active.versions.nb_lignes.toLocaleString(localeNombres(langue)) : t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
                <Champ label={t("adminDonnees.apercuPrive.publieLe")}>
                  {active.versions?.publie_le ? formatDate.format(new Date(active.versions.publie_le)) : t("adminDonnees.apercuPrive.pasRenseigne")}
                </Champ>
              </dl>
            </section>

            {active.infos_source && Object.keys(active.infos_source).length > 0 && (
              <section className="space-y-2 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800">
                <h2 className="font-semibold">{t("adminDonnees.apercuPrive.detailsSource")}</h2>
                <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/30 p-4 text-xs" dir="auto">{JSON.stringify(active.infos_source, null, 2)}</pre>
              </section>
            )}

            {active.readme && (
              <section className="space-y-3 rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-gray-800 md:p-6">
                <h2 className="text-lg font-semibold">{t("adminDonnees.apercuPrive.readme")}</h2>
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <CustomMarkdown content={active.readme} />
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{t("adminDonnees.apercuPrive.fichiers")}</h2>
                {active.versions && <span className="text-xs text-muted-foreground">v{active.versions.numero}</span>}
              </div>
              {fichiers.length === 0 ? (
                <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{t("adminDonnees.apercuPrive.aucunFichier")}</p>
              ) : (
                <ul className="divide-y rounded-xl border bg-white dark:bg-gray-800">
                  {fichiers.map((fichier, index) => (
                    <FichierApercu
                      key={String(fichier.nom ?? "fichier") + "-" + fichier.format}
                      slug={active.slug}
                      fichier={fichier}
                      langue={langue}
                      principal={fichier === fichierPrincipal || (!fichier.principal && index === 0 && !fichiers.some((element) => element.principal))}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </MiseEnPage>
    </>
  );
};
