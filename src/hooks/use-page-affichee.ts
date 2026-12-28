import { useEffect, useState } from "react";
import { EVENEMENT_PAGE_REMPLACEE, affichageImmediat } from "@/lib/page-prete";

/**
 * Faux tant que la page préparée est à l'écran : React est alors invisible, une animation lancée à ce moment ne serait
 * vue par personne et son résultat apparaîtrait d'un coup.
 */
export function usePageAffichee(): boolean {
  const [affichee, setAffichee] = useState(() => !affichageImmediat());

  useEffect(() => {
    if (affichee) return;
    const fin = () => setAffichee(true);
    window.addEventListener(EVENEMENT_PAGE_REMPLACEE, fin);
    return () => window.removeEventListener(EVENEMENT_PAGE_REMPLACEE, fin);
  }, [affichee]);

  return affichee;
}
