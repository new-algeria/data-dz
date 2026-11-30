import { Database, Sparkles, Target, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AvatarDjazAI } from "@/components/djazai/ContenuDjazAI";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const ICONES_POINTS = [Target, Database, Zap];

/**
 * DjazAI temporairement fermé (`DJAZAI_EN_TRAVAUX` dans src/lib/djazai.ts) : message « en cours d'amélioration »,
 * affiché dans la bulle et sur la page /djazai à la place de la conversation. Aucun appel à l'API.
 * `compact` : version courte, au-dessus des anciennes conversations de la page.
 */
export const EnTravauxDjazAI = ({ compact = false, onNaviguer }: { compact?: boolean; onNaviguer?: () => void }) => {
  const { t } = useTranslation();
  const points = t("ia.travaux.points", { returnObjects: true }) as string[];

  if (compact) {
    return (
      <div role="status" className="flex items-center gap-3 rounded-2xl border border-[#2f80ed]/25 bg-[#2f80ed]/[0.06] px-4 py-3 text-start">
        <Sparkles className="h-5 w-5 shrink-0 text-[#2f80ed]" aria-hidden />
        <p className="text-sm leading-snug text-foreground">
          <span className="font-semibold">{t("ia.travaux.titre")}</span> <span className="text-muted-foreground">{t("ia.travaux.court")}</span>
        </p>
      </div>
    );
  }

  return (
    <div role="status" className="mx-auto flex w-full max-w-lg flex-col items-center py-6 text-center animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none">
      {/* Logo dans un halo bleu, cercle en pointillés qui tourne, pastille « étincelles ». */}
      <div className="relative mb-6 mt-2">
        <span className="absolute -inset-6 rounded-full bg-[#2f80ed]/20 blur-2xl motion-safe:animate-pulse" aria-hidden />
        <span
          className="absolute -inset-3 rounded-full border-2 border-dashed border-[#2f80ed]/40 motion-safe:animate-[spin_14s_linear_infinite]"
          aria-hidden
        />
        <AvatarDjazAI className="relative h-20 w-20" />
        <span className="absolute -bottom-1 -end-1 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-lg ring-4 ring-background">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
      </div>

      <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#2f80ed]/30 bg-[#2f80ed]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#1d63c7] rtl:tracking-normal dark:text-[#7db2ff]">
        <span className="relative flex h-2 w-2" aria-hidden>
          <span className="absolute inline-flex h-full w-full rounded-full bg-[#2f80ed] opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2f80ed]" />
        </span>
        {t("ia.travaux.badge")}
      </span>

      <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
        {t("ia.travaux.titre")}
      </h2>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">{t("ia.travaux.texte")}</p>

      {/* Barre de progression continue : on y travaille. */}
      <div className="mt-6 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#2f80ed]/15" aria-hidden>
        <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-[#2f80ed]/0 via-[#2f80ed] to-[#2f80ed]/0 motion-safe:animate-[djazai-travaux-barre_2.2s_ease-in-out_infinite] rtl:-scale-x-100" />
      </div>

      <ul className="mt-6 grid w-full gap-2 text-start sm:grid-cols-3">
        {points.map((point, indice) => {
          const Icone = ICONES_POINTS[indice] ?? Sparkles;
          return (
            <li
              key={point}
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground shadow-sm sm:flex-col sm:items-start sm:gap-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2f80ed]/10 text-[#2f80ed]">
                <Icone className="h-4 w-4" aria-hidden />
              </span>
              {point}
            </li>
          );
        })}
      </ul>

      <p className="mt-6 text-sm font-medium text-foreground">{t("ia.travaux.patience")}</p>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link
          to={`${routes.accueil}#catalog`}
          onClick={onNaviguer}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
        >
          {t("ia.travaux.explorer")}
        </Link>
        <Link
          to={routes.wilayas}
          onClick={onNaviguer}
          className={cn("inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted")}
        >
          {t("ia.travaux.wilayas")}
        </Link>
      </div>
    </div>
  );
};
