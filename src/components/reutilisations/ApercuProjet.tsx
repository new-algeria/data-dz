import { useRef, type PointerEvent, type ReactNode } from "react";
import { CarteReutilisation } from "@/components/reutilisations/CarteReutilisation";
import type { Reutilisation } from "@/lib/reutilisations";
import type { ResumeDonnee, TexteMultilingue } from "@/lib/types";

interface ApercuProjetProps {
  reutilisation: Reutilisation;
  catalogue: Map<string, ResumeDonnee>;
  defi?: { slug: string; titre: TexteMultilingue } | null;
}

/** La vraie carte de /reuses, sans lien qui réagisse : elle n'est là que pour être regardée. */
export const CarteApercu = (props: ApercuProjetProps) => (
  <div
    ref={(element) => {
      if (element) element.inert = true;
    }}
  >
    <CarteReutilisation {...props} />
  </div>
);

/** Angle maximal, en degrés, quand la souris est au bord de la carte. */
const ANGLE_SOURIS = 9;

/**
 * Penche son contenu en 3D, tourné vers le formulaire (sens inversé en arabe) ; la carte suit ensuite la souris, avec
 * un reflet. « Réduire les animations » : elle reste penchée, sans bouger.
 */
const Inclinaison = ({ children }: { children: ReactNode }) => {
  const carte = useRef<HTMLDivElement>(null);

  const suivre = (evenement: PointerEvent<HTMLDivElement>) => {
    const element = carte.current;
    if (!element || evenement.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cadre = evenement.currentTarget.getBoundingClientRect();
    const x = (evenement.clientX - cadre.left) / cadre.width;
    const y = (evenement.clientY - cadre.top) / cadre.height;
    element.style.setProperty("--ry", `${(x - 0.5) * 2 * ANGLE_SOURIS}deg`);
    element.style.setProperty("--rx", `${(0.5 - y) * 2 * ANGLE_SOURIS}deg`);
    element.style.setProperty("--rz", "0deg");
    element.style.setProperty("--reflet", `${x * 100}% ${y * 100}%`);
  };
  const redresser = () => ["--ry", "--rx", "--rz", "--reflet"].forEach((nom) => carte.current?.style.removeProperty(nom));

  return (
    <div className="group [perspective:1100px]" onPointerMove={suivre} onPointerLeave={redresser}>
      <div
        ref={carte}
        className="relative rounded-2xl shadow-[0_35px_60px_-25px_rgba(6,78,59,0.45)] transition-transform duration-300 ease-out [transform:rotateX(var(--rx,5deg))_rotateY(var(--ry,-13deg))_rotateZ(var(--rz,1.5deg))] motion-reduce:transition-none rtl:[transform:rotateX(var(--rx,5deg))_rotateY(var(--ry,13deg))_rotateZ(var(--rz,-1.5deg))] dark:shadow-[0_35px_60px_-25px_rgba(16,185,129,0.35)]"
      >
        {children}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:hidden"
          style={{ background: "radial-gradient(circle at var(--reflet, 50% 0%), rgba(255,255,255,0.35), transparent 55%)" }}
        />
      </div>
    </div>
  );
};

/** Aperçu de la carte à côté du formulaire (grand écran), mis à jour pendant la saisie. */
export const ApercuProjet3D = (props: ApercuProjetProps) => (
  <Inclinaison>
    <CarteApercu {...props} />
  </Inclinaison>
);
