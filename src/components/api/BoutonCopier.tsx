import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BoutonCopierProps {
  texte: string;
  /** Nom du bouton pour les lecteurs d'écran. */
  libelle: string;
  className?: string;
  /** Texte visible à côté de l'icône (sinon icône seule). */
  children?: ReactNode;
}

/** Bouton qui copie un texte (URL, exemple de code) et le confirme. */
export const BoutonCopier = ({ texte, libelle, className, children }: BoutonCopierProps) => {
  const { t } = useTranslation();
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    if (!copie) return;
    const minuteur = window.setTimeout(() => setCopie(false), 2000);
    return () => window.clearTimeout(minuteur);
  }, [copie]);
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      toast.success(t("pageApi.copie"));
    } catch {
      toast.error(t("api.copieImpossible"));
    }
  };
  return (
    <Button
      type="button"
      variant="ghost"
      size={children ? "sm" : "icon"}
      onClick={copier}
      aria-label={libelle}
      title={libelle}
      className={cn(
        "shrink-0 text-violet-700 hover:bg-violet-100 hover:text-violet-900 dark:text-violet-300 dark:hover:bg-violet-500/20 dark:hover:text-violet-100",
        children ? "gap-1.5" : "h-8 w-8",
        className
      )}
    >
      {copie ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      {children}
    </Button>
  );
};
