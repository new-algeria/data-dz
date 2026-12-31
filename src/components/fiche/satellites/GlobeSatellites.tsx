import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { ArrowUp, Camera, ChevronDown, Info, Loader2, Maximize2, Minimize2, Minus, Moon, Orbit, Plus, Radio, RotateCcw, Sun, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { useLangue } from "@/hooks/use-langue";
import { usePleinEcran } from "@/hooks/use-plein-ecran";
import type { Ligne } from "@/lib/detecterVisuel";
import { localeNombres } from "@/lib/fichiers";
import { distanceKm, preparerSuivi, prochainsPassages, resteAvant, situation, type Lieu, type Passage, type Suivi } from "@/lib/orbites";
import { chargerOrbites, couleurSatellite, satellitesDesLignes, type Satellite } from "@/lib/satellites";
import geo from "@/lib/satellites-geo.json";
import { cn } from "@/lib/utils";
import { deNom, nomWilaya, WILAYAS_CONNUES } from "@/lib/wilayas";
import type { SceneSatellites } from "./SceneSatellites";

const ALGER = "16";
const FUSEAU = "Africa/Algiers";
const VITESSES = [60, 600] as const;
const VERRE = "border border-white/10 bg-slate-950/60 shadow-lg md:backdrop-blur-md";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400";

const Rond = ({ norad, etat }: { norad: number; etat: Satellite["etat"] }) => (
  <span
    className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", etat !== "orbite" && "ring-1 ring-inset ring-white/40")}
    style={{ backgroundColor: etat === "orbite" ? couleurSatellite(norad) : "transparent", boxShadow: etat === "orbite" ? `0 0 10px ${couleurSatellite(norad)}` : undefined }}
    aria-hidden
  />
);

const Mesure = ({ libelle, valeur }: { libelle: string; valeur: string }) => (
  <div>
    <dt className="text-[11px] text-slate-400">{libelle}</dt>
    <dd className="text-sm font-semibold tabular-nums text-white">{valeur}</dd>
  </div>
);

/** Les satellites algériens autour d'un globe, à leur vraie place, et leurs prochains passages près d'une wilaya. */
export const GlobeSatellites = ({ lignes }: { lignes: Ligne[] }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const reduireAnimations = Boolean(useReducedMotion());
  const locale = localeNombres(langue);
  const satellites = useMemo(() => satellitesDesLignes(lignes, langue), [lignes, langue]);

  const { data: orbites, isError } = useQuery({ queryKey: ["orbites-satellites"], queryFn: chargerOrbites, staleTime: 3600_000 });
  const suivis = useMemo(() => new Map((orbites?.satellites ?? []).flatMap((orbite): [number, Suivi][] => { const s = preparerSuivi(orbite); return s ? [[s.norad, s]] : []; })), [orbites]);

  const [choisi, setChoisi] = useState<number | null>(null);
  const [vitesse, setVitesse] = useState(1);
  const [temps, setTemps] = useState({ instant: Date.now(), direct: true });
  const [pret, setPret] = useState(false);
  const [sansGlobe, setSansGlobe] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);
  const quitter = useRef(() => setPleinEcran(false));
  const zone = usePleinEcran(pleinEcran, quitter.current);

  const conteneur = useRef<HTMLDivElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const etiquettes = useRef(new Map<number, HTMLButtonElement>());
  const scene = useRef<SceneSatellites | null>(null);
  const liste = useRef(satellites);
  liste.current = satellites;

  useEffect(() => {
    if (suivis.size === 0 || !conteneur.current) return;
    let annule = false;
    import("./SceneSatellites")
      .then(({ SceneSatellites }) => {
        if (annule || !conteneur.current) return;
        scene.current = new SceneSatellites({
          conteneur: conteneur.current,
          satellites: liste.current.flatMap(({ norad, genre, etat }) => {
            const suivi = suivis.get(norad);
            const etiquette = etiquettes.current.get(norad);
            return suivi && etiquette ? [{ suivi, genre, couleur: couleurSatellite(norad), eteint: etat !== "orbite", etiquette }] : [];
          }),
          reduireAnimations,
          telephone: window.matchMedia("(max-width: 767px)").matches,
          surChoix: setChoisi,
          surTemps: (instant, direct) => setTemps({ instant, direct }),
          surPret: () => setPret(true),
        });
      })
      // WebGL absent ou bloqué : les passages et les fiches restent, en texte.
      .catch(() => !annule && setSansGlobe(true));
    return () => {
      annule = true;
      scene.current?.detruire();
      scene.current = null;
    };
  }, [suivis, reduireAnimations]);

  const choisir = (norad: number | null) => {
    setChoisi(norad);
    scene.current?.choisir(norad);
  };

  // ---------------------------------------------------------------- Passages
  const [parametres] = useSearchParams();
  const [code, setCode] = useState(() => {
    const demande = /^\d{1,2}/.exec(parametres.get("zone") ?? "")?.[0].padStart(2, "0");
    return WILAYAS_CONNUES.some((w) => w.code === demande) ? demande! : ALGER;
  });
  const wilaya = WILAYAS_CONNUES.find((w) => w.code === code)!;
  const nomLieu = nomWilaya(wilaya, langue);
  /** « d'Oran », « de Blida » : en français, le petit mot dépend du nom. */
  const depuisLieu = langue === "fr" ? deNom(nomLieu) : nomLieu;
  const lieu = geo.chefsLieux[code as keyof typeof geo.chefsLieux] as unknown as Lieu;
  const [maintenant, setMaintenant] = useState(Date.now);
  useEffect(() => {
    const horloge = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(horloge);
  }, []);
  const quart = Math.floor(maintenant / 900_000);
  const passages = useMemo(() => {
    const enOrbite = satellites.filter((s) => s.etat === "orbite").flatMap((s) => suivis.get(s.norad) ?? []);
    return prochainsPassages(enOrbite, lieu, new Date(Math.max(quart * 900_000, Date.now())), { heures: 60, nombre: 8 });
  }, [satellites, suivis, lieu, quart]);
  const aVenir = passages.filter((p) => p.date.getTime() > maintenant).slice(0, 5);

  const nom = (norad: number) => satellites.find((s) => s.norad === norad)?.nom ?? "";
  const nombre = (valeur: number, decimales = 0) => valeur.toLocaleString(locale, { maximumFractionDigits: decimales });
  const heure = (instant: number | Date, secondes = false) => new Date(instant).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: secondes ? "2-digit" : undefined, timeZone: FUSEAU });
  const jour = (instant: number | Date) => new Date(instant).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", timeZone: FUSEAU });
  const jourLong = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const reste = (instant: number) => {
    const { jours, heures, minutes, secondes } = resteAvant(instant - maintenant);
    if (jours) return t("visuel.satellites.reste.jours", { jours, heures });
    if (heures) return t("visuel.satellites.reste.heures", { heures, minutes });
    return minutes ? t("visuel.satellites.reste.minutes", { minutes, secondes }) : t("visuel.satellites.reste.secondes", { secondes });
  };

  const voirPassage = (passage: Passage) => {
    choisir(passage.norad);
    setVitesse(1);
    scene.current?.montrerLieu(lieu);
    scene.current?.allerA(passage.date);
    cadre.current?.scrollIntoView({ behavior: reduireAnimations ? "auto" : "smooth", block: "center" });
  };
  const revenirAuDirect = () => {
    setVitesse(1);
    scene.current?.allerA("maintenant");
  };
  const accelerer = (valeur: number) => {
    setVitesse(valeur);
    scene.current?.changerVitesse(valeur);
  };

  const fiche = choisi === null ? undefined : satellites.find((s) => s.norad === choisi);
  const suivi = fiche && suivis.get(fiche.norad);
  const ici = suivi ? situation(suivi, new Date(temps.instant)) : null;
  const relever = useCallback((norad: number) => (element: HTMLButtonElement | null) => {
    if (element) etiquettes.current.set(norad, element);
    else etiquettes.current.delete(norad);
  }, []);

  const boutonsVue = [
    { cle: "plus", libelle: t("wilayas.carte.zoomAvant"), Icone: Plus, action: () => scene.current?.zoomer(0.75) },
    { cle: "moins", libelle: t("wilayas.carte.zoomArriere"), Icone: Minus, action: () => scene.current?.zoomer(1.33) },
    { cle: "vue", libelle: t("visuel.satellites.vueDepart"), Icone: RotateCcw, action: () => { choisir(null); scene.current?.montrerLieu(null); } },
    { cle: "ecran", libelle: t(pleinEcran ? "modele3d.quitterPleinEcran" : "modele3d.pleinEcran"), Icone: pleinEcran ? Minimize2 : Maximize2, action: () => setPleinEcran((etat) => !etat) },
  ];

  const detail = fiche && (
    <>
      <div className="flex items-start gap-2.5 pe-8">
        <span className="mt-1"><Rond norad={fiche.norad} etat={fiche.etat} /></span>
        <div>
          <h3 className="text-xl font-bold leading-tight text-white" dir="ltr">{fiche.nom}</h3>
          <p className="text-xs text-slate-300">
            {t(`visuel.satellites.genres.${fiche.genre}`)} · {t(`visuel.satellites.etats.${fiche.etat}`)}
          </p>
        </div>
      </div>
      <button type="button" onClick={() => choisir(null)} aria-label={t("visuel.passeport.fermer")} className={cn("absolute end-1.5 top-1.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-300 hover:bg-white/10", FOCUS)}>
        <X className="h-4 w-4" aria-hidden />
      </button>
      {fiche.mission && <p className="mt-3 text-sm leading-relaxed text-slate-200">{fiche.mission}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-white/10 pt-3">
        {ici && <Mesure libelle={t("visuel.satellites.altitude")} valeur={t("visuel.satellites.km", { valeur: nombre(ici.altitude) })} />}
        {ici && <Mesure libelle={t("visuel.satellites.vitesse")} valeur={t("visuel.satellites.kmh", { valeur: nombre(ici.vitesse) })} />}
        {ici && <Mesure libelle={t("visuel.satellites.distance", { lieu: depuisLieu })} valeur={t("visuel.satellites.km", { valeur: nombre(distanceKm(ici.lieu, lieu)) })} />}
        {suivi && <Mesure libelle={t("visuel.satellites.tour")} valeur={suivi.fixe ? t("visuel.satellites.tourFixe") : t("visuel.satellites.min", { valeur: nombre(suivi.periode / 60_000) })} />}
        <Mesure libelle={t("visuel.satellites.lancement")} valeur={jourLong(fiche.lancement)} />
        {fiche.fusee && <Mesure libelle={t("visuel.satellites.fusee")} valeur={fiche.fusee} />}
        {fiche.resolution !== null && <Mesure libelle={t("visuel.satellites.detail")} valeur={t("visuel.satellites.metres", { valeur: nombre(fiche.resolution, 1) })} />}
        {fiche.masse !== null && <Mesure libelle={t("visuel.satellites.masse")} valeur={t("visuel.satellites.kg", { valeur: nombre(fiche.masse) })} />}
      </dl>
      {orbites && !suivi && <p className="mt-2.5 text-xs text-slate-400">{t("visuel.satellites.sansPosition")}</p>}
      {fiche.base && <p className="mt-2.5 text-xs text-slate-400">{t("visuel.satellites.base", { base: fiche.base })}</p>}
    </>
  );

  const [prochain, ...suivants] = aVenir;
  return (
    <div className="-m-4 overflow-hidden rounded-2xl bg-[#03060f] text-start text-slate-100 md:-m-5">
      {!sansGlobe && !isError && (
        <div ref={cadre} className={cn("scroll-mt-32", pleinEcran && "fixed inset-x-0 z-[80] bg-[#03060f]")} style={pleinEcran ? (zone ?? { top: 0, height: "100dvh" }) : undefined}>
          <div className={cn("relative isolate overflow-hidden", pleinEcran ? "h-full" : "h-[440px] md:h-[640px]")}>
            <div ref={conteneur} className="absolute inset-0" role="img" aria-label={t("visuel.satellites.globe")} />
            {/* Noms posés sur la scène, déplacés à chaque image. */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" dir="ltr">
              {satellites.map(({ norad, nom: libelle, etat }) => (
                <button
                  key={norad}
                  ref={relever(norad)}
                  type="button"
                  tabIndex={-1}
                  aria-hidden
                  onClick={() => choisir(norad)}
                  className="absolute left-0 top-0 flex h-8 items-center ps-5 opacity-0 transition-opacity duration-200"
                >
                  <span
                    className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold [text-shadow:0_1px_4px_#000]", norad === choisi ? "bg-white text-slate-900 [text-shadow:none]" : etat === "orbite" ? "text-white" : "text-slate-400")}
                    style={{ marginTop: "-2rem" }}
                  >
                    {libelle}
                  </span>
                </button>
              ))}
            </div>

            <div className={cn("absolute start-3 top-3 rounded-2xl px-3 py-2 md:start-4 md:top-4", VERRE)}>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                  <span className={cn("h-2 w-2 rounded-full", temps.direct ? "bg-red-500 motion-safe:animate-pulse" : "bg-amber-400")} aria-hidden />
                  {t(temps.direct ? "visuel.satellites.direct" : "visuel.satellites.horsDirect")}
                </p>
                <p className="mt-0.5 text-lg font-bold tabular-nums leading-tight text-white" dir="ltr">{heure(temps.instant, vitesse === 1)}</p>
                <p className="text-[11px] text-slate-300">{t("visuel.satellites.heureAlger", { jour: jour(temps.instant) })}</p>
            </div>
            <div className={cn("absolute end-3 top-3 flex overflow-hidden rounded-xl md:bottom-4 md:end-4 md:top-auto", VERRE)} role="group" aria-label={t("wilayas.carte.zoom")}>
              {boutonsVue.map(({ cle, libelle, Icone, action }) => (
                <button key={cle} type="button" onClick={action} aria-label={libelle} title={libelle} className={cn("flex h-10 w-10 items-center justify-center text-slate-100 transition-colors hover:bg-white/10", FOCUS, (cle === "plus" || cle === "moins") && "max-md:hidden")}>
                  <Icone className="h-4 w-4" aria-hidden />
                </button>
              ))}
            </div>

            <ul className={cn("absolute start-4 top-32 hidden w-48 rounded-2xl p-1.5 md:block", VERRE)}>
              {satellites.map(({ norad, nom: libelle, etat, lancement }) => (
                <li key={norad}>
                  <button type="button" aria-pressed={norad === choisi} onClick={() => choisir(norad)} className={cn("flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-start text-sm transition-colors", FOCUS, norad === choisi ? "bg-white/15 font-semibold text-white" : "text-slate-200 hover:bg-white/10")}>
                    <Rond norad={norad} etat={etat} />
                    <span dir="ltr">{libelle}</span>
                    <span className="ms-auto text-xs tabular-nums text-slate-400">{lancement.slice(0, 4)}</span>
                  </button>
                </li>
              ))}
            </ul>

            {detail && <div className={cn("absolute end-4 top-4 hidden max-h-[calc(100%-6rem)] w-72 overflow-y-auto rounded-2xl p-4 md:block", VERRE)}>{detail}</div>}

            <div className="absolute inset-x-0 bottom-3 flex justify-center px-3 md:bottom-4">
              <div className={cn("flex items-center gap-1 rounded-full p-1", VERRE)} role="group" aria-label={t("visuel.satellites.vitesseTemps")}>
                <button type="button" aria-pressed={temps.direct} onClick={revenirAuDirect} className={cn("flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors", FOCUS, temps.direct ? "bg-white text-slate-900" : "text-white hover:bg-white/10")}>
                  <Radio className="h-4 w-4" aria-hidden />
                  {t("visuel.satellites.maintenant")}
                </button>
                {VITESSES.map((valeur) => (
                  <button key={valeur} type="button" aria-pressed={vitesse === valeur} onClick={() => accelerer(valeur)} className={cn("h-9 rounded-full px-3 text-sm font-semibold tabular-nums transition-colors", FOCUS, vitesse === valeur ? "bg-white text-slate-900" : "text-white hover:bg-white/10")}>
                    {t(`visuel.satellites.vitesses.${valeur}`)}
                  </button>
                ))}
              </div>
            </div>

            {!pret && (
              <p role="status" className="absolute inset-0 -z-0 flex items-center justify-center gap-2 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {t("visuel.satellites.chargement")}
              </p>
            )}
          </div>
        </div>
      )}
      {(sansGlobe || isError) && <p className="px-4 pt-5 text-sm text-slate-300 md:px-6">{t(isError ? "visuel.satellites.sansOrbites" : "visuel.satellites.sansGlobe")}</p>}

      {/* Téléphone : les satellites et la fiche du satellite choisi passent sous le globe. */}
      <div className={cn("p-4", !sansGlobe && !isError && "md:hidden")}>
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {satellites.map(({ norad, nom: libelle, etat }) => (
            <li key={norad} className="shrink-0">
              <button type="button" aria-pressed={norad === choisi} onClick={() => choisir(norad)} className={cn("flex h-10 items-center gap-2 rounded-full border px-3 text-sm font-medium", FOCUS, norad === choisi ? "border-white bg-white text-slate-900" : "border-white/15 bg-white/5 text-slate-100")}>
                <Rond norad={norad} etat={etat} />
                <span dir="ltr">{libelle}</span>
              </button>
            </li>
          ))}
        </ul>
        {detail && <div className="relative mt-3 rounded-2xl border border-white/10 bg-white/5 p-4">{detail}</div>}
      </div>

      {!isError && (
        <section aria-label={t("visuel.satellites.passages.titre")} className="border-t border-white/10 p-4 md:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="text-lg font-bold text-white">{t("visuel.satellites.passages.titre")}</h3>
            <label className="relative">
              <span className="sr-only">{t("visuel.satellites.passages.choisir")}</span>
              <select
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  scene.current?.montrerLieu(geo.chefsLieux[e.target.value as keyof typeof geo.chefsLieux] as unknown as Lieu, choisi === null);
                }}
                className="!h-10 !w-auto cursor-pointer !appearance-none !rounded-full !border !border-emerald-400/40 !bg-none !bg-emerald-400/10 !py-0 !pe-9 !ps-4 !text-base !font-semibold !text-emerald-300 focus:!ring-2 focus:!ring-emerald-400 [&>option]:bg-slate-900 [&>option]:text-white"
              >
                {WILAYAS_CONNUES.map((w) => (
                  <option key={w.code} value={w.code}>{w.code} · {nomWilaya(w, langue)}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300" aria-hidden />
            </label>
          </div>

          {!prochain ? (
            <p className="mt-4 text-sm text-slate-300">{t(orbites ? "visuel.satellites.passages.aucun" : "visuel.satellites.chargement")}</p>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6">
              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/20 via-white/5 to-transparent p-4 md:p-5">
                <p className="flex items-center gap-2 text-sm text-slate-200">
                  <Rond norad={prochain.norad} etat="orbite" />
                  <span><b className="font-semibold text-white" dir="ltr">{nom(prochain.norad)}</b> {t("visuel.satellites.passages.dans")}</span>
                </p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight text-white md:text-5xl">{reste(prochain.date.getTime())}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300 first-letter:uppercase">
                  {t("visuel.satellites.passages.phrase", { heure: heure(prochain.date), jour: jour(prochain.date), distance: nombre(Math.max(5, Math.round(prochain.distance / 5) * 5)), lieu: depuisLieu, hauteur: Math.round(prochain.hauteur) })}
                </p>
                {!sansGlobe && (
                  <button type="button" onClick={() => voirPassage(prochain)} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-400 px-4 text-sm font-bold text-emerald-950 transition-colors hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                    <Orbit className="h-4 w-4" aria-hidden />
                    {t("visuel.satellites.passages.voir")}
                  </button>
                )}
              </div>
              <ul className="divide-y divide-white/10">
                {suivants.map((passage) => {
                  const contenu = (
                    <>
                      <Rond norad={passage.norad} etat="orbite" />
                      <span className="w-20 shrink-0 text-sm font-semibold text-white" dir="ltr">{nom(passage.norad)}</span>
                      <span className="min-w-0 flex-1 text-sm text-slate-300">
                        <span className="font-semibold tabular-nums text-white">{heure(passage.date)}</span> · {jour(passage.date)}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-slate-300" title={t("visuel.satellites.passages.hauteur")}>
                        <ArrowUp className="h-3 w-3" aria-hidden />
                        {Math.round(passage.hauteur)}°
                      </span>
                      {passage.jour ? <Sun className="h-4 w-4 shrink-0 text-amber-300" aria-label={t("visuel.satellites.passages.deJour")} /> : <Moon className="h-4 w-4 shrink-0 text-slate-400" aria-label={t("visuel.satellites.passages.deNuit")} />}
                    </>
                  );
                  return (
                    <li key={`${passage.norad}-${passage.date.getTime()}`}>
                      <button type="button" disabled={sansGlobe} onClick={() => voirPassage(passage)} className={cn("flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-start transition-colors enabled:hover:bg-white/5", FOCUS)}>
                        {contenu}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{t("visuel.satellites.note")}</span>
          </p>
          <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-slate-400">
            <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              {t("visuel.satellites.credits")}
              {orbites && ` ${t("visuel.satellites.luLe", { date: jourLong(orbites.lu_le.slice(0, 10)) })}`}
            </span>
          </p>
        </section>
      )}
    </div>
  );
};
