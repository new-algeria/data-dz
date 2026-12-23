import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CarteChargement } from "@/components/chargement/ChargementDataDz";
import { useLangue } from "@/hooks/use-langue";
import { useContoursWilayas } from "@/hooks/use-wilayas";
import { urlTelechargement } from "@/lib/api";
import type { Ligne } from "@/lib/detecterVisuel";
import {
  cadrerWilaya, couleurEchelle, lireAnnees, lirePoints, lireWilayas, position,
  type FormeGeo, type IdQuestion, type PointAnnee, type PointCarte,
} from "@/lib/essai-api";
import { localeNombres } from "@/lib/fichiers";
import { LARGEUR_CARTE, tracerWilayas } from "@/lib/trace-wilayas";

/** Paliers sur fond sombre : du moins au plus ensoleillé (une seule teinte), et du plus froid au plus chaud (milieu neutre). */
const PALIERS_SOLEIL = ["#4a2a0b", "#8f4d0c", "#cf7c15", "#f5b23f", "#fdeaaa"];
const PALIERS_CHALEUR = ["#4f9dff", "#4a6a9c", "#5b5866", "#b5564f", "#ff6a55"];

interface PropsVisuel {
  question: IdQuestion;
  lignes: Ligne[];
  /** Wilaya de la question (code et nom affiché), absente pour les questions nationales. */
  wilaya: { code: string; nom: string } | null;
  /** Nom d'une wilaya d'après son code, dans la langue affichée. */
  nomWilaya: (code: string) => string;
}

// ---------------------------------------------------------------- Morceaux partagés

const HAUTEUR = 330;

const Attente = () => (
  <div className="flex items-center justify-center" style={{ height: HAUTEUR + 16 }}>
    <CarteChargement className="h-24 w-24" />
  </div>
);

/** Le grand chiffre qui répond à la question. */
const Reponse = ({ valeur, texte }: { valeur: string; texte: string }) => (
  <p className="text-start" aria-live="polite">
    <span className="block text-4xl font-semibold tracking-tight text-white sm:text-5xl"><bdi>{valeur}</bdi></span>
    <span className="mt-1 block max-w-md text-sm text-violet-100/75">{texte}</span>
  </p>
);

interface Survol {
  x: number;
  y: number;
  titre: string;
  detail?: string;
}

/** Cadre du dessin : mesure sa largeur (textes jamais étirés) et porte la bulle au survol. */
function Cadre({ hauteur, survol, onSortie, children }: { hauteur: number; survol: Survol | null; onSortie: () => void; children: (largeur: number) => ReactNode }) {
  const cadre = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(0);
  useEffect(() => {
    if (!cadre.current) return;
    const observateur = new ResizeObserver(([entree]) => setLargeur(Math.round(entree.contentRect.width)));
    observateur.observe(cadre.current);
    return () => observateur.disconnect();
  }, []);
  return (
    // Toujours de gauche à droite : les positions sont calculées en pixels depuis la gauche.
    <div ref={cadre} dir="ltr" className="relative mt-4 w-full" style={{ height: hauteur }} onPointerLeave={onSortie}>
      {largeur > 0 && children(largeur)}
      {survol && (
        <div
          className="pointer-events-none absolute z-10 w-max max-w-[13rem] rounded-lg border border-white/15 bg-[#1b1430] px-2.5 py-1.5 text-center text-xs text-white shadow-xl"
          style={{ left: Math.min(Math.max(survol.x, 80), Math.max(largeur - 80, 80)), top: Math.max(survol.y - 10, 44), transform: "translate(-50%, -100%)" }}
        >
          <bdi className="block font-semibold">{survol.titre}</bdi>
          {survol.detail && <bdi className="block text-violet-100/75">{survol.detail}</bdi>}
        </div>
      )}
    </div>
  );
}

