import { memo, useCallback, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Info, Maximize, Minus, Plus, X } from "lucide-react";
import { Drapeau } from "@/components/Drapeau";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import { useZoomCarte } from "@/hooks/use-zoom-carte";
import type { Ligne } from "@/lib/detecterVisuel";
import { localeNombres } from "@/lib/fichiers";
import { COULEURS_ACCES, compterAcces, destinationsDesLignes, filtrerDestinations, TAILLE_ROND, type Acces, type CarteMonde, type Destination } from "@/lib/passeport";
import { cn } from "@/lib/utils";
import { ZOOM_MAX } from "@/lib/zoom-carte";
import { ChampRechercheFiche } from "./ChampRechercheFiche";

/** Pays montrés avant « Afficher les N pays ». */
const PAYS_VISIBLES = 12;
const ALGERIE = "DZ";

const Pastille = ({ acces }: { acces: Acces }) => (
  <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/25" style={{ backgroundColor: COULEURS_ACCES[acces] }} aria-hidden />
);

/** « Sans visa · 90 jours », puis la condition à connaître. */
const DetailDestination = ({ destination }: { destination: Destination }) => {
  const { t } = useTranslation();
  return (
    <>
      <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
        <Pastille acces={destination.acces} />
        <span className="font-medium">{t(`visuel.passeport.acces.${destination.acces}`)}</span>
        {destination.jours && <span className="text-muted-foreground">· {t("visuel.passeport.jours", { count: destination.jours })}</span>}
      </span>
      {destination.note && <span className="mt-1.5 block text-sm leading-relaxed text-muted-foreground">{destination.note}</span>}
      {destination.aConfirmer && <span className="mt-1.5 block text-xs font-medium text-amber-700 dark:text-amber-400">{t("visuel.passeport.aConfirmer")}</span>}
    </>
  );
};

interface TracesPropos {
  carte: CarteMonde;
  destinations: Map<string, Destination>;
  /** Pays en couleur ; les autres s'effacent (filtre ou recherche). */
  allumes: Set<string>;
  onChoisir: (code: string) => void;
  onSurvol: (evenement: PointerEvent, code: string) => void;
  onFinSurvol: () => void;
}

/** Les pays, à part et mémorisés : un zoom ou un survol ne les redessine pas. */
const Traces = memo(({ carte, destinations, allumes, onChoisir, onSurvol, onFinSurvol }: TracesPropos) => {
  const attributs = (code: string) => {
    const destination = destinations.get(code);
    return destination
      ? {
          onClick: () => onChoisir(code),
          onPointerMove: (evenement: PointerEvent) => onSurvol(evenement, code),
          onPointerLeave: onFinSurvol,
          style: { fill: COULEURS_ACCES[destination.acces] },
          className: cn("cursor-pointer transition-opacity duration-300 hover:opacity-75 motion-reduce:transition-none", !allumes.has(code) && "opacity-15"),
        }
      : { className: code === ALGERIE ? "fill-gray-900 dark:fill-white" : "fill-gray-300 dark:fill-gray-700" };
  };
  return (
    <g className="stroke-white [stroke-width:calc(0.5px/var(--echelle))] dark:stroke-gray-900">
      {carte.pays.map(({ code, d }) => d && <path key={code} d={d} {...attributs(code)} />)}
      {carte.pays
        .filter(({ code, taille }) => taille < TAILLE_ROND && destinations.has(code))
        .map(({ code, centre }) => (
          <circle key={code} cx={centre[0]} cy={centre[1]} r="calc(var(--rond) * var(--pixel) / var(--echelle))" {...attributs(code)} />
        ))}
    </g>
  );
});
Traces.displayName = "Traces";

