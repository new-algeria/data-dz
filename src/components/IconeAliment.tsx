import { useState } from "react";

import { cn } from "@/lib/utils";
import { urlIconeAliment } from "@/lib/icones-aliments";

/** Petite icône d'un aliment ou d'un animal, à côté de son nom (décorative) ; rien si le nom n'en a pas. */
export function IconeAliment({ nom, className }: { nom: string | null | undefined; className?: string }) {
  const url = urlIconeAliment(nom);
  const [absente, setAbsente] = useState<string | null>(null);
  if (!url || absente === url) return null;
  return <img src={url} alt="" width={20} height={20} decoding="async" onError={() => setAbsente(url)} className={cn("h-5 w-5 shrink-0", className)} />;
}
