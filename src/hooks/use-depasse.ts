import { useEffect, useState } from "react";
import { estDepasse } from "@/lib/fiche";

/**
 * Vrai quand l'élément d'identifiant `id` est passé au-dessus de l'écran, sous l'en-tête du site.
 * Mesure au défilement, et non IntersectionObserver : un saut vers une ancre passe l'élément sans qu'il ait
 * jamais été vu, et l'observateur ne préviendrait pas.
 */
export function useDepasse(id: string, actif = true): boolean {
  const [depasse, setDepasse] = useState(false);

  useEffect(() => {
    if (!actif) {
      setDepasse(false);
      return;
    }
    let image = 0;
    const mesurer = () => {
      image = 0;
      const element = document.getElementById(id);
      setDepasse(element ? estDepasse(element.getBoundingClientRect().bottom) : false);
    };
    const planifier = () => {
      if (!image) image = window.requestAnimationFrame(mesurer);
    };
    mesurer();
    window.addEventListener("scroll", planifier, { passive: true });
    window.addEventListener("resize", planifier);
    return () => {
      window.removeEventListener("scroll", planifier);
      window.removeEventListener("resize", planifier);
      if (image) window.cancelAnimationFrame(image);
    };
  }, [id, actif]);

  return depasse;
}
