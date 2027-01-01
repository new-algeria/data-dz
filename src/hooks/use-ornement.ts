import { useQuery } from "@tanstack/react-query";
import { chargerCarreaux, chargerMonOrnement } from "@/lib/ornements";

/** Carreaux de zellige d'un membre (undefined tant qu'ils ne sont pas connus). */
export function useCarreaux(pseudo: string | undefined) {
  return useQuery({
    queryKey: ["carreaux", pseudo],
    queryFn: () => chargerCarreaux(pseudo!),
    enabled: Boolean(pseudo),
    staleTime: 10 * 60 * 1000,
    retry: false,
  }).data;
}

/** Ornement du membre connecté et dernier niveau fêté, lus une fois par visite (fenêtre « Merci » et carte « Nouvel ornement »). */
export function useMonOrnement(uid: string | undefined, actif: boolean) {
  return useQuery({
    queryKey: ["mon-ornement", uid],
    queryFn: chargerMonOrnement,
    enabled: Boolean(uid) && actif,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}
