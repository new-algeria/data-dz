import { useQuery } from "@tanstack/react-query";
import type { Ligne } from "@/lib/detecterVisuel";
import { adresseLegere, lireLignes } from "@/lib/recherche-fiche";
import type { Fichier } from "@/lib/types";

/** Toutes les lignes du fichier d'une fiche à chercher, gardées pendant la visite : chaque frappe est ensuite immédiate. */
export const useLignesFiche = (fichier: Fichier) =>
  useQuery<Ligne[]>({
    queryKey: ["lignes-fiche", fichier.url.split("?")[0], fichier.id, fichier.taille_octets],
    queryFn: async ({ signal }) => {
      const legere = adresseLegere(fichier.url);
      let reponse = await fetch(legere, { signal });
      if (!reponse.ok && legere !== fichier.url) reponse = await fetch(fichier.url, { signal });
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      return lireLignes(await reponse.text());
    },
    staleTime: Infinity,
  });
