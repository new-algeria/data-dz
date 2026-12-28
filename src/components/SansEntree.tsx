import type { ReactNode } from "react";
import { PresenceContext } from "framer-motion";
import { usePageAffichee } from "@/hooks/use-page-affichee";

const DEJA_AFFICHE = { id: "page-prete", isPresent: true, initial: false as const, custom: undefined, register: () => () => {} };

/**
 * Coupe les animations d'entrée de framer-motion (fondus, glissements) tant que la page préparée est à l'écran :
 * sans cela, tout redisparaîtrait pour réapparaître quand React prend sa place. Elles reviennent ensuite.
 */
export const SansEntree = ({ children }: { children: ReactNode }) => {
  const affichee = usePageAffichee();
  return <PresenceContext.Provider value={affichee ? null : DEJA_AFFICHE}>{children}</PresenceContext.Provider>;
};
