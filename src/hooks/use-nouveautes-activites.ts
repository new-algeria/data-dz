import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexte/ContexteAuth";
import { chargerResumeActivites, compterNouveautes, lireDerniereVisite } from "@/lib/activites";

/** Nombre de nouveautés depuis la dernière visite de /admin/activity (lien des menus, admins seulement). */
export function useNouveautesActivites(actif: boolean) {
  const { utilisateur } = useAuth();
  const uid = utilisateur?.id;
  return useQuery({
    queryKey: ["admin", "activites", "nouveautes", uid],
    queryFn: async () => compterNouveautes(await chargerResumeActivites(lireDerniereVisite(uid!))),
    enabled: actif && Boolean(uid),
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