/** Où aller avec un passeport algérien : carte du monde du vert au rouge, recherche d'un pays, liste avec les conditions. */
export const CartePasseport = ({ lignes }: { lignes: Ligne[] }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const destinations = useMemo(() => destinationsDesLignes(lignes, langue), [lignes, langue]);
  const parCode = useMemo(() => new Map(destinations.map((d) => [d.code, d])), [destinations]);
  const categories = useMemo(() => compterAcces(destinations), [destinations]);
  const [filtre, setFiltre] = useState<Acces | null>(null);
  const [recherche, setRecherche] = useState("");
  const [choisi, setChoisi] = useState<string | null>(null);
  const [tout, setTout] = useState(false);
  const [survol, setSurvol] = useState<{ code: string; x: number; y: number } | null>(null);

  const { data: carte, isError } = useQuery<CarteMonde>({
    queryKey: ["carte-passeport"],
    queryFn: async () => {
      const reponse = await fetch("/cartes/passeport.json");
      if (!reponse.ok) throw new Error(`carte : ${reponse.status}`);
      return reponse.json();
    },
    staleTime: Infinity,
  });

  const trouves = useMemo(() => filtrerDestinations(destinations, filtre, recherche), [destinations, filtre, recherche]);
  const allumes = useMemo(() => new Set(trouves.map((d) => d.code)), [trouves]);
  const visibles = tout ? trouves : trouves.slice(0, PAYS_VISIBLES);
  const destination = choisi ? parCode.get(choisi) : undefined;
  const verifieLe = lignes.map((ligne) => ligne.verifie_le).find((date): date is string => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date));

  const cadre = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const commandes = useRef<HTMLDivElement>(null);
  const taille = useMemo(() => (carte ? { largeur: carte.largeur, hauteur: carte.hauteur } : null), [carte]);
  // Sans pays choisi, le premier « + » va vers l'Algérie et ses voisins.
  const repere = useMemo(() => carte?.pays.find(({ code }) => code === (choisi ?? ALGERIE)) ?? null, [carte, choisi]);
  const zoom = useZoomCarte(svg, commandes, taille, repere);
  const { vientDeGlisser } = zoom;
  const glissement = useRef(vientDeGlisser);
  glissement.current = vientDeGlisser;
  const auClic = useCallback((code: string) => !glissement.current() && setChoisi(code), []);
  const auSurvol = useCallback((evenement: PointerEvent, code: string) => {
    if (evenement.pointerType !== "mouse") return;
    const boite = cadre.current?.getBoundingClientRect();
    if (boite) setSurvol({ code, x: evenement.clientX - boite.left, y: evenement.clientY - boite.top });
  }, []);
  const finSurvol = useCallback(() => setSurvol(null), []);

  const { echelle, x, y } = zoom.vue;
  const pixel = zoom.ecran?.parPixel ?? 1;
  const infos = survol && !zoom.geste ? parCode.get(survol.code) : undefined;
  const contour = choisi ? carte?.pays.find(({ code }) => code === choisi) : undefined;
  const boutons = [
    { cle: "avant", libelle: t("wilayas.carte.zoomAvant"), Icone: Plus, action: zoom.avant, inactif: echelle >= ZOOM_MAX },
    { cle: "arriere", libelle: t("wilayas.carte.zoomArriere"), Icone: Minus, action: zoom.arriere, inactif: !zoom.agrandie },
    { cle: "entiere", libelle: t("visuel.passeport.mondeEntier"), Icone: Maximize, action: zoom.entiere, inactif: !zoom.agrandie },
  ];

  return (
    <div className="space-y-4">
      <ChampRechercheFiche valeur={recherche} onChange={setRecherche} indication={t("visuel.passeport.chercher")} libelle={t("visuel.passeport.chercherLabel")} attente={false} />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label={t("visuel.passeport.filtrer")}>
        {categories.map(({ acces, nombre }) => {
          const actif = acces === filtre;
          return (
            <button
              key={acces}
              type="button"
              aria-pressed={actif}
              onClick={() => setFiltre(actif ? null : acces)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                actif ? "border-gray-800 bg-gray-800 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-900" : "border-border bg-card text-foreground hover:bg-accent"
              )}
            >
              <Pastille acces={acces} />
              {t(`visuel.passeport.acces.${acces}`)}
              <span className="font-normal tabular-nums opacity-70">{nombre}</span>
            </button>
          );
        })}
      </div>

      {!isError && (
        <div ref={cadre} className="relative -mx-4 [--rond:1.8px] md:mx-0 md:[--rond:3.2px]">
          <div className="relative">
            {!carte || !taille ? (
              <Skeleton className="aspect-[1000/433] w-full md:rounded-xl" />
            ) : (
              <svg
                ref={svg}
                viewBox={`0 0 ${taille.largeur} ${taille.hauteur}`}
                className={cn("block h-auto w-full select-none bg-sky-50 md:rounded-xl dark:bg-slate-900", zoom.agrandie ? "touch-none" : "touch-pan-y", zoom.geste && zoom.agrandie && "cursor-grabbing")}
                role="img"
                aria-label={t("visuel.passeport.carteLibelle")}
                {...zoom.gestes}
              >
                <g
                  className={cn(!zoom.geste && "transition-transform duration-300 ease-out motion-reduce:transition-none")}
                  style={{ transform: `translate(${x}px, ${y}px) scale(${echelle})`, "--echelle": echelle, "--pixel": pixel } as CSSProperties}
                >
                  <Traces carte={carte} destinations={parCode} allumes={allumes} onChoisir={auClic} onSurvol={auSurvol} onFinSurvol={finSurvol} />
                  {contour && (
                    <g className="pointer-events-none fill-none stroke-gray-900 [stroke-width:calc(2px*var(--pixel)/var(--echelle))] dark:stroke-white">
                      {contour.d && <path d={contour.d} />}
                      {(contour.taille * echelle) / pixel < 18 && <circle cx={contour.centre[0]} cy={contour.centre[1]} r={(11 * pixel) / echelle} />}
                    </g>
                  )}
                </g>
              </svg>
            )}
            {/* Sur téléphone, dans le coin du Pacifique Sud, toujours vide. */}
            <div ref={commandes} className="absolute flex overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm max-md:bottom-1 max-md:left-1 md:end-2 md:top-2 md:flex-col dark:border-white/10 dark:bg-gray-900" role="group" aria-label={t("wilayas.carte.zoom")}>
              {boutons.map(({ cle, libelle, Icone, action, inactif }) => (
                <button
                  key={cle}
                  type="button"
                  onClick={action}
                  disabled={inactif}
                  aria-label={libelle}
                  title={libelle}
                  className="flex h-9 w-9 items-center justify-center text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 disabled:opacity-30 dark:text-gray-200 dark:hover:bg-white/10"
                >
                  <Icone className="h-4 w-4" aria-hidden />
                </button>
              ))}
            </div>
          </div>
          {survol && infos && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-xs text-white shadow-lg dark:bg-white dark:text-gray-900"
              style={{ left: Math.min(Math.max(survol.x, 90), (cadre.current?.clientWidth ?? 0) - 90), top: Math.max(survol.y, 48) }}
            >
              <span className="block text-sm font-semibold">{infos.nom}</span>
              {t(`visuel.passeport.acces.${infos.acces}`)}
              {infos.jours && ` · ${t("visuel.passeport.jours", { count: infos.jours })}`}
            </div>
          )}
          {/* Pays touché : posé sur la carte à partir de `md`, juste dessous sur téléphone. */}
          <div aria-live="polite">
            {destination && (
              <div className="relative border-b bg-card px-4 py-4 text-start md:absolute md:bottom-3 md:start-3 md:w-80 md:rounded-2xl md:border md:shadow-lg">
                <span className="flex items-center gap-2 pe-9 text-lg font-bold leading-tight">
                  <Drapeau pays={destination.code} />
                  {destination.nom}
                </span>
                <DetailDestination destination={destination} />
                <button
                  type="button"
                  onClick={() => setChoisi(null)}
                  aria-label={t("visuel.passeport.fermer")}
                  className="absolute end-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          {t("visuel.passeport.note")}{" "}
          {verifieLe && t("visuel.passeport.verifieLe", { date: new Date(`${verifieLe}T12:00:00Z`).toLocaleDateString(localeNombres(langue), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) })}
        </span>
      </p>

      <p className="sr-only" role="status">
        {t("visuel.passeport.nombre", { count: trouves.length })}
      </p>
      {trouves.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("visuel.passeport.aucun")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibles.map((element) => (
            <li key={element.code} className="rounded-2xl border border-border bg-card p-3.5 text-start">
              <span className="flex items-center gap-2 text-base font-semibold leading-tight">
                <Drapeau pays={element.code} />
                {element.nom}
              </span>
              <DetailDestination destination={element} />
            </li>
          ))}
        </ul>
      )}
      {trouves.length > PAYS_VISIBLES && (
        <div className="flex justify-center">
          <Button variant="outline" aria-expanded={tout} onClick={() => setTout((etat) => !etat)}>
            {tout ? t("visuel.passeport.reduire") : t("visuel.passeport.afficher", { nombre: trouves.length })}
          </Button>
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.passeport.limites")}</p>
    </div>
  );
};
