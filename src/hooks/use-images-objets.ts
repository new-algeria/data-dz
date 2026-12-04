import { useQuery } from "@tanstack/react-query";
import { chargerImagesObjets, cleReference, LARGEUR_MINIATURE, type ReferenceImage } from "@/lib/images-objets";

/** Photos Wikidata / Commons de quelques objets (aperçu de la fiche), en une requête par service. */
export function useImagesObjets(references: (ReferenceImage | null)[]) {
  const valides = references.filter((r): r is ReferenceImage => r !== null);
  const cles = valides.map(cleReference);
  return useQuery({
    queryKey: ["images-objets", LARGEUR_MINIATURE, cles],
    queryFn: () => chargerImagesObjets(valides, LARGEUR_MINIATURE),
    enabled: valides.length > 0,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
}
