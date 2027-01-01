import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowDownToLine, ArrowUpFromLine, MapPin, Pause, Play, Ship } from "lucide-react";
import { EtatErreur } from "@/components/EtatErreur";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditImage } from "@/components/wilayas/SpecialitesWilaya";
import { useLangue } from "@/hooks/use-langue";
import { useLignesFiche } from "@/hooks/use-lignes-fiche";
import { localeNombres } from "@/lib/fichiers";
import {
  anneesDe,
  bateauxDe,
  CARTE_PORTS,
  COULEURS_NAVIRES,
  ESCALES_PAR_BATEAU,
  evolutionDe,
  lirePorts,
  MESURES,
  NAVIRES,
  petitePhoto,
  PHOTOS_PORTS,
  rythmeDe,
  specialiteDe,
  tonnesDe,
  totalDe,
  type Mesure,
  type PortAnnee,
} from "@/lib/ports";
import { routes } from "@/lib/routes";
import type { Fichier } from "@/lib/types";
import { deNom, identifiantWilaya, WILAYAS_CONNUES } from "@/lib/wilayas";
import { cn } from "@/lib/utils";
import { IconeNavire, SilhouetteNavire } from "./SilhouetteNavire";
import "./vue-ports.css";

const ICONES: Record<Mesure, typeof Ship> = { escales: Ship, dechargees_t: ArrowDownToLine, chargees_t: ArrowUpFromLine };
const RAYON_MAX = 30;
const ATTENTE_ANNEE_MS = 1600;
/** Place du nom des ports trop proches d'un autre ; un trait le relie au point. */
const NOMS: Record<string, [number, number]> = {
  Ghazaouet: [101, 364],
  Oran: [178, 322],
  Arzew: [247, 355],
  Mostaganem: [326, 300],
  Béjaïa: [628, 200],
  "Djen Djen": [724, 206],
  Skikda: [816, 200],
  Annaba: [902, 198],
};

/** Textes et nombres de la vue dans la langue de la page. */
function useTextesPorts() {
  const { t } = useTranslation();
  const langue = useLangue();
  return useMemo(() => {
    const format = new Intl.NumberFormat(localeNombres(langue), { maximumFractionDigits: 1 });
    const tonnes = (valeur: number, entier: boolean) => {
      const { unite, nombre } = tonnesDe(valeur);
      return t(`visuel.ports.${unite}${entier ? "" : "Court"}`, { nombre: format.format(nombre) });
    };
    return {
      langue,
      nombre: (valeur: number) => format.format(valeur),
      /** « 10,4 Mt », ou « 10,4 millions de tonnes » dans un titre. */
      mesure: (mesure: Mesure, valeur: number, entier = false) => (mesure === "escales" ? format.format(valeur) : tonnes(valeur, entier)),
      nomPort: (nom: string) => t("visuel.ports.portDe", { nom, de: deNom(nom) }),
      rythme: (escales: number, annee: number) => {
        const rythme = rythmeDe(escales, annee);
        return rythme && t(`visuel.ports.rythme.${rythme.unite}`, { count: rythme.nombre });
      },
      specialite: (port: PortAnnee) => t(`visuel.ports.specialites.${specialiteDe(port) ?? "mixte"}`),
    };
  }, [t, langue]);
}

