import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePageAffichee } from "@/hooks/use-page-affichee";
import { debutRotation, rotationSuivante, type EcoleAccueil } from "@/lib/accueil-communaute";

// Côte à côte, sans chevauchement : un logo doit rester lisible. Un peu plus larges que hautes, pour les logos en toutes
// lettres. Toujours la même taille : rien ne bouge autour quand un logo en remplace un autre.
export const CLASSES_CASE =
  "relative inline-block h-10 w-11 sm:w-[3.25rem] shrink-0 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-border transition-transform duration-300 group-hover:-translate-y-0.5";

/** Les écoles se lisent d'abord, puis une case change à chaque pas. */
const ATTENTE_DEPART_MS = 2600;
const PAS_MS = 1500;

/** Une case : l'ancien logo sort par le haut pendant que le nouveau monte. */
const Case = ({ logo, className, style, onIllisible }: { logo: EcoleAccueil; className: string; style: CSSProperties; onIllisible: (url: string) => void }) => {
  const [pile, setPile] = useState<{ actuel: EcoleAccueil; sortant: EcoleAccueil | null }>({ actuel: logo, sortant: null });
  const [aTourne, setATourne] = useState(false);
  if (pile.actuel.logo_url !== logo.logo_url) {
    setPile({ actuel: logo, sortant: pile.actuel });
    setATourne(true);
  }
  const image = (l: EcoleAccueil, classes: string, fin?: () => void) => (
    <span key={l.logo_url} className={`absolute inset-0 grid place-items-center p-1 ${classes}`} onAnimationEnd={fin}>
      <img src={l.logo_url} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => onIllisible(l.logo_url)} className="max-h-8 max-w-full object-contain" />
    </span>
  );
  return (
    <span title={logo.sigle ?? logo.nom} className={`${CLASSES_CASE} ${className}`} style={style}>
      {pile.sortant && image(pile.sortant, "animate-logo-sort", () => setPile((p) => ({ ...p, sortant: null })))}
      {image(pile.actuel, aTourne ? "animate-logo-entre" : "")}
    </span>
  );
};

/**
 * Quatre cases : les premiers logos (les écoles), puis les suivants prennent leur place, une case après l'autre.
 * Ne tourne que si c'est visible : jamais avec « réduire les animations », onglet caché, hors écran ou sous la souris.
 */
export const LogosQuiTournent = ({ logos, entree, retard }: { logos: EcoleAccueil[]; entree: string; retard: (rang: number) => CSSProperties }) => {
  const [rotation, setRotation] = useState(() => debutRotation(logos.length));
  const [illisibles, setIllisibles] = useState<ReadonlySet<string>>(new Set());
  const cadre = useRef<HTMLSpanElement>(null);
  const affichee = usePageAffichee();
  const noterIllisible = (url: string) => setIllisibles((avant) => (avant.has(url) ? avant : new Set(avant).add(url)));

  useEffect(() => {
    const element = cadre.current;
    if (!affichee || !element || logos.length <= rotation.cases.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    let survol = false;
    let fini = false;
    // Un logo n'entre qu'une fois chargé : jamais de case vide.
    const prets = new Set<string>();
    const precharger = () =>
      logos.forEach(({ logo_url }) => {
        const image = new Image();
        image.referrerPolicy = "no-referrer";
        image.onload = () => prets.add(logo_url);
        image.src = logo_url;
      });
    const observateur = new IntersectionObserver(([entree]) => (visible = entree.isIntersecting));
    observateur.observe(element);
    const ligne = element.closest<HTMLElement>(".group") ?? element;
    const entrer = () => (survol = true);
    const sortir = () => (survol = false);
    ligne.addEventListener("pointerenter", entrer);
    ligne.addEventListener("pointerleave", sortir);
    let minuteur: number | undefined;
    const depart = window.setTimeout(() => {
      if (fini) return;
      precharger();
      minuteur = window.setInterval(() => {
        if (!visible || survol || document.hidden) return;
        setRotation((r) => rotationSuivante(r, logos.length, (rang) => prets.has(logos[rang].logo_url)));
      }, PAS_MS);
    }, ATTENTE_DEPART_MS - PAS_MS);
    return () => {
      fini = true;
      window.clearTimeout(depart);
      window.clearInterval(minuteur);
      observateur.disconnect();
      ligne.removeEventListener("pointerenter", entrer);
      ligne.removeEventListener("pointerleave", sortir);
    };
  }, [affichee, logos, rotation.cases.length]);

  return (
    <span ref={cadre} className="flex flex-wrap gap-2" aria-hidden="true">
      {rotation.cases.map((rang, i) =>
        illisibles.has(logos[rang].logo_url) ? null : <Case key={i} logo={logos[rang]} className={entree} style={retard(i)} onIllisible={noterIllisible} />
      )}
    </span>
  );
};
