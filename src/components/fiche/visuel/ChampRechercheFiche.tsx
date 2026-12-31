import { Loader2, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";

interface ChampRechercheFicheProps {
  valeur: string;
  onChange: (valeur: string) => void;
  indication: string;
  libelle: string;
  /** Recherche commencée avant l'arrivée du fichier. */
  attente: boolean;
}

/** Grand champ de recherche en tête d'une fiche (médicaments, activités). */
export const ChampRechercheFiche = ({ valeur, onChange, indication, libelle, attente }: ChampRechercheFicheProps) => {
  const { t } = useTranslation();
  return (
    <div className="relative max-w-xl">
      <Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="text"
        role="searchbox"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        dir="auto"
        value={valeur}
        onChange={(evenement) => onChange(evenement.target.value)}
        placeholder={indication}
        aria-label={libelle}
        className="!h-14 !w-full !rounded-2xl !border !border-input !bg-background !py-0 !pe-12 !ps-12 !text-lg !text-foreground placeholder:!text-muted-foreground focus:!border-emerald-600 focus:!ring-2 focus:!ring-emerald-600/30 rtl:!text-right"
      />
      {attente ? (
        <Loader2 className="absolute end-4 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
      ) : (
        valeur && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={t("visuel.effacer")}
            className="absolute end-2 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        )
      )}
    </div>
  );
};
