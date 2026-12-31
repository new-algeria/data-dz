import { Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import { Box, Building2, Home, Maximize2, Minimize2, Minus, Pause, Plus, RotateCw, X } from "lucide-react";
import { EtatErreur } from "@/components/EtatErreur";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLangue } from "@/hooks/use-langue";
import { useModeSombre } from "@/hooks/use-mode-sombre";
import { usePleinEcran } from "@/hooks/use-plein-ecran";
import { adresseVoisine, etagesEstimes, fondMemorise, FONDS_3D, MAQUETTES, memoriserFond, SEUILS_HAUTEUR, TEINTE_INCONNUE, TEINTES_HAUTEUR, TEINTES_MAQUETTE, VUES_VILLES, type Avancement, type Fond3D, type Modele3D } from "@/lib/batiments-3d";
import { formaterNombre } from "@/lib/fichiers";
import { lazyAvecRechargement } from "@/lib/rechargement";
import type { PositionSoleil } from "@/lib/soleil";
import { cn } from "@/lib/utils";
import { Chargement3D } from "./Chargement3D";
import { PanneauSoleil } from "./PanneauSoleil";
import type { BatimentChoisi, CommandesScene } from "./Scene3D";

// CesiumJS (plus d'un mégaoctet) n'est chargé qu'au clic sur « Explorer en 3D ».
const importerScene = () => import("./Scene3D");
const Scene3D = lazyAvecRechargement(importerScene);

/** Programme 3D et description du modèle demandés ensemble, dès que le visiteur approche du bouton. */
function preparer({ url, ville, jeton }: Modele3D): void {
  importerScene().catch(() => {});
  // Modèle privé : la session est jointe par la scène.
  if (jeton) return;
  for (const adresse of MAQUETTES.has(ville) ? [url] : [url, adresseVoisine(url, "sol.json")]) fetch(adresse).catch(() => {});
}
const MOTEUR: Avancement = { etape: "moteur", part: null };

