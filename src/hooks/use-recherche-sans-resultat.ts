import { useEffect } from "react";
import { useLangue } from "@/hooks/use-langue";
import { DELAI_NOTE_MS, noterRechercheSansResultat } from "@/lib/recherches-sans-resultat";

/** Note `terme` s'il reste sans résultat pendant `DELAI_NOTE_MS` (voir `noterRechercheSansResultat`). */
export function useRechercheSansResultat(terme: string, sansResultat: boolean) {
  const langue = useLangue();
  useEffect(() => {
    if (!sansResultat || !terme.trim()) return;
    const minuteur = window.setTimeout(() => void noterRechercheSansResultat(terme, langue), DELAI_NOTE_MS);
    return () => window.clearTimeout(minuteur);
  }, [terme, sansResultat, langue]);
}
