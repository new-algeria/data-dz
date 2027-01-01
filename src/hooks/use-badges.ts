import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { badgesMembre, chargerBadgeEpingle, epinglerBadge, type Badge, type CodeBadge } from "@/lib/badges";
import { compterCommentairesMembre } from "@/lib/commentaires";
import { chargerDonneesProposees } from "@/lib/contributions";
import { compterPrixMembre } from "@/lib/defis";
import { cleErreur } from "@/lib/erreurs";
import type { Profil } from "@/lib/profils";
import { chargerReutilisationsMembre } from "@/lib/reutilisations";

/** Tous les badges d'un membre avec leur état ; undefined tant que tout n'est pas lu (sinon ils apparaîtraient un à un). */
export function useBadges(membre: Pick<Profil, "id" | "pseudo" | "cree_le">): Badge[] | undefined {
  // Mêmes clés que « Données proposées » et « Projets » de la page : une seule requête chacune.
  const donnees = useQuery({ queryKey: ["donnees-proposees", membre.pseudo], queryFn: () => chargerDonneesProposees(membre.pseudo) });
  const projets = useQuery({
    queryKey: ["reutilisations", "membre", membre.id],
    queryFn: () => chargerReutilisationsMembre(membre.id).catch(() => []),
  });
  // Prix du jury des défis : 0 si la migration des défis manque (ou en cas d'erreur), sans retarder les autres badges.
  const prix = useQuery({
    queryKey: ["defis", "prix-membre", membre.id],
    queryFn: () => compterPrixMembre(membre.id).catch(() => 0),
    staleTime: 5 * 60 * 1000,
  });
  const commentaires = useQuery({ queryKey: ["commentaires-membre", membre.id], queryFn: () => compterCommentairesMembre(membre.id), staleTime: 5 * 60 * 1000 });
  if (donnees.isPending || projets.isPending || commentaires.isPending || prix.isPending) return undefined;
  return badgesMembre({
    donnees: donnees.data?.length ?? 0,
    projets: projets.data?.length ?? 0,
    commentaires: commentaires.data ?? 0,
    inscription: membre.cree_le,
    projetsDefi: projets.data?.filter((r) => r.defi_id).length ?? 0,
    prixDefi: prix.data ?? 0,
  });
}

const cleEpingle = (id: string) => ["badge-epingle", id];

/** Badge épinglé par un membre : null s'il n'y en a pas, undefined tant qu'il est inconnu (ou sans la migration). */
export function useBadgeEpingle(id: string): CodeBadge | null | undefined {
  return useQuery({ queryKey: cleEpingle(id), queryFn: () => chargerBadgeEpingle(id), staleTime: 10 * 60 * 1000, retry: false }).data;
}

/** Épingle un de ses badges (null : le retire), affiché tout de suite ; retour arrière et message en cas d'erreur. */
export function useEpinglerBadge(id: string) {
  const { t } = useTranslation();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: epinglerBadge,
    onMutate: async (badge: CodeBadge | null) => {
      await cache.cancelQueries({ queryKey: cleEpingle(id) });
      const avant = cache.getQueryData<CodeBadge | null>(cleEpingle(id));
      cache.setQueryData(cleEpingle(id), badge);
      return avant;
    },
    onError: (erreur, _badge, avant) => {
      cache.setQueryData(cleEpingle(id), avant ?? null);
      toast.error(t(cleErreur(erreur)));
    },
  });
}
