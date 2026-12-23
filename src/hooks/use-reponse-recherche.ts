import { useQuery } from "@tanstack/react-query";
import { useDjazaiFerme } from "@/hooks/use-djazai";
import { useLangue } from "@/hooks/use-langue";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import { chargerReponseDirecte, peutEtreDirecte, type CorpsReponseDjazAI } from "@/lib/djazai";

/** Réponse calculée sans IA à ce qui est tapé dans une recherche (« pharmacies oran »), ou `null`. */
export function useReponseRecherche(terme: string): CorpsReponseDjazAI | null {
  const langue = useLangue();
  const ferme = useDjazaiFerme();
  const stable = useValeurDifferee(terme.replace(/\s+/g, " ").trim(), 350);
  const actif = !ferme && peutEtreDirecte(stable);
  const { data } = useQuery({
    queryKey: ["reponse-directe", stable.toLowerCase(), langue],
    queryFn: () => chargerReponseDirecte(stable, langue),
    enabled: actif,
    staleTime: 30 * 60 * 1000,
    retry: false,
  });
  // Le terme a changé depuis : l'ancienne réponse ne correspond plus.
  return actif && stable === terme.replace(/\s+/g, " ").trim() ? (data ?? null) : null;
}
