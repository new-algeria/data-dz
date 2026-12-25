import { memo, useCallback, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { Maximize, Minus, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useContoursWilayas } from "@/hooks/use-wilayas";
import { useZoomCarte } from "@/hooks/use-zoom-carte";
import { LARGEUR_CARTE, tracerWilayas, type CheminWilaya } from "@/lib/trace-wilayas";
import { cn } from "@/lib/utils";
import { nomsLisibles, ZOOM_MAX } from "@/lib/zoom-carte";
import { TEINTE_VIDE, TEINTES_CLASSES } from "./teintes";

interface CarteChoroplethePropos {
  /** Classe de teinte de chaque wilaya (-1 = aucune donnée). */
  classes: Record<string, number>;
  choisie: string | null;
  onChoisir: (code: string) => void;
  /** Texte de la bulle au survol (nom et valeur). */
  bulle: (code: string) => { titre: string; detail: string };
  /** Nom écrit sur la wilaya quand la carte est agrandie. */
  nom: (code: string) => string;
  /** Teintes des classes, de la plus claire à la plus foncée (vertes par défaut). */
  teintes?: string[];
  className?: string;
  /** Hauteur maximale de la carte (classe Tailwind). */
  hauteurMax?: string;
}

/**
 * Grande carte des 69 wilayas colorée selon une mesure : survol (bulle), clic ou clavier (Entrée) pour choisir une wilaya,
 * contour et repère sur la wilaya choisie (repère visible même pour les petites comme Alger). Zoom : boutons, pincement,
 * Ctrl/Cmd + molette, double-clic ; agrandie, elle se déplace en glissant et porte le nom des wilayas où il tient.
 */
export const CarteChoroplethe = memo(({ classes, choisie, onChoisir, bulle, nom, teintes = TEINTES_CLASSES, className, hauteurMax }: CarteChoroplethePropos) => {
  const { t } = useTranslation();
  const { data: contours, isError } = useContoursWilayas();
  const trace = useMemo(() => (contours ? tracerWilayas(contours) : null), [contours]);
  const taille = useMemo(() => (trace ? { largeur: LARGEUR_CARTE, hauteur: Math.round(trace.hauteur) } : null), [trace]);
  const cadre = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const commandes = useRef<HTMLDivElement>(null);
  const [survol, setSurvol] = useState<{ code: string; x: number; y: number } | null>(null);
  const choisieTrace = trace?.chemins.find((chemin) => chemin.code === choisie) ?? null;
  const zoom = useZoomCarte(svg, commandes, taille, choisieTrace);

  // Gestionnaires stables : pendant un zoom, seule la transformation change, pas les 69 tracés.
  const { vientDeGlisser } = zoom;
  const glissement = useRef(vientDeGlisser);
  glissement.current = vientDeGlisser;
  const auClic = useCallback((code: string) => !glissement.current() && onChoisir(code), [onChoisir]);
  const auSurvol = useCallback((evenement: PointerEvent, code: string) => {
    const boite = cadre.current?.getBoundingClientRect();
    if (boite) setSurvol({ code, x: evenement.clientX - boite.left, y: evenement.clientY - boite.top });
  }, []);
  const finSurvol = useCallback(() => setSurvol(null), []);

  if (isError) return null;
  if (!trace || !taille) return <Skeleton className={cn("aspect-square w-full rounded-xl", className)} />;

  const infos = survol && !zoom.geste ? bulle(survol.code) : null;
  const { echelle, x, y } = zoom.vue;
  const boutons = [
    { cle: "avant", libelle: t("wilayas.carte.zoomAvant"), Icone: Plus, action: zoom.avant, inactif: echelle >= ZOOM_MAX },
    { cle: "arriere", libelle: t("wilayas.carte.zoomArriere"), Icone: Minus, action: zoom.arriere, inactif: !zoom.agrandie },
    { cle: "entiere", libelle: t("wilayas.carte.zoomEntier"), Icone: Maximize, action: zoom.entiere, inactif: !zoom.agrandie },
  ];

  return (
    <div ref={cadre} className={cn("relative", className)}>
      <svg
        ref={svg}
        viewBox={`0 0 ${taille.largeur} ${taille.hauteur}`}
        className={cn("h-auto max-h-[72vh] w-full select-none rounded-xl", zoom.agrandie ? "touch-none" : "touch-pan-y", zoom.geste && zoom.agrandie && "cursor-grabbing", hauteurMax)}
        role="group"
        aria-label={t("wilayas.carteLibelle")}
        {...zoom.gestes}
      >
        <g
          className={cn(!zoom.geste && "transition-transform duration-300 ease-out motion-reduce:transition-none")}
          style={{ transform: `translate(${x}px, ${y}px) scale(${echelle})`, "--echelle": echelle } as CSSProperties}
        >
          <Traces chemins={trace.chemins} classes={classes} teintes={teintes} choisie={choisie} titre={bulle} onChoisir={auClic} onSurvol={auSurvol} onFinSurvol={finSurvol} />
          {choisieTrace && (
            <g className="pointer-events-none fill-none stroke-gray-900 [stroke-width:calc(2px/var(--echelle))] dark:stroke-white">
              <path d={choisieTrace.d} />
              {choisieTrace.taille * echelle < 22 && <circle cx={choisieTrace.centre[0]} cy={choisieTrace.centre[1]} r={20 / echelle} />}
            </g>
          )}
          {zoom.ecran && (
            <g className="pointer-events-none font-medium" aria-hidden>
              {nomsLisibles(trace.chemins, zoom.vue, zoom.ecran.cadre, zoom.ecran.parPixel, nom, zoom.ecran.boutons).map(({ code, texte }) => (
                <text
                  key={code}
                  x={texte.x}
                  y={texte.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={(11 * zoom.ecran!.parPixel) / echelle}
                  className={classes[code] === teintes.length - 1 ? "fill-white dark:fill-gray-900" : "fill-gray-900 dark:fill-white"}
                >
                  {nom(code)}
                </text>
              ))}
            </g>
          )}
        </g>
      </svg>
      {/* Sous `lg`, dans le coin sud-ouest, toujours vide ; sur grand écran, en haut, où on les voit sans défiler. */}
      <div ref={commandes} className="absolute flex max-lg:bottom-0 max-lg:left-0 lg:end-0 lg:top-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900" role="group" aria-label={t("wilayas.carte.zoom")}>
        {boutons.map(({ cle, libelle, Icone, action, inactif }) => (
          <button
            key={cle}
            type="button"
            onClick={action}
            disabled={inactif}
            aria-label={libelle}
            title={libelle}
            className="flex h-9 w-9 items-center justify-center text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent [&:not(:first-child)]:border-t [&:not(:first-child)]:border-gray-100 dark:text-gray-200 dark:hover:bg-white/10 dark:[&:not(:first-child)]:border-white/10"
          >
            <Icone className="h-4 w-4" aria-hidden />
          </button>
        ))}
      </div>
      {survol && infos && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-xs text-white shadow-lg dark:bg-white dark:text-gray-900"
          style={{ left: Math.min(Math.max(survol.x, 90), (cadre.current?.clientWidth ?? 0) - 90), top: Math.max(survol.y, 48) }}
        >
          <span className="block text-sm font-semibold">{infos.titre}</span>
          {infos.detail}
        </div>
      )}
    </div>
  );
});
CarteChoroplethe.displayName = "CarteChoroplethe";

interface TracesPropos {
  chemins: CheminWilaya[];
  classes: Record<string, number>;
  teintes: string[];
  choisie: string | null;
  titre: (code: string) => { titre: string };
  onChoisir: (code: string) => void;
  onSurvol: (evenement: PointerEvent, code: string) => void;
  onFinSurvol: () => void;
}

/** Les 69 wilayas : à part et mémorisées, pour qu'un zoom ou un survol ne les redessine pas. */
const Traces = memo(({ chemins, classes, teintes, choisie, titre, onChoisir, onSurvol, onFinSurvol }: TracesPropos) => (
  <>
    {chemins.map(({ code, d }) => {
      const classe = classes[code] ?? -1;
      return (
        <path
          key={code}
          d={d}
          tabIndex={0}
          role="button"
          aria-label={titre(code).titre}
          aria-pressed={code === choisie}
          onClick={() => onChoisir(code)}
          onKeyDown={(evenement) => {
            if (evenement.key === "Enter" || evenement.key === " ") {
              evenement.preventDefault();
              onChoisir(code);
            }
          }}
          onPointerMove={(evenement) => onSurvol(evenement, code)}
          onPointerLeave={onFinSurvol}
          onBlur={onFinSurvol}
          className={cn(
            "cursor-pointer stroke-white outline-none transition-[fill,opacity] duration-300 [stroke-width:calc(0.9px/var(--echelle))] hover:opacity-80 focus-visible:stroke-gray-900 focus-visible:[stroke-width:calc(2px/var(--echelle))] motion-reduce:transition-none dark:stroke-gray-900 dark:focus-visible:stroke-white",
            classe < 0 ? TEINTE_VIDE : teintes[classe]
          )}
        />
      );
    })}
  </>
));
Traces.displayName = "Traces";
