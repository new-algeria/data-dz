import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Analytics } from "@vercel/analytics/react";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import { FournisseurAuth } from "./contexte/FournisseurAuth";
import "./index.css";
import { i18nPret } from "./i18n.ts";
import { pagePreteUtilisable, remplacerPagePrete } from "./lib/page-prete";

const clientRequetes = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const racine = document.getElementById("root")!;
// Page déjà écrite par le serveur : elle reste à l'écran pendant que React se prépare, invisible, à la même place.
const pagePrete = pagePreteUtilisable();
if (pagePrete) racine.classList.add("en-attente");

// Les textes de la langue affichée d'abord : sinon les pages montreraient leurs clés.
void i18nPret.finally(() => {
  ReactDOM.createRoot(racine).render(
    <React.StrictMode>
      <Analytics />
      <QueryClientProvider client={clientRequetes}>
        <FournisseurAuth>
          <HelmetProvider>
            <App />
          </HelmetProvider>
        </FournisseurAuth>
      </QueryClientProvider>
    </React.StrictMode>
  );
  if (pagePrete) remplacerPagePrete(pagePrete, racine, clientRequetes.getQueryCache());
});
