import type { ReactNode } from "react";
import { useApercuFiche } from "@/contexte/ContexteApercu";

/** Dans l'aperçu d'une donnée non publiée : même affichage, mais rien ne s'y clique. Ailleurs : ses enfants tels quels. */
export const EteintEnApercu = ({ className, children }: { className?: string; children: ReactNode }) => {
  const apercu = useApercuFiche();
  if (!apercu) return <>{children}</>;
  return (
    <div
      className={className}
      ref={(element) => {
        if (element) element.inert = true;
      }}
    >
      {children}
    </div>
  );
};
