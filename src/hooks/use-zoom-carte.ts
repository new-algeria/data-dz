import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { bornerVue, cadreVisible, centrerSur, estVisible, PAS_ZOOM, VUE_ENTIERE, zoomAvant, zoomerAutour, type CadreVisible, type TailleCarte, type VueCarte } from "@/lib/zoom-carte";

interface Repere {
  centre: [number, number];
  taille: number;
}

/** Au-delà de ce déplacement (px), un appui est un glissement, plus un clic. */
const SEUIL_GLISSEMENT = 6;

/**
 * Zoom d'une carte SVG : boutons, pincement (doigts et pavé tactile, Safari compris), Ctrl/Cmd + molette, double-clic,
 * puis glisser une fois agrandie. La molette seule fait toujours défiler la page.
 */
export function useZoomCarte(svg: RefObject<SVGSVGElement>, boutons: RefObject<HTMLElement>, carte: TailleCarte | null, wilaya: Repere | null) {
  const [vue, setVue] = useState<VueCarte>(VUE_ENTIERE);
  /** Partie visible et unités du tracé par pixel : les noms gardent la même taille sur tous les écrans. */
  const [ecran, setEcran] = useState<{ cadre: CadreVisible; parPixel: number; boutons: CadreVisible | null } | null>(null);
  /** Un geste est en cours : pas d'animation, la carte colle au doigt. */
  const [geste, setGeste] = useState(false);
  const doigts = useRef(new Map<number, [number, number]>());
  const depart = useRef<{ x: number; y: number } | null>(null);
  const glisse = useRef(false);
  const largeur = carte?.largeur ?? 0;
  const hauteur = carte?.hauteur ?? 0;

  /** Cadre visible et conversion des pixels de l'écran vers les unités du tracé. */
  const mesurer = useCallback(() => {
    const boite = svg.current?.getBoundingClientRect();
    const taille = { largeur, hauteur };
    const cadre = cadreVisible({ largeur: boite?.width ?? 0, hauteur: boite?.height ?? 0 }, taille);
    const parPixel = boite?.width ? cadre.largeur / boite.width : 1;
    const enUnites = (x: number, y: number): [number, number] => [cadre.x + (x - (boite?.left ?? 0)) * parPixel, cadre.y + (y - (boite?.top ?? 0)) * parPixel];
    return { cadre, taille, parPixel, enUnites };
  }, [svg, largeur, hauteur]);

  const zoomer = useCallback(
    (facteur: number, clientX: number, clientY: number) => {
      const { cadre, taille, enUnites } = mesurer();
      setVue((avant) => zoomerAutour(avant, facteur, enUnites(clientX, clientY), cadre, taille));
    },
    [mesurer]
  );

  // Molette avec Ctrl/Cmd (c'est aussi le pincement du pavé tactile dans Chrome et Firefox) et gestes propres à Safari.
  useEffect(() => {
    const element = svg.current;
    if (!element || !largeur) return;
    let fin = 0;
    const enGeste = () => {
      setGeste(true);
      window.clearTimeout(fin);
      fin = window.setTimeout(() => setGeste(false), 160);
    };
    const surMolette = (evenement: WheelEvent) => {
      if (!evenement.ctrlKey && !evenement.metaKey) return;
      evenement.preventDefault();
      enGeste();
      zoomer(Math.exp(-Math.max(-60, Math.min(60, evenement.deltaY)) * 0.01), evenement.clientX, evenement.clientY);
    };
    let echelle = 1;
    const surGeste = (evenement: Event) => {
      evenement.preventDefault();
      // Sur un écran tactile, Safari envoie aussi ces évènements : les doigts sont déjà suivis plus bas.
      if (doigts.current.size > 0) return;
      const { scale, clientX, clientY } = evenement as Event & { scale: number; clientX: number; clientY: number };
      if (evenement.type === "gesturestart") echelle = 1;
      else {
        enGeste();
        zoomer(scale / echelle, clientX, clientY);
        echelle = scale;
      }
    };
    element.addEventListener("wheel", surMolette, { passive: false });
    element.addEventListener("gesturestart", surGeste, { passive: false });
    element.addEventListener("gesturechange", surGeste, { passive: false });
    return () => {
      window.clearTimeout(fin);
      element.removeEventListener("wheel", surMolette);
      element.removeEventListener("gesturestart", surGeste);
      element.removeEventListener("gesturechange", surGeste);
    };
  }, [svg, largeur, zoomer]);

  // Une wilaya choisie hors de la vue agrandie (recherche, classement) est ramenée au centre.
  const [cx, cy] = wilaya?.centre ?? [null, null];
  useEffect(() => {
    if (cx === null || cy === null || !largeur) return;
    const { cadre, taille } = mesurer();
    setVue((avant) => (avant.echelle > 1 && !estVisible([cx, cy], avant, cadre) ? centrerSur([cx, cy], avant.echelle, cadre, taille) : avant));
  }, [cx, cy, largeur, mesurer]);

  // Le cadre change de taille (rotation du téléphone, fenêtre) : la carte reste dedans.
  useEffect(() => {
    const element = svg.current;
    if (!element || !largeur) return;
    const observateur = new ResizeObserver(() => {
      const { cadre, taille, parPixel, enUnites } = mesurer();
      const boite = boutons.current?.getBoundingClientRect();
      const [bx, by] = enUnites(boite?.left ?? 0, boite?.top ?? 0);
      setEcran({ cadre, parPixel, boutons: boite ? { x: bx, y: by, largeur: boite.width * parPixel, hauteur: boite.height * parPixel } : null });
      setVue((avant) => (avant.echelle > 1 ? bornerVue(avant, cadre, taille) : avant));
    });
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [svg, boutons, largeur, mesurer]);

  const surAppui = (evenement: PointerEvent<SVGSVGElement>) => {
    if (evenement.pointerType === "mouse" && evenement.button !== 0) return;
    if (doigts.current.size === 0) {
      glisse.current = false;
      depart.current = { x: evenement.clientX, y: evenement.clientY };
    }
    doigts.current.set(evenement.pointerId, [evenement.clientX, evenement.clientY]);
  };

  const surDeplacement = (evenement: PointerEvent<SVGSVGElement>) => {
    const avant = doigts.current.get(evenement.pointerId);
    if (!avant) return;
    const ici: [number, number] = [evenement.clientX, evenement.clientY];
    const autre = [...doigts.current].find(([id]) => id !== evenement.pointerId)?.[1];
    if (!autre && !glisse.current) {
      const debut = depart.current ?? { x: ici[0], y: ici[1] };
      if (vue.echelle <= 1 || Math.hypot(ici[0] - debut.x, ici[1] - debut.y) < SEUIL_GLISSEMENT) return;
      // Le geste commence ici : la carte continue de suivre la souris même en dehors de son cadre.
      evenement.currentTarget.setPointerCapture(evenement.pointerId);
    }
    glisse.current = true;
    setGeste(true);
    doigts.current.set(evenement.pointerId, ici);
    const { cadre, taille, parPixel, enUnites } = mesurer();
    if (autre) {
      const ecartAvant = Math.hypot(avant[0] - autre[0], avant[1] - autre[1]);
      const ecart = Math.hypot(ici[0] - autre[0], ici[1] - autre[1]);
      const milieu = enUnites((ici[0] + autre[0]) / 2, (ici[1] + autre[1]) / 2);
      const [dx, dy] = [((ici[0] - avant[0]) / 2) * parPixel, ((ici[1] - avant[1]) / 2) * parPixel];
      setVue((v) => zoomerAutour({ ...v, x: v.x + dx, y: v.y + dy }, ecartAvant > 0 ? ecart / ecartAvant : 1, milieu, cadre, taille));
    } else {
      setVue((v) => bornerVue({ ...v, x: v.x + (ici[0] - avant[0]) * parPixel, y: v.y + (ici[1] - avant[1]) * parPixel }, cadre, taille));
    }
  };

  const surFin = (evenement: PointerEvent<SVGSVGElement>) => {
    doigts.current.delete(evenement.pointerId);
    if (doigts.current.size === 0) setGeste(false);
  };

  return {
    vue,
    geste,
    ecran,
    agrandie: vue.echelle > 1,
    /** Vrai juste après un glissement : le clic qui le suit ne choisit pas de wilaya. */
    vientDeGlisser: () => glisse.current,
    avant: () => {
      const { cadre, taille } = mesurer();
      setVue((v) => zoomAvant(v, wilaya, cadre, taille));
    },
    arriere: () => {
      const { cadre, taille } = mesurer();
      setVue((v) => zoomerAutour(v, 1 / PAS_ZOOM, [cadre.x + cadre.largeur / 2, cadre.y + cadre.hauteur / 2], cadre, taille));
    },
    entiere: () => setVue(VUE_ENTIERE),
    gestes: {
      onPointerDown: surAppui,
      onPointerMove: surDeplacement,
      onPointerUp: surFin,
      onPointerCancel: surFin,
      onDoubleClick: (evenement: { clientX: number; clientY: number }) => zoomer(PAS_ZOOM, evenement.clientX, evenement.clientY),
    },
  };
}
