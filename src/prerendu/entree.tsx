import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider, type HelmetServerState } from "react-helmet-async";
import i18n, { i18nPret, languesDisponibles, type Langue } from "@/i18n";
import { ContenuSite } from "@/App";
import { FournisseurAuth } from "@/contexte/FournisseurAuth";
import { chargerCommunauteAccueil, sansPhotos } from "@/lib/accueil-communaute";
import { estPreparee } from "@/lib/page-prete";
import { ErreurApi } from "@/lib/api";

/**
 * Rendu des pages pendant la build : les mêmes composants que le site, avec `StaticRouter` et les données publiques
 * de l'API déjà chargées. Utilisé par scripts/preparer-pages.mjs ; rien de ce dossier ne part dans le navigateur.
 */

export { pagesAPreparer } from "./pages";

export const clientRequetes = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: Infinity,
      retry: (essais, erreur) => essais < (erreur instanceof ErreurApi && erreur.statut === 429 ? 5 : 2),
      // L'API accepte 120 appels par minute : on attend qu'elle réponde de nouveau.
      retryDelay: (_essai, erreur) => (erreur instanceof ErreurApi && erreur.statut === 429 ? 20_000 : 1_000),
    },
  },
});

export const chargerLangues = async () => {
  await i18nPret;
  await i18n.loadLanguages([...languesDisponibles]);
};

export const changerLangue = (langue: Langue) => i18n.changeLanguage(langue);

export interface PageRendue {
  html: string;
  helmet: HelmetServerState;
  erreurs: string[];
}

export function rendre(chemin: string, langue: Langue): Promise<PageRendue> {
  const contexte: { helmet?: HelmetServerState } = {};
  const erreurs: string[] = [];
  return new Promise((resoudre, rejeter) => {
    const morceaux: Buffer[] = [];
    const sortie = new Writable({
      write(morceau, _encodage, suite) {
        morceaux.push(Buffer.from(morceau));
        suite();
      },
      final(suite) {
        // React 18 laisse des caractères nuls quand un accent ou une lettre arabe tombe au bord de son tampon de 2 Ko.
        const html = Buffer.concat(morceaux).toString("utf8").split("\0").join("");
        resoudre({ html, helmet: contexte.helmet!, erreurs });
        suite();
      },
    });
    const flux = renderToPipeableStream(
      <QueryClientProvider client={clientRequetes}>
        <FournisseurAuth>
          <HelmetProvider context={contexte}>
            <StaticRouter location={`${chemin}?lng=${langue}`}>
              <ContenuSite />
            </StaticRouter>
          </HelmetProvider>
        </FournisseurAuth>
      </QueryClientProvider>,
      {
        onAllReady: () => flux.pipe(sortie),
        onShellError: rejeter,
        onError: (erreur) => {
          erreurs.push(erreur instanceof Error ? (erreur.stack ?? erreur.message) : String(erreur));
        },
      }
    );
  });
}

/** « Rejoins N membres. Tu viens de … ? » : nombre et écoles seulement, les photos des membres n'entrent jamais dans une page préparée. */
export async function chargerCommunaute() {
  const communaute = await chargerCommunauteAccueil();
  clientRequetes.setQueryData(["accueil-communaute"], communaute && sansPhotos(communaute));
}

/** Charge les données publiques demandées par une page (jusqu'à 3 passages : une donnée peut en appeler une autre). */
export async function chargerDonneesDe(chemin: string, langue: Langue) {
  for (let passage = 0; passage < 3; passage++) {
    await rendre(chemin, langue);
    const attendues = clientRequetes
      .getQueryCache()
      .getAll()
      .filter((requete) => estPreparee(requete.queryKey) && requete.state.status === "pending" && requete.options.queryFn);
    if (attendues.length === 0) return;
    await Promise.all(attendues.map((requete) => requete.fetch()));
  }
}
