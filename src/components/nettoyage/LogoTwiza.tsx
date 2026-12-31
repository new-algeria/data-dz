import { cn } from "@/lib/utils";

/** Logo de Twiza, toujours sur blanc : ses gris et ses verts foncés disparaîtraient sur un fond sombre. */
export const LogoTwiza = ({ className }: { className?: string }) => (
  <span className={cn("inline-flex shrink-0 items-center rounded-lg bg-white px-2 py-1", className)}>
    <img src="/logos/partenaires/twiza.webp" alt="Twiza" width={230} height={96} className="h-full w-auto" decoding="async" />
  </span>
);
