import { useQuery } from "@tanstack/react-query";
import { chargerCommunes, type Commune } from "@/lib/communes";

const AUCUNE: Commune[] = [];

/** Les 1 541 communes, téléchargées seulement quand on en a besoin. En cas d'échec, la recherche marche sans elles. */
export function useCommunes(actif: boolean): Commune[] {
  const { data } = useQuery({ queryKey: ["communes"], queryFn: chargerCommunes, enabled: actif, staleTime: Infinity, gcTime: Infinity });
  return data ?? AUCUNE;
}
