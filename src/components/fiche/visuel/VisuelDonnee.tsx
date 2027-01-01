import { Suspense, useMemo, useState } from "react";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { useTranslation } from "react-i18next";
import { CalendarDays, ChartLine, Map as IconeCarte } from "lucide-react";
import { motion } from "framer-motion";
import { EtatErreur } from "@/components/EtatErreur";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ListePrix } from "./ListePrix";
import { useVisuel, type VueVisuel } from "@/hooks/use-visuel";
import { useApercuFiche } from "@/contexte/ContexteApercu";
import { jetonSession } from "@/lib/api";
import { modeles3D } from "@/lib/batiments-3d";
import type { GenreRecherche } from "@/lib/genre-recherche";
import { fichierPorts } from "@/lib/ports";
import { fichierRecherche } from "@/lib/recherche-fiche";
import type { Fichier } from "@/lib/types";
import { useLangue } from "@/hooks/use-langue";
import { devinerUnite } from "@/lib/deviner-unite";

// MapLibre et Recharts ne sont chargés que sur les fiches qui en ont besoin.
const GlobeDonnees = lazyAvecRechargement(() => import("@/components/fiche/GlobeDonnees"));
const CarteDepuisLignes = lazyAvecRechargement(() => import("./CarteDepuisLignes"));
const GraphiqueVisuel = lazyAvecRechargement(() => import("./GraphiqueVisuel"));
const GalerieAnimaux = lazyAvecRechargement(() => import("./GalerieAnimaux").then((module) => ({ default: module.GalerieAnimaux })));
const CartePasseport = lazyAvecRechargement(() => import("./CartePasseport").then((module) => ({ default: module.CartePasseport })));
const GlobeSatellites = lazyAvecRechargement(() => import("@/components/fiche/satellites/GlobeSatellites").then((module) => ({ default: module.GlobeSatellites })));
const CalendrierICS = lazyAvecRechargement(() => import("./CalendrierICS"));
const Visionneuse3D = lazyAvecRechargement(() => import("@/components/fiche/visuel3d/Visionneuse3D"));
const RechercheMedicaments = lazyAvecRechargement(() => import("./RechercheMedicaments"));
const RechercheActivites = lazyAvecRechargement(() => import("./RechercheActivites"));
const RechercheFilms = lazyAvecRechargement(() => import("./RechercheFilms"));
const VuePorts = lazyAvecRechargement(() => import("./VuePorts").then((module) => ({ default: module.VuePorts })));
const AUCUN_FICHIER: Fichier[] = [];

const estFichierICS = (fichier: Fichier) => {
  const format = fichier.format.toLowerCase().split(";")[0].trim();
  const nom = fichier.nom ?? fichier.id;
  return (
    /\.ics$/i.test(nom) ||
    ["ics", "text/calendar", "application/ics", "application/icalendar+xml"].includes(format) ||
    ["text/calendar", "application/ics", "application/icalendar+xml"].includes(fichier.type_mime?.toLowerCase().split(";")[0].trim() ?? "")
  );
};

/** Hauteur fixe du visuel : 260 px sur mobile, 380 px à partir de md. */
export const HAUTEUR_VISUEL = "h-[260px] md:h-[380px]";

const Squelette = () => {
  const { t } = useTranslation();
  return (
    <div className="space-y-3" role="status" aria-label={t("visuel.chargement")}>
      <Skeleton className="h-5 w-56" />
      <Skeleton className={`w-full rounded-xl ${HAUTEUR_VISUEL}`} />
    </div>
  );
};

interface VisuelDonneeProps {
  slug: string;
  /** Catégorie du catalogue (repères historiques de la courbe). */
  categorie?: string | null;
  titre: string;
  source: string | null;
  sourceUrl?: string | null;
  fichiers: Fichier[];
  onNombreEvenementsChange?: (nombre: number | null) => void;
  /** Données OpenStreetMap : nombres « estimés » dans la recherche de zone de la carte. */
  estimee?: boolean;
  /** Fiche à chercher (médicaments, activités, films) : la recherche remplace carte et graphique. */
  recherche?: GenreRecherche | null;
}

/**
 * Visuel détecté automatiquement en tête de fiche : carte (GeoJSON, coordonnées, wilayas) ou graphique.
 * Rien n'est affiché si le jeu n'a rien de traçable. Si les deux existent, un sélecteur permet de basculer.
 */
