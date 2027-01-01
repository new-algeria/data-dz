import { useId, useMemo } from "react";
import { DEGRADE_OR, dessinEquipe, OR } from "@/lib/dessin-equipe";
import { dessinZellige, VUE_ZELLIGE, type Forme } from "@/lib/dessin-zellige";
import type { Niveau, RoleEquipe } from "@/lib/ornements";
import { cn } from "@/lib/utils";

function dessinerForme(f: Forme, cle: number, couleur: string) {
  if ("points" in f) return <polygon key={cle} points={f.points} fill={couleur} />;
  if ("ligne" in f) return <polyline key={cle} points={f.ligne} fill="none" stroke={couleur} strokeWidth={f.epaisseur} />;
  if ("rempli" in f) return <path key={cle} d={f.chemin} fill={couleur} />;
  if ("chemin" in f) return <path key={cle} d={f.chemin} fill="none" stroke={couleur} strokeWidth={f.epaisseur} />;
  if ("point" in f) return <circle key={cle} cx={f.point[0]} cy={f.point[1]} r={f.rayon} fill={couleur} />;
  return <circle key={cle} cx="100" cy="100" r={f.rayon} fill="none" stroke={couleur} strokeWidth={f.epaisseur} />;
}

interface OrnementZelligeProps {
  /** Niveau gagné par les contributions, ou rôle dans l'équipe. */
  niveau: Niveau | RoleEquipe;
  simple?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** Le cadre de zellige seul, décoratif (le titre est toujours dit en texte à côté ou en infobulle). */
export const OrnementZellige = ({ niveau, simple = false, className, style }: OrnementZelligeProps) => {
  // Un dégradé par ornement : deux du même nom dans la page, le premier caché, et l'or disparaîtrait de l'autre.
  const id = `or-${useId().replace(/:/g, "")}`;
  const formes = useMemo(() => (typeof niveau === "string" ? dessinEquipe(niveau, simple) : dessinZellige(niveau, simple)), [niveau, simple]);
  const { debut, taille } = VUE_ZELLIGE;
  return (
    <svg viewBox={`${debut} ${debut} ${taille} ${taille}`} className={cn("pointer-events-none max-w-none overflow-visible", className)} style={style} aria-hidden>
      {niveau === "admin" && (
        <defs>
          <linearGradient id={id} x1="20" y1="-10" x2="180" y2="210" gradientUnits="userSpaceOnUse">
            {DEGRADE_OR.map(([position, couleur]) => (
              <stop key={position} offset={position} stopColor={couleur} />
            ))}
          </linearGradient>
        </defs>
      )}
      {formes.map((f, i) => dessinerForme(f, i, f.couleur === OR ? `url(#${id})` : f.couleur))}
    </svg>
  );
};
