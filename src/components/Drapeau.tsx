import { useState } from "react";
import { urlDrapeau } from "@/lib/drapeaux";
import { cn } from "@/lib/utils";

interface DrapeauProps {
  /** Code du pays en deux lettres (« FR »). */
  pays?: string;
  className?: string;
}

/** Petit drapeau décoratif (le nom du pays est écrit à côté). Image absente : un point bleu, la ligne garde son alignement. */
export const Drapeau = ({ pays, className }: DrapeauProps) => {
  const [absent, setAbsent] = useState<string | null>(null);
  return (
    <span className={cn("flex h-[18px] w-6 shrink-0 items-center justify-center", className)} aria-hidden>
      {pays && absent !== pays ? (
        <img src={urlDrapeau(pays)} alt="" width={24} height={18} loading="lazy" decoding="async" onError={() => setAbsent(pays)} className="h-full w-full rounded-[3px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.12)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.18)]" />
      ) : (
        <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
      )}
    </span>
  );
};
