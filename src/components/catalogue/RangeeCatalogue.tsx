import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useDefilementAuto } from "@/hooks/use-defilement-auto";
import { PAUSE_APRES_GESTE_MS } from "@/lib/navigation-catalogue";

interface RangeeCatalogueProps {
  titre: ReactNode;
  icone?: ReactNode;
  /** Libellé du lien « Voir les N » ; absent : pas de lien. */
  voirTout?: string;
  onVoirTout?: () => void;
  /** Avance seule d'une carte toutes les 4 s quand la rangée est au centre de l'écran (vrai par défaut). */
  defilementAuto?: boolean;
  children: ReactNode;
}

/**
 * Une rangée de cartes qui défile à l'horizontale (au doigt, à la molette ou avec les flèches à partir de `lg`).
 * Chaque enfant est une carte : la largeur de la piste en montre 1,2 sur téléphone, 2 dès 560 px (tablette, fenêtre étroite), 3 sur grand écran.
 */
export function RangeeCatalogue({ titre, icone, voirTout, onVoirTout, defilementAuto = true, children }: RangeeCatalogueProps) {
  const { t, i18n } = useTranslation();
  const piste = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const pauseJusqua = useDefilementAuto(piste, section, defilementAuto);
  const [bords, setBords] = useState({ debut: true, fin: false });
  const rtl = i18n.dir() === "rtl";

  // Flèches grisées au début et à la fin de la rangée (scrollLeft est négatif en arabe).
  useEffect(() => {
    const element = piste.current;
    if (!element) return;
    const mesurer = () => {
      const position = Math.abs(element.scrollLeft);
      setBords({ debut: position < 4, fin: position + element.clientWidth >= element.scrollWidth - 4 });
    };
    mesurer();
    element.addEventListener("scroll", mesurer, { passive: true });
    const observateur = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mesurer);
    observateur?.observe(element);
    return () => {
      element.removeEventListener("scroll", mesurer);
      observateur?.disconnect();
    };
  }, []);

  const defiler = (sens: 1 | -1) => {
    pauseJusqua.current = Date.now() + PAUSE_APRES_GESTE_MS;
    const element = piste.current;
    if (!element) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({ left: sens * (rtl ? -1 : 1) * element.clientWidth * 0.9, behavior: reduit ? "auto" : "smooth" });
  };

  return (
    <section ref={section} className="mb-10">
      <div className="mb-3 flex items-center gap-3">
        <h3 className="flex min-w-0 flex-1 items-center gap-2 text-lg font-bold md:text-xl">
          {icone}
          <span className="truncate">{titre}</span>
        </h3>
        <div className="hidden gap-1 lg:flex">
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => defiler(-1)} disabled={bords.debut} aria-label={t("catalogue.navigation.precedents")}>
            {rtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => defiler(1)} disabled={bords.fin} aria-label={t("catalogue.navigation.suivants")}>
            {rtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </div>
        {voirTout && onVoirTout && (
          <button type="button" onClick={onVoirTout} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
            {voirTout}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </button>
        )}
      </div>
      <div
        ref={piste}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] md:gap-6 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </section>
  );
}

/** Enveloppe d'une carte dans une rangée : largeur fixe et point d'arrêt du défilement. */
export function CaseRangee({ children }: { children: ReactNode }) {
  return <div className="w-[82%] shrink-0 snap-start min-[560px]:w-[46%] md:w-[45%] lg:w-[calc((100%-3rem)/3)]">{children}</div>;
}
