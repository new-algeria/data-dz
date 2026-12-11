import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { chargerDefis, chargerPrix, defisAbsents, type Defi } from "@/lib/defis";

/** Défis publiés (ou tous pour l'admin) ; liste vide tant que la migration 20261231000070 manque. */
export function useDefis(tous = false) {
  const requete = useQuery({
    queryKey: ["defis", "liste", tous],
    queryFn: async () => {
      try {
        return await chargerDefis(tous);
      } catch (erreur) {
        if (defisAbsents(erreur)) return [];
        throw erreur;
      }
    },
    staleTime: 5 * 60 * 1000,
  });
  const parId = useMemo(() => new Map<string, Defi>((requete.data ?? []).map((d) => [d.id, d])), [requete.data]);
  return { ...requete, parId };
}

/** Prix du jury d'un défi (ou de tous les défis publiés). */
export function usePrixDefis(defiId?: string | null, actif = true) {
  return useQuery({
    queryKey: ["defis", "prix", defiId ?? "tous"],
    queryFn: async () => {
      try {
        return await chargerPrix(defiId ?? undefined);
      } catch (erreur) {
        if (defisAbsents(erreur)) return [];
        throw erreur;
      }
    },
    enabled: actif,
    staleTime: 5 * 60 * 1000,
  });
}
