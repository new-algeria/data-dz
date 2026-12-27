import { useEffect, useRef, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { INTERVALLE_DEFILEMENT_MS, PAUSE_APRES_GESTE_MS, positionSuivante } from "@/lib/navigation-catalogue";

/**
 * Fait avancer seule une piste horizontale, d'une carte toutes les 4 s (rangées du catalogue, cartes d'une wilaya sur téléphone).
 * Rien quand toutes les cartes tiennent à l'écran. Rend la fin de la pause (horodatage), que des flèches peuvent repousser.
 */
export function useDefilementAuto(piste: RefObject<HTMLElement>, section: RefObject<HTMLElement>, actif = true) {
  const { i18n } = useTranslation();
  /** Fin de la pause imposée par le dernier geste du visiteur (horodatage). */
  const pauseJusqua = useRef(0);
  const survol = useRef(false);

  // Défilement automatique : seulement la rangée qui traverse le milieu de l'écran (bande de 20 % de haut), jamais
  // avec « réduire les animations », onglet caché, survol, focus au clavier, ni dans les 10 s qui suivent un geste.
  useEffect(() => {
    const element = piste.current;
    const bloc = section.current;
    if (!actif || !element || !bloc || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let auCentre = false;
    const observateur = new IntersectionObserver(
      (entrees) => {
        auCentre = entrees.some((entree) => entree.isIntersecting);
      },
      { rootMargin: "-40% 0px -40% 0px" }
    );
    observateur.observe(bloc);
    const geste = () => {
      pauseJusqua.current = Date.now() + PAUSE_APRES_GESTE_MS;
    };
    const entrer = () => {
      survol.current = true;
    };
    const sortir = () => {
      survol.current = false;
      geste();
    };
    const evenements: [string, () => void][] = [["pointerdown", geste], ["wheel", geste], ["touchstart", geste], ["keydown", geste]];
    evenements.forEach(([nom, rappel]) => element.addEventListener(nom, rappel, { passive: true }));
    element.addEventListener("mouseenter", entrer);
    element.addEventListener("mouseleave", sortir);
    const minuteur = window.setInterval(() => {
      if (!auCentre || survol.current || document.hidden || Date.now() < pauseJusqua.current) return;
      if (element.contains(document.activeElement)) return;
      const carte = element.firstElementChild as HTMLElement | null;
      const ecart = parseFloat(getComputedStyle(element).columnGap) || 0;
      const suivante = positionSuivante(Math.abs(element.scrollLeft), element.clientWidth, element.scrollWidth, (carte?.offsetWidth ?? 0) + ecart);
      if (suivante === null) return;
      element.scrollTo({ left: (i18n.dir() === "rtl" ? -1 : 1) * suivante, behavior: "smooth" });
    }, INTERVALLE_DEFILEMENT_MS);
    return () => {
      observateur.disconnect();
      window.clearInterval(minuteur);
      evenements.forEach(([nom, rappel]) => element.removeEventListener(nom, rappel));
      element.removeEventListener("mouseenter", entrer);
      element.removeEventListener("mouseleave", sortir);
    };
  }, [piste, section, actif, i18n]);

  return pauseJusqua;
}
