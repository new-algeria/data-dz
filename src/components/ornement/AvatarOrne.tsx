import { useTranslation } from "react-i18next";
import { AvatarMembre } from "@/components/AvatarMembre";
import { OrnementZellige } from "@/components/ornement/OrnementZellige";
import { useCarreaux, useRoleEquipe } from "@/hooks/use-ornement";
import { RAPPORT_ORNEMENT } from "@/lib/dessin-zellige";
import { niveauAtteint } from "@/lib/ornements";
import type { Profil } from "@/lib/profils";
import { cn } from "@/lib/utils";

/** Part de la photo gardée quand l'ornement doit tenir à la même place (`dedans`). */
const REDUCTION = 0.8;

interface AvatarOrneProps {
  profil: Pick<Profil, "pseudo" | "nom_affiche" | "avatar_url"> & Partial<Pick<Profil, "role">>;
  /** Taille de la photo (h-… w-…), comme pour `AvatarMembre`. */
  className?: string;
  /** Grande photo (profil) : dessin détaillé, et la photo rétrécit pour laisser sa place à l'ornement. */
  grand?: boolean;
}

/**
 * Photo d'un membre avec son ornement zellige : celui de son rôle dans l'équipe (Le Gardien, Le Maître mosaïste), sinon
 * celui de ses contributions validées (voir src/lib/ornements.ts).
 * L'ornement arrive après la photo sans rien déplacer : il déborde autour d'elle, ou elle rétrécit (`grand`).
 */
export const AvatarOrne = ({ profil, className, grand = false }: AvatarOrneProps) => {
  const { t } = useTranslation();
  const role = useRoleEquipe(profil);
  const atteint = niveauAtteint(useCarreaux(profil.pseudo) ?? 0);
  const ornement = role === undefined ? null : (role ?? atteint?.niveau ?? null);
  const titre = role ? t(`ornements.equipe.${role}`) : ornement && atteint ? t(`ornements.niveaux.${atteint.code}`) : undefined;
  const echelle = grand ? REDUCTION : 1;
  const debord = `${((1 - RAPPORT_ORNEMENT * echelle) / 2) * 100}%`;
  const cote = `${RAPPORT_ORNEMENT * echelle * 100}%`;
  return (
    <span className="relative inline-flex shrink-0 rounded-full" title={titre}>
      <AvatarMembre
        profil={profil}
        className={cn(className, grand && "transition-transform duration-500 motion-reduce:transition-none", grand && ornement && "scale-[0.8] shadow-none ring-0")}
      />
      {ornement && (
        <OrnementZellige
          niveau={ornement}
          simple={!grand}
          className="absolute motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:duration-500"
          style={{ left: debord, top: debord, width: cote, height: cote }}
        />
      )}
    </span>
  );
};
