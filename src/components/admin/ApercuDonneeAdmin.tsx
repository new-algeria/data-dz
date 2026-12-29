import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import CustomMarkdown from "@/components/CustomMarkdown";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import { chargerDonneeAdmin, chargerFichierAdmin, chargerLicencesApi, type DonneeAdmin, type FichierDonneeAdmin } from "@/lib/admin-donnees";
import { chargerCategories } from "@/lib/catalogue";
import { analyserReponseApercu, aUnApercu, LIGNES_APERCU, TAILLE_MAX_APERCU_JSON, type Apercu, type Cellule } from "@/lib/apercu";
import { formaterTaille, localeNombres } from "@/lib/fichiers";
import { urlIllustration } from "@/lib/illustrations";
import { texteTraduit } from "@/lib/traduction";

interface ApercuDonneeAdminProps {
  donnee: DonneeAdmin | null;
  ouvert: boolean;
  onFermer: () => void;
}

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
  const [ouvert, setOuvert] = useState(principal);
  const format = fichier.format.toLowerCase();
  const nom = fichier.nom ?? "";
  const supporte = aUnApercu(format) && Boolean(nom);
  const tropLourd = format !== "csv" && (fichier.taille_octets ?? 0) > TAILLE_MAX_APERCU_JSON;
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

/** Aperçu privé d'une donnée non publiée, fondé sur les métadonnées et fichiers de sa version courante. */
export const ApercuDonneeAdmin = ({ donnee, ouvert, onFermer }: ApercuDonneeAdminProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const slug = donnee?.slug ?? "";
  const detail = useQuery({
    queryKey: ["admin", "donnees", "apercu", slug],
    queryFn: () => chargerDonneeAdmin(slug),
    enabled: ouvert && Boolean(slug),
    staleTime: 0,
    retry: false,
  });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, enabled: ouvert });
  const { data: licences = [] } = useQuery({ queryKey: ["licences-api"], queryFn: chargerLicencesApi, enabled: ouvert });

  const active = detail.data ?? donnee;
  const titre = active ? texteTraduit(active.titre, langue) || active.slug : "";
  const categorie = categories.find((element) => element.slug === active?.categorie_slug);
  const licence = licences.find((element) => element.code === active?.licence_code);
  const fichiers = active?.versions?.fichiers ?? [];
  const fichierPrincipal = fichiers.find((fichier) => fichier.principal) ?? fichiers[0];
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium" });

  return (
    <Dialog open={ouvert && Boolean(donnee)} onOpenChange={(valeur) => !valeur && onFermer()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t("adminDonnees.apercuPrive.titre")}: {titre}</DialogTitle>
          <DialogDescription>{t("adminDonnees.apercuPrive.indication")}</DialogDescription>
        </DialogHeader>

        {!active ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="space-y-6">
            {detail.isError && !detail.data && <MessageAuth type="erreur">{t("adminDonnees.apercuPrive.erreur")}</MessageAuth>}
            <div className="grid gap-4 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
              <img
                src={urlIllustration(active)}
                alt=""
                className="aspect-[5/3] w-full rounded-xl object-cover"
                onError={(e) => (e.currentTarget.style.visibility = "hidden")}
              />
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-semibold">{titre}</h3>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
                    {t(`adminDonnees.statuts.${active.statut}`)}
                  </span>
                </div>
                {active.description && texteTraduit(active.description, langue) && (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground" dir="auto">
                    {texteTraduit(active.description, langue)}
                  </p>
                )}
                <p className="text-xs text-muted-foreground" dir="ltr">{active.slug}</p>
                <p className="text-xs text-muted-foreground">
                  {t("adminDonnees.majLe", { date: formatDate.format(new Date(active.mis_a_jour_le)) })}
                </p>
              </div>
            </div>

            <dl className="grid gap-x-6 gap-y-4 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-3">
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
              <Champ label={t("adminDonnees.apercuPrive.motsCles")}>
                {active.mots_cles?.length ? active.mots_cles.join(" · ") : t("adminDonnees.apercuPrive.pasRenseigne")}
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
            </dl>

            {active.infos_source && Object.keys(active.infos_source).length > 0 && (
              <section className="space-y-2">
                <h3 className="font-semibold">{t("adminDonnees.apercuPrive.detailsSource")}</h3>
                <pre className="max-h-72 overflow-auto rounded-xl border bg-muted/30 p-4 text-xs" dir="auto">
                  {JSON.stringify(active.infos_source, null, 2)}
                </pre>
              </section>
            )}

            {active.readme && (
              <section className="space-y-2">
                <h3 className="font-semibold">{t("adminDonnees.apercuPrive.readme")}</h3>
                <div className="rounded-xl border p-4 prose prose-sm max-w-none dark:prose-invert">
                  <CustomMarkdown content={active.readme} />
                </div>
              </section>
            )}

            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{t("adminDonnees.apercuPrive.fichiers")}</h3>
                {active.versions && (
                  <span className="text-xs text-muted-foreground">
                    v{active.versions.numero}
                    {active.versions.nb_lignes != null && ` · ${active.versions.nb_lignes.toLocaleString(localeNombres(langue))}`}
                  </span>
                )}
              </div>
              {fichiers.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t("adminDonnees.apercuPrive.aucunFichier")}</p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {fichiers.map((fichier, index) => (
                    <FichierApercu
                      key={`${fichier.nom ?? "fichier"}-${fichier.format}`}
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
      </DialogContent>
    </Dialog>
  );
};
