import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Lock, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Cellule } from "@/components/fiche/ApercuDonnees";
import { ConnexionTelechargement } from "@/components/fiche/ConnexionTelechargement";
import { DialogueTelechargement } from "@/components/fiche/DialogueTelechargement";
import { useApercuFiche } from "@/contexte/ContexteApercu";
import { useAuth } from "@/contexte/ContexteAuth";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import { appelerApi, ErreurApi } from "@/lib/api";
import {
  bornesPage,
  cheminLignes,
  cleErreurExplorateur,
  colonnesAffichees,
  DELAI_RECHERCHE_MS,
  lienRetourExplorateur,
  nombrePages,
  pageReservee,
  triSuivant,
  type FichierExplorable,
  type Tri,
} from "@/lib/explorateur";
import { formaterNombre } from "@/lib/fichiers";
import { useLangue } from "@/hooks/use-langue";
import type { Ressource } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ReponseLignes {
  fichier: string;
  colonnes: string[];
  data: Record<string, unknown>[];
  pagination: { offset: number; limit: number; total: number; total_fichier?: number };
  /** Absent avec une API sans recherche ni tri : les commandes sont alors masquées. */
  filtres?: { q: string | null; sort: string | null; order: "asc" | "desc" };
}

interface ExplorateurDonneesProps {
  slug: string;
  titre: string;
  fichiers: FichierExplorable[];
  ressources: Ressource[];
  ouvert: boolean;
  onOuvertChange: (ouvert: boolean) => void;
}

/**
 * Toutes les lignes d'un fichier, en plein écran : tableau (en-tête et première colonne figés) à partir de `md`,
 * fiches empilées sur téléphone. Pages de 100 lignes lues par `/v1/datasets/<slug>/data` (recherche et tri faits
 * par l'API) ; un visiteur voit la première page, puis est invité à se connecter.
 */
