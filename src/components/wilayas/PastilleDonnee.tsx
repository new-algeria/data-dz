import { useQuery } from "@tanstack/react-query";
import { chargerCategories } from "@/lib/catalogue";
import { apparenceDonnee } from "@/lib/icones-donnees";
import { cn } from "@/lib/utils";

const TAILLES = {
  petite: { pastille: "h-6 w-6 rounded-md", icone: "h-3.5 w-3.5" },
  moyenne: { pastille: "h-8 w-8 rounded-lg", icone: "h-4 w-4" },
  grande: { pastille: "h-11 w-11 rounded-xl", icone: "h-5 w-5" },
};

/** Icône d'une donnée dans un carré à la couleur de sa catégorie : la même sur toutes les pages « Ma wilaya ». */
export const PastilleDonnee = ({ slug, categorie, taille = "moyenne", className }: { slug: string; categorie?: string | null; taille?: keyof typeof TAILLES; className?: string }) => {
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, staleTime: 60 * 60 * 1000 });
  const { icone: Icone, couleurs } = apparenceDonnee(slug, categories?.find((c) => c.slug === categorie)?.icone);
  return (
    <span className={cn("flex shrink-0 items-center justify-center", TAILLES[taille].pastille, couleurs, className)} aria-hidden>
      <Icone className={TAILLES[taille].icone} />
    </span>
  );
};
