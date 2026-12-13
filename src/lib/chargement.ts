// Indicateur de chargement de data-dz (`ChargementDataDz`) : quand il apparaît et quel message il montre.

/** Rien n'apparaît avant ce délai : une page qui arrive vite ne fait pas clignoter le loader. */
export const DELAI_APPARITION_MS = 300;
/** Les messages d'attente (« On rassemble les données… ») ne viennent qu'après ce délai. */
export const DELAI_MESSAGES_MS = 2000;
/** Durée d'affichage de chaque message d'attente. */
export const INTERVALLE_MESSAGES_MS = 2500;
/** Nombre de messages d'attente (`chargement.messages.0` à `.3`). */
export const NB_MESSAGES = 4;
/** Durée d'un cycle de l'animation (tracé du contour puis vague des chefs-lieux), comme dans le CSS. */
export const DUREE_CYCLE_MS = 2400;

/**
 * Message à afficher après `ecouleMs` d'attente : le message fixe s'il y en a un (« Vérification de la session… »),
 * puis, si `tournants`, un message d'attente qui change toutes les 2,5 s à partir de 2 s. `null` = aucun message.
 */
export function messageAttente(
  ecouleMs: number,
  options: { fixe?: string | null; tournants?: boolean } = {}
): { type: "fixe"; texte: string } | { type: "attente"; index: number } | null {
  const { fixe = null, tournants = true } = options;
  if (tournants && ecouleMs >= DELAI_MESSAGES_MS) {
    return { type: "attente", index: Math.floor((ecouleMs - DELAI_MESSAGES_MS) / INTERVALLE_MESSAGES_MS) % NB_MESSAGES };
  }
  return fixe ? { type: "fixe", texte: fixe } : null;
}

/** Retard (en ms) de l'allumage du point `index` sur `total` : la vague dure 40 % du cycle. */
export const retardPoint = (index: number, total: number) => (total <= 1 ? 0 : Math.round((index / (total - 1)) * DUREE_CYCLE_MS * 0.4));
