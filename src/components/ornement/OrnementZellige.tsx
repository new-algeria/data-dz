import { useMemo } from "react";
import { dessinZellige, VUE_ZELLIGE } from "@/lib/dessin-zellige";
import type { Niveau } from "@/lib/ornements";
import { cn } from "@/lib/utils";

/** Le cadre de zellige seul, décoratif (le titre est toujours dit en texte à côté ou en infobulle). */
export const OrnementZellige = ({ niveau, simple = false, className, style }: { niveau: Niveau; simple?: boolean; className?: string; style?: React.CSSProperties }) => {
  const formes = useMemo(() => dessinZellige(niveau, simple), [niveau, simple]);
  const { debut, taille } = VUE_ZELLIGE;
  return (
    <svg viewBox={`${debut} ${debut} ${taille} ${taille}`} className={cn("pointer-events-none max-w-none overflow-visible", className)} style={style} aria-hidden>
      {formes.map((f, i) =>
        "points" in f ? (
          <polygon key={i} points={f.points} fill={f.couleur} />
        ) : "chemin" in f ? (
          <path key={i} d={f.chemin} fill="none" stroke={f.couleur} strokeWidth={f.epaisseur} />
        ) : (
          <circle key={i} cx="100" cy="100" r={f.rayon} fill="none" stroke={f.couleur} strokeWidth={f.epaisseur} />
        )
      )}
    </svg>
  );
};
