import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { chargerCatalogue } from "@/lib/catalogue";
import { chargerEtablissements, chargerReutilisationsPubliees, tableAbsente } from "@/lib/reutilisations";
import type { ResumeDonnee } from "@/lib/types";

/** Catalogue complet en cache (même clé que l'accueil), indexé par identifiant : titres et liens des données réutilisées. */
export function useCatalogueParId() {
  const requete = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const parId = useMemo(() => new Map<string, ResumeDonnee>((requete.data ?? []).map((d) => [d.id, d])), [requete.data]);
  return { ...requete, parId };
}

/** Établissements proposés dans le formulaire (actifs seulement) ou tous (page d'administration). */
export function useEtablissements(tous = false) {
  return useQuery({ queryKey: ["etablissements", tous], queryFn: () => chargerEtablissements(tous), staleTime: 10 * 60 * 1000 });
}

/** Projets publiés (même clé que /reuses) ; liste vide tant que la migration des réutilisations manque. */
export function useReutilisationsPubliees() {
  return useQuery({
    queryKey: ["reutilisations", "publiees"],
    queryFn: async () => {
      try {
        return await chargerReutilisationsPubliees();
      } catch (erreur) {
        if (tableAbsente(erreur)) return [];
        throw erreur;
      }
    },
  });
}
