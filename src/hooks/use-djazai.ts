import { usePermissions } from "@/hooks/use-roles";
import { DJAZAI_EN_TRAVAUX } from "@/lib/djazai";

/** DjazAI fermé pour ce visiteur : pendant les travaux, seule l'équipe (permission `djazai.illimite`) l'utilise. L'API vérifie aussi. */
export function useDjazaiFerme(): boolean {
  const { a } = usePermissions();
  return DJAZAI_EN_TRAVAUX && !a("djazai.illimite");
}
