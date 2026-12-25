import { useState } from "react";
import { urlVignetteWilaya } from "@/lib/vignettes-wilayas";
import { cn } from "@/lib/utils";

/** Petite photo carrée d'une wilaya (décorative : le nom est toujours à côté) ; son numéro si elle n'a pas de photo. */
export const VignetteWilaya = ({ code, className }: { code: string; className?: string }) => {
  const [echec, setEchec] = useState<string | null>(null);
  const url = urlVignetteWilaya(code);
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-emerald-50 text-xs font-bold tabular-nums text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
        className
      )}
      aria-hidden
    >
      {url && echec !== url ? <img src={url} alt="" width={40} height={40} loading="lazy" decoding="async" onError={() => setEchec(url)} className="h-full w-full object-cover" /> : code}
    </span>
  );
};