export default function ExplorateurDonnees({ slug, titre, fichiers, ressources, ouvert, onOuvertChange }: ExplorateurDonneesProps) {
  const { t, i18n } = useTranslation();
  const langue = useLangue();
  const { session } = useAuth();
  const location = useLocation();
  const apercu = useApercuFiche();
  const lisibles = fichiers.filter((fichier) => !fichier.tropGros);
  const [fichier, setFichier] = useState(lisibles[0]?.nom ?? fichiers[0]?.nom ?? "");
  const [page, setPage] = useState(1);
  const [saisie, setSaisie] = useState("");
  const recherche = useValeurDifferee(saisie.trim(), DELAI_RECHERCHE_MS);
  const [tri, setTri] = useState<Tri | null>(null);
  const corps = useRef<HTMLDivElement>(null);
  const tropGros = fichiers.find((f) => f.nom === fichier)?.tropGros ?? false;
  const reservee = pageReservee(page, Boolean(session));

  // Nouvelle recherche, nouveau tri ou autre fichier : retour à la première page.
  useEffect(() => {
    setPage(1);
  }, [recherche, tri, fichier]);
  // Accolades obligatoires : dans les Chrome récents, `scrollTo` renvoie une promesse, que React prendrait
  // pour la fonction de nettoyage de l'effet (« destroy is not a function » au changement de page suivant).
  useEffect(() => {
    corps.current?.scrollTo({ top: 0, left: 0 });
  }, [page, fichier]);

  const requete = useQuery({
    queryKey: ["explorateur", slug, fichier, page, recherche, tri?.colonne ?? null, tri?.ordre ?? null],
    queryFn: () => appelerApi<ReponseLignes>(cheminLignes(slug, { fichier, page, recherche, tri }, apercu), { authentifie: apercu }),
    enabled: ouvert && Boolean(fichier) && !tropGros && !reservee,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: (essai, erreur) => !(erreur instanceof ErreurApi && erreur.statut < 500) && essai < 1,
  });
  const reponse = requete.data;
  const filtresDisponibles = !reponse || Boolean(reponse.filtres);
  const colonnes = useMemo(() => colonnesAffichees(reponse?.colonnes ?? []), [reponse?.colonnes]);
  const total = reponse?.pagination.total ?? 0;
  const totalFichier = reponse?.pagination.total_fichier ?? total;
  const pages = nombrePages(total);
  const { debut, fin } = bornesPage(page, total);
  const nombre = (n: number) => formaterNombre(n, langue);
  const suite = lienRetourExplorateur(location.pathname, location.search);
  const statut = requete.error instanceof ErreurApi ? requete.error.statut : undefined;

  const changerPage = (cible: number) => setPage(Math.min(Math.max(1, cible), pages));
  const iconeTri = (colonne: string) =>
    tri?.colonne !== colonne ? <ArrowUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden /> : tri.ordre === "asc" ? <ArrowUp className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5 text-emerald-600" aria-hidden />;

  return (
    <Dialog open={ouvert} onOpenChange={onOuvertChange}>
      <DialogContent
        dir={i18n.dir()}
        onOpenAutoFocus={(evenement) => evenement.preventDefault()}
        className="left-0 top-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 data-[state=closed]:slide-out-to-left-0 data-[state=closed]:slide-out-to-top-0 data-[state=open]:slide-in-from-left-0 data-[state=open]:slide-in-from-top-0 sm:rounded-none [&>button:last-child]:hidden"
      >
        {/* En-tête : titre, nombre de lignes, recherche, fichier et tri (téléphone) */}
        <header className="shrink-0 space-y-3 border-b border-border bg-white px-4 py-3 dark:bg-gray-900 sm:px-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <DialogTitle className="line-clamp-1 text-base font-semibold sm:text-lg" dir="auto">{titre}</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground sm:text-sm">
                {reponse
                  ? recherche && total !== totalFichier
                    ? t("explorateur.resultats", { count: total, nombre: nombre(total), total: nombre(totalFichier) })
                    : t("explorateur.lignes", { count: totalFichier, nombre: nombre(totalFichier) })
                  : t("explorateur.description")}
              </DialogDescription>
            </div>
            <Button variant="ghost" size="icon" className="shrink-0" onClick={() => onOuvertChange(false)} aria-label={t("explorateur.fermer")}>
              <X className="h-5 w-5" aria-hidden />
            </Button>
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            {filtresDisponibles && (
              <label className="relative block min-w-0 flex-1">
                <span className="sr-only">{t("explorateur.rechercher")}</span>
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input
                  type="search"
                  value={saisie}
                  onChange={(evenement) => setSaisie(evenement.target.value)}
                  maxLength={100}
                  placeholder={t("explorateur.rechercher")}
                  className="!m-0 h-10 w-full !rounded-lg !border !border-input !bg-background !ps-9 !pe-3 !text-base text-foreground placeholder:text-muted-foreground focus:!border-emerald-500 focus:!ring-2 focus:!ring-emerald-500/30 md:!text-sm"
                />
              </label>
            )}
            <div className="flex gap-2">
              {fichiers.length > 1 && (
                <Select value={fichier} onValueChange={setFichier}>
                  <SelectTrigger className="h-10 min-w-0 flex-1 md:w-56 md:flex-none" aria-label={t("explorateur.fichier")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fichiers.map((f) => (
                      <SelectItem key={f.nom} value={f.nom}>
                        {f.nom}
                        {f.tropGros ? ` · ${t("explorateur.tropGrosCourt")}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {/* Téléphone : pas d'en-têtes cliquables, le tri passe par un menu */}
              {filtresDisponibles && colonnes.length > 0 && (
                <div className="flex min-w-0 flex-1 gap-2 md:hidden">
                  <Select value={tri?.colonne ?? "_aucun"} onValueChange={(valeur) => setTri(valeur === "_aucun" ? null : { colonne: valeur, ordre: tri?.ordre ?? "asc" })}>
                    <SelectTrigger className="h-10 min-w-0 flex-1" aria-label={t("explorateur.trierPar")}>
                      <SelectValue placeholder={t("explorateur.trierPar")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_aucun">{t("explorateur.ordreFichier")}</SelectItem>
                      {colonnes.map((colonne) => (
                        <SelectItem key={colonne} value={colonne}>{colonne}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {tri && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      onClick={() => setTri({ ...tri, ordre: tri.ordre === "asc" ? "desc" : "asc" })}
                      aria-label={t(tri.ordre === "asc" ? "explorateur.croissant" : "explorateur.decroissant")}
                    >
                      {tri.ordre === "asc" ? <ArrowUp className="h-4 w-4" aria-hidden /> : <ArrowDown className="h-4 w-4" aria-hidden />}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Corps : lignes, connexion ou message */}
        <div ref={corps} className="relative min-h-0 flex-1 overflow-auto bg-gray-50 dark:bg-gray-950" aria-busy={requete.isFetching}>
          {reservee ? (
            <div className="flex min-h-full items-center justify-center p-4">
              <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-sm dark:bg-gray-900">
                <ConnexionTelechargement suite={suite} titre={t("explorateur.connexion.titre")} description={t("explorateur.connexion.description", { nombre: nombre(totalFichier) })} />
              </div>
            </div>
          ) : tropGros ? (
            <Message texte={t("explorateur.erreurs.tropGros")} />
          ) : requete.isError && (!reponse || requete.isPlaceholderData) ? (
            <Message texte={t(cleErreurExplorateur(statut))} />
          ) : !reponse ? (
            <Squelette />
          ) : reponse.data.length === 0 ? (
            <Message texte={t("explorateur.aucunResultat", { recherche })} />
          ) : (
            <>
              {/* Tableau (à partir de md) */}
              <table className={cn("hidden w-full border-separate border-spacing-0 text-sm md:table", requete.isFetching && "opacity-60")}>
                <thead className="sticky top-0 z-20">
                  <tr>
                    <th className="sticky start-0 z-30 w-14 min-w-14 max-w-14 border-b border-e border-border bg-gray-100 px-3 py-2.5 text-end text-xs font-medium text-muted-foreground dark:bg-gray-800">#</th>
                    {colonnes.map((colonne, indice) => (
                      <th
                        key={colonne}
                        scope="col"
                        aria-sort={tri?.colonne === colonne ? (tri.ordre === "asc" ? "ascending" : "descending") : undefined}
                        className={cn(
                          "whitespace-nowrap border-b border-border bg-gray-100 px-3 py-0 text-start dark:bg-gray-800",
                          indice === 0 && "sticky start-14 z-30 border-e"
                        )}
                      >
                        {filtresDisponibles ? (
                          <button type="button" onClick={() => setTri(triSuivant(tri, colonne))} className="flex w-full items-center gap-1.5 py-2.5 font-mono text-xs font-semibold hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:hover:text-emerald-400" dir="ltr">
                            {colonne}
                            {iconeTri(colonne)}
                          </button>
                        ) : (
                          <span className="block py-2.5 font-mono text-xs font-semibold" dir="ltr">{colonne}</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reponse.data.map((ligne, indice) => (
                    <tr key={indice} className="group">
                      <td className="sticky start-0 z-10 w-14 min-w-14 max-w-14 border-b border-e border-border bg-white px-3 py-2 text-end font-mono text-xs tabular-nums text-muted-foreground group-hover:bg-emerald-50 dark:bg-gray-900 dark:group-hover:bg-emerald-950">
                        {nombre(debut + indice)}
                      </td>
                      {colonnes.map((colonne, position) => (
                        <td
                          key={colonne}
                          className={cn(
                            "max-w-[22rem] border-b border-border bg-white px-3 py-2 align-top group-hover:bg-emerald-50 dark:bg-gray-900 dark:group-hover:bg-emerald-950",
                            position === 0 && "sticky start-14 z-10 border-e"
                          )}
                        >
                          <Cellule valeur={ligne[colonne]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Fiches (téléphone) */}
              <ol className={cn("space-y-3 p-3 md:hidden", requete.isFetching && "opacity-60")}>
                {reponse.data.map((ligne, indice) => (
                  <FicheLigne key={indice} numero={nombre(debut + indice)} ligne={ligne} colonnes={colonnes} />
                ))}
              </ol>
            </>
          )}
        </div>

        {/* Pied : position, pages, téléchargement */}
        <footer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-border bg-white px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] dark:bg-gray-900 sm:px-6">
          <p className="order-1 min-w-0 flex-1 text-xs tabular-nums text-muted-foreground sm:text-sm">
            {reponse && total > 0 && !reservee ? t("explorateur.position", { debut: nombre(debut), fin: nombre(fin), total: nombre(total) }) : " "}
          </p>
          <div className="order-3 flex w-full items-center justify-between gap-2 sm:order-2 sm:w-auto">
            <Button variant="outline" size="sm" className="h-9 gap-1" disabled={page <= 1} onClick={() => changerPage(page - 1)}>
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
              <span className="hidden sm:inline">{t("explorateur.precedente")}</span>
            </Button>
            <span className="text-sm tabular-nums">{t("explorateur.page", { page: nombre(page), pages: nombre(pages) })}</span>
            <Button variant="outline" size="sm" className="h-9 gap-1" disabled={page >= pages || reservee} onClick={() => changerPage(page + 1)}>
              <span className="hidden sm:inline">{t("explorateur.suivante")}</span>
              {page < pages && pageReservee(page + 1, Boolean(session)) ? <Lock className="h-3.5 w-3.5" aria-hidden /> : <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />}
            </Button>
          </div>
          <div className="order-2 sm:order-3">
            <DialogueTelechargement
              ressources={ressources}
              slug={slug}
              nomInitial={fichier}
              declencheur={
                <Button size="sm" className="h-9 gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
                  <Download className="h-4 w-4" aria-hidden />
                  {t("fiche.telecharger")}
                </Button>
              }
            />
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

/** Une ligne en fiche sur téléphone : les 5 premiers champs, puis « Afficher les N autres ». */
function FicheLigne({ numero, ligne, colonnes }: { numero: string; ligne: Record<string, unknown>; colonnes: string[] }) {
  const { t } = useTranslation();
  const [tout, setTout] = useState(false);
  const visibles = tout ? colonnes : colonnes.slice(0, 5);
  const reste = colonnes.length - visibles.length;
  return (
    <li className="rounded-xl border border-border bg-white p-3 shadow-sm dark:bg-gray-900">
      <p className="mb-2 font-mono text-[11px] text-muted-foreground">#{numero}</p>
      <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1.5 text-sm">
        {visibles.map((colonne) => (
          <div key={colonne} className="contents">
            <dt className="truncate font-mono text-xs text-muted-foreground" dir="ltr" title={colonne}>{colonne}</dt>
            <dd className="min-w-0"><Cellule valeur={ligne[colonne]} /></dd>
          </div>
        ))}
      </dl>
      {(reste > 0 || tout) && colonnes.length > 5 && (
        <button type="button" onClick={() => setTout(!tout)} className="mt-2 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          {tout ? t("explorateur.moinsDeChamps") : t("explorateur.autresChamps", { count: reste })}
        </button>
      )}
    </li>
  );
}

const Message = ({ texte }: { texte: string }) => (
  <div className="flex min-h-full items-center justify-center p-6">
    <p className="max-w-md text-center text-sm text-muted-foreground">{texte}</p>
  </div>
);

const Squelette = () => (
  <div className="space-y-2 p-4" aria-hidden>
    {Array.from({ length: 10 }, (_, indice) => (
      <div key={indice} className="h-9 animate-pulse rounded-md bg-gray-200/70 dark:bg-white/10" />
    ))}
  </div>
);
