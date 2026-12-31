import { useTranslation } from "react-i18next";
import { useLangue } from "@/hooks/use-langue";
import { localeNombres } from "@/lib/fichiers";
import { nomBanque, urlLogoBanque } from "@/lib/logos-banques";
import { cn } from "@/lib/utils";

interface FiltreBanquesProps {
  banques: { cle: string; nombre: number }[];
  choix: string | null;
  onChoix: (cle: string | null) => void;
}

const PASTILLE = "flex h-11 shrink-0 items-center gap-2 rounded-full border bg-background text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const CHOISIE = "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200";

/** Rangée de logos au-dessus de la carte : toucher une banque ne garde que ses agences, la toucher encore les remet toutes. */
export function FiltreBanques({ banques, choix, onChoix }: FiltreBanquesProps) {
  const { t } = useTranslation();
  const langue = useLangue();
  const nombres = new Intl.NumberFormat(localeNombres(langue));
  return (
    <div
      role="group"
      aria-label={t("carteBanques.titre")}
      className="mb-3 flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden"
    >
      <button type="button" aria-pressed={choix === null} onClick={() => onChoix(null)} className={cn(PASTILLE, "px-4", choix === null ? CHOISIE : "hover:border-emerald-600")}>
        {t("carteBanques.toutes")}
      </button>
      {banques.map(({ cle, nombre }) => {
        const nom = nomBanque(cle, langue);
        const logo = urlLogoBanque(cle);
        const choisie = choix === cle;
        return (
          <button
            key={cle}
            type="button"
            aria-pressed={choisie}
            aria-label={`${nom} (${nombres.format(nombre)})`}
            title={nom}
            onClick={(evenement) => {
              onChoix(choisie ? null : cle);
              // Une fois le nom affiché : la pastille élargie reste entière à l'écran.
              const pastille = evenement.currentTarget;
              requestAnimationFrame(() => pastille.scrollIntoView({ block: "nearest", inline: "nearest" }));
            }}
            className={cn(PASTILLE, "ps-1 pe-3", choisie ? CHOISIE : "hover:border-emerald-600")}
          >
            {logo ? (
              // Le logo tient entier dans le rond : jamais rogné.
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white">
                <img src={logo} alt="" width={25} height={25} className="h-[25px] w-[25px] object-contain" />
              </span>
            ) : (
              <span className="ps-2">{nom}</span>
            )}
            {choisie && logo && <span dir="auto" className="whitespace-nowrap">{nom}</span>}
            <span className={cn("tabular-nums", !choisie && "font-medium text-muted-foreground")}>{nombres.format(nombre)}</span>
          </button>
        );
      })}
    </div>
  );
}
