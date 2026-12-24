import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Database } from "lucide-react";
import { CarteDonnee, CarteDonneeSquelette } from "@/components/catalogue/CarteDonnee";
import { chargerCatalogue, chargerCategories } from "@/lib/catalogue";
import { chargerDonneesProposees, donneesDansLOrdre } from "@/lib/contributions";

/**
 * « Données proposées » sur la page publique d'un membre : ses propositions devenues des données publiées, en cartes
 * comme dans le catalogue (même requête que l'accueil). Rien sans donnée. « Mon profil » les liste dans `OngletsProfil`.
 */
export const DonneesProposees = ({ pseudo }: { pseudo: string }) => {
  const { t } = useTranslation();
  const proposees = useQuery({ queryKey: ["donnees-proposees", pseudo], queryFn: () => chargerDonneesProposees(pseudo) });
  const aDesDonnees = (proposees.data?.length ?? 0) > 0;
  const catalogue = useQuery({
    queryKey: ["catalogue", "", null],
    queryFn: () => chargerCatalogue({ terme: "", categorie: null }),
    enabled: aDesDonnees,
  });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, staleTime: 60 * 60 * 1000 });
  const parCategorie = useMemo(() => new Map(categories.map((categorie) => [categorie.slug, categorie])), [categories]);
  const donnees = useMemo(() => donneesDansLOrdre(proposees.data ?? [], catalogue.data ?? []), [proposees.data, catalogue.data]);

  if (proposees.isError || (proposees.isSuccess && !aDesDonnees)) return null;
  const chargement = proposees.isPending || (aDesDonnees && catalogue.isPending);

  return (
    <section aria-labelledby="titre-donnees-proposees" className="space-y-4">
      <h2 id="titre-donnees-proposees" className="flex items-center gap-2 text-lg font-semibold">
        <Database className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
        {t("membre.donneesProposees")}
        {aDesDonnees && (
          <span className="rounded-full bg-emerald-100 px-2 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
            {proposees.data?.length}
          </span>
        )}
      </h2>

      {chargement ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <CarteDonneeSquelette />
          <CarteDonneeSquelette />
          <CarteDonneeSquelette />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {donnees.map((donnee) => (
            <CarteDonnee key={donnee.slug} donnee={donnee} categorie={donnee.categorie_slug ? parCategorie.get(donnee.categorie_slug) : undefined} />
          ))}
        </div>
      )}
    </section>
  );
};
