import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageAffichee } from "@/hooks/use-page-affichee";
import { tourAutorise, urlTour3D } from "@/lib/tours-3d";
import { cn } from "@/lib/utils";

type Connexion = { saveData?: boolean; effectiveType?: string };

/**
 * Tour à 360° d'une donnée 3D, posé sur son illustration (parent en `relative`) : l'image reste dessous et la vidéo
 * n'apparaît qu'une fois lancée. Elle n'est demandée que visible à l'écran, et s'arrête dès qu'elle en sort.
 */
export function Tour3D({ slug, taille, avecBouton = false, className }: { slug: string; taille: "grande" | "petite"; avecBouton?: boolean; className?: string }) {
  const { t } = useTranslation();
  const affichee = usePageAffichee();
  const [telephone, setTelephone] = useState(false);
  // Téléphone : la version légère suffit à la largeur de l'écran (1,4 Mo au lieu de 5).
  const url = urlTour3D(slug, telephone ? "petite" : taille);
  const zone = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [demandee, setDemandee] = useState(false);
  const [visible, setVisible] = useState(false);
  const [enPause, setEnPause] = useState(false);
  const [lancee, setLancee] = useState(false);

  useEffect(() => {
    const element = zone.current;
    if (!urlTour3D(slug) || !affichee || !element || typeof IntersectionObserver === "undefined") return;
    const connexion = (navigator as Navigator & { connection?: Connexion }).connection;
    const animationsReduites = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!tourAutorise({ animationsReduites, economie: connexion?.saveData, reseau: connexion?.effectiveType })) return;
    setTelephone(window.matchMedia("(max-width: 639px)").matches);
    const observateur = new IntersectionObserver(
      ([entree]) => {
        setVisible(entree.isIntersecting);
        if (entree.isIntersecting) setDemandee(true);
      },
      { threshold: 0.4 }
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [slug, affichee]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // React ne pose pas l'attribut « muted », que Safari exige pour lancer une vidéo sans geste.
    element.muted = true;
    // Lecture refusée (mode économie d'énergie d'un iPhone) : l'image reste, sans erreur.
    if (visible && !enPause) element.play().catch(() => undefined);
    else element.pause();
  }, [visible, enPause, demandee]);

  if (!url) return null;
  return (
    <div ref={zone} className="pointer-events-none absolute inset-0">
      {demandee && (
        <video
          ref={video}
          src={url}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden
          tabIndex={-1}
          onPlaying={() => setLancee(true)}
          className={cn("h-full w-full object-cover transition-[transform,opacity] duration-500 motion-reduce:transition-none", className, lancee ? "opacity-100" : "opacity-0")}
        />
      )}
      {avecBouton && lancee && (
        <button
          type="button"
          onClick={() => setEnPause((avant) => !avant)}
          aria-label={t(enPause ? "fiche.tour3d.reprendre" : "fiche.tour3d.pause")}
          className="pointer-events-auto absolute bottom-3 end-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {enPause ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
        </button>
      )}
    </div>
  );
}