const useNombre = (decimales = 0) => {
  const langue = useLangue();
  return useMemo(() => {
    const format = new Intl.NumberFormat(localeNombres(langue), { maximumFractionDigits: decimales });
    const signe = new Intl.NumberFormat(localeNombres(langue), { maximumFractionDigits: decimales, signDisplay: "exceptZero" });
    return { nombre: (valeur: number) => format.format(valeur), ecart: (valeur: number) => signe.format(valeur) };
  }, [langue, decimales]);
};

// ---------------------------------------------------------------- Pharmacies : carte à points d'une wilaya

function CartePoints({ lignes, wilaya }: PropsVisuel) {
  const { t } = useTranslation();
  const { nombre } = useNombre();
  const points = useMemo(() => lirePoints(lignes), [lignes]);
  const code = wilaya?.code ?? "";
  const { data: communes, isPending, isError } = useQuery({
    queryKey: ["contours-communes", code],
    queryFn: async () => {
      // Un fichier par wilaya, nommé sans zéro devant (« 1 », « 31 »).
      const reponse = await fetch(urlTelechargement("divisions-administratives", String(Number(code)), "geojson", true));
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      return ((await reponse.json()) as { features: FormeGeo[] }).features;
    },
    enabled: Boolean(code),
    staleTime: Infinity,
  });
  const [survol, setSurvol] = useState<(Survol & { indice: number }) | null>(null);
  const viser = (place: { indice: number; x: number; y: number } | null) =>
    setSurvol(place && { ...place, titre: points[place.indice].nom || t("pageApi.essai.sansNom"), detail: points[place.indice].commune });

  return (
    <>
      <Reponse valeur={nombre(lignes.length)} texte={t("pageApi.essai.questions.pharmacies.reponse", { wilaya: wilaya?.nom })} />
      {isPending ? (
        <Attente />
      ) : isError ? (
        <p className="mt-6 text-sm text-violet-100/75" role="alert">{t("pageApi.essai.erreur")}</p>
      ) : (
        <Cadre hauteur={HAUTEUR} survol={survol} onSortie={() => setSurvol(null)}>
          {(largeur) => (
            <PointsWilaya largeur={largeur} communes={communes} points={points} actif={survol?.indice ?? null} onViser={viser} libelle={t("pageApi.essai.questions.pharmacies.question")} />
          )}
        </Cadre>
      )}
    </>
  );
}

interface PropsPoints {
  largeur: number;
  communes: FormeGeo[];
  points: PointCarte[];
  actif: number | null;
  onViser: (place: { indice: number; x: number; y: number } | null) => void;
  libelle: string;
}

