import { memo, useId, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton";
import { useContoursWilayas } from "@/hooks/use-wilayas";
import { cadreZoom, LARGEUR_CARTE, tracerWilayas, type CheminWilaya } from "@/lib/trace-wilayas";
import { cn } from "@/lib/utils";

/**
 * Fond satellite de l'Algérie : Sentinel-2 cloudless 2016 d'EOX (CC BY 4.0, crédit obligatoire sous la carte),
 * découpé exactement sur l'emprise des contours `wilaya-boundaries` et dans la même projection que
 * `tracerWilayas()` (plane, corrigée de la latitude 28°), 1200 px de large. Hébergé avec le site : aucun appel
 * à un service extérieur. Les couches EOX de 2018 et après sont en CC BY-NC-SA, celle de 2017 n'a pas le Sahara
 * au sud de 25° N : garder celle-ci.
 */
export const FOND_SATELLITE = "/cartes/algerie-satellite-2016.webp";

/** En dessous de cette taille (unités du tracé, 600 de large), un médaillon agrandit la wilaya choisie. */
export const TAILLE_MEDAILLON = 60;

interface CarteWilayasProps {
  /** Wilaya mise en avant : en vert franc ; les autres gardent le satellite en couleurs atténuées. */
  surbrillance?: string;
  /** Lien de chaque wilaya : rend la carte cliquable. */
  lien?: (code: string) => string;
  /** Nom affiché au survol et lu par les lecteurs d'écran. */
  nom?: (code: string) => string;
  className?: string;
}

interface CouchesProps {
  chemins: CheminWilaya[];
  hauteur: string;
  id: string;
  choisie?: CheminWilaya;
  lien?: (code: string) => string;
  nom?: (code: string) => string;
  /** Carte principale : définit les motifs (découpes, filtre) que le médaillon réutilise. */
  principale?: boolean;
  repere?: boolean;
}

/** Les couches d'une carte, partagées par la carte entière et le médaillon. Traits en pixels d'écran (non-scaling). */
const Couches = ({ chemins, hauteur, id, choisie, lien, nom, principale, repere }: CouchesProps) => {
  const naviguer = useNavigate();
  const image = (clipPath: string, filter?: string) => (
    <image
      href={FOND_SATELLITE}
      x={0}
      y={0}
      width={LARGEUR_CARTE}
      height={hauteur}
      preserveAspectRatio="none"
      clipPath={clipPath}
      filter={filter}
      className="pointer-events-none"
    />
  );
  return (
    <>
      {principale && (
        <defs>
          <clipPath id={`${id}-algerie`}>
            {chemins.map(({ code, d }) => (
              <path key={code} d={d} />
            ))}
          </clipPath>
          {/* Satellite atténué : couleurs adoucies et un peu éclaircies, pour que la wilaya choisie ressorte. */}
          <filter id={`${id}-attenue`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0.45" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="0.85" intercept="0.1" />
              <feFuncG type="linear" slope="0.85" intercept="0.1" />
              <feFuncB type="linear" slope="0.85" intercept="0.1" />
            </feComponentTransfer>
          </filter>
        </defs>
      )}

      {/* 1. Sans l'image (réseau, ancien navigateur) : wilayas en gris clair, la choisie reste verte (couche 4). */}
      {chemins.map(({ code, d }) => (
        <path key={code} d={d} className="fill-gray-200 dark:fill-gray-700" />
      ))}

      {/* 2. Satellite sur tout le pays. */}
      {image(`url(#${id}-algerie)`, `url(#${id}-attenue)`)}

      {/* 3. Limites des wilayas (et liens quand la carte est cliquable). */}
      {chemins.map(({ code, d }) => {
        const titre = nom?.(code) ?? code;
        const chemin = (
          <path
            d={d}
            vectorEffect="non-scaling-stroke"
            className={cn("fill-transparent stroke-white/85 stroke-[0.75] transition-colors dark:stroke-gray-950/70", lien && "cursor-pointer hover:fill-emerald-400/40")}
          >
            <title>{titre}</title>
          </path>
        );
        if (!lien) return <g key={code}>{chemin}</g>;
        // Lien SVG : clic et clavier mènent à la page de la wilaya, sans recharger le site.
        return (
          <a
            key={code}
            href={lien(code)}
            aria-label={titre}
            className="focus:outline-none [&:focus-visible>path]:fill-emerald-500/50"
            onClick={(evenement) => {
              if (evenement.metaKey || evenement.ctrlKey || evenement.shiftKey) return;
              evenement.preventDefault();
              naviguer(lien(code));
            }}
          >
            {chemin}
          </a>
        );
      })}

      {/* 4. Wilaya choisie, par-dessus : vert franc, double contour blanc et vert. */}
      {choisie && (
        <g className="pointer-events-none">
          <path d={choisie.d} vectorEffect="non-scaling-stroke" className="fill-emerald-600/75 stroke-white stroke-[3.5]" strokeLinejoin="round" />
          <path d={choisie.d} vectorEffect="non-scaling-stroke" className="fill-none stroke-emerald-700 stroke-[1.5] dark:stroke-emerald-400" strokeLinejoin="round" />
          {repere && (
            <>
              <circle cx={choisie.centre[0]} cy={choisie.centre[1]} r={26} vectorEffect="non-scaling-stroke" className="fill-emerald-500/20 stroke-emerald-600 stroke-[2.5] motion-safe:animate-pulse" />
              <circle cx={choisie.centre[0]} cy={choisie.centre[1]} r={7} vectorEffect="non-scaling-stroke" className="fill-emerald-600 stroke-white stroke-2" />
            </>
          )}
        </g>
      )}
    </>
  );
};

/**
 * Carte des 69 wilayas sur fond satellite (contours GeoAlgeria) : la wilaya choisie en vert franc, bien cernée.
 * Pour une petite wilaya (Alger, Oran, Blida…), un repère sur la carte et un médaillon agrandi dans le coin.
 */
export const CarteWilayas = memo(({ surbrillance, lien, nom, className }: CarteWilayasProps) => {
  const { t } = useTranslation();
  const { data: contours, isError } = useContoursWilayas();
  const trace = useMemo(() => (contours ? tracerWilayas(contours) : null), [contours]);
  // Identifiants propres à cette carte (les « : » de useId ne passent pas partout dans url(#…)).
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  if (isError) return null;
  if (!trace) return <Skeleton className={cn("aspect-square w-full rounded-2xl", className)} />;

  const hauteur = trace.hauteur.toFixed(0);
  const choisie = trace.chemins.find((c) => c.code === surbrillance);
  const petite = choisie !== undefined && choisie.taille < TAILLE_MEDAILLON;
  const cadre = petite ? cadreZoom(choisie, LARGEUR_CARTE, trace.hauteur) : null;

  return (
    <figure className={cn("w-full", className)}>
      <div className="relative">
        <svg viewBox={`0 0 ${LARGEUR_CARTE} ${hauteur}`} className="h-auto w-full overflow-visible" role={lien ? "group" : "img"} aria-label={t("wilayas.carteLibelle")}>
          <Couches chemins={trace.chemins} hauteur={hauteur} id={id} choisie={choisie} lien={lien} nom={nom} principale repere={petite} />
        </svg>
        {/* Médaillon : la petite wilaya et ses voisines, agrandies, dans le coin vide du sud-ouest (à gauche aussi en arabe : le coin opposé est occupé). */}
        {cadre && (
          <svg
            viewBox={cadre.join(" ")}
            aria-hidden="true"
            className="absolute bottom-0 left-0 aspect-square w-[34%] rounded-xl bg-gray-200 shadow-lg ring-2 ring-white dark:bg-gray-800 dark:ring-gray-900"
          >
            <Couches chemins={trace.chemins} hauteur={hauteur} id={id} choisie={choisie} />
          </svg>
        )}
      </div>
      <figcaption className="mt-1.5 text-end text-[11px] leading-tight text-muted-foreground">{t("wilayas.creditSatellite")}</figcaption>
    </figure>
  );
});
CarteWilayas.displayName = "CarteWilayas";
