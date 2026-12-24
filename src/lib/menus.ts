import type { MouseEvent } from "react";

/**
 * Referme un menu quand on clique sur un de ses liens, même vers la page déjà ouverte
 * (l'adresse ne change pas, donc la suivre ne suffirait pas).
 */
export const surClicLien = (fermer: () => void) => (evenement: MouseEvent<HTMLElement>) => {
  if ((evenement.target as Element).closest("a")) fermer();
};
