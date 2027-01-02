import { useEffect, useState } from "react";

/**
 * Compte une vue par visite (`sessionStorage`, clé `data-dz-vue:<cle>`) et donne le total renvoyé par l'API, `null` avant.
 * `compter` : appel à l'API ; une erreur est ignorée, et la vue sera comptée à la prochaine ouverture.
 */
export function useVueComptee(cle: string, compter: () => Promise<{ nb_vues: number }>, actif = true): number | null {
  const [total, setTotal] = useState<{ cle: string; nombre: number } | null>(null);
  useEffect(() => {
    if (!actif) return;
    const memoire = `data-dz-vue:${cle}`;
    try {
      if (window.sessionStorage.getItem(memoire)) return;
      window.sessionStorage.setItem(memoire, "1");
    } catch {
      // Le suivi est facultatif si le navigateur bloque le stockage de session.
    }
    void compter()
      .then(({ nb_vues }) => setTotal({ cle, nombre: nb_vues }))
      .catch(() => {
        try { window.sessionStorage.removeItem(memoire); } catch { /* stockage indisponible */ }
      });
    // `compter` change à chaque affichage : seule la page comptée importe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, actif]);
  return total?.cle === cle ? total.nombre : null;
}
