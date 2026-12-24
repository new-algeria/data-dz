import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface FenetreProps {
  ouverte: boolean;
  onFermer: () => void;
  titre: ReactNode;
  texte?: ReactNode;
  children: ReactNode;
}

/** Fenêtre de « Mon profil » : panneau qui monte du bas sur téléphone, fenêtre centrée à partir de `sm`. */
export const Fenetre = ({ ouverte, onFermer, titre, texte, children }: FenetreProps) => {
  const { t } = useTranslation();
  const contenu = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={ouverte} onOpenChange={(ouvrir) => !ouvrir && onFermer()}>
      <DialogContent
        ref={contenu}
        tabIndex={-1}
        {...(texte ? {} : { "aria-describedby": undefined })}
        // Pas de champ choisi d'office : sur téléphone, le clavier cacherait la fenêtre.
        onOpenAutoFocus={(evenement) => {
          evenement.preventDefault();
          contenu.current?.focus();
        }}
        className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] content-start overflow-y-auto overscroll-contain rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] !outline-none max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=closed]:slide-out-to-left-0 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=open]:slide-in-from-left-0 sm:max-w-[460px] sm:rounded-3xl sm:p-7 [&>button:last-child]:hidden"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1 text-start">
            <DialogTitle className="text-xl font-bold">{titre}</DialogTitle>
            {texte && <DialogDescription>{texte}</DialogDescription>}
          </div>
          <DialogClose
            aria-label={t("profil.fermer")}
            className="-me-1.5 -mt-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <X className="h-5 w-5" aria-hidden />
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
};
