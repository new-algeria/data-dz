import type { Plateforme } from "@/lib/reutilisations";
import { cn } from "@/lib/utils";

/** Logos d'une seule couleur, noirs chez leur marque : ils prennent la couleur du texte (lisibles en clair et en sombre). */
const MONOCHROMES = ["github", "vercel", "observable"];

/** Logo d'une plateforme reconnue (GitHub, Hugging Face, YouTube…), décoratif : son nom est toujours écrit à côté. */
export const LogoPlateforme = ({ plateforme, className }: { plateforme: Plateforme; className?: string }) => {
  const adresse = `/logos/plateformes/${plateforme.id}.svg`;
  if (MONOCHROMES.includes(plateforme.id)) {
    const masque = `url(${adresse}) center / contain no-repeat`;
    return <span aria-hidden className={cn("inline-block h-4 w-4 shrink-0 bg-current", className)} style={{ mask: masque, WebkitMask: masque }} />;
  }
  return <img src={adresse} alt="" className={cn("h-4 w-4 shrink-0 object-contain", className)} />;
};
