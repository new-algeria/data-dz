import type { ResumeDonnee } from "@/lib/types";
import { routes } from "@/lib/routes";
import { THEMES_WILAYA } from "@/lib/themes-wilaya";
import { WILAYAS_CONNUES, identifiantWilaya } from "@/lib/wilayas";

export interface PageAPreparer {
  chemin: string;
  /** Fichier de la page chargé à la demande (`null` : dans le script principal) : ses styles sont joints à la page. */
  module: string | null;
}

/**
 * Pages publiques préparées pendant la build. Absentes : pages de compte, membres (données personnelles), balade et
 * constellation (dessinées dans un canvas, aucun texte à lire), défis (tout dépend du défi du moment). Leur règle de langue est dans vercel.json (testée).
 */
export function pagesAPreparer(catalogue: ResumeDonnee[]): PageAPreparer[] {
  const wilayas = WILAYAS_CONNUES.map(identifiantWilaya);
  const categories = [...new Set(catalogue.map((donnee) => donnee.categorie_slug).filter((slug): slug is string => Boolean(slug)))];
  return [
    { chemin: routes.accueil, module: null },
    { chemin: routes.thematiques, module: "src/pages/PageThematiques.tsx" },
    ...categories.map((slug) => ({ chemin: routes.thematique(slug), module: "src/pages/PageThematique.tsx" })),
    { chemin: routes.wilayas, module: "src/pages/PageWilayas.tsx" },
    ...wilayas.map((wilaya) => ({ chemin: routes.wilaya(wilaya), module: "src/pages/PageWilaya.tsx" })),
    ...wilayas.flatMap((wilaya) => THEMES_WILAYA.map((theme) => ({ chemin: routes.wilayaTheme(wilaya, theme.id), module: "src/pages/PageThemeWilaya.tsx" }))),
    { chemin: routes.nettoyage, module: "src/pages/PageNettoyage.tsx" },
    { chemin: routes.donneesIA, module: "src/pages/PageDonneesIA.tsx" },
    { chemin: routes.api, module: "src/pages/PageApi.tsx" },
    { chemin: routes.djazai, module: "src/pages/PageDjazAI.tsx" },
    { chemin: routes.soutien, module: "src/pages/PageSoutien.tsx" },
    { chemin: routes.marque, module: "src/pages/PageMarque.tsx" },
    { chemin: routes.reutilisations, module: "src/pages/reutilisations/PageReutilisations.tsx" },
    { chemin: routes.confidentialite, module: "src/pages/legal/Confidentialite.tsx" },
    { chemin: routes.conditions, module: "src/pages/legal/Conditions.tsx" },
    ...catalogue.map((donnee) => ({ chemin: routes.donnee(donnee.slug), module: null })),
  ];
}
