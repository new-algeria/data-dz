import { useMemo, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronRight, FilePlus2, FolderGit2, Star, type LucideIcon } from "lucide-react";
import { EtatErreur } from "@/components/EtatErreur";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { BadgeStatutReutilisation } from "@/components/reutilisations/BadgeStatutReutilisation";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import { compteurVisible, ilYA } from "@/lib/carte-catalogue";
import { chargerCatalogue } from "@/lib/catalogue";
import { chargerFavoris } from "@/lib/communaute";
import { chargerDonneesProposees, donneesDansLOrdre } from "@/lib/contributions";
import { cleErreur } from "@/lib/erreurs";
import { formaterNombre } from "@/lib/fichiers";
import { LIGNES_PAR_ONGLET, ongletDepuis, ONGLETS_PROFIL, PARAMETRE_ONGLET } from "@/lib/onglets-profil";
import type { Profil } from "@/lib/profils";
import { chargerMesReutilisations, tableAbsente } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { ResumeDonnee } from "@/lib/types";

const LIGNE =
  "flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-white p-2.5 transition-colors hover:border-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-white/10 dark:bg-gray-800 dark:hover:border-emerald-500/40";

const LigneDonnee = ({ donnee }: { donnee: ResumeDonnee }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const infos = [
    compteurVisible(donnee.nb_vues) && `${formaterNombre(donnee.nb_vues, langue)} ${t("catalogue.carte.vues", { count: donnee.nb_vues })}`,
    compteurVisible(donnee.nb_telechargements) &&
      `${formaterNombre(donnee.nb_telechargements, langue)} ${t("catalogue.carte.telechargements", { count: donnee.nb_telechargements })}`,
  ].filter(Boolean);
  return (
    <Link to={routes.donnee(donnee.slug)} className={LIGNE}>
      <MiniatureDonnee donnee={donnee} className="h-12 w-20 rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-snug" dir="auto">
          {texteTraduit(donnee.titre, langue)}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{infos.length ? infos.join(" · ") : ilYA(donnee.mis_a_jour_le, langue)}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
    </Link>
  );
};

const Vide = ({ icone: Icone, titre, texte, vers }: { icone: LucideIcon; titre: string; texte: string; vers: string }) => (
  <Link to={vers} className={`${LIGNE} border-dashed !border-gray-300 p-4 dark:!border-white/20`}>
    <Icone className="h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold">{titre}</span>
      <span className="block text-xs text-muted-foreground">{texte}</span>
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
  </Link>
);

interface ContenuOngletProps {
  requete: { isPending: boolean; isError: boolean; error?: unknown; refetch: () => unknown };
  lignes: ReactNode[];
  vide: ReactNode;
  tout: { vers: string; libelle: string };
}

const ContenuOnglet = ({ requete, lignes, vide, tout }: ContenuOngletProps) => {
  const { t } = useTranslation();
  if (requete.isPending) {
    return (
      <div className="space-y-2.5" aria-busy="true">
        <Skeleton className="h-[68px] rounded-2xl" />
        <Skeleton className="h-[68px] rounded-2xl" />
      </div>
    );
  }
  if (requete.isError) return <EtatErreur message={t(cleErreur(requete.error))} onReessayer={() => void requete.refetch()} />;
  return (
    <div className="space-y-2.5">
      {lignes.length ? lignes.slice(0, LIGNES_PAR_ONGLET) : vide}
      <Link to={tout.vers} className="inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
        {tout.libelle}
        <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
      </Link>
    </div>
  );
};

