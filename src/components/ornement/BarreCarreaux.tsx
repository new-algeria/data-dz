import { CARREAUX_MAX } from "@/lib/ornements";
import { cn } from "@/lib/utils";

/** Dix carreaux, posés un à un : bleu, vert, bleu… Décoratif : le nombre est toujours écrit à côté. */
export const BarreCarreaux = ({ carreaux, className }: { carreaux: number; className?: string }) => (
  <span className={cn("flex gap-1", className)} aria-hidden>
    {Array.from({ length: CARREAUX_MAX }, (_, i) => (
      <span
        key={i}
        className={cn("h-2 flex-1 rounded-[3px]", i >= carreaux ? "bg-gray-200 dark:bg-white/15" : i % 2 ? "bg-[#1E7A4E] dark:bg-[#35A36F]" : "bg-[#1D5BA6] dark:bg-[#4C8BD8]")}
      />
    ))}
  </span>
);
