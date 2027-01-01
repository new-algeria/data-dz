import { COULEURS_NAVIRES, type Navire } from "@/lib/ports";

/** Ce que porte la coque : on reconnaît le genre de bateau sans sa couleur. Dessin de 26 × 14, proue à droite. */
const PONTS: Record<Navire, JSX.Element> = {
  porte_conteneurs: (
    <>
      <path d="M3 2h2.6v6H3z" opacity="0.75" />
      <path d="M6.6 4.2h3.2V8H6.6zM10.4 2.4h3.2V8h-3.2zM14.2 3.6h3.2V8h-3.2zM18 5.4h2.6V8H18z" />
    </>
  ),
  navires_citernes: (
    <>
      <path d="M2.6 2.6h2.6V8H2.6z" opacity="0.75" />
      <path d="M6.4 8a2.5 2.8 0 0 1 5 0zM11.6 8a2.5 2.8 0 0 1 5 0zM16.8 8a2.5 2.8 0 0 1 5 0z" />
    </>
  ),
  cargos: (
    <>
      <path d="M10.6 2h3.6v6h-3.6z" opacity="0.75" />
      <path d="M5 1.6h.9V8H5zM5.6 1.6l3.6 4-.6.6-3.6-4zM18.4 1.6h.9V8h-.9zM18.9 1.6l-3.4 4 .6.6 3.4-4zM6.8 6.6h3V8h-3zM15 6.6h3V8h-3z" />
    </>
  ),
  vraquiers: (
    <>
      <path d="M2.6 2.2h2.8V8H2.6z" opacity="0.75" />
      <path d="M6.6 6.2h3.8V8H6.6zM11.4 6.2h3.8V8h-3.8zM16.2 6.2H20V8h-3.8zM10.5 3h.8v5h-.8zM15.3 3h.8v5h-.8z" />
    </>
  ),
  rouliers: (
    <>
      <path d="M2.4 3h18.4l1 5H2.4z" />
      <path d="M15.4 1.4h3.4V3h-3.4z" opacity="0.75" />
    </>
  ),
};

/** Silhouette d'un bateau selon son genre, à poser dans un SVG. */
export const SilhouetteNavire = ({ navire }: { navire: Navire }) => (
  <g fill={COULEURS_NAVIRES[navire]}>
    {PONTS[navire]}
    <path d="M1 8.4h24.2l-3 4.6H3.6z" />
  </g>
);

/** La même, seule, à côté d'un texte. */
export const IconeNavire = ({ navire, className }: { navire: Navire; className?: string }) => (
  <svg viewBox="0 0 26 14" className={className} aria-hidden>
    <SilhouetteNavire navire={navire} />
  </svg>
);
