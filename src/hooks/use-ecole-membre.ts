import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexte/ContexteAuth";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { aUneEcole, chargerEcoleMembre, ecoleMembreDisponible } from "@/lib/ecole-membre";
import type { Etablissement } from "@/lib/reutilisations";

/** École déclarée d'un membre (la sienne même privée, celle d'un autre si publique). */
export function useEcoleMembre(id: string | null | undefined) {
  return useQuery({
    queryKey: ["ecole-membre", id],
    queryFn: () => chargerEcoleMembre(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  });
}

export interface EcoleAffichee {
  /** Établissement de la liste, ou undefined pour une école tapée à la main. */
  etablissement?: Etablissement;
  nom: string;
  sigle: string;
  privee: boolean;
}

/** École à montrer sur le profil d'un membre. Privée : seulement pour lui (`privee`). `disponible` : migration appliquée et lecture réussie. */
export function useEcoleAffichee(idMembre: string): { chargement: boolean; disponible: boolean; ecole: EcoleAffichee | null } {
  const { utilisateur } = useAuth();
  const requete = useEcoleMembre(idMembre);
  const etablissements = useEtablissements();
  const declaree = aUneEcole(requete.data) ? requete.data : null;
  const chargement = requete.isPending || Boolean(declaree?.etablissement_id && etablissements.isPending);
  const disponible = !requete.isError && ecoleMembreDisponible();
  if (chargement || !declaree || (!declaree.publique && utilisateur?.id !== idMembre)) return { chargement, disponible, ecole: null };
  const etablissement = declaree.etablissement_id ? etablissements.data?.find((e) => e.id === declaree.etablissement_id) : undefined;
  const nom = etablissement?.nom ?? declaree.etablissement_autre;
  // Établissement retiré de la liste : rien à nommer, mais le membre peut toujours la changer ou la retirer.
  if (!nom) return { chargement, disponible: !etablissements.isError, ecole: null };
  return { chargement, disponible, ecole: { etablissement, nom, sigle: etablissement?.sigle || nom, privee: !declaree.publique } };
}
