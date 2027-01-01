import { useQuery } from "@tanstack/react-query";
import { chargerCarreaux, chargerMonOrnement, chargerRoleEquipe, roleEquipe } from "@/lib/ornements";
import type { Profil } from "@/lib/profils";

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

/**
 * Rôle d'un membre dans l'équipe (null : aucun ; undefined : pas encore connu, pour ne pas montrer un ornement puis un
 * autre). Lu dans le profil s'il y est, sinon demandé à la base, toutes les photos de la page en un seul appel.
 */
export function useRoleEquipe(profil: Pick<Profil, "pseudo"> & Partial<Pick<Profil, "role">>) {
  const connu = profil.role !== undefined;
  const { data, isPending } = useQuery({
    queryKey: ["role-equipe", profil.pseudo],
    queryFn: () => chargerRoleEquipe(profil.pseudo),
    enabled: !connu,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  if (connu) return roleEquipe(profil.role);
  return isPending ? undefined : (data ?? null);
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
