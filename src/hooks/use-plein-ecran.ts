import { useEffect, useState } from "react";

/**
 * Panneau en plein écran sur téléphone. Tant qu'il est ouvert : la page derrière ne défile plus et les éléments
 * marqués `data-fond-plein-ecran` ne se touchent plus ni ne se lisent, Échap ferme.
 * Renvoie la zone réellement visible, à appliquer au panneau : le clavier du téléphone ne cache alors ni le champ
 * ni la fin du fil (iOS ne réduit pas `100dvh` quand le clavier s'ouvre).
 */
export function usePleinEcran(actif: boolean, fermer: () => void): { top: number; height: number } | undefined {
  const [zone, setZone] = useState<{ top: number; height: number }>();

  useEffect(() => {
    if (!actif) return;
    const vue = window.visualViewport;
    const mesurer = () => vue && setZone({ top: vue.offsetTop, height: vue.height });
    mesurer();
    vue?.addEventListener("resize", mesurer);
    vue?.addEventListener("scroll", mesurer);
    const fonds = [...document.querySelectorAll<HTMLElement>("[data-fond-plein-ecran]")];
    fonds.forEach((fond) => { fond.inert = true; });
    const defilement = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vue?.removeEventListener("resize", mesurer);
      vue?.removeEventListener("scroll", mesurer);
      fonds.forEach((fond) => { fond.inert = false; });
      document.body.style.overflow = defilement;
      setZone(undefined);
    };
  }, [actif]);

  useEffect(() => {
    if (!actif) return;
    const auClavier = (event: KeyboardEvent) => { if (event.key === "Escape") fermer(); };
    window.addEventListener("keydown", auClavier);
    return () => window.removeEventListener("keydown", auClavier);
  }, [actif, fermer]);

  return zone;
}
