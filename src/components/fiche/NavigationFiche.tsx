import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { SectionFiche } from "@/lib/fiche";

/** Hauteur de l'en-tête du site (64 px) + de cette barre : une section atteinte n'est jamais cachée dessous. */
const DECALAGE = 120;

const animationsReduites = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Téléphone et tablette (sous `md`) : barre collante sous l'en-tête du site pour sauter aux sections de la fiche
 * (Carte · Aperçu · Fichiers · Commentaires). La section en cours est mise en avant pendant le défilement.
 */
export const NavigationFiche = ({ sections }: { sections: SectionFiche[] }) => {
  const { t } = useTranslation();
  const [active, setActive] = useState<string | null>(null);
  // La liste est recréée à chaque rendu de la fiche : on ne relance l'écoute que si les sections changent.
  const cle = sections.map((s) => s.id).join(",");

  useEffect(() => {
    // Section en cours = la dernière dont le haut est passé sous la barre ; tout en bas de la page, la dernière.
    const ids = cle ? cle.split(",") : [];
    let image = 0;
    const calculer = () => {
      image = 0;
      const bas = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let courante: string | null = null;
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= DECALAGE + 16) courante = id;
      }
      setActive(bas ? ids[ids.length - 1] ?? courante : courante);
    };
    const surDefilement = () => {
      if (!image) image = window.requestAnimationFrame(calculer);
    };
    calculer();
    window.addEventListener("scroll", surDefilement, { passive: true });
    return () => {
      window.removeEventListener("scroll", surDefilement);
      if (image) window.cancelAnimationFrame(image);
    };
  }, [cle]);

  if (sections.length < 2) return null;

  const aller = (id: string) => {
    const cible = document.getElementById(id);
    if (!cible) return;
    window.scrollTo({ top: cible.getBoundingClientRect().top + window.scrollY - DECALAGE + 8, behavior: animationsReduites() ? "auto" : "smooth" });
    setActive(id);
  };

  return (
    <nav
      aria-label={t("fiche.navigation.titre")}
      className="sticky top-16 z-30 border-b border-gray-200/70 bg-white/85 backdrop-blur-lg dark:border-white/10 dark:bg-gray-950/85 md:hidden"
    >
      <ul className="container mx-auto flex gap-1.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.map((section) => (
          <li key={section.id} className="shrink-0">
            <a
              href={`#${section.id}`}
              onClick={(evenement) => {
                evenement.preventDefault();
                aller(section.id);
              }}
              aria-current={active === section.id ? "location" : undefined}
              className={cn(
                "flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                active === section.id
                  ? "bg-emerald-700 text-white"
                  : "bg-muted/70 text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`fiche.navigation.${section.cle}`)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
