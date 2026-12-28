import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { formaterNombre } from "@/lib/fichiers";
import { affichageImmediat } from "@/lib/page-prete";
import { useLangue } from "@/hooks/use-langue";

/** Nombre qui défile de 0 à `valeur` quand il devient visible. */
export const NombreAnime = ({ valeur, format = formaterNombre }: { valeur: number; format?: (valeur: number, langue: string) => string }) => {
  const langue = useLangue();
  const reference = useRef<HTMLSpanElement>(null);
  const visible = useInView(reference, { once: true });
  const mouvementReduit = useReducedMotion();
  const [affiche, setAffiche] = useState(() => (affichageImmediat() ? valeur : 0));
  // Déjà écrit dans la page préparée pendant la build : pas de retour à zéro sous les yeux du visiteur.
  const [immediat] = useState(affichageImmediat);

  useEffect(() => {
    if (!visible) return;
    if (mouvementReduit || immediat) {
      setAffiche(valeur);
      return;
    }
    const animation = animate(0, valeur, {
      duration: 1.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (courant) => setAffiche(Math.round(courant)),
    });
    return () => animation.stop();
  }, [visible, valeur, mouvementReduit, immediat]);

  return (
    <span ref={reference} className="tabular-nums">
      {format(affiche, langue)}
    </span>
  );
};
