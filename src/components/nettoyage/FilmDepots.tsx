import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as CarteMapLibre } from "maplibre-gl";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { FeatureCollection, Point } from "geojson";
import { useLangue } from "@/hooks/use-langue";
import { COULEURS_PRIORITE, type PrioriteDepot } from "@/lib/carte-twiza";
import { localeNombres } from "@/lib/fichiers";
import { dateAu, DUREE_APPARITION_MS, DUREE_FILM_MS, nombreAu, pointsDuFilm, tailleApparition, traceParJour, type Chronologie } from "@/lib/film-depots";
import { cn } from "@/lib/utils";

/** `attente` : carte vide, le film partira quand elle sera à l'écran. */
type Mode = "attente" | "lecture" | "pause" | "fini";

/** Une fois par visite : en revenant sur la page, la carte est là tout de suite. */
let dejaJoue = false;
/** MapLibre relit ses points à chaque changement de filtre : quelques fois par seconde suffisent, le reste est dessiné ici. */
const PAUSE_FILTRE_MS = 120;
const COUCHE = "depots";

interface FilmDepotsProps {
  carte: CarteMapLibre;
  points: FeatureCollection<Point>;
  chrono: Chronologie;
  /** Moment du dépôt choisi, `null` sans choix : il doit être visible. */
  momentChoisi: number | null;
  /** Une wilaya ou une commune est déjà demandée : elle passe avant le film. */
  sansFilm: boolean;
  /** Rayon d'un point posé, le même que celui de la couche. */
  rayon: (zoom: number, priorite: PrioriteDepot) => number;
}

