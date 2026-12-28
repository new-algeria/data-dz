import { useEffect, useState, type ReactNode } from "react";
import { PresenceContext } from "framer-motion";
import { EVENEMENT_PAGE_REMPLACEE, affichageImmediat } from "@/lib/page-prete";

const DEJA_AFFICHE = { id: "page-prete", isPresent: true, initial: false as const, custom: undefined, register: () => () => {} };

/**
 * Coupe les animations d'entrée de framer-motion (fondus, glissements) tant que la page préparée est à l'écran :
 * sans cela, tout redisparaîtrait pour réapparaître quand React prend sa place. Elles reviennent ensuite.
 */
export const SansEntree = ({ children }: { children: ReactNode }) => {
  const [immediat, setImmediat] = useState(affichageImmediat);

  useEffect(() => {
    if (!immediat) return;
    const fin = () => setImmediat(false);
    window.addEventListener(EVENEMENT_PAGE_REMPLACEE, fin);
    return () => window.removeEventListener(EVENEMENT_PAGE_REMPLACEE, fin);
  }, [immediat]);

  return <PresenceContext.Provider value={immediat ? DEJA_AFFICHE : null}>{children}</PresenceContext.Provider>;
};