/** « Mon profil » : données publiées, projets (avec leur statut) et favoris du membre, un onglet chacun (`?tab=`). */
export const OngletsProfil = ({ profil }: { profil: Profil }) => {
  const { t } = useTranslation();
  const [parametres, setParametres] = useSearchParams();
  const onglet = ongletDepuis(parametres.get(PARAMETRE_ONGLET));

  // Mêmes clés que la page publique, « Mes projets » et « Mes favoris » : rien n'est relu deux fois.
  const proposees = useQuery({ queryKey: ["donnees-proposees", profil.pseudo], queryFn: () => chargerDonneesProposees(profil.pseudo) });
  const aDesDonnees = (proposees.data?.length ?? 0) > 0;
  const catalogue = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }), enabled: aDesDonnees });
  const donnees = useMemo(() => donneesDansLOrdre(proposees.data ?? [], catalogue.data ?? []), [proposees.data, catalogue.data]);
  const projets = useQuery({
    queryKey: ["mes-reutilisations", profil.id],
    queryFn: () => chargerMesReutilisations(profil.id),
  });
  const parId = useCatalogueParId();
  const favoris = useQuery({ queryKey: ["favoris", profil.id], queryFn: chargerFavoris });
  // Une donnée dépubliée depuis n'est plus lisible (RLS) : elle disparaît de la liste.
  const suivies = (favoris.data ?? []).map((f) => f.dataset).filter((d): d is ResumeDonnee => d !== null);

  const nombres = { data: donnees.length, projects: projets.data?.length ?? 0, favorites: suivies.length };
  const changer = (valeur: string) => {
    const suivants = new URLSearchParams(parametres);
    if (valeur === ONGLETS_PROFIL[0]) suivants.delete(PARAMETRE_ONGLET);
    else suivants.set(PARAMETRE_ONGLET, valeur);
    setParametres(suivants, { replace: true, preventScrollReset: true });
  };

  return (
    <Tabs value={onglet} onValueChange={changer}>
      <TabsList className="flex h-auto w-full justify-start gap-6 rounded-none border-b bg-transparent p-0">
        {ONGLETS_PROFIL.map((code) => (
          <TabsTrigger
            key={code}
            value={code}
            className="-mb-px min-h-[44px] gap-1.5 rounded-none border-b-[3px] border-transparent px-0 pb-2 pt-2 text-[15px] font-semibold focus-visible:rounded-md focus-visible:ring-emerald-500 data-[state=active]:border-emerald-700 data-[state=active]:bg-transparent data-[state=active]:text-emerald-800 data-[state=active]:shadow-none dark:data-[state=active]:border-emerald-400 dark:data-[state=active]:text-emerald-300"
          >
            {t(`profil.onglets.${code}`)}
            {nombres[code] > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 text-xs font-semibold leading-5 tabular-nums text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">{nombres[code]}</span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="data" className="mt-4">
        <ContenuOnglet
          requete={{
            isPending: proposees.isPending || (aDesDonnees && catalogue.isPending),
            isError: proposees.isError || catalogue.isError,
            error: proposees.error ?? catalogue.error,
            refetch: () => (proposees.isError ? proposees.refetch() : catalogue.refetch()),
          }}
          lignes={donnees.map((d) => (
            <LigneDonnee key={d.id} donnee={d} />
          ))}
          vide={<Vide icone={FilePlus2} titre={t("profil.vide.donnees")} texte={t("profil.vide.donneesTexte")} vers={routes.proposer} />}
          tout={{ vers: routes.mesPropositions, libelle: t("propositions.mesTitre") }}
        />
      </TabsContent>

      <TabsContent value="projects" className="mt-4">
        <ContenuOnglet
          // Table absente (migration non appliquée) : comme sans projet.
          requete={{ ...projets, isError: projets.isError && !tableAbsente(projets.error), refetch: projets.refetch }}
          lignes={(projets.data ?? []).map((r) => {
            const premiere = r.donnees.map((d) => parId.parId.get(d.dataset_id)).find(Boolean);
            return (
              <Link key={r.id} to={routes.mesReutilisations} className={LIGNE}>
                {r.image_url ? (
                  <img src={r.image_url} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-lg border bg-white object-cover" />
                ) : premiere ? (
                  <MiniatureDonnee donnee={premiere} className="h-12 w-20 rounded-lg" />
                ) : (
                  <span className="inline-flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" aria-hidden>
                    <FolderGit2 className="h-5 w-5" />
                  </span>
                )}
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug" dir="auto">
                    {r.titre}
                  </span>
                  <BadgeStatutReutilisation statut={r.statut} className="text-[11px]" />
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
              </Link>
            );
          })}
          vide={<Vide icone={FolderGit2} titre={t("profil.vide.projets")} texte={t("profil.vide.projetsTexte")} vers={routes.proposerReutilisation} />}
          tout={{ vers: routes.mesReutilisations, libelle: t("reutilisations.mesTitre") }}
        />
      </TabsContent>

      <TabsContent value="favorites" className="mt-4">
        <ContenuOnglet
          requete={favoris}
          lignes={suivies.map((d) => (
            <LigneDonnee key={d.id} donnee={d} />
          ))}
          vide={<Vide icone={Star} titre={t("profil.vide.favoris")} texte={t("profil.vide.favorisTexte")} vers={routes.catalogue} />}
          tout={{ vers: routes.favoris, libelle: t("favoris.titre") }}
        />
      </TabsContent>
    </Tabs>
  );
};
