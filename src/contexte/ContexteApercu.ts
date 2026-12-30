import { createContext, useContext } from "react";

/**
 * Vrai quand la fiche affichée est celle d'une donnée non publiée (`/admin/datasets/:slug/preview`). La page est la même
 * que la fiche publique ; seuls changent les appels à l'API (routes `/v1/admin`, session jointe) et ce qui écrirait
 * publiquement ou compterait (vues, votes, commentaires, partage, DjazAI), coupé avec `EteintEnApercu`.
 */
export const ContexteApercu = createContext(false);

export const useApercuFiche = () => useContext(ContexteApercu);
