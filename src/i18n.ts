import i18n, { type BackendModule } from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import { rechercheApresChangement } from "./lib/langues-seo";
import { estErreurChargementModule, rechargerApresDeploiement } from "./lib/rechargement";

export const languesDisponibles = ["fr", "en", "ar"] as const;
export type Langue = (typeof languesDisponibles)[number];

/** Un fichier de textes par langue : seule la langue affichée est téléchargée (environ 60 Ko au lieu de 180). */
const TEXTES: Record<Langue, () => Promise<{ default: object }>> = {
  fr: () => import("./locales/fr/translation.json"),
  en: () => import("./locales/en/translation.json"),
  ar: () => import("./locales/ar/translation.json"),
};

const estDisponible = (code: string | undefined): code is Langue => (languesDisponibles as readonly string[]).includes(code ?? "");

const textesALaDemande: BackendModule = {
  type: "backend",
  init: () => {},
  read: (langue, _espace, suite) => {
    if (!estDisponible(langue)) return suite(new Error(`Langue inconnue : ${langue}`), false);
    TEXTES[langue]().then(
      (textes) => suite(null, textes.default as Parameters<typeof suite>[1]),
      (erreur: Error) => {
        // Onglet ouvert avant un déploiement : l'ancien fichier n'existe plus, la page se recharge dans la langue choisie.
        if (estErreurChargementModule(erreur) && rechargerApresDeploiement()) return;
        suite(erreur, false);
      }
    );
  },
};

// Pendant la build (pages préparées, src/prerendu/), il n'y a ni page ni adresse à mettre à jour.
if (typeof window !== "undefined") {
  /** Met à jour `lang` et `dir` sur <html> : l'arabe s'affiche de droite à gauche. */
  i18n.on("languageChanged", (langue) => {
    const racine = document.documentElement;
    racine.lang = langue;
    racine.dir = i18n.dir(langue);
  });

  /**
   * Adresse qui impose une langue (?lng=fr, liens du sitemap) : le paramètre suit le choix du visiteur,
   * sinon un rechargement reviendrait à l'ancienne langue.
   */
  i18n.on("languageChanged", (langue) => {
    const recherche = rechercheApresChangement(window.location.search, langue);
    if (recherche !== null) {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${recherche}${window.location.hash}`);
    }
  });
}

/** Résolue quand les textes de la langue affichée sont là : le site ne s'affiche qu'ensuite (main.tsx). */
export const i18nPret = i18n
  .use(textesALaDemande)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    supportedLngs: languesDisponibles,
    nonExplicitSupportedLngs: true,
    load: "languageOnly",
    // Langue inconnue : français. Une langue connue se suffit (clés vérifiées par src/locales/locales.test.ts).
    fallbackLng: (code) => (estDisponible(code?.slice(0, 2)) ? [] : ["fr"]),
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