const BoutonScene = ({ libelle, actif, onClick, children }: { libelle: string; actif?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    aria-label={libelle}
    title={libelle}
    aria-pressed={actif}
    onClick={onClick}
    className={cn(
      "flex h-10 w-10 items-center justify-center transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 dark:hover:bg-white/10",
      actif && "text-emerald-700 dark:text-emerald-300"
    )}
  >
    {children}
  </button>
);

const CREDIT_OSM = "https://www.openstreetmap.org/copyright";

const GROUPE = "divide-y divide-gray-200 overflow-hidden rounded-xl border border-gray-200 bg-white/95 text-gray-800 shadow-md dark:divide-white/10 dark:border-white/10 dark:bg-gray-900/90 dark:text-gray-100";

/**
 * Villes en 3D : une image de la ville, puis la scène au clic. Tout ce que dit la couleur est aussi dit en texte
 * (légende, carte du bâtiment touché). `sansTitre` : la page a déjà son titre au-dessus (page d'une wilaya).
 */
const Visionneuse3D = ({ modeles, source, sansTitre = false }: { modeles: Modele3D[]; source: string | null; sansTitre?: boolean }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const theme = useModeSombre() ? "dark" : "light";
  const reduireAnimations = Boolean(useReducedMotion());
  const [ville, setVille] = useState(modeles[0].ville);
  const [lancee, setLancee] = useState(false);
  const [etat, setEtat] = useState<"chargement" | "pret" | "erreur">("chargement");
  /** Ce qui se prépare ; `null` quand la vue est complète. */
  const [avancement, setAvancement] = useState<Avancement | null>(MOTEUR);
  const requetes = useQueryClient();
  const [fond, setFond] = useState<Fond3D>(FONDS_3D[0]);
  // Lu après l'affichage : la page peut avoir été préparée sans navigateur.
  useEffect(() => setFond(fondMemorise()), []);
  const [tourner, setTourner] = useState(false);
  const [choisi, setChoisi] = useState<BatimentChoisi | null>(null);
  const [pleinEcran, setPleinEcran] = useState(false);
  const commandes = useRef<CommandesScene | null>(null);
  const quitter = useRef(() => setPleinEcran(false));
  const zone = usePleinEcran(pleinEcran, quitter.current);

  const modele = modeles.find((element) => element.ville === ville) ?? modeles[0];
  const nomVille = t(`modele3d.villes.${modele.ville}`);
  const nombre = (valeur: number) => formaterNombre(valeur, langue);
  const maquette = MAQUETTES.has(modele.ville);
  // Un modèle calculé avant le mode réaliste n'a pas de sol : la carte seule, sans choix.
  const [sansRealiste, setSansRealiste] = useState<ReadonlySet<string>>(new Set());
  const avecRealiste = !maquette && !sansRealiste.has(modele.id);
  const fonds = FONDS_3D.filter((nom) => nom !== "realiste" || avecRealiste);
  const fondMontre = fonds.includes(fond) ? fond : "carte";
  const realiste = lancee && fondMontre === "realiste";
  const soleil = lancee && fondMontre === "soleil";
  // L'heure change à chaque image pendant la lecture : elle passe à la scène sans redessiner la page.
  const positionSoleil = useRef<PositionSoleil>({ azimut: 180, hauteur: 45 });
  const [point, setPoint] = useState(0);

  const changerVille = (valeur: string) => {
    if (!valeur || valeur === ville) return;
    setVille(valeur);
    setChoisi(null);
    setPoint(0);
    setEtat("chargement");
    setAvancement({ etape: "batiments", part: 0 });
  };
  const reessayer = () => {
    setLancee(false);
    setEtat("chargement");
    setAvancement(MOTEUR);
    // Le modèle a pu être remplacé depuis l'ouverture de la page : son adresse est relue.
    void requetes.invalidateQueries({ queryKey: ["fiche"] });
    void requetes.invalidateQueries({ queryKey: ["catalogue"] });
  };
  const changerFond = (valeur: string) => {
    if (!valeur) return;
    setFond(valeur as Fond3D);
    memoriserFond(valeur as Fond3D);
    setPoint(0);
    // Le mode « Soleil » suit un point, pas un bâtiment.
    setChoisi(null);
    commandes.current?.effacerChoix();
  };
  const approche = () => preparer(modele);

  const hauteurs = [
    ...SEUILS_HAUTEUR.map((max, i) => (i === 0 ? t("modele3d.moins", { max }) : t("modele3d.entre", { min: SEUILS_HAUTEUR[i - 1], max }))),
    t("modele3d.plus", { min: SEUILS_HAUTEUR[SEUILS_HAUTEUR.length - 1] }),
  ];
  const legende = maquette
    ? (["quartier", "monument", "autour"] as const).map((genre) => ({ libelle: t(`modele3d.maquette.${genre}`), teinte: TEINTES_MAQUETTE[theme][genre] }))
    : [...hauteurs.map((libelle, i) => ({ libelle, teinte: TEINTES_HAUTEUR[theme][i] })), { libelle: t("modele3d.inconnue"), teinte: TEINTE_INCONNUE[theme] }];

  return (
    <div>
      <div className={cn(pleinEcran && "fixed inset-x-0 z-[80] flex flex-col bg-white p-3 dark:bg-gray-900")} style={pleinEcran ? (zone ?? { top: 0, height: "100dvh" }) : undefined}>
        <div className={cn("flex items-center justify-between gap-3", (!sansTitre || modeles.length > 1) && "mb-3")}>
          {!sansTitre && <h2 className="text-lg font-bold text-gray-900 max-sm:sr-only dark:text-white">{t("modele3d.titre", { ville: nomVille })}</h2>}
          {modeles.length > 1 && (
            <ToggleGroup type="single" value={modele.ville} onValueChange={changerVille} className="rounded-lg bg-muted p-1 max-sm:w-full" aria-label={t("modele3d.choisirVille")}>
              {modeles.map((element) => (
                <ToggleGroupItem key={element.ville} value={element.ville} size="sm" className="px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm max-sm:flex-1 max-sm:px-1">
                  {t(`modele3d.villes.${element.ville}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        </div>

        <div className={cn("relative isolate overflow-hidden rounded-xl bg-[#E8EDF2] dark:bg-[#0B1220]", pleinEcran ? "min-h-0 flex-1" : "h-[420px] md:h-[560px]")}>
          {/* L'image reste dessous pendant le chargement : la ville est là tout de suite. */}
          {(["light", "dark"] as const).map((mode) => (
            <img
              key={`${modele.ville}-${mode}`}
              src={`/modeles-3d/${modele.ville}-${mode === "dark" ? "sombre" : "clair"}.webp`}
              alt={t("modele3d.alt", { ville: nomVille })}
              loading="lazy"
              decoding="async"
              className={cn("absolute inset-0 h-full w-full object-cover", mode === "dark" ? "hidden dark:block" : "dark:hidden", etat === "pret" && lancee && "invisible")}
            />
          ))}

          {!lancee ? (
            <div className="absolute inset-0 flex items-end justify-center p-6 sm:items-center">
              <Button size="lg" onPointerEnter={approche} onFocus={approche} onClick={() => (approche(), setLancee(true))} className="h-12 gap-2 bg-emerald-700 text-base text-white shadow-xl hover:bg-emerald-800">
                <Box className="!size-5" aria-hidden />
                {maquette ? t("modele3d.explorerCourt") : t("modele3d.explorer", { ville: nomVille })}
              </Button>
            </div>
          ) : etat === "erreur" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/85 p-6 dark:bg-gray-900/85">
              <EtatErreur message={t("modele3d.erreur")} />
              <Button variant="outline" onClick={reessayer}>{t("modele3d.reessayer")}</Button>
            </div>
          ) : (
            <>
              <div className={cn("absolute inset-0 transition-opacity duration-500", etat === "pret" ? "opacity-100" : "opacity-0")}>
                <Suspense fallback={null}>
                  <Scene3D
                    commandes={commandes}
                    modele={modele}
                    theme={theme}
                    fond={fondMontre}
                    position={positionSoleil}
                    tourner={tourner}
                    reduireAnimations={reduireAnimations}
                    onPret={() => (setEtat("pret"), setAvancement(null))}
                    onAvancement={setAvancement}
                    onErreur={() => setEtat("erreur")}
                    onRealisteAbsent={() => setSansRealiste((villes) => new Set(villes).add(modele.id))}
                    onChoix={setChoisi}
                    onPoint={(touche) => setPoint((avant) => (touche ? avant + 1 : 0))}
                    onGeste={() => setTourner(false)}
                  />
                </Suspense>
              </div>

              {avancement && <Chargement3D key={`${modele.id}-${fondMontre}`} avancement={avancement} ville={nomVille} />}

              <div className="absolute end-3 top-3 flex flex-col gap-2">
                <div className={GROUPE}>
                  <BoutonScene libelle={t("modele3d.zoomer")} onClick={() => commandes.current?.zoomer(0.35)}><Plus className="h-4 w-4" aria-hidden /></BoutonScene>
                  <BoutonScene libelle={t("modele3d.dezoomer")} onClick={() => commandes.current?.zoomer(-0.5)}><Minus className="h-4 w-4" aria-hidden /></BoutonScene>
                </div>
                <div className={GROUPE}>
                  <BoutonScene libelle={t(tourner ? "modele3d.arreter" : "modele3d.tourner")} actif={tourner} onClick={() => setTourner((valeur) => !valeur)}>
                    {tourner ? <Pause className="h-4 w-4" aria-hidden /> : <RotateCw className="h-4 w-4" aria-hidden />}
                  </BoutonScene>
                  <BoutonScene libelle={t("modele3d.recentrer")} onClick={() => commandes.current?.recentrer()}><Home className="h-4 w-4" aria-hidden /></BoutonScene>
                  <BoutonScene libelle={t(pleinEcran ? "modele3d.quitterPleinEcran" : "modele3d.pleinEcran")} onClick={() => setPleinEcran((valeur) => !valeur)}>
                    {pleinEcran ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
                  </BoutonScene>
                </div>
              </div>

              <ToggleGroup
                type="single"
                value={fondMontre}
                onValueChange={changerFond}
                className="absolute bottom-3 start-3 gap-0.5 rounded-xl border border-gray-200 bg-white/95 p-1 shadow-md dark:border-white/10 dark:bg-gray-900/90"
                aria-label={t("modele3d.fond")}
              >
                {fonds.map((nom) => (
                  <ToggleGroupItem key={nom} value={nom} size="sm" className="px-3 text-gray-800 data-[state=on]:bg-emerald-700 data-[state=on]:text-white dark:text-gray-100">
                    {t(maquette && nom === "carte" ? "modele3d.fonds.maquette" : `modele3d.fonds.${nom}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>

              <div aria-live="polite">
                {choisi && (
                  <div className="absolute start-3 top-3 flex max-w-[calc(100%-5.5rem)] items-start gap-3 rounded-xl border border-gray-200 bg-white/95 p-3 pe-9 text-gray-900 shadow-lg dark:border-white/10 dark:bg-gray-900/95 dark:text-white">
                    <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                    <div className="text-sm">
                      {choisi.noms && <p className="text-base font-bold">{choisi.noms[langue]}</p>}
                      <p className={choisi.noms ? undefined : "text-base font-bold"}>{choisi.hauteur === null ? t("modele3d.hauteurInconnue") : t("modele3d.hauteur", { hauteur: nombre(Math.round(choisi.hauteur)) })}</p>
                      {choisi.hauteur !== null && <p className="text-muted-foreground">{t("modele3d.etages", { count: etagesEstimes(choisi.hauteur) })}</p>}
                      {choisi.surface !== null && <p className="text-muted-foreground">{t("modele3d.surface", { surface: nombre(Math.round(choisi.surface)) })}</p>}
                    </div>
                    <button type="button" aria-label={t("modele3d.fermer")} onClick={() => (setChoisi(null), commandes.current?.effacerChoix())} className="absolute end-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {soleil && (
          <PanneauSoleil
            vue={VUES_VILLES[modele.ville]}
            onSoleil={(position) => {
              positionSoleil.current = position;
              commandes.current?.eclairer(position);
            }}
            point={point}
            suivreSoleil={(positions) => commandes.current?.suivreSoleil(positions) ?? Promise.resolve(null)}
          />
        )}

        <div className={cn("mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-700 dark:text-gray-300", soleil && "hidden")}>
          {realiste && <span>{t("modele3d.realiste.legende")}</span>}
          {!maquette && !realiste && <span className="font-semibold">{t("modele3d.legende")}</span>}
          {!realiste && legende.map(({ libelle, teinte }) => (
            <span key={libelle} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className={cn("h-3 w-3 rounded-sm border dark:border-white/20", maquette ? "border-black/30" : "border-black/10")} style={{ backgroundColor: teinte }} aria-hidden />
              {libelle}
            </span>
          ))}
        </div>
      </div>

      {lancee && (
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="hidden [@media(pointer:fine)]:inline">{t(soleil ? "modele3d.soleil.aide" : "modele3d.aide")}</span>
          <span className="[@media(pointer:fine)]:hidden">{t(soleil ? "modele3d.soleil.aideTactile" : "modele3d.aideTactile")}</span>
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{t(soleil ? `modele3d.soleil.${maquette ? "noteMaquette" : "note"}` : maquette ? "modele3d.maquette.note" : realiste ? "modele3d.realiste.note" : "modele3d.note")}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {source && <>{t("visuel.source", { source })} · </>}
        <a href={CREDIT_OSM} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{t(maquette ? "modele3d.maquette.credit" : `modele3d.credits.${fondMontre}`)}</a>
        {" · "}
        <a href="https://cesium.com/platform/cesiumjs/" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">CesiumJS</a>
      </p>
    </div>
  );
};

export default Visionneuse3D;
