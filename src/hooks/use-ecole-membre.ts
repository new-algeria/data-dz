import { useQuery } from "@tanstack/react-query";
import { chargerEcoleMembre } from "@/lib/ecole-membre";

/** École déclarée d'un membre (la sienne même privée, celle d'un autre si publique). */
export function useEcoleMembre(id: string | null | undefined) {
  return useQuery({
    queryKey: ["ecole-membre", id],
    queryFn: () => chargerEcoleMembre(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });
}
