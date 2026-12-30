import { useQuery } from "@tanstack/react-query";
import { chargerPropositionsAFeter } from "@/lib/proposition-fetee";

/** Propositions à fêter, lues une fois par visite (partagé par la fenêtre de remerciement et l'invitation à donner son école). */
export function usePropositionsAFeter(uid: string | undefined, actif: boolean) {
  return useQuery({
    queryKey: ["propositions-a-feter", uid],
    queryFn: chargerPropositionsAFeter,
    enabled: Boolean(uid) && actif,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}
