import { useState } from "react";
import { IconeCategorie } from "@/components/BadgeCategorie";
import { urlIllustration } from "@/lib/illustrations";
import { cn } from "@/lib/utils";

interface MiniatureDonneeProps {
  donnee: { slug: string; illustration_url?: string | null };
  /** Icône de la catégorie, affichée si l'image ne se charge pas. */
  icone?: string | null;
  /** Taille du cadre (60 × 36 px par défaut, format 5/3 des cartes du catalogue). */
  className?: string;
}

/** Miniature de l'illustration d'une donnée (fond blanc) ; l'icône de la catégorie si l'image manque. */
export function MiniatureDonnee({ donnee, icone, className }: MiniatureDonneeProps) {
  const [echec, setEchec] = useState(false);
  if (echec) return <IconeCategorie icone={icone} />;
  return (
    <span className={cn("h-9 w-[60px] shrink-0 overflow-hidden rounded-md border bg-white", className)} aria-hidden>
      <img src={urlIllustration(donnee, "petite")} alt="" loading="lazy" decoding="async" onError={() => setEchec(true)} className="h-full w-full object-cover" />
    </span>
  );
}