/** Communes de la wilaya et points par-dessus ; le point visé est le plus proche du doigt ou de la souris (24 px au plus). */
function PointsWilaya({ largeur, communes, points, actif, onViser, libelle }: PropsPoints) {
  const trace = useMemo(() => cadrerWilaya(communes, largeur, HAUTEUR), [communes, largeur]);
  const places = useMemo(() => (trace ? points.map((point) => trace.projeter(point.lon, point.lat)) : []), [trace, points]);
  const viser = (evenement: PointerEvent<SVGSVGElement>) => {
    const boite = evenement.currentTarget.getBoundingClientRect();
    const [x, y] = [evenement.clientX - boite.left, evenement.clientY - boite.top];
    let [indice, distance] = [-1, 24 * 24];
    places.forEach(([px, py], i) => {
      const carre = (px - x) ** 2 + (py - y) ** 2;
      if (carre < distance) [indice, distance] = [i, carre];
    });
    onViser(indice >= 0 ? { indice, x: places[indice][0], y: places[indice][1] } : null);
  };
  return (
    <svg width={largeur} height={HAUTEUR} onPointerMove={viser} onPointerDown={viser} role="img" aria-label={libelle}>
      {trace?.chemins.map((d, i) => <path key={i} d={d} className="fill-violet-500/[0.14] stroke-violet-300/35" strokeWidth={0.8} />)}
      {places.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === actif ? 6 : 3.5} className="ea-point fill-emerald-400 stroke-[#0d0818]" strokeWidth={1} style={{ animationDelay: `${(i % 40) * 12}ms` }} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------- Soleil : carte colorée des 69 wilayas

function CarteSoleil({ lignes, nomWilaya }: PropsVisuel) {
  const { t } = useTranslation();
  const { nombre } = useNombre();
  const valeurs = useMemo(() => new Map(lireWilayas(lignes, "production_pv_kwh_kwc_an").map(({ code, valeur }) => [code, valeur])), [lignes]);
  const { data: contours, isPending } = useContoursWilayas();
  const trace = useMemo(() => (contours ? tracerWilayas(contours) : null), [contours]);
  const [survol, setSurvol] = useState<(Survol & { code: string }) | null>(null);
  const [meilleure, max] = [...valeurs].reduce((a, b) => (b[1] > a[1] ? b : a), ["", -Infinity]);
  const min = Math.min(...valeurs.values());
  if (!meilleure) return null;

  const viser = (evenement: PointerEvent<SVGPathElement>, code: string) => {
    const boite = evenement.currentTarget.ownerSVGElement?.parentElement?.getBoundingClientRect();
    const valeur = valeurs.get(code);
    if (!boite) return;
    setSurvol({
      code, x: evenement.clientX - boite.left, y: evenement.clientY - boite.top, titre: nomWilaya(code),
      detail: valeur === undefined ? undefined : t("pageApi.essai.questions.soleil.bulle", { valeur: nombre(valeur) }),
    });
  };

  return (
    <>
      <Reponse valeur={nombre(max)} texte={t("pageApi.essai.questions.soleil.reponse", { wilaya: nomWilaya(meilleure) })} />
      {isPending ? (
        <Attente />
      ) : trace ? (
        <Cadre hauteur={HAUTEUR} survol={survol} onSortie={() => setSurvol(null)}>
          {(largeur) => (
            <>
              <svg width={largeur} height={HAUTEUR} viewBox={`0 0 ${LARGEUR_CARTE} ${trace.hauteur.toFixed(0)}`} role="img" aria-label={t("pageApi.essai.questions.soleil.question")} className="ea-fondu">
                {trace.chemins.map(({ code, d }) => {
                  const valeur = valeurs.get(code);
                  return (
                    <path
                      key={code} d={d} fill={valeur === undefined ? "#2a2338" : couleurEchelle(position(valeur, min, max), PALIERS_SOLEIL)}
                      stroke={survol?.code === code ? "#ffffff" : "#0d0818"} strokeWidth={survol?.code === code ? 2 : 1} vectorEffect="non-scaling-stroke"
                      onPointerMove={(evenement) => viser(evenement, code)} onPointerDown={(evenement) => viser(evenement, code)}
                    />
                  );
                })}
              </svg>
              <div className="absolute bottom-0 left-0 text-[11px] tabular-nums text-violet-100/75" aria-hidden>
                <div className="h-1.5 w-28 rounded-full" style={{ background: `linear-gradient(90deg, ${PALIERS_SOLEIL.join(",")})` }} />
                <div className="mt-1 flex w-28 justify-between"><span>{nombre(min)}</span><span>{nombre(max)}</span></div>
              </div>
            </>
          )}
        </Cadre>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- Barres annuelles : chaleur (autour de la normale) et buts

const MARGE = { haut: 26, bas: 24, cote: 4 };

interface PropsBarres {
  serie: PointAnnee[];
  libelle: string;
  couleur: (valeur: number) => string;
  bulle: (point: PointAnnee) => string;
  /** Ce que représente la ligne de base (la normale), écrit entre les deux années. */
  base?: string;
  /** Texte au-dessus de la plus haute barre. */
  record?: (point: PointAnnee) => string;
}

function BarresAnnuelles({ serie, libelle, couleur, bulle, base, record }: PropsBarres) {
  const rtl = useLangue() === "ar";
  const [actif, setActif] = useState<number | null>(null);
  const [survol, setSurvol] = useState<Survol | null>(null);
  const [debut, fin] = [serie[0].annee, serie[serie.length - 1].annee];
  const haut = Math.max(0, ...serie.map(({ valeur }) => valeur));
  const bas = Math.min(0, ...serie.map(({ valeur }) => valeur));
  const maximum = serie.reduce((a, b) => (b.valeur > a.valeur ? b : a));

  return (
    <Cadre hauteur={HAUTEUR} survol={survol} onSortie={() => { setSurvol(null); setActif(null); }}>
      {(largeur) => {
        const pas = (largeur - 2 * MARGE.cote) / (fin - debut + 1);
        const x = (annee: number) => MARGE.cote + (rtl ? fin - annee : annee - debut) * pas;
        const y = (valeur: number) => MARGE.haut + ((haut - valeur) / (haut - bas || 1)) * (HAUTEUR - MARGE.haut - MARGE.bas);
        const epaisseur = Math.max(pas - Math.min(2, pas * 0.3), 1);
        const viser = (evenement: PointerEvent<SVGSVGElement>) => {
          const place = Math.floor((evenement.clientX - evenement.currentTarget.getBoundingClientRect().left - MARGE.cote) / pas);
          const annee = rtl ? fin - place : debut + place;
          const point = serie.find((element) => element.annee === annee);
          setActif(point ? annee : null);
          setSurvol(point ? { x: x(annee) + pas / 2, y: y(Math.max(point.valeur, 0)), titre: String(annee), detail: bulle(point) } : null);
        };
        return (
          <svg width={largeur} height={HAUTEUR} onPointerMove={viser} onPointerDown={viser} role="img" aria-label={libelle}>
            {serie.map((point, indice) => {
              const [sommet, pied] = [y(Math.max(point.valeur, 0)), y(Math.min(point.valeur, 0))];
              return (
                <rect
                  key={point.annee} x={x(point.annee) + (pas - epaisseur) / 2} y={sommet} width={epaisseur} height={Math.max(pied - sommet, 1)} rx={Math.min(3, epaisseur / 2)}
                  fill={couleur(point.valeur)} opacity={actif === null || actif === point.annee ? 1 : 0.45} className="ea-barre"
                  style={{ animationDelay: `${indice * 9}ms`, transformOrigin: `0 ${y(0)}px` }}
                />
              );
            })}
            <line x1={0} x2={largeur} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,.35)" />
            {base && <text x={largeur / 2} y={HAUTEUR - 5} textAnchor="middle" className="fill-violet-100/75 text-[11px]">{base}</text>}
            {record && !survol && (
              <text x={Math.min(Math.max(x(maximum.annee) + pas / 2, 70), largeur - 70)} y={y(maximum.valeur) - 9} textAnchor="middle" className="fill-white text-xs font-medium">{record(maximum)}</text>
            )}
            {[debut, fin].map((annee) => (
              <text key={annee} x={(annee === debut) !== rtl ? 2 : largeur - 2} y={HAUTEUR - 5} textAnchor={(annee === debut) !== rtl ? "start" : "end"} className="fill-violet-100/75 text-[11px] tabular-nums">{annee}</text>
            ))}
          </svg>
        );
      }}
    </Cadre>
  );
}

function BarresChaleur({ lignes, wilaya }: PropsVisuel) {
  const { t } = useTranslation();
  const { ecart } = useNombre(1);
  // La recherche par nom peut ramener une autre wilaya : seul le code compte.
  const serie = useMemo(() => lireAnnees(lignes.filter((ligne) => String(ligne.code_wilaya).padStart(2, "0") === wilaya?.code), "ecart_normale"), [lignes, wilaya?.code]);
  if (serie.length === 0) return <p className="text-violet-100/75">{t("pageApi.essai.vide")}</p>;
  const derniere = serie[serie.length - 1];
  const extreme = Math.max(...serie.map(({ valeur }) => Math.abs(valeur)));
  const texte = (valeur: number) => t("pageApi.essai.questions.chaleur.bulle", { valeur: ecart(valeur) });
  return (
    <>
      <Reponse valeur={texte(derniere.valeur)} texte={t("pageApi.essai.questions.chaleur.reponse", { annee: derniere.annee, wilaya: wilaya?.nom })} />
      <BarresAnnuelles
        serie={serie} libelle={t("pageApi.essai.questions.chaleur.question")} base={t("pageApi.essai.questions.chaleur.normale")}
        couleur={(valeur) => couleurEchelle(position(valeur, -extreme, extreme), PALIERS_CHALEUR)} bulle={(point) => texte(point.valeur)}
      />
    </>
  );
}

function BarresButs({ lignes }: PropsVisuel) {
  const { t } = useTranslation();
  const { nombre } = useNombre();
  const serie = useMemo(() => lireAnnees(lignes, "buts_marques"), [lignes]);
  const matchs = useMemo(() => new Map(lireAnnees(lignes, "matchs").map(({ annee, valeur }) => [annee, valeur])), [lignes]);
  if (serie.length === 0) return null;
  return (
    <>
      <Reponse
        valeur={nombre(serie.reduce((somme, { valeur }) => somme + valeur, 0))}
        texte={t("pageApi.essai.questions.foot.reponse", { debut: serie[0].annee, fin: serie[serie.length - 1].annee })}
      />
      <BarresAnnuelles
        serie={serie} libelle={t("pageApi.essai.questions.foot.question")} couleur={() => "#34d399"}
        bulle={({ annee, valeur }) => t("pageApi.essai.questions.foot.bulle", { valeur, matchs: matchs.get(annee) ?? "" })}
        record={({ annee, valeur }) => t("pageApi.essai.questions.foot.record", { annee, valeur })}
      />
    </>
  );
}

// ---------------------------------------------------------------- Espérance de vie : courbe, projections en pointillés

function CourbeVie({ lignes }: PropsVisuel) {
  const { t } = useTranslation();
  const rtl = useLangue() === "ar";
  const { nombre } = useNombre(1);
  const serie = useMemo(() => lireAnnees(lignes, "valeur"), [lignes]);
  const [actif, setActif] = useState<PointAnnee | null>(null);
  const [place, setPlace] = useState<Survol | null>(null);
  const estimees = serie.filter((point) => !point.projection);
  if (estimees.length === 0) return null;
  const [premier, dernier, final] = [serie[0], estimees[estimees.length - 1], serie[serie.length - 1]];
  const [min, max] = [Math.min(...serie.map(({ valeur }) => valeur)), Math.max(...serie.map(({ valeur }) => valeur))];

  return (
    <>
      <Reponse
        valeur={nombre(dernier.valeur)}
        texte={t("pageApi.essai.questions.vie.reponse", { annee: dernier.annee, debut: nombre(premier.valeur), anneeDebut: premier.annee })}
      />
      <Cadre hauteur={HAUTEUR} survol={place} onSortie={() => { setActif(null); setPlace(null); }}>
        {(largeur) => {
          const part = (annee: number) => (annee - premier.annee) / (final.annee - premier.annee || 1);
          const x = (annee: number) => 8 + (rtl ? 1 - part(annee) : part(annee)) * (largeur - 16);
          const y = (valeur: number) => MARGE.haut + 6 + (1 - position(valeur, min, max)) * (HAUTEUR - MARGE.haut - MARGE.bas - 26);
          const ligne = (points: PointAnnee[]) => `M${points.map(({ annee, valeur }) => `${x(annee).toFixed(1)},${y(valeur).toFixed(1)}`).join("L")}`;
          const projetees = [dernier, ...serie.filter((point) => point.projection)];
          const sol = HAUTEUR - MARGE.bas;
          const viser = (evenement: PointerEvent<SVGSVGElement>) => {
            const brut = (evenement.clientX - evenement.currentTarget.getBoundingClientRect().left - 8) / (largeur - 16);
            const annee = premier.annee + (rtl ? 1 - brut : brut) * (final.annee - premier.annee);
            const point = serie.reduce((a, b) => (Math.abs(b.annee - annee) < Math.abs(a.annee - annee) ? b : a));
            setActif(point);
            setPlace({
              x: x(point.annee), y: y(point.valeur) - 4, titre: String(point.annee),
              detail: `${t("pageApi.essai.questions.vie.bulle", { valeur: nombre(point.valeur) })}${point.projection ? ` · ${t("pageApi.essai.questions.vie.projection")}` : ""}`,
            });
          };
          return (
            <svg width={largeur} height={HAUTEUR} onPointerMove={viser} onPointerDown={viser} role="img" aria-label={t("pageApi.essai.questions.vie.question")}>
              <defs>
                <linearGradient id="ea-aire" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#a78bfa" stopOpacity=".4" />
                  <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
                </linearGradient>
              </defs>
              <g className={rtl ? "ea-revele ea-revele-rtl" : "ea-revele"}>
                <path d={`${ligne(estimees)}L${x(dernier.annee)},${sol}L${x(premier.annee)},${sol}Z`} fill="url(#ea-aire)" />
                <path d={ligne(estimees)} fill="none" stroke="#c4b5fd" strokeWidth={2.5} strokeLinejoin="round" />
                <path d={ligne(projetees)} fill="none" stroke="#c4b5fd" strokeWidth={2} strokeDasharray="4 5" opacity={0.8} />
              </g>
              <line x1={0} x2={largeur} y1={sol} y2={sol} stroke="rgba(255,255,255,.2)" />
              {actif && <line x1={x(actif.annee)} x2={x(actif.annee)} y1={y(actif.valeur)} y2={sol} stroke="rgba(255,255,255,.4)" />}
              {[premier, dernier, final, ...(actif ? [actif] : [])].map((point, indice) => (
                <circle key={indice} cx={x(point.annee)} cy={y(point.valeur)} r={4.5} fill="#ffffff" stroke="#0d0818" strokeWidth={2} />
              ))}
              {!actif && [premier, dernier, final].map((point) => (
                <text key={point.annee} x={x(point.annee)} y={y(point.valeur) - 12} textAnchor={point === dernier ? "middle" : (point === premier) !== rtl ? "start" : "end"} className="fill-white text-xs font-medium tabular-nums">{nombre(point.valeur)}</text>
              ))}
              {[premier, dernier, final].map((point) => (
                <text key={point.annee} x={x(point.annee)} y={HAUTEUR - 5} textAnchor={point === dernier ? "middle" : (point === premier) !== rtl ? "start" : "end"} className="fill-violet-100/75 text-[11px] tabular-nums">{point.annee}</text>
              ))}
              <text x={(x(dernier.annee) + x(final.annee)) / 2} y={sol - 10} textAnchor="middle" className="fill-violet-100/75 text-[11px]">{t("pageApi.essai.questions.vie.projection")}</text>
            </svg>
          );
        }}
      </Cadre>
    </>
  );
}

const DESSINS: Record<IdQuestion, (props: PropsVisuel) => ReactNode> = {
  pharmacies: CartePoints,
  soleil: CarteSoleil,
  chaleur: BarresChaleur,
  vie: CourbeVie,
  foot: BarresButs,
};

/** Dessin de la réponse à la question choisie. */
export const VisuelEssai = (props: PropsVisuel) => {
  const Dessin = DESSINS[props.question];
  return <Dessin {...props} />;
};
