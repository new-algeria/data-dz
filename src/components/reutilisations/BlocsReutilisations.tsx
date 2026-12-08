import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FolderGit2, Plus } from "lucide-react";
import { CarteReutilisation } from "@/components/reutilisations/CarteReutilisation";
import { Button } from "@/components/ui/button";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { chargerReutilisationsDonnee, chargerReutilisationsMembre, type Reutilisation } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";

/** Lecture tolérante : migration absente ou erreur réseau = aucun projet (ces blocs ne doivent jamais casser la page). */
const sansErreur = async (lire: () => Promise<Reutilisation[]>) => {
  try {
    return await lire();
  } catch {
    return [];
  }
};

/** Lien « Proposer un projet » qui précoche la donnée (?dataset=<slug>). */
const lienProposer = (slug: string) => `${routes.proposerReutilisation}?dataset=${encodeURIComponent(slug)}`;

/**
 * Sur la fiche d'une donnée : « Ils ont réutilisé ces données » (projets publiés qui la citent), toujours suivi d'une
 * invitation à montrer son projet. Sans projet, seule l'invitation, discrète.
 */
export const ReutilisationsDonnee = ({ datasetId, slug }: { datasetId: string; slug: string }) => {
  const { t } = useTranslation();
  const catalogue = useCatalogueParId();
  const requete = useQuery({ queryKey: ["reutilisations", "donnee", datasetId], queryFn: () => sansErreur(() => chargerReutilisationsDonnee(datasetId)) });
  const projets = requete.data ?? [];

  if (projets.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-gray-300 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/15 dark:bg-gray-800">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <FolderGit2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
          {t("reutilisations.fiche.invitation")}
        </p>
        <Button asChild size="sm" variant="outline" className="shrink-0 gap-1.5">
          <Link to={lienProposer(slug)}>
            <Plus className="h-4 w-4" aria-hidden />
            {t("reutilisations.fiche.montrer")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <section aria-labelledby="titre-reutilisations" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="titre-reutilisations" className="flex items-center gap-2 text-xl font-bold">
          <FolderGit2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
          {t("reutilisations.fiche.titre")}
          <span className="rounded-full bg-emerald-100 px-2 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">{projets.length}</span>
        </h2>
        <Link to={lienProposer(slug)} className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          {t("reutilisations.fiche.montrer")}
        </Link>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {projets.map((r) => (
          <CarteReutilisation key={r.id} reutilisation={r} catalogue={catalogue.parId} sansDonnees />
        ))}
      </div>
    </section>
  );
};

/** Sur la page publique d'un membre (et « Mon profil ») : ses projets publiés. Rien s'il n'en a pas. */
export const ReutilisationsMembre = ({ auteurId }: { auteurId: string }) => {
  const { t } = useTranslation();
  const catalogue = useCatalogueParId();
  const requete = useQuery({ queryKey: ["reutilisations", "membre", auteurId], queryFn: () => sansErreur(() => chargerReutilisationsMembre(auteurId)) });
  const projets = requete.data ?? [];
  if (projets.length === 0) return null;

  return (
    <section aria-labelledby="titre-projets-membre" className="space-y-4">
      <h2 id="titre-projets-membre" className="flex items-center gap-2 text-lg font-semibold">
        <FolderGit2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
        {t("reutilisations.membre.titre")}
        <span className="rounded-full bg-emerald-100 px-2 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">{projets.length}</span>
      </h2>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {projets.map((r) => (
          <CarteReutilisation key={r.id} reutilisation={r} catalogue={catalogue.parId} />
        ))}
      </div>
    </section>
  );
};
