import { useEffect, useRef } from "react";
import {
  COULEURS_FAMILLES,
  ecartAngle,
  etoileSous,
  projeter,
  rotationVers,
  TANGAGE_MAX,
  voisines,
  type Constellation,
  type FamilleSource,
  type PointEcran,
  type Vue,
} from "@/lib/constellation";

interface CielDonneesProps {
  constellation: Constellation;
  /** Nom court de chaque étoile, dans l'ordre de `constellation.etoiles`. */
  noms: string[];
  selection: number | null;
  onSelection: (indice: number | null) => void;
  /** Une seule famille de sources mise en avant. */
  famille: FamilleSource | null;
  /** Place prise par le panneau (pixels) : le ciel se centre dans ce qui reste. */
  marges: { gauche: number; droite: number; bas: number };
  description: string;
}

/** Au plus autant de noms autour de l'étoile choisie (la plus reliée en a plus de 40). */
const NOMS_VOISINES = 12;
const NOMS_AU_REPOS = 9;
/** Angle (radians) dont l'étoile choisie s'écarte du centre. */
const DE_COTE = 0.6;

/** Halo d'une couleur, dessiné une fois puis recopié (bien plus rapide qu'un dégradé par étoile et par image). */
function halo(couleur: string): HTMLCanvasElement {
  const toile = document.createElement("canvas");
  toile.width = toile.height = 64;
  const c = toile.getContext("2d");
  if (c) {
    const d = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, couleur);
    d.addColorStop(0.35, `${couleur}55`);
    d.addColorStop(1, `${couleur}00`);
    c.fillStyle = d;
    c.fillRect(0, 0, 64, 64);
  }
  return toile;
}

/**
 * Le ciel, dessiné sur un canvas 2D (la 3D est une simple projection, voir `constellation.ts`). Tourne doucement ;
 * glisser pour tourner, molette ou deux doigts pour zoomer, toucher une étoile pour la choisir. Des impulsions vont
 * de la donnée lue vers la donnée calculée. « Réduire les animations » : rien ne bouge tout seul.
 */
