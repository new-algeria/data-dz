import { useState } from "react";
import { initialesEtablissement, type IdentiteEtablissement } from "@/lib/etablissements";
import { cn } from "@/lib/utils";

const TAILLES = {
  xs: "h-5 w-5 text-[8px]",
  sm: "h-7 w-7 text-[9px]",
  md: "h-10 w-10 text-[11px]",
  lg: "h-14 w-14 text-sm",
} as const;

// Lettres de la pastille sans logo : au-delà, elles débordent du carré.
const LETTRES = { xs: 1, sm: 3, md: 4, lg: 5 } as const;

interface LogoEtablissementProps {
  etablissement: IdentiteEtablissement;
  taille?: keyof typeof TAILLES;
  className?: string;
}

/**
 * Logo d'un établissement (déposé par un admin), posé sur un carré blanc pour rester lisible en sombre ; sans logo ou
 * s'il ne se charge pas, une pastille avec le sigle dans le même cadre, pour que les listes restent alignées.
 * Décoratif : le nom est toujours écrit à côté.
 */
export const LogoEtablissement = ({ etablissement, taille = "sm", className }: LogoEtablissementProps) => {
  const [enEchec, setEnEchec] = useState(false);
  const logo = etablissement.logo_url && !enEchec ? etablissement.logo_url : null;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-white dark:border-white/10",
        TAILLES[taille],
        !logo && "bg-emerald-50 font-bold tracking-tight text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
        className
      )}
    >
      {logo ? (
        <img src={logo} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain p-0.5" onError={() => setEnEchec(true)} />
      ) : (
        <span className="px-0.5 leading-none">{initialesEtablissement(etablissement).slice(0, LETTRES[taille])}</span>
      )}
    </span>
  );
};