/** Film des signalements : les points surgissent jour après jour, puis une frise sous la carte permet d'y revenir. */
export const FilmDepots = ({ carte, points, chrono, momentChoisi, sansFilm, rayon }: FilmDepotsProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const reduit = useReducedMotion();
  const { nbJours } = chrono;
  const [mode, setMode] = useState<Mode>(() => (dejaJoue || reduit || sansFilm || momentChoisi !== null ? "fini" : "attente"));
  const [instant, setInstant] = useState(() => (mode === "attente" ? 0 : nbJours));
  const [jusquAuBout, setJusquAuBout] = useState(false);
  const courant = useRef(instant);
  const film = useMemo(() => pointsDuFilm(points), [points]);
  const barres = useMemo(() => traceParJour(film, nbJours), [film, nbJours]);

  const aller = useCallback(
    (vers: number) => {
      courant.current = vers;
      setInstant(vers);
    },
    []
  );
  const filtrer = useCallback((jusqua: number | null) => carte.getLayer(COUCHE) && carte.setFilter(COUCHE, jusqua === null ? null : ["<=", ["get", "moment"], jusqua]), [carte]);
  const terminer = useCallback(
    (naturel = false) => {
      aller(nbJours);
      setJusquAuBout(naturel);
      setMode("fini");
    },
    [aller, nbJours]
  );

  // Hors lecture, la carte montre simplement les points de l'instant choisi.
  useEffect(() => {
    if (mode !== "lecture") filtrer(instant >= nbJours ? null : instant);
  }, [mode, instant, nbJours, filtrer]);

  // Départ quand la carte est assez visible, pour ne pas jouer le film sans spectateur.
  useEffect(() => {
    if (mode !== "attente") return;
    const observateur = new IntersectionObserver(([entree]) => entree.isIntersecting && setMode("lecture"), { threshold: 0.45 });
    observateur.observe(carte.getContainer());
    return () => observateur.disconnect();
  }, [mode, carte]);

  // Toute action du visiteur passe avant le film : filtre, zone, dépôt choisi, toucher sur la carte.
  const pointsPrecedents = useRef(points);
  useEffect(() => {
    if (pointsPrecedents.current === points) return;
    pointsPrecedents.current = points;
    if (mode === "attente" || mode === "lecture") terminer();
  }, [points, mode, terminer]);
  useEffect(() => {
    if (momentChoisi !== null && (mode === "attente" || mode === "lecture" || momentChoisi > courant.current)) terminer();
  }, [momentChoisi, mode, terminer]);
  useEffect(() => {
    if (mode !== "lecture") return;
    const arreter = () => terminer();
    carte.on("click", arreter);
    return () => {
      carte.off("click", arreter);
    };
  }, [mode, carte, terminer]);

  // Lecture : les points qui surgissent sont dessinés sur un calque, ceux qui sont posés passent à MapLibre.
  useEffect(() => {
    if (mode !== "lecture") return;
    dejaJoue = true;
    const calque = document.createElement("canvas");
    calque.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    carte.getCanvasContainer().appendChild(calque);
    const dessin = calque.getContext("2d");
    const vitesse = nbJours / DUREE_FILM_MS;
    const apparition = reduit ? 0 : DUREE_APPARITION_MS * vitesse;
    const sursis = (PAUSE_FILTRE_MS + 180) * vitesse;
    let poses = Math.max(0, courant.current - apparition);
    let precedent: number | null = null;
    let dernierFiltre = -Infinity;
    let image = 0;
    filtrer(poses);

    const dessiner = (temps: number) => {
      // Onglet caché ou appareil lent : le film attend au lieu de sauter.
      const ecoule = precedent === null ? 0 : Math.min(temps - precedent, 60);
      precedent = temps;
      const t = courant.current + ecoule * vitesse;
      aller(Math.min(t, nbJours));
      // Après le dernier jour, les derniers points finissent de se poser.
      courant.current = t;
      if (temps - dernierFiltre >= PAUSE_FILTRE_MS) {
        dernierFiltre = temps;
        poses = t - apparition;
        filtrer(poses);
      }
      if (dessin && !reduit) {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const { clientWidth: largeur, clientHeight: hauteur } = calque;
        if (calque.width !== Math.round(largeur * ratio) || calque.height !== Math.round(hauteur * ratio)) {
          calque.width = Math.round(largeur * ratio);
          calque.height = Math.round(hauteur * ratio);
        }
        dessin.setTransform(ratio, 0, 0, ratio, 0, 0);
        dessin.clearRect(0, 0, largeur, hauteur);
        const zoom = carte.getZoom();
        for (let i = nombreAu(film, t) - 1; i >= 0 && film[i].moment > t - apparition - sursis; i--) {
          const { moment, position, priorite } = film[i];
          const { x, y } = carte.project(position);
          const avancee = Math.min((t - moment) / apparition, 1);
          const r = rayon(zoom, priorite);
          dessin.fillStyle = COULEURS_PRIORITE[priorite];
          if (avancee < 1) {
            dessin.globalAlpha = 0.45 * (1 - avancee);
            dessin.beginPath();
            dessin.arc(x, y, r * (1 + 3.5 * avancee), 0, 2 * Math.PI);
            dessin.fill();
            dessin.globalAlpha = 1;
          }
          const taille = r * tailleApparition(avancee);
          for (const [couleur, bord] of [["#fff", 0.8], [COULEURS_PRIORITE[priorite], 0]] as const) {
            dessin.fillStyle = couleur;
            dessin.beginPath();
            dessin.arc(x, y, taille + bord, 0, 2 * Math.PI);
            dessin.fill();
          }
        }
      }
      if (t >= nbJours + apparition) terminer(true);
      else image = requestAnimationFrame(dessiner);
    };
    image = requestAnimationFrame(dessiner);
    return () => {
      cancelAnimationFrame(image);
      courant.current = Math.min(courant.current, nbJours);
      calque.remove();
    };
  }, [mode, carte, film, nbJours, reduit, rayon, filtrer, aller, terminer]);

  const actionner = () => {
    if (mode === "lecture") return setMode("pause");
    if (instant >= nbJours) aller(0);
    setMode("lecture");
  };
  const deplacer = (vers: number) => {
    if (vers >= nbJours) return terminer();
    aller(vers);
    setMode("pause");
  };

  const formaterDate = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(localeNombres(langue), { timeZone: "UTC", ...options }).format(date);
  const nombre = new Intl.NumberFormat(localeNombres(langue)).format(nombreAu(film, instant));
  const jour = formaterDate(dateAu(chrono, instant), { dateStyle: "long" });
  const avancee = `${((instant / nbJours) * 100).toFixed(2)}%`;
  const Icone = mode === "lecture" ? Pause : mode === "pause" ? Play : RotateCcw;
  const action = t(`nettoyage.film.${mode === "lecture" ? "pause" : mode === "pause" ? "reprendre" : "revoir"}`);

  return (
    <>
      {/* Compteur : en bas à gauche de la carte, au-dessus du filtre « Près d'une école » sur téléphone. */}
      <div
        aria-hidden
        dir="auto"
        className={cn(
          "pointer-events-none absolute bottom-[8.75rem] left-3 z-10 rounded-2xl bg-white/95 px-4 py-2.5 text-gray-900 shadow-lg transition-opacity duration-500 lg:bottom-[5.25rem]",
          mode === "attente" || mode === "fini" ? "opacity-0" : "opacity-100",
          mode === "fini" && jusquAuBout && "delay-[1800ms]"
        )}
      >
        <p className="text-3xl font-bold leading-none tracking-tight tabular-nums lg:text-4xl">{nombre}</p>
        <p className="mt-1 text-xs text-gray-600 lg:text-sm">{t("nettoyage.unite")}</p>
        <p className="mt-1.5 text-sm font-semibold tabular-nums text-emerald-700 lg:text-base">{jour}</p>
      </div>

      <div className="flex h-[4.5rem] shrink-0 items-center gap-3 border-t bg-white px-3 sm:px-4 dark:bg-gray-900">
        <button
          type="button"
          onClick={actionner}
          aria-label={action}
          title={action}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-900 text-white transition-colors hover:bg-gray-700 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
        >
          <Icone className={cn("h-5 w-5", mode !== "fini" && mode !== "attente" && "fill-current", mode === "pause" && "ms-0.5")} aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative h-9">
            {/* Une barre par jour ; la partie déjà vue est en vert. */}
            {["text-gray-300 dark:text-gray-600", "text-emerald-600 dark:text-emerald-500"].map((couleur, calque) => (
              <svg
                key={couleur}
                viewBox={`0 0 ${nbJours} 1`}
                preserveAspectRatio="none"
                aria-hidden
                className={cn("absolute inset-0 h-full w-full rtl:-scale-x-100", couleur)}
                style={calque ? { clipPath: `inset(0 calc(100% - ${avancee}) 0 0)` } : undefined}
              >
                <path d={barres} fill="currentColor" />
              </svg>
            ))}
            <input
              type="range"
              min={0}
              max={nbJours}
              step={1}
              value={Math.round(instant)}
              onChange={(e) => deplacer(Number(e.target.value))}
              aria-label={t("nettoyage.film.frise")}
              aria-valuetext={`${jour} : ${nombre} ${t("nettoyage.unite")}`}
              className="peer absolute inset-x-0 -inset-y-1 z-10 m-0 h-[calc(100%+0.5rem)] w-full cursor-pointer opacity-0"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -inset-y-0.5 w-0.5 rounded-full bg-gray-900 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500 peer-focus-visible:ring-offset-2 dark:bg-white"
              style={{ insetInlineStart: avancee }}
            >
              <span className="absolute -top-1 start-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-inherit rtl:translate-x-1/2" />
            </span>
          </div>
          <div className="mt-1 flex justify-between text-[11px] leading-none text-muted-foreground" aria-hidden>
            <span>{formaterDate(dateAu(chrono, 0), { day: "numeric", month: "short", year: "numeric" })}</span>
            <span className="max-sm:hidden">{t("nettoyage.film.frise")}</span>
            <span>{formaterDate(dateAu(chrono, nbJours), { day: "numeric", month: "short", year: "numeric" })}</span>
          </div>
        </div>
      </div>
    </>
  );
};
