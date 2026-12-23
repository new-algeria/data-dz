import { MapPinned, MessageCircleQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AvatarDjazAI, NomDjazAI, ReponseMarkdown } from "@/components/djazai/ContenuDjazAI";
import { versDjazai, type CorpsReponseDjazAI } from "@/lib/djazai";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** Carte « réponse » en tête des résultats d'une recherche. */
export const CarteReponseRecherche = ({ reponse, question, onOuvrir, className }: { reponse: CorpsReponseDjazAI; question: string; onOuvrir?: () => void; className?: string }) => {
  const { t } = useTranslation();
  const donnee = reponse.sources[0];
  return (
    <div role="status" className={cn("border-s-4 border-[#2f80ed] bg-[#2f80ed]/5 px-4 py-3 text-start dark:bg-[#2f80ed]/10", className)}>
      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <AvatarDjazAI className="h-5 w-5" />
        <NomDjazAI className="text-foreground" />
        {donnee?.source_nom && <span className="truncate font-normal">{t("navbar.reponseSource", { source: donnee.source_nom })}</span>}
      </div>
      <div className="mt-1 text-foreground">
        <ReponseMarkdown contenu={reponse.answer_markdown} onOuvrir={onOuvrir} />
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
        {donnee && (
          <Link to={routes.donnee(donnee.id, reponse.zone)} onClick={onOuvrir} className="inline-flex min-h-8 items-center gap-1.5 text-emerald-700 hover:underline dark:text-emerald-400">
            <MapPinned className="h-4 w-4" aria-hidden />
            {t(reponse.zone ? "navbar.reponseCarte" : "navbar.reponseFiche")}
          </Link>
        )}
        <Link {...versDjazai(question)} onClick={onOuvrir} className="inline-flex min-h-8 items-center gap-1.5 text-[#1f6fd6] hover:underline dark:text-[#7db4ff]">
          <MessageCircleQuestion className="h-4 w-4" aria-hidden />
          {t("navbar.reponseContinuer")}
        </Link>
      </div>
    </div>
  );
};
