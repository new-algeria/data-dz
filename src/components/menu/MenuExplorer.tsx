import { useState } from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LienSoutien, LiensDecouvrir, TuilesExplorer } from "@/components/menu/ElementsMenu";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { surClicLien } from "@/lib/menus";

/** Bouton « Explorer » de l'en-tête (à partir de `md`) : les mêmes tuiles que sur téléphone, ouvertes au clic. Icône seule sous `lg`. */
export const MenuExplorer = () => {
  const { t } = useTranslation();
  const [ouvert, setOuvert] = useState(false);

  return (
    <Popover open={ouvert} onOpenChange={setOuvert}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="group h-10 gap-2 rounded-xl px-2.5 text-[15px] font-semibold data-[state=open]:bg-gray-100 dark:data-[state=open]:bg-white/10" aria-label={t("navbar.explorer")}>
          <LayoutGrid className="!h-[18px] !w-[18px] text-emerald-700 dark:text-emerald-400" aria-hidden />
          <span className="hidden lg:inline">{t("navbar.explorer")}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={12}
        collisionPadding={16}
        aria-label={t("navbar.explorer")}
        className="w-[min(50rem,calc(100vw-2rem))] rounded-3xl p-4 shadow-xl"
        onClick={surClicLien(() => setOuvert(false))}
      >
        <nav aria-label={t("navbar.explorer")}>
          <TuilesExplorer className="grid-cols-4 gap-3" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2">
            <LiensDecouvrir />
            <LienSoutien />
          </div>
        </nav>
      </PopoverContent>
    </Popover>
  );
};
