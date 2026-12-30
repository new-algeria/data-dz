import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDepasse } from "@/hooks/use-depasse";
import { cn } from "@/lib/utils";
import type { SectionFiche } from "@/lib/fiche";
import { RappelTitre, type DonneeRappelee } from "./RappelTitre";

/** Hauteur de l'en-tête du site (64 px) + de cette barre : une section atteinte n'est jamais cachée dessous. */
const DECALAGE = 120;

/** Position dans la page, sans les décalages d'animation (les sections arrivent 20 px plus bas, `whileInView`). */
const hautDansLaPage = (element: HTMLElement): number => {
  let haut = 0;
  for (let e: HTMLElement | null = element; e; e = e.offsetParent as HTMLElement | null) haut += e.offsetTop;
  return haut;
};

const animationsReduites = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

interface NavigationFicheProps {
  sections: SectionFiche[];
  donnee: DonneeRappelee;
  /** Faux pour une donnée non redistribuable ou sans fichier : pas de bouton « Télécharger ». */
  telechargeable: boolean;
}

/**
 * Barre collante sous l'en-tête du site, avec les sections de la fiche (Carte · Aperçu · Fichiers · Commentaires) ;
 * la section en cours est mise en avant pendant le défilement.
 * - Sous `md` : toujours là, les sections seulement (le titre prend la place du logo dans `Navbar`).
 * - À partir de `md` : n'apparaît qu'une fois l'en-tête de la fiche passé, avec la miniature, le titre et
 *   « Télécharger ». Posée par-dessus la page (`fixed`) : son arrivée ne décale rien.
 */
export const NavigationFiche = ({ sections, donnee, telechargeable }: NavigationFicheProps) => {
  const { t } = useTranslation();
  const [active, setActive] = useState<string | null>(null);
  const depasse = useDepasse("entete-fiche");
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

  const aller = (id: string) => {
    const cible = document.getElementById(id);
    if (!cible) return;
    if (cible instanceof HTMLDetailsElement) cible.open = true;
    window.scrollTo({ top: hautDansLaPage(cible) - DECALAGE - 8, behavior: animationsReduites() ? "auto" : "smooth" });
    setActive(id);
  };

  const liens = sections.map((section) => (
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
          active === section.id ? "bg-emerald-700 text-white" : "bg-muted/70 text-muted-foreground hover:text-foreground"
        )}
      >
        {t(`fiche.navigation.${section.cle}`)}
      </a>
    </li>
  ));
  const fond = "border-b border-gray-200/70 bg-white/85 backdrop-blur-lg dark:border-white/10 dark:bg-gray-950/85";

  return (
    <>
      {sections.length > 1 && (
        <nav aria-label={t("fiche.navigation.titre")} className={cn("sticky top-16 z-30 md:hidden", fond)}>
          <ul className="container mx-auto flex gap-1.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{liens}</ul>
        </nav>
      )}

      {depasse && (
        <div
          data-barre-fiche
          className={cn("fixed inset-x-0 top-16 z-30 hidden shadow-sm animate-in fade-in slide-in-from-top-3 duration-200 motion-reduce:animate-none md:block", fond)}
        >
          <div className="container mx-auto flex h-14 items-center gap-4 px-4">
            <RappelTitre donnee={donnee} className="flex-1" classeTitre="truncate text-[15px]" />
            {sections.length > 1 && (
              <nav aria-label={t("fiche.navigation.titre")} className="hidden shrink-0 lg:block">
                <ul className="flex gap-1.5">{liens}</ul>
              </nav>
            )}
            {telechargeable && (
              <Button
                size="sm"
                // Clique le bouton de l'en-tête de la fiche : même parcours (connexion, format, soutien, confettis).
                onClick={() => document.querySelector<HTMLButtonElement>("[data-telecharger-principal]")?.click()}
                className="h-9 shrink-0 gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-white hover:bg-emerald-800"
              >
                <Download className="h-4 w-4" aria-hidden />
                {t("fiche.telecharger")}
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