export const VisuelDonnee = ({ slug, categorie = null, titre, source, sourceUrl, fichiers, onNombreEvenementsChange, estimee = false, recherche = null }: VisuelDonneeProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const apercu = useApercuFiche();
  const rechercheZone = useMemo(() => ({ unite: devinerUnite(titre, langue, slug), estimee }), [titre, langue, slug, estimee]);
  const [vueDemandee, setVueDemandee] = useState<VueVisuel | null>(null);
  const fichierICS = useMemo(() => fichiers.find(estFichierICS) ?? null, [fichiers]);
  const modeles = useMemo(() => modeles3D(fichiers, apercu ? jetonSession : undefined), [fichiers, apercu]);
  const ports = useMemo(() => fichierPorts(slug, fichiers), [slug, fichiers]);
  const aChercher = recherche ? fichierRecherche(fichiers) : null;
  // Une recherche, un calendrier ou un modèle 3D est prioritaire et ne déclenche aucun téléchargement du JSON pour carte/graphique.
  const etat = useVisuel(slug, fichierICS || modeles.length > 0 || aChercher ? AUCUN_FICHIER : fichiers, vueDemandee);

  if (fichierICS) {
    return (
      <motion.section
        aria-label={t("visuel.titre")}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-5 dark:border-white/10 dark:bg-gray-800"
      >
        <Suspense fallback={<Squelette />}>
          <CalendrierICS fichier={fichierICS} source={source} sourceUrl={sourceUrl} onNombreEvenementsChange={onNombreEvenementsChange} />
        </Suspense>
      </motion.section>
    );
  }

  if (modeles.length > 0) {
    // Pas d'animation d'entrée ici : une transformation CSS empêcherait le plein écran de couvrir la page.
    return (
      <section aria-label={t("visuel.titre")} className="relative rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-5 dark:border-white/10 dark:bg-gray-800">
        <Suspense fallback={<Squelette />}>
          <Visionneuse3D modeles={modeles} source={source} />
        </Suspense>
      </section>
    );
  }

  if (recherche && aChercher) {
    return (
      <section aria-label={t("visuel.titre")} className="relative rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-6 dark:border-white/10 dark:bg-gray-800">
        <Suspense fallback={<Squelette />}>
          {recherche === "medicaments" ? <RechercheMedicaments fichier={aChercher} /> : recherche === "films" ? <RechercheFilms fichier={aChercher} /> : <RechercheActivites fichier={aChercher} />}
        </Suspense>
        {source && <p className="mt-2 text-xs text-muted-foreground">{t("visuel.source", { source })}</p>}
      </section>
    );
  }

  if (etat.statut === "aucun") return null;
  const { detection, vue, lignes } = etat;
  const graphique = detection?.graphique ?? null;
  const deuxVues = Boolean(detection?.carte && detection?.graphique);
  const carteGeojson = detection?.carte?.genre === "points" && detection.carte.origine === "geojson";
  const vuePorts = vue === "carte" && ports;
  const besoinLignes = vue === "graphique" || (vue === "carte" && !carteGeojson);

  let contenu = <Squelette />;
  if (vuePorts) contenu = <VuePorts fichier={vuePorts} />;
  else if (detection && vue) {
    if (besoinLignes && etat.erreurLignes) contenu = <EtatErreur message={t("visuel.erreur")} />;
    else if (vue === "carte" && detection.carte?.genre === "points" && detection.carte.origine === "geojson") {
      // Tous les GeoJSON du jeu restent proposés dans le sélecteur de la carte.
      const geojsons = fichiers.filter((fichier) => fichier.format.toLowerCase() === "geojson");
      contenu = <GlobeDonnees fichiers={geojsons} initial={detection.carte.fichierId} hauteur={HAUTEUR_VISUEL} projection="mercator" heatmapInitiale={slug === "wildfires"} rechercheZone={rechercheZone} slug={slug} tousFichiers={fichiers} />;
    } else if (lignes && vue === "carte" && detection.carte && !(detection.carte.genre === "points" && detection.carte.origine === "geojson")) {
      contenu = <CarteDepuisLignes visuel={detection.carte} lignes={lignes} hauteur={HAUTEUR_VISUEL} rechercheZone={rechercheZone} />;
    } else if (lignes && vue === "graphique" && graphique) {
      contenu =
        graphique.genre === "prix" ? (
          <ListePrix lignes={lignes} />
        ) : graphique.genre === "animaux" ? (
          <GalerieAnimaux lignes={lignes} />
        ) : graphique.genre === "passeport" ? (
          <CartePasseport lignes={lignes} />
        ) : graphique.genre === "satellites" ? (
          <GlobeSatellites lignes={lignes} />
        ) : (
          <GraphiqueVisuel visuel={graphique} lignes={lignes} titreJeu={titre} source={source} slug={slug} categorie={categorie} hauteur={HAUTEUR_VISUEL} />
        );
    }
  }

  return (
    <motion.section
      aria-label={t("visuel.titre")}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="relative rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-5 dark:border-white/10 dark:bg-gray-800"
    >
      {deuxVues && vue && (
        <div className="mb-3 flex justify-end">
          <ToggleGroup
            type="single"
            value={vue}
            onValueChange={(valeur) => valeur && setVueDemandee(valeur as VueVisuel)}
            className="rounded-lg bg-muted p-1"
            aria-label={t("visuel.choixVue")}
          >
            <ToggleGroupItem value="carte" size="sm" className="gap-1.5 px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
              <IconeCarte className="h-4 w-4" aria-hidden />
              {t("visuel.carte")}
            </ToggleGroupItem>
            <ToggleGroupItem value="graphique" size="sm" className="gap-1.5 px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
              <ChartLine className="h-4 w-4" aria-hidden />
              {t("visuel.graphique")}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}

      <Suspense fallback={<Squelette />}>{contenu}</Suspense>

      {/* Le globe des satellites cite ses propres sources, sur son fond sombre. */}
      {source && graphique?.genre !== "satellites" && <p className="mt-2 text-xs text-muted-foreground">{t("visuel.source", { source })}</p>}
    </motion.section>
  );
};

