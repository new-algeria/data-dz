import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import { URL_SITE } from "@/lib/donnees-structurees";
import { LANGUES_SEO, alternativesLangues, localeOpenGraph, urlCanonique } from "@/lib/langues-seo";
import { useLangue } from "@/hooks/use-langue";

interface MetaTagsProps {
  title: string;
  description: string;
  /** Chemin de la page ; `null` : page introuvable, sans adresse canonique ni versions traduites. */
  path?: string | null;
  /** Image d'aperçu (1200 × 630) ; par défaut celle du site. */
  image?: string;
  /** Données structurées schema.org (JSON-LD), ex. le bloc `Dataset` d'une fiche. */
  donneesStructurees?: Record<string, unknown> | Record<string, unknown>[];
  /** `false` : la page reste visible mais les moteurs ne l'indexent pas (contenu trop maigre). */
  indexable?: boolean;
}

export const URL_SITE_PUBLIC = URL_SITE;
const urlSite = URL_SITE_PUBLIC;

export const CustomMetaTags = ({ title, description, path = "", image, donneesStructurees, indexable = true }: MetaTagsProps) => {
  const { search } = useLocation();
  const langue = useLangue();
  // Chaque langue a sa propre adresse (?lng=fr|en|ar) : canonique de la version affichée et liens hreflang.
  const urlComplete = urlCanonique(path ?? "", search, langue);
  const urlImage = image ?? `${urlSite}/og-data-dz-v3.jpg`;

  return (
    <Helmet>
      <title>{title}</title>
      {path !== null && <link rel="canonical" href={urlComplete} />}
      <meta name="description" content={description} />
      {!indexable && <meta name="robots" content="noindex, follow" />}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:site_name" content="data-dz" />
      <meta property="og:image" content={urlImage} />
      {path !== null && <meta property="og:url" content={urlComplete} />}
      <meta property="og:type" content="website" />
      <meta property="og:locale" content={localeOpenGraph(langue)} />
      {LANGUES_SEO.filter((autre) => autre !== langue).map((autre) => (
        <meta key={autre} property="og:locale:alternate" content={localeOpenGraph(autre)} />
      ))}
      {(path === null ? [] : alternativesLangues(path)).map(({ hreflang, href }) => (
        <link key={hreflang} rel="alternate" hrefLang={hreflang} href={href} />
      ))}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={urlImage} />

      {donneesStructurees && (
        // « < » échappé : un titre contenant « </script> » ne peut pas fermer la balise.
        <script type="application/ld+json">{JSON.stringify(donneesStructurees).replace(/</g, "\\u003c")}</script>
      )}
    </Helmet>
  );
};
