import { Coffee, Download, Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formaterNombre } from "@/lib/fichiers";
import { useLangue } from "@/hooks/use-langue";
import { URL_KOFI } from "@/lib/soutien";

interface InvitationSoutienProps {
  /** Nombre de téléchargements lancés depuis ce navigateur (5, 10, 15…). */
  nombre: number;
  /** Lance le téléchargement demandé (appelé dans les deux cas : le téléchargement n'est jamais bloqué). */
  onContinuer: () => void;
}

/**
 * Invitation à soutenir data-dz, affichée tous les 5 téléchargements avant que le téléchargement démarre
 * (dans `DialogueTelechargement` et le bouton direct de l'en-tête de fiche). « Soutenir » ouvre Ko-fi dans un
 * nouvel onglet puis lance le téléchargement ; « Télécharger » le lance tout de suite.
 */
export const InvitationSoutien = ({ nombre, onContinuer }: InvitationSoutienProps) => {
  const { t } = useTranslation();
  const langue = useLangue();

  const soutenir = () => {
    window.open(URL_KOFI, "_blank", "noopener,noreferrer");
    onContinuer();
  };

  return (
    <div className="flex flex-col items-center px-1 py-2 text-center animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none">
      <div className="relative mb-5 mt-1">
        <span className="absolute -inset-4 rounded-full bg-rose-400/25 blur-xl motion-safe:animate-pulse" aria-hidden />
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-rose-50 to-white shadow-lg ring-1 ring-rose-200 dark:from-rose-500/15 dark:to-transparent dark:ring-rose-500/30">
          <Heart className="h-10 w-10 fill-rose-500 text-rose-500 motion-safe:animate-[soutien-battement_1.6s_ease-in-out_infinite]" aria-hidden />
        </span>
      </div>

      <DialogTitle className="text-2xl font-extrabold tracking-tight text-foreground">{t("soutien.invitation.titre")}</DialogTitle>
      <DialogDescription asChild>
        <div className="mt-3 max-w-sm space-y-2 text-[15px] leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">{t("soutien.invitation.compteur", { nombre: formaterNombre(nombre, langue) })}</p>
          <p>{t("soutien.invitation.texte")}</p>
        </div>
      </DialogDescription>

      <div className="mt-6 flex w-full max-w-sm flex-col gap-2">
        <button
          type="button"
          onClick={soutenir}
          className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-rose-600 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-rose-900/20 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          <Coffee className="h-5 w-5 transition-transform group-hover:-rotate-12 motion-reduce:transition-none" aria-hidden />
          {t("soutien.invitation.soutenir")}
        </button>
        <button
          type="button"
          onClick={onContinuer}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Download className="h-4 w-4" aria-hidden />
          {t("soutien.invitation.continuer")}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("soutien.invitation.note")}</p>
    </div>
  );
};