/** Les bateaux d'une année, à part : choisir un port ou une mesure ne relance pas leurs trajets. */
const Bateaux = memo(({ ports }: { ports: PortAnnee[] }) => (
  <g aria-hidden>
    {ports.flatMap((port) => {
      const { x, y, routes: departs } = CARTE_PORTS.ports[port.port];
      return bateauxDe(port).map((navire, rang) => {
        const [dx, dy] = departs[rang % departs.length];
        // Un bateau sur deux repart vers le large. Le centre de la silhouette suit la route.
        const entre = rang % 2 === 0;
        const [large, quai] = [[dx, dy], [x, y]];
        const [debut, fin] = entre ? [large, quai] : [quai, large];
        const position = ([a, b]: number[]) => `${Math.round(a - 13)}px, ${Math.round(b - 8)}px`;
        const duree = 15 + ((rang * 7 + Math.round(x)) % 9);
        const avance = 0.3 + ((rang * 37) % 50) / 100;
        const style = {
          "--depart": position(debut),
          "--arrivee": position(fin),
          "--repos": position([debut[0] + (fin[0] - debut[0]) * avance, debut[1] + (fin[1] - debut[1]) * avance]),
          "--duree": `${duree}s`,
          "--retard": `${-((rang * 5.3 + x / 31) % duree).toFixed(1)}s`,
        } as CSSProperties;
        return (
          <g key={`${port.port}-${rang}`} className="vue-ports-bateau" style={style}>
            <g transform={fin[0] < debut[0] ? "translate(26 0) scale(-1 1)" : undefined}>
              <SilhouetteNavire navire={navire} />
            </g>
          </g>
        );
      });
    })}
  </g>
));
Bateaux.displayName = "Bateaux";

interface CoteProps {
  ports: PortAnnee[];
  mesure: Mesure;
  maximum: number;
  choisi: string;
  onChoisir: (port: string) => void;
}

