import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import * as Curseur from "@radix-ui/react-slider";
import { Pause, Play, Sun } from "lucide-react";
import { useLangue } from "@/hooks/use-langue";
import type { Vue } from "@/lib/batiments-3d";
import { directionCardinale, ensoleillement, heure, instant, journee, joursReperes, longueurOmbre, minutesDepart, momentAlgerie, pasDuJour, positionSoleil, type JourRepere, type PositionSoleil } from "@/lib/soleil";
import { cn } from "@/lib/utils";

/** Une journée entière défile en autant de secondes. */
const DUREE_JOURNEE_S = 14;
const PAS_MIN = 5;

interface PanneauSoleilProps {
  vue: Vue;
  onSoleil: (position: PositionSoleil) => void;
  /** Change à chaque point touché ; 0 sans point. */
  point: number;
  suivreSoleil: (positions: PositionSoleil[]) => Promise<boolean[] | null>;
}

/** Mode « Soleil » : le jour, l'heure, et ce que cela donne à l'endroit touché. */
export const PanneauSoleil = ({ vue: { lon, lat }, onSoleil, point, suivreSoleil }: PanneauSoleilProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [aujourdhui] = useState(() => momentAlgerie(Date.now()));
  const [jour, setJour] = useState(aujourdhui.jour);
  const jours = useMemo(() => journee(jour, lon, lat), [jour, lon, lat]);
  const [demande, setDemande] = useState(() => minutesDepart(aujourdhui.minutes, jours));
  const [lecture, setLecture] = useState(false);
  const [eclaires, setEclaires] = useState<boolean[] | null>(null);
  // Le jour est plus court en hiver : l'heure choisie reste entre le lever et le coucher.
  const minutes = Math.min(jours.coucher, Math.max(jours.lever, demande));
  const position = useMemo(() => positionSoleil(instant(jour, minutes), lon, lat), [jour, minutes, lon, lat]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la position compte, pas la fonction du parent
  useEffect(() => onSoleil(position), [position]);

  useEffect(() => {
    if (!lecture) return;
    let precedent = performance.now();
    let image = requestAnimationFrame(function avancer(maintenant) {
      const ecart = (Math.min(maintenant - precedent, 100) / 1000) * ((jours.coucher - jours.lever) / DUREE_JOURNEE_S);
      precedent = maintenant;
      setDemande((avant) => Math.min(jours.coucher, Math.max(jours.lever, avant) + ecart));
      image = requestAnimationFrame(avancer);
    });
    return () => cancelAnimationFrame(image);
  }, [lecture, jours]);
  useEffect(() => {
    if (minutes >= jours.coucher) setLecture(false);
  }, [minutes, jours]);

  useEffect(() => {
    setEclaires(null);
    if (!point) return;
    let annule = false;
    void suivreSoleil(pasDuJour(jours).map((moment) => positionSoleil(instant(jour, moment), lon, lat))).then((resultat) => !annule && setEclaires(resultat));
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un point ou un jour nouveau, pas la fonction du parent
  }, [point, jours]);

  const lire = () => {
    if (!lecture && minutes >= jours.coucher) setDemande(jours.lever);
    setLecture(!lecture);
  };
  const duree = (total: number) => t("modele3d.soleil.duree", { heures: Math.floor(total / 60), minutes: String(total % 60).padStart(2, "0") });
  const dateCourte = (valeur: string) => new Date(`${valeur}T12:00:00Z`).toLocaleDateString(langue === "ar" ? "ar-DZ" : langue, { day: "numeric", month: "long", timeZone: "UTC" });
  const annee = Number(jour.slice(0, 4)) || Number(aujourdhui.jour.slice(0, 4));
  const choix: { cle: "aujourdhui" | JourRepere; valeur: string }[] = [
    { cle: "aujourdhui", valeur: aujourdhui.jour },
    ...(Object.entries(joursReperes(annee)) as [JourRepere, string][]).map(([cle, valeur]) => ({ cle, valeur })).filter(({ valeur }) => valeur !== aujourdhui.jour),
  ];
  const ombre = longueurOmbre(10, position.hauteur);
  const suivi = eclaires && ensoleillement(eclaires, jours);
  const part = (moment: number) => ((moment - jours.lever) / (jours.coucher - jours.lever)) * 100;
  const sens = langue === "ar" ? "rtl" : "ltr";

  return (
    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:p-4 dark:border-amber-400/20 dark:bg-amber-400/5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("modele3d.soleil.jour")}>
        {choix.map(({ cle, valeur }) => (
          <button
            key={cle}
            type="button"
            aria-pressed={jour === valeur}
            onClick={() => setJour(valeur)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500",
              jour === valeur ? "border-amber-500 bg-amber-500 text-gray-950" : "border-gray-200 bg-white text-gray-800 hover:border-amber-400 dark:border-white/15 dark:bg-gray-900 dark:text-gray-100"
            )}
          >
            {cle === "aujourdhui" ? t("modele3d.soleil.aujourdhui") : dateCourte(valeur)}
            {cle !== "aujourdhui" && <span className="max-sm:sr-only"> · {t(`modele3d.soleil.jours.${cle}`)}</span>}
          </button>
        ))}
        <input
          type="date"
          value={jour}
          onChange={({ target }) => /^\d{4}-\d\d-\d\d$/.test(target.value) && setJour(target.value)}
          aria-label={t("modele3d.soleil.autreJour")}
          className="!w-auto !rounded-full !border !border-gray-200 !bg-white !px-3 !py-1.5 !text-base !text-gray-800 sm:!text-sm dark:!border-white/15 dark:!bg-gray-900 dark:!text-gray-100 dark:[color-scheme:dark]"
        />
      </div>

      <div className="mt-4 flex items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={lire}
          aria-label={t(lecture ? "modele3d.soleil.pause" : "modele3d.soleil.lire")}
          title={t(lecture ? "modele3d.soleil.pause" : "modele3d.soleil.lire")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-gray-950 shadow-sm transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
        >
          {lecture ? <Pause className="h-5 w-5 fill-current" aria-hidden /> : <Play className="h-5 w-5 fill-current rtl:rotate-180" aria-hidden />}
        </button>
        <p className="w-[4.5rem] shrink-0 text-2xl font-bold tabular-nums text-gray-900 sm:w-24 sm:text-3xl dark:text-white">{heure(minutes)}</p>
        <div className="min-w-0 flex-1">
          <Curseur.Root
            dir={sens}
            min={jours.lever}
            max={jours.coucher}
            step={1}
            value={[minutes]}
            onValueChange={([valeur]) => (setLecture(false), setDemande(valeur))}
            onKeyDown={(event) => {
              const avance = { ArrowUp: 1, ArrowDown: -1, ArrowRight: sens === "rtl" ? -1 : 1, ArrowLeft: sens === "rtl" ? 1 : -1 }[event.key];
              if (!avance) return;
              event.preventDefault();
              setLecture(false);
              setDemande(minutes + avance * PAS_MIN);
            }}
            className="relative flex h-8 w-full touch-none select-none items-center"
          >
            <Curseur.Track className="relative h-2.5 w-full overflow-hidden rounded-full bg-[linear-gradient(90deg,#f97316,#fcd34d_18%,#fef3c7_50%,#fcd34d_82%,#ea580c)]" />
            <Curseur.Thumb
              aria-label={t("modele3d.soleil.heure")}
              aria-valuetext={heure(minutes)}
              className="flex h-8 w-8 cursor-grab items-center justify-center rounded-full border-2 border-white bg-amber-500 text-white shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/40 active:cursor-grabbing"
            >
              <Sun className="h-4 w-4" aria-hidden />
            </Curseur.Thumb>
          </Curseur.Root>
          {suivi && (
            <div className="relative mx-4 mt-1 h-2 overflow-hidden rounded-full bg-slate-400 dark:bg-slate-600" aria-hidden>
              {suivi.tranches.filter(({ soleil }) => soleil).map(({ debut, fin }) => (
                <span key={debut} className="absolute inset-y-0 bg-amber-400" style={{ insetInlineStart: `${part(debut)}%`, width: `${part(fin) - part(debut)}%` }} />
              ))}
            </div>
          )}
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>{t("modele3d.soleil.lever", { heure: heure(jours.lever) })}</span>
            <span>{t("modele3d.soleil.coucher", { heure: heure(jours.coucher) })}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-1 text-sm text-gray-800 dark:text-gray-200">
        <p>
          {t("modele3d.soleil.position", { hauteur: Math.max(0, Math.round(position.hauteur)), direction: t(`modele3d.soleil.directions.${directionCardinale(position.azimut)}`) })}{" "}
          {ombre !== null && t("modele3d.soleil.ombre", { longueur: Math.round(ombre) })}
        </p>
        <p aria-live="polite" className={cn(point ? "font-semibold" : "text-muted-foreground")}>
          {!point ? t("modele3d.soleil.toucher") : suivi ? t(suivi.total ? "modele3d.soleil.ici" : "modele3d.soleil.iciOmbre", { duree: duree(suivi.total), jour: duree(Math.round((jours.coucher - jours.lever) / 15) * 15) }) : t("modele3d.soleil.calcul")}
        </p>
      </div>
    </div>
  );
};
