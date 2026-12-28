import type { QueryCache, QueryKey } from "@tanstack/react-query";

/**
 * Pages préparées pendant la build (scripts/preparer-pages.mjs) : le serveur envoie la page déjà écrite, dans
 * `#page-prete`, pour les moteurs de recherche et pour un premier affichage immédiat. React affiche la même page dans
 * `#root`, invisible, puis prend sa place dès que ses données sont là : le visiteur ne voit ni vide ni saut.
 */

export const ID_PAGE_PRETE = "page-prete";
/** Posée sur <html> par le script de index.html : langue du visiteur différente, recherche dans l'adresse… */
export const CLASSE_SANS_PAGE_PRETE = "sans-page-prete";
/** Émis quand React a remplacé la page préparée. */
export const EVENEMENT_PAGE_REMPLACEE = "data-dz:page-remplacee";
/** Au-delà, React prend la place même si une donnée manque encore. */
export const ATTENTE_MAX_MS = 6000;

/**
 * Données publiques lues pendant la build. Jamais ce qui montre une personne (photos des membres, auteur d'une donnée,
 * commentaires, projets) : une page préparée resterait en ligne après la suppression d'un compte.
 */
const CLES_PREPAREES = new Set(["catalogue", "categories", "wilayas", "statistiques", "fiche", "chiffres-wilayas", "licences-api", "ramadan-wilayas"]);

export const estPreparee = (cle: QueryKey) => CLES_PREPAREES.has(String(cle[0]));

/** Vrai pendant la build et tant qu'une page préparée est à l'écran : pas d'animation d'entrée, la page est déjà là. */
export const affichageImmediat = () => typeof document === "undefined" || document.getElementById(ID_PAGE_PRETE) !== null;

/** Une donnée de la page est encore en route. */
export const donneesEnAttente = (cache: QueryCache) =>
  cache.getAll().some((requete) => estPreparee(requete.queryKey) && requete.state.status === "pending" && requete.state.fetchStatus === "fetching");

/** Page préparée utilisable, ou `null` (absente, ou écartée par le script de index.html : elle est alors retirée). */
export function pagePreteUtilisable(): HTMLElement | null {
  const page = document.getElementById(ID_PAGE_PRETE);
  if (!page || !document.documentElement.classList.contains(CLASSE_SANS_PAGE_PRETE)) return page;
  page.remove();
  return null;
}

/**
 * Les animations CSS de React (bandeau des sources, ligne des membres…) reprennent là où en sont celles de la page
 * préparée, au lieu de repartir de zéro. Associées par nom et par ordre dans la page : les deux pages sont les mêmes.
 */
export function reprendreAnimations(page: HTMLElement, racine: HTMLElement) {
  const parNom = (element: HTMLElement) => {
    const groupes = new Map<string, Animation[]>();
    for (const animation of element.getAnimations?.({ subtree: true }) ?? []) {
      const nom = (animation as CSSAnimation).animationName;
      if (nom) groupes.set(nom, [...(groupes.get(nom) ?? []), animation]);
    }
    return groupes;
  };
  const dejaLancees = parNom(page);
  for (const [nom, animations] of parNom(racine)) {
    animations.forEach((animation, i) => {
      const debut = dejaLancees.get(nom)?.[i]?.startTime;
      if (debut != null) animation.startTime = debut;
    });
  }
}

/** Attend que React ait affiché la même page (données comprises), puis retire la page préparée. */
export function remplacerPagePrete(page: HTMLElement, racine: HTMLElement, cache: QueryCache) {
  const debut = Date.now();
  let calmes = 0;
  const verifier = () => {
    const pret = racine.childElementCount > 0 && !racine.querySelector("[data-attente-page]") && !donneesEnAttente(cache);
    // Deux passages de suite : une donnée arrivée peut en faire demander une autre.
    calmes = pret ? calmes + 1 : 0;
    if (calmes < 2 && Date.now() - debut < ATTENTE_MAX_MS) {
      window.setTimeout(verifier, 40);
      return;
    }
    reprendreAnimations(page, racine);
    page.remove();
    racine.classList.remove("en-attente");
    window.dispatchEvent(new Event(EVENEMENT_PAGE_REMPLACEE));
  };
  verifier();
}