/** La côte algérienne : un rond par port, selon la mesure, et les bateaux de l'année. */
const Cote = ({ ports, mesure, maximum, choisi, onChoisir }: CoteProps) => {
  const { t } = useTranslation();
  const textes = useTextesPorts();
  const mer = useId();
  const defilement = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  // Sur téléphone, la carte défile : le port choisi vient au milieu, sans bouger la page.
  useEffect(() => {
    const cadre = defilement.current;
    if (!cadre || cadre.scrollWidth <= cadre.clientWidth) return;
    const x = (CARTE_PORTS.ports[choisi].x / CARTE_PORTS.largeur) * cadre.scrollWidth;
    cadre.scrollTo({ left: x - cadre.clientWidth / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [choisi]);

  // Les bateaux s'arrêtent hors de l'écran.
  useEffect(() => {
    const cadre = defilement.current;
    if (!cadre) return;
    const observateur = new IntersectionObserver(([entree]) => setVisible(entree.isIntersecting));
    observateur.observe(cadre);
    return () => observateur.disconnect();
  }, []);

  return (
    <div ref={defilement} dir="ltr" className="overflow-x-auto bg-[#0b2f47] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <svg viewBox={`0 0 ${CARTE_PORTS.largeur} ${CARTE_PORTS.hauteur}`} className={cn("block h-auto w-full min-w-[860px] select-none", !visible && "vue-ports-arret")} role="group" aria-label={t("visuel.ports.carteLibelle")}>
        <defs>
          <linearGradient id={mer} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#08273d" />
            <stop offset="0.55" stopColor="#0e3f5e" />
          </linearGradient>
        </defs>
        <rect width={CARTE_PORTS.largeur} height={CARTE_PORTS.hauteur} fill={`url(#${mer})`} />
        {/* Hauts-fonds : deux halos clairs le long de la côte. */}
        <g className="fill-none stroke-[#7dd3fc]" strokeLinejoin="round">
          <path d={CARTE_PORTS.algerie + CARTE_PORTS.voisins} strokeWidth="26" opacity="0.06" />
          <path d={CARTE_PORTS.algerie + CARTE_PORTS.voisins} strokeWidth="10" opacity="0.1" />
        </g>
        <path d={CARTE_PORTS.voisins} fill="#1b4258" />
        <path d={CARTE_PORTS.algerie} fill="#0d6b4f" stroke="#34d399" strokeWidth="1.2" strokeOpacity="0.7" />
        <text x="560" y="26" textAnchor="middle" className="fill-sky-200/50 text-[15px] italic tracking-[0.25em]">
          {t("visuel.ports.mediterranee")}
        </text>
        <Bateaux ports={ports} />
        {/* Les petits ronds passent au-dessus des grands. */}
        {[...ports].sort((a, b) => b[mesure] - a[mesure]).map((port) => {
          const { x, y } = CARTE_PORTS.ports[port.port];
          const rayon = Math.max(4, Math.sqrt(port[mesure] / maximum) * RAYON_MAX);
          const [nomX, nomY] = NOMS[port.port] ?? [x, y + 52];
          const largeurNom = Math.max(76, port.nom.length * 8.4 + 18);
          const actif = port.port === choisi;
          const valeur = textes.mesure(mesure, port[mesure]);
          return (
            <g
              key={port.port}
              role="button"
              tabIndex={0}
              aria-pressed={actif}
              aria-label={`${textes.nomPort(port.nom)} : ${t(`visuel.ports.valeurs.${mesure}`, { valeur })}`}
              onClick={() => onChoisir(port.port)}
              onKeyDown={(evenement) => {
                if (evenement.key !== "Enter" && evenement.key !== " ") return;
                evenement.preventDefault();
                onChoisir(port.port);
              }}
              className="group cursor-pointer outline-none"
            >
              {NOMS[port.port] && <path d={`M${x},${y}L${nomX},${nomY - 17}`} className="stroke-white/35" />}
              {actif && <circle cx={x} cy={y} r="13" className="vue-ports-onde fill-none stroke-white" strokeWidth="1.5" />}
              <circle cx={x} cy={y} r={rayon} className={cn("transition-[r] duration-700 ease-out motion-reduce:transition-none", actif ? "fill-white/35 stroke-white" : "fill-white/15 stroke-white/70 group-hover:fill-white/30")} strokeWidth={actif ? 2.5 : 1.2} />
              <circle cx={x} cy={y} r="3" className="fill-white" />
              {/* Zone facile à toucher : le point, et jusqu'au nom quand il est juste dessous. */}
              <circle cx={x} cy={y} r="15" fill="transparent" />
              {!NOMS[port.port] && <rect x={x - 24} y={y} width="48" height={nomY - y} fill="transparent" />}
              <rect x={nomX - largeurNom / 2} y={nomY - 16} width={largeurNom} height="36" rx="8" className={cn("transition-colors", actif ? "fill-white" : "fill-[#073b2c]/75 group-hover:fill-[#073b2c]", "stroke-transparent group-focus-visible:stroke-amber-300")} strokeWidth="3" />
              <text x={nomX} y={nomY - 1} textAnchor="middle" className={cn("text-[14px] font-bold", actif ? "fill-gray-900" : "fill-white")}>
                {port.nom}
              </text>
              <text x={nomX} y={nomY + 14} textAnchor="middle" className={cn("text-[12px] font-medium tabular-nums", actif ? "fill-gray-600" : "fill-emerald-100")}>
                {valeur}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/** Photo d'un port, avec son auteur ; sans photo, un fond de mer. */
const PhotoPort = ({ port, petite = false, className }: { port: string; petite?: boolean; className?: string }) => {
  const photo = PHOTOS_PORTS[port];
  const [echec, setEchec] = useState(false);
  if (!photo?.image || echec) return <span className={cn("block bg-gradient-to-b from-sky-800 to-[#0b2f47]", className)} aria-hidden />;
  return (
    <img
      src={petite ? petitePhoto(photo) : photo.image}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setEchec(true)}
      style={{ objectPosition: photo.cadrage }}
      className={cn("object-cover", className)}
    />
  );
};

interface FicheProps {
  port: PortAnnee;
  /** Toutes les années de ce port. */
  historique: PortAnnee[];
  mesure: Mesure;
  onAnnee: (annee: number) => void;
}

/** Le port choisi : sa photo, ses chiffres, ses genres de bateaux et ses années. */
const FichePort = ({ port, historique, mesure, onAnnee }: FicheProps) => {
  const { t } = useTranslation();
  const textes = useTextesPorts();
  const photo = PHOTOS_PORTS[port.port];
  const debut = historique[0];
  const wilaya = WILAYAS_CONNUES.find(({ code }) => code === port.codeWilaya);
  const total = NAVIRES.reduce((somme, navire) => somme + port.navires[navire], 0);
  const maximum = Math.max(1, ...historique.map((h) => h[mesure]));
  const rythme = textes.rythme(port.escales, port.annee);
  // « < 1 % » plutôt que « 0 % » pour quelques bateaux.
  const partDe = (part: number) => `${part < 0.005 ? "< " : ""}${t("visuel.ports.pourcent", { nombre: textes.nombre(Math.max(1, Math.round(100 * part))) })}`;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm md:grid-cols-2 dark:border-white/10 dark:bg-gray-900/40">
      <figure className="relative bg-[#0b2f47] max-md:aspect-[4/3] md:min-h-[26rem]">
        <PhotoPort key={port.port} port={port.port} className="absolute inset-0 h-full w-full motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500" />
        <figcaption className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/15 to-transparent p-5 pb-9 text-white">
          <h3 className="text-3xl font-extrabold leading-tight tracking-tight [text-shadow:0_1px_12px_rgb(0_0_0/.5)] md:text-4xl">{textes.nomPort(port.nom)}</h3>
          <p className="mt-1 text-base font-medium text-white/95">{textes.specialite(port)}</p>
        </figcaption>
        {photo?.illustration && <span className="absolute start-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">{t("visuel.ports.illustration")}</span>}
        {photo?.auteur && <CreditImage auteur={photo.auteur} licence={photo.licence} page={photo.page} />}
      </figure>

      <div className="flex min-w-0 flex-col gap-6 p-5 text-start md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          {rythme && <p className="text-base font-semibold text-foreground">{rythme}</p>}
          {wilaya && (
            <Link to={routes.wilaya(identifiantWilaya(wilaya))} className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              <MapPin className="h-4 w-4" aria-hidden />
              {t("visuel.ports.wilaya", { nom: (textes.langue === "ar" && wilaya.nom.ar) || wilaya.nom.fr, de: deNom(wilaya.nom.fr) })}
            </Link>
          )}
        </div>

        <dl className="grid grid-cols-[2fr_2fr_3fr] gap-3 sm:grid-cols-3">
          {MESURES.map((cle) => {
            // Les escales sont comptées ; les tonnes, estimées, varient trop d'une année à l'autre pour en tirer un pourcentage.
            const evolution = cle === "escales" && debut && debut.annee < port.annee ? evolutionDe(port.escales, debut.escales) : null;
            return (
              <div key={cle} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-xs leading-snug text-muted-foreground">
                  {t(`visuel.ports.mesures.${cle}`)}
                  {evolution !== null && (
                    <span className="mt-0.5 block font-medium text-foreground/80">{t("visuel.ports.depuis", { evolution: `${evolution > 0 ? "+" : evolution < 0 ? "−" : ""}${textes.nombre(Math.abs(evolution))}`, annee: debut.annee })}</span>
                  )}
                </dt>
                <dd className="whitespace-nowrap text-base font-extrabold min-[380px]:text-lg leading-tight tracking-tight tabular-nums sm:text-2xl">{textes.mesure(cle, port[cle])}</dd>
              </div>
            );
          })}
        </dl>

        <div>
          <p className="text-sm font-semibold">{t("visuel.ports.quelsBateaux")}</p>
          <div className="mt-2 flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {NAVIRES.filter((navire) => port.navires[navire] > 0).map((navire) => (
              <span key={navire} className="h-full transition-[flex-grow] duration-700 motion-reduce:transition-none" style={{ flexGrow: port.navires[navire], flexBasis: 0, backgroundColor: COULEURS_NAVIRES[navire] }} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {[...NAVIRES].sort((a, b) => port.navires[b] - port.navires[a]).filter((navire) => port.navires[navire] > 0).map((navire) => (
              <li key={navire} className="flex items-center gap-2.5">
                <IconeNavire navire={navire} className="h-3.5 w-6 shrink-0 rtl:-scale-x-100" />
                <span className="min-w-0 flex-1">{t(`visuel.ports.navires.${navire}`)}</span>
                <span className="font-semibold tabular-nums">{textes.nombre(port.navires[navire])}</span>
                <span dir="ltr" className="w-12 whitespace-nowrap text-right rtl:text-left tabular-nums text-muted-foreground">{partDe(port.navires[navire] / total)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto">
          <p className="text-sm font-semibold">{t("visuel.ports.anneeParAnnee", { mesure: t(`visuel.ports.mesures.${mesure}`) })}</p>
          <div className="mt-2 flex items-end gap-1.5">
            {historique.map((h) => {
              const actif = h.annee === port.annee;
              return (
                <button
                  key={h.annee}
                  type="button"
                  aria-pressed={actif}
                  aria-label={`${h.annee} : ${textes.mesure(mesure, h[mesure])}`}
                  title={textes.mesure(mesure, h[mesure])}
                  onClick={() => onAnnee(h.annee)}
                  className="group flex min-w-0 flex-1 flex-col items-stretch rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <span className="flex h-20 items-end">
                    <span
                      className={cn("w-full rounded-t transition-[height,background-color] duration-500 motion-reduce:transition-none", actif ? "bg-emerald-600 dark:bg-emerald-500" : "bg-emerald-600/25 group-hover:bg-emerald-600/45 dark:bg-emerald-400/25 dark:group-hover:bg-emerald-400/45")}
                      style={{ height: `${Math.max(3, (100 * h[mesure]) / maximum)}%` }}
                    />
                  </span>
                  <span className={cn("mt-1 border-t border-border pt-1 text-center text-xs tabular-nums", actif ? "font-bold text-foreground" : "text-muted-foreground")}>{h.annee}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const Squelette = () => (
  <div className="space-y-4">
    <Skeleton className="h-9 w-64" />
    <Skeleton className="aspect-[1000/392] min-h-72 w-full rounded-2xl" />
    <Skeleton className="h-[26rem] w-full rounded-2xl" />
  </div>
);

/** « Les ports algériens » : la côte avec ses bateaux, puis le port choisi, puis les neuf ports en photos. */
export const VuePorts = ({ fichier }: { fichier: Fichier }) => {
  const { t } = useTranslation();
  const textes = useTextesPorts();
  const { data: lignes, isError } = useLignesFiche(fichier);
  const tous = useMemo(() => lirePorts(lignes ?? [], textes.langue), [lignes, textes.langue]);
  const annees = useMemo(() => anneesDe(tous), [tous]);
  const [mesure, setMesure] = useState<Mesure>("escales");
  const [anneeChoisie, setAnnee] = useState<number | null>(null);
  const [portChoisi, setPort] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);
  const fiche = useRef<HTMLDivElement>(null);
  const derniere = annees.at(-1);
  const annee = anneeChoisie ?? derniere;
  const ports = useMemo(() => tous.filter((p) => p.annee === annee), [tous, annee]);

  // « Lecture » : une année après l'autre, puis arrêt sur la dernière.
  useEffect(() => {
    if (!lecture || annee === undefined) return;
    if (annee === derniere) {
      setLecture(false);
      return;
    }
    const suite = window.setTimeout(() => setAnnee(annees[annees.indexOf(annee) + 1]), ATTENTE_ANNEE_MS);
    return () => window.clearTimeout(suite);
  }, [lecture, annee, annees, derniere]);

  if (isError && !lignes) return <EtatErreur message={t("visuel.erreur")} />;
  if (!lignes) return <Squelette />;
  if (annee === undefined || ports.length === 0) return <EtatErreur message={t("visuel.erreur")} />;

  const port = ports.find((p) => p.port === portChoisi) ?? ports[0];
  const choisirAnnee = (valeur: number) => {
    setLecture(false);
    setAnnee(valeur);
  };
  const lire = () => {
    if (!lecture && annee === derniere) setAnnee(annees[0]);
    setLecture(!lecture);
  };
  const choisirPhoto = (nom: string) => {
    setPort(nom);
    fiche.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="text-start" aria-live={lecture ? "off" : "polite"}>
          <h2 className="text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{t(`visuel.ports.titres.${mesure}`, { valeur: textes.mesure(mesure, totalDe(ports, mesure), true), annee })}</h2>
          <p className="mt-1 text-sm text-muted-foreground md:text-base">{t("visuel.ports.sousTitre", { nombre: ports.length, rythme: textes.rythme(totalDe(ports, "escales"), annee) })}</p>
        </div>
        <div className="flex rounded-xl bg-muted p-1 max-sm:w-full" role="group" aria-label={t("visuel.ports.choixMesure")}>
          {MESURES.map((cle) => {
            const Icone = ICONES[cle];
            return (
              <button
                key={cle}
                type="button"
                aria-pressed={cle === mesure}
                onClick={() => setMesure(cle)}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 max-sm:flex-1",
                  cle === mesure ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icone className="h-4 w-4 shrink-0" aria-hidden />
                {t(`visuel.ports.onglets.${cle}`)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="-mx-4 overflow-hidden border-y border-black/10 md:mx-0 md:rounded-2xl md:border dark:border-white/10">
        <Cote ports={ports} mesure={mesure} maximum={Math.max(1, ...tous.map((p) => p[mesure]))} choisi={port.port} onChoisir={setPort} />
        <div className="flex items-center gap-3 bg-[#08273d] px-4 py-3 text-white">
          <button
            type="button"
            onClick={lire}
            aria-label={t(lecture ? "visuel.ports.pause" : "visuel.ports.lecture")}
            title={t(lecture ? "visuel.ports.pause" : "visuel.ports.lecture")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#08273d] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            {lecture ? <Pause className="h-4 w-4 fill-current" aria-hidden /> : <Play className="h-4 w-4 fill-current rtl:-scale-x-100" aria-hidden />}
          </button>
          <div className="flex min-w-0 flex-1" role="group" aria-label={t("visuel.ports.choixAnnee")}>
            {annees.map((valeur) => (
              <button
                key={valeur}
                type="button"
                aria-pressed={valeur === annee}
                onClick={() => choisirAnnee(valeur)}
                className={cn(
                  "h-10 min-w-0 flex-1 border-b-[3px] text-xs tabular-nums sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-300",
                  valeur === annee ? "border-emerald-400 font-bold text-white" : "border-white/15 text-white/65 hover:text-white"
                )}
              >
                {valeur}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground md:text-sm">
        {NAVIRES.map((navire) => (
          <li key={navire} className="flex items-center gap-2">
            <IconeNavire navire={navire} className="h-4 w-7 shrink-0 rtl:-scale-x-100" />
            {t(`visuel.ports.navires.${navire}`)}
          </li>
        ))}
        <li className="basis-full">{t("visuel.ports.echelle", { nombre: ESCALES_PAR_BATEAU })}</li>
      </ul>

      <div ref={fiche} className="scroll-mt-32">
        <FichePort port={port} historique={tous.filter((p) => p.port === port.port)} mesure={mesure} onAnnee={choisirAnnee} />
      </div>

      <div>
        <h3 className="text-start text-lg font-bold">{t("visuel.ports.tousLesPorts", { nombre: ports.length })}</h3>
        <ul className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
          {ports.map((p) => (
            <li key={p.port} className="w-[62%] shrink-0 snap-start min-[480px]:w-[38%] md:w-auto">
              <button
                type="button"
                aria-pressed={p.port === port.port}
                onClick={() => choisirPhoto(p.port)}
                className={cn(
                  "group relative block aspect-[3/2] w-full overflow-hidden rounded-xl text-start text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2",
                  p.port === port.port && "ring-[3px] ring-emerald-500 ring-offset-2 ring-offset-background"
                )}
              >
                <PhotoPort port={p.port} petite className="h-full w-full transition-transform duration-500 motion-safe:group-hover:scale-105" />
                <span className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/20 to-transparent p-3.5">
                  <span className="text-lg font-bold leading-tight">{p.nom}</span>
                  <span className="text-sm text-white/90">{t(`visuel.ports.valeurs.${mesure}`, { valeur: textes.mesure(mesure, p[mesure]) })}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.ports.note")}</p>
    </div>
  );
};