export const CielDonnees = ({ constellation, noms, selection, onSelection, famille, marges, description }: CielDonneesProps) => {
  const toile = useRef<HTMLCanvasElement>(null);
  // Lu par la boucle de dessin : changer une prop ne relance pas l'animation.
  const props = useRef({ noms, selection, onSelection, famille, marges });
  const redessiner = useRef<() => void>(() => undefined);

  useEffect(() => {
    props.current = { noms, selection, onSelection, famille, marges };
    redessiner.current();
  }, [noms, selection, onSelection, famille, marges]);

  useEffect(() => {
    const canvas = toile.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const { etoiles, calculs, memeSource } = constellation;
    const reduire = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const police = getComputedStyle(document.body).fontFamily || "sans-serif";
    const halos = Object.fromEntries(Object.entries(COULEURS_FAMILLES).map(([cle, couleur]) => [cle, halo(couleur)])) as Record<FamilleSource, HTMLCanvasElement>;
    const poussiere = Array.from({ length: 160 }, (_, i) => ({ x: (i * 0.61803) % 1, y: (i * 0.75487) % 1, a: 0.08 + ((i * 37) % 10) / 45 }));

    let largeur = 0;
    let hauteur = 0;
    const vue: Vue = { lacet: 0.5, tangage: 0.25, cx: 0, cy: 0, rayon: 0 };
    let zoom = 1;
    let vitesse = 0;
    let points: PointEcran[] = [];
    let survol: number | null = null;
    let selectionVue: number | null = null;
    let cible: { lacet: number; tangage: number } | null = null;
    let image = 0;
    let precedente = 0;
    const debut = performance.now();

    const cadrer = (immediat: boolean, dt: number) => {
      const { gauche, droite, bas } = props.current.marges;
      const l = largeur - gauche - droite;
      const h = hauteur - bas;
      const haut = 56;
      const but = { cx: gauche + l / 2, cy: haut + (h - haut) / 2, rayon: Math.max(90, Math.min(l * 0.46, (h - haut) * 0.42)) * zoom };
      const k = immediat || reduire ? 1 : 1 - Math.exp(-dt / 180);
      vue.cx += (but.cx - vue.cx) * k;
      vue.cy += (but.cy - vue.cy) * k;
      vue.rayon += (but.rayon - vue.rayon) * k;
      return Math.abs(but.cx - vue.cx) + Math.abs(but.cy - vue.cy) + Math.abs(but.rayon - vue.rayon) > 0.5;
    };

    const dimensionner = () => {
      const cadre = canvas.getBoundingClientRect();
      const densite = Math.min(2, window.devicePixelRatio || 1);
      largeur = cadre.width;
      hauteur = cadre.height;
      canvas.width = Math.round(largeur * densite);
      canvas.height = Math.round(hauteur * densite);
      c.setTransform(densite, 0, 0, densite, 0, 0);
      cadrer(true, 0);
      demander();
    };

    const dessiner = (maintenant: number) => {
      image = 0;
      const dt = Math.min(64, maintenant - (precedente || maintenant));
      precedente = maintenant;
      const { selection: choisie, famille: filtre, noms: libelles } = props.current;

      if (choisie !== selectionVue) {
        selectionVue = choisie;
        vitesse = 0;
        // L'étoile du centre est déjà face à nous : inutile de tourner.
        cible = null;
        if (choisie !== null && Math.hypot(etoiles[choisie].x, etoiles[choisie].y, etoiles[choisie].z) > 0.05) {
          // Devant, mais un peu de côté : pile en face, elle cacherait l'étoile du centre et leur trait.
          const face = rotationVers(etoiles[choisie]);
          cible = { lacet: face.lacet - DE_COTE, tangage: face.tangage - DE_COTE / 2 };
        }
      }
      const bouge = cadrer(false, dt);
      if (cible) {
        const k = reduire ? 1 : 1 - Math.exp(-dt / 220);
        const dl = ecartAngle(vue.lacet, cible.lacet);
        vue.lacet += dl * k;
        vue.tangage += (cible.tangage - vue.tangage) * k;
        if (Math.abs(dl) < 0.003 && Math.abs(cible.tangage - vue.tangage) < 0.003) cible = null;
      } else if (!glisse) {
        vue.lacet += vitesse * dt;
        vitesse *= Math.exp(-dt / 400);
        if (!reduire && choisie === null && survol === null) vue.lacet += dt * 0.00007;
      }

      const entree = reduire ? 1 : Math.min(1, (maintenant - debut) / 1400);
      const ouverture = 1 - (1 - entree) ** 3;
      points = etoiles.map((etoile) => projeter({ x: etoile.x * ouverture, y: etoile.y * ouverture, z: etoile.z * ouverture }, vue));

      const visee = choisie ?? survol;
      const reliees = visee === null ? null : voisines(constellation, visee);
      const eclat = (i: number) => {
        const base = 0.45 + 0.55 * ((points[i].profondeur + 1) / 2);
        if (reliees) return reliees.has(i) ? 1 : 0.13 * base;
        if (filtre) return etoiles[i].famille === filtre ? 1 : 0.1 * base;
        return base;
      };

      c.clearRect(0, 0, largeur, hauteur);
      c.fillStyle = "#ffffff";
      for (const grain of poussiere) {
        c.globalAlpha = grain.a;
        const x = (((grain.x * largeur - vue.lacet * 40) % largeur) + largeur) % largeur;
        c.fillRect(x, grain.y * hauteur, 1.3, 1.3);
      }

      // Même source : traits fins.
      c.lineWidth = 1;
      for (const { de, vers } of memeSource) {
        c.globalAlpha = 0.18 * ouverture * Math.min(eclat(de), eclat(vers));
        c.strokeStyle = COULEURS_FAMILLES[etoiles[de].famille];
        c.beginPath();
        c.moveTo(points[de].x, points[de].y);
        c.lineTo(points[vers].x, points[vers].y);
        c.stroke();
      }

      // Calculs : traits lumineux, de la donnée lue vers la donnée calculée, avec une impulsion.
      c.globalCompositeOperation = "lighter";
      calculs.forEach(({ de, vers }, k) => {
        const a = points[de];
        const b = points[vers];
        const actif = visee !== null && (de === visee || vers === visee);
        const dansFiltre = !reliees && filtre !== null && (etoiles[de].famille === filtre || etoiles[vers].famille === filtre);
        const force = reliees ? (actif ? 0.85 : 0.03) : filtre ? (dansFiltre ? 0.4 : 0.03) : 0.14 + 0.24 * eclat(vers);
        const trait = c.createLinearGradient(a.x, a.y, b.x, b.y);
        trait.addColorStop(0, COULEURS_FAMILLES[etoiles[de].famille]);
        trait.addColorStop(1, COULEURS_FAMILLES[etoiles[vers].famille]);
        c.globalAlpha = force * ouverture;
        c.strokeStyle = trait;
        c.lineWidth = actif ? 1.8 : 1.1;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
        if (reduire || force < 0.1) return;
        const t = (maintenant / (actif ? 1500 : 3800) + k * 0.381966) % 1;
        const taille = actif ? 13 : 8;
        c.globalAlpha = Math.min(1, force * 2.4) * Math.sin(Math.PI * t) * ouverture;
        c.drawImage(halos[etoiles[vers].famille], a.x + (b.x - a.x) * t - taille / 2, a.y + (b.y - a.y) * t - taille / 2, taille, taille);
      });

      // Étoiles, du fond vers l'avant.
      const ordre = points.map((_, i) => i).sort((i, j) => points[i].profondeur - points[j].profondeur);
      for (const i of ordre) {
        const { x, y, echelle } = points[i];
        const r = etoiles[i].rayon * echelle * (i === visee ? 1.25 : 1);
        const force = eclat(i) * ouverture;
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = force * 0.75;
        const large = r * 6.5;
        c.drawImage(halos[etoiles[i].famille], x - large / 2, y - large / 2, large, large);
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = force;
        c.fillStyle = COULEURS_FAMILLES[etoiles[i].famille];
        c.beginPath();
        c.arc(x, y, r, 0, 2 * Math.PI);
        c.fill();
        c.globalAlpha = force * 0.85;
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(x, y, r * 0.45, 0, 2 * Math.PI);
        c.fill();
        if (i === choisie) {
          c.globalAlpha = 1;
          c.strokeStyle = "#ffffff";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x, y, r + 6, 0, 2 * Math.PI);
          c.stroke();
        }
      }

      // Noms : l'étoile visée et ses voisines les plus proches, sinon les plus grosses de devant ; jamais l'un sur l'autre.
      const parPriorite = reliees
        ? [visee as number, ...[...reliees].filter((i) => i !== visee).sort((i, j) => points[j].profondeur - points[i].profondeur).slice(0, NOMS_VOISINES)]
        : etoiles
            .map((_, i) => i)
            .filter((i) => points[i].profondeur > -0.15 && (!filtre || etoiles[i].famille === filtre))
            .sort((i, j) => etoiles[j].rayon - etoiles[i].rayon)
            .slice(0, NOMS_AU_REPOS);
      const places: { x1: number; y1: number; x2: number; y2: number }[] = [];
      c.textAlign = "center";
      c.textBaseline = "top";
      c.lineJoin = "round";
      if (entree === 1) {
        for (const i of parPriorite) {
          const { x: xEtoile, y, echelle } = points[i];
          const fort = i === visee;
          c.font = `${fort ? 700 : 500} ${fort ? 15 : 12.5}px ${police}`;
          const demi = c.measureText(libelles[i]).width / 2;
          // Une étoile près du bord garde son nom entier à l'écran.
          const x = Math.max(demi + 8, Math.min(largeur - demi - 8, xEtoile));
          const haut = y + etoiles[i].rayon * echelle + (i === choisie ? 11 : 6);
          const boite = { x1: x - demi - 4, y1: haut - 2, x2: x + demi + 4, y2: haut + (fort ? 20 : 16) };
          if (!fort && places.some((p) => p.x1 < boite.x2 && p.x2 > boite.x1 && p.y1 < boite.y2 && p.y2 > boite.y1)) continue;
          places.push(boite);
          c.globalAlpha = 0.85;
          c.strokeStyle = "#060b1a";
          c.lineWidth = 4;
          c.strokeText(libelles[i], x, haut);
          c.globalAlpha = fort ? 1 : 0.88;
          c.fillStyle = "#ffffff";
          c.fillText(libelles[i], x, haut);
        }
      }
      c.globalAlpha = 1;
      if (!reduire || bouge || cible || Math.abs(vitesse) > 1e-5) demander();
      else precedente = 0;
    };

    function demander() {
      if (!image) image = window.requestAnimationFrame(dessiner);
    }

    // ---------------------------------------------------------------- Gestes
    const doigts = new Map<number, { x: number; y: number }>();
    let glisse = false;
    let depart: { x: number; y: number } | null = null;
    let dernier = 0;
    const lire = (e: PointerEvent) => {
      const cadre = canvas.getBoundingClientRect();
      return { x: e.clientX - cadre.left, y: e.clientY - cadre.top };
    };
    const zoomer = (facteur: number) => {
      zoom = Math.max(0.7, Math.min(3.2, zoom * facteur));
      demander();
    };
    const sous = (p: { x: number; y: number }, marge: number) => etoileSous(points, etoiles.map((e) => e.rayon), p.x, p.y, marge);

    const appuyer = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      const p = lire(e);
      doigts.set(e.pointerId, p);
      depart = doigts.size === 1 ? p : null;
      vitesse = 0;
    };
    const deplacer = (e: PointerEvent) => {
      const p = lire(e);
      const avant = doigts.get(e.pointerId);
      if (!avant) {
        if (e.pointerType !== "mouse") return;
        const dessous = sous(p, 6);
        canvas.style.cursor = dessous === null ? "grab" : "pointer";
        if (dessous !== survol) {
          survol = dessous;
          demander();
        }
        return;
      }
      if (doigts.size === 2) {
        const autre = [...doigts.entries()].find(([id]) => id !== e.pointerId)?.[1];
        if (autre) zoomer(Math.hypot(p.x - autre.x, p.y - autre.y) / Math.max(1, Math.hypot(avant.x - autre.x, avant.y - autre.y)));
        doigts.set(e.pointerId, p);
        return;
      }
      if (!glisse && depart && Math.hypot(p.x - depart.x, p.y - depart.y) > 6) {
        glisse = true;
        survol = null;
        canvas.style.cursor = "grabbing";
      }
      if (glisse) {
        cible = null;
        const parPixel = 1 / Math.max(120, vue.rayon);
        const dl = (p.x - avant.x) * parPixel;
        vue.lacet += dl;
        vue.tangage = Math.max(-TANGAGE_MAX, Math.min(TANGAGE_MAX, vue.tangage + (p.y - avant.y) * parPixel));
        const dt = Math.max(8, e.timeStamp - dernier);
        vitesse = reduire ? 0 : dl / dt;
        demander();
      }
      dernier = e.timeStamp;
      doigts.set(e.pointerId, p);
    };
    const relacher = (e: PointerEvent) => {
      const p = lire(e);
      if (doigts.delete(e.pointerId) && depart && !glisse && e.type === "pointerup") {
        props.current.onSelection(sous(p, e.pointerType === "mouse" ? 6 : 16));
      }
      if (e.timeStamp - dernier > 80) vitesse = 0;
      if (doigts.size === 0) {
        glisse = false;
        canvas.style.cursor = "grab";
      }
      depart = null;
      demander();
    };
    const sortir = () => {
      survol = null;
      demander();
    };
    const molette = (e: WheelEvent) => {
      e.preventDefault();
      zoomer(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    };

    canvas.addEventListener("pointerdown", appuyer);
    canvas.addEventListener("pointermove", deplacer);
    canvas.addEventListener("pointerup", relacher);
    canvas.addEventListener("pointercancel", relacher);
    canvas.addEventListener("pointerleave", sortir);
    canvas.addEventListener("wheel", molette, { passive: false });
    const taille = new ResizeObserver(dimensionner);
    taille.observe(canvas);
    redessiner.current = demander;
    dimensionner();

    return () => {
      taille.disconnect();
      window.cancelAnimationFrame(image);
      redessiner.current = () => undefined;
      canvas.removeEventListener("pointerdown", appuyer);
      canvas.removeEventListener("pointermove", deplacer);
      canvas.removeEventListener("pointerup", relacher);
      canvas.removeEventListener("pointercancel", relacher);
      canvas.removeEventListener("pointerleave", sortir);
      canvas.removeEventListener("wheel", molette);
    };
  }, [constellation]);

  return <canvas ref={toile} role="img" aria-label={description} className="absolute inset-0 h-full w-full cursor-grab touch-none select-none" />;
};
