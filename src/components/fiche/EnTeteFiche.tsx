import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { BadgeCheck, CalendarDays, ChartLine, ChevronRight, Download, Eye, Loader2, Map as IconeCarte, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BadgeCategorie } from "@/components/BadgeCategorie";
import { BoutonFavori } from "@/components/communaute/BoutonFavori";
import { actionVisuelle, chiffreCarte, estRestreinte } from "@/lib/carte-catalogue";
import { aSourceConvertible, deuxPhrases, ressourcePrincipale, telechargementsRessource, wilayasCouvertes } from "@/lib/fiche";
import { formaterNombre } from "@/lib/fichiers";
import { urlIllustration } from "@/lib/illustrations";
import { texteTraduit } from "@/lib/traduction";
import { useLangue } from "@/hooks/use-langue";
import { useAuth } from "@/contexte/ContexteAuth";
import { feterTelechargement } from "@/lib/confettis";
import { compterTelechargementSite } from "@/lib/compteur-telechargements";
import { estMomentInvitation } from "@/lib/soutien";
import { InvitationSoutien } from "@/components/soutien/InvitationSoutien";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cleErreurTelechargement, lienTelechargementSite, PARAMETRE_TELECHARGEMENT } from "@/lib/telechargement";
import type { Donnee, Ressource } from "@/lib/types";
import { catalogueParCategorie, routes } from "@/lib/routes";
import { DialogueTelechargement } from "./DialogueTelechargement";
import { ObtenirPaquet } from "./ObtenirPaquet";
import { ProposePar } from "./ProposePar";
import { BoutonModifierDonnee } from "./BoutonModifierDonnee";

/** « il y a 2 j » : forme courte, pour le chiffre clé de fraîcheur. */
function ilYACourt(date: string | undefined, langue: string): string | null {
  const instant = date ? Date.parse(date) : Number.NaN;
  if (Number.isNaN(instant)) return null;
  const age = Math.max(0, Date.now() - instant);
  // Arabe en forme longue : la forme courte donne « خلال » (futur) pour certains mois passés.
  const format = new Intl.RelativeTimeFormat(langue, { numeric: "always", style: langue === "ar" ? "long" : "short" });
  if (age < 60 * 60_000) return format.format(-Math.max(1, Math.floor(age / 60_000)), "minute");
  if (age < 24 * 60 * 60_000) return format.format(-Math.floor(age / 3_600_000), "hour");
  const jours = Math.floor(age / 86_400_000);
  if (jours < 30) return format.format(-jours, "day");
  if (jours < 365) return format.format(-Math.floor(jours / 30), "month");
  return format.format(-Math.floor(jours / 365), "year");
}

const ChiffreCle = ({ valeur, libelle }: { valeur: string; libelle: string }) => (
  <div className="min-w-0">
    <p className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 md:text-3xl">{valeur}</p>
    <p className="text-sm text-muted-foreground">{libelle}</p>
  </div>
);

/**
 * Un seul bouton : ouvre le choix fichier/format dès qu'il y a plusieurs possibilités. Un visiteur passe toujours
 * par le dialogue (connexion d'abord) ; c'est aussi ce dialogue qui se rouvre au retour de la connexion.
 */
const BoutonTelecharger = ({ ressources, slug }: { ressources: Ressource[]; slug: string }) => {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [parametres] = useSearchParams();
  const ressource = ressourcePrincipale(ressources);
  if (!ressource) return null;
  const formats = telechargementsRessource(ressource);
  if (formats.length === 0) return null;

  const choixNecessaire = ressources.length > 1 || formats.length > 1 || aSourceConvertible(ressource) || !session || parametres.has(PARAMETRE_TELECHARGEMENT);
  const etiquetteFormat = (format: string) => t(`telechargement.formatsCourts.${format}`, { defaultValue: format.toUpperCase() });

  if (choixNecessaire) {
    return (
      <DialogueTelechargement
        ressources={ressources}
        slug={slug}
        apercu
        rouvrirApresConnexion
        declencheur={
          <Button data-telecharger-principal size="lg" className="gap-2 rounded-lg bg-emerald-700 text-white shadow-lg shadow-emerald-700/20 hover:bg-emerald-800">
            <Download className="h-5 w-5" aria-hidden />
            {t("fiche.telecharger")}
          </Button>
        }
      />
    );
  }

  const fichier = formats[0];
  return <BoutonTelechargementDirect slug={slug} nom={ressource.nom} format={fichier.format} etiquette={etiquetteFormat(fichier.format)} />;
};

/** Fichier unique dans un seul format (membre connecté) : un clic, un téléchargement enregistré avec le compte. */
const BoutonTelechargementDirect = ({ slug, nom, format, etiquette }: { slug: string; nom: string; format: string; etiquette: string }) => {
  const { t } = useTranslation();
  const [enCours, setEnCours] = useState(false);
  /** Tous les 5 téléchargements : invitation à soutenir avant de lancer celui-ci (voir `InvitationSoutien`). */
  const [invitation, setInvitation] = useState<number | null>(null);
  const telecharger = async () => {
    setEnCours(true);
    try {
      window.location.assign(await lienTelechargementSite(slug, nom, format));
      void feterTelechargement();
    } catch (probleme) {
      toast.error(t(cleErreurTelechargement(probleme)));
    } finally {
      setEnCours(false);
    }
  };
  const demander = () => {
    const nombre = compterTelechargementSite();
    if (estMomentInvitation(nombre)) setInvitation(nombre);
    else void telecharger();
  };
  return (
    <>
    <Dialog open={invitation !== null} onOpenChange={(ouvert) => !ouvert && setInvitation(null)}>
      <DialogContent className="sm:max-w-md">
        {invitation !== null && (
          <InvitationSoutien
            nombre={invitation}
            onContinuer={() => {
              setInvitation(null);
              void telecharger();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
    <Button data-telecharger-principal size="lg" onClick={demander} disabled={enCours} className="gap-2 rounded-lg bg-emerald-700 text-white shadow-lg shadow-emerald-700/20 hover:bg-emerald-800">
      {enCours ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Download className="h-5 w-5" aria-hidden />}
      {t("fiche.telecharger")}
      <span className="rounded bg-white/20 px-1.5 py-0.5 text-xs font-semibold" dir="ltr">{etiquette}</span>
    </Button>
    </>
  );
};

/**
 * Téléphone seulement : le bouton « Télécharger » de l'en-tête est sous la photo, le titre et le résumé.
 * Un bouton flottant en bas de l'écran (à la place de la bulle DjazAI, masquée sur la fiche par l'attribut
 * `data-telecharger-flottant` de <html>) déclenche le vrai bouton : même parcours (connexion, choix du format,
 * invitation au soutien, confettis). Il s'efface tant que le bouton de l'en-tête est à l'écran.
 */
const TelechargerFlottant = ({ zone }: { zone: RefObject<HTMLDivElement> }) => {
  const { t } = useTranslation();
  const [principalVisible, setPrincipalVisible] = useState(true);
  useEffect(() => {
    document.documentElement.setAttribute("data-telecharger-flottant", "");
    const bouton = zone.current?.querySelector("[data-telecharger-principal]");
    let observateur: IntersectionObserver | undefined;
    if (bouton && "IntersectionObserver" in window) {
      observateur = new IntersectionObserver(([entree]) => setPrincipalVisible(entree.isIntersecting));
      observateur.observe(bouton);
    } else setPrincipalVisible(false);
    return () => {
      observateur?.disconnect();
      document.documentElement.removeAttribute("data-telecharger-flottant");
    };
  }, [zone]);
  return (
    <div
      className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] end-4 z-40 transition-all duration-200 motion-reduce:transition-none sm:hidden ${
        principalVisible ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
      }`}
      aria-hidden={principalVisible}
    >
      <button
        type="button"
        tabIndex={principalVisible ? -1 : 0}
        onClick={() => zone.current?.querySelector<HTMLButtonElement>("[data-telecharger-principal]")?.click()}
        className="flex h-12 items-center gap-2 rounded-full bg-emerald-700 pe-5 ps-4 text-base font-semibold text-white shadow-lg shadow-emerald-900/30 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
      >
        <Download className="h-5 w-5" aria-hidden />
        {t("fiche.telecharger")}
      </button>
    </div>
  );
};

const BoutonPartager = ({ titre }: { titre: string }) => {
  const { t } = useTranslation();
  const partager = async () => {
    const url = window.location.href.split("#")[0];
    try {
      if (navigator.share) await navigator.share({ title: titre, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("fiche.entete.lienCopie"));
      }
    } catch {
      // Partage annulé par l'utilisateur : rien à faire.
    }
  };
  return (
    <button
      type="button"
      onClick={() => void partager()}
      title={t("fiche.entete.partager")}
      aria-label={t("fiche.entete.partager")}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white/90 text-gray-700 shadow-sm transition-colors hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-white/10 dark:bg-gray-900/80 dark:text-gray-200"
    >
      <Share2 className="h-4 w-4" aria-hidden />
    </button>
  );
};

/**
 * En-tête de la fiche, en deux colonnes (une seule sur mobile, illustration d'abord) : à gauche badges, titre,
 * résumé, source, trois chiffres clés et actions ; à droite l'illustration, posée sans carte ni bordure.
 * Le texte ne passe jamais sur l'illustration.
 */
export const EnTeteFiche = ({ donnee, nombreEvenementsCalendrier = null, nombreVues }: { donnee: Donnee; nombreEvenementsCalendrier?: number | null; nombreVues?: number }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const titre = texteTraduit(donnee.titre, langue);
  const resume = deuxPhrases(texteTraduit(donnee.description, langue));
  const nomCategorie = donnee.categories ? texteTraduit(donnee.categories.nom, langue) : null;
  const chiffreBase = chiffreCarte(donnee, titre, langue === "ar" || langue === "en" ? langue : "fr");
  const contientCalendrier = donnee.ressources.some((ressource) => ressource.fichiers.some((fichier) => fichier.format.toLowerCase().split(";")[0].trim() === "ics"));
  const nombreEvenementsEnregistre =
    nombreEvenementsCalendrier ??
    (chiffreBase?.genre === "compte" && chiffreBase.nombre > 0 ? chiffreBase.nombre : null);
  const chiffre = contientCalendrier
    ? nombreEvenementsEnregistre === null
      ? null
      : {
          genre: "compte" as const,
          nombre: nombreEvenementsEnregistre,
          unite: chiffreBase?.genre === "compte" ? chiffreBase.unite : t("fiche.entete.evenements"),
        }
    : chiffreBase;
  const wilayas = wilayasCouvertes(donnee);
  const fraicheur = ilYACourt(donnee.mis_a_jour_le ?? donnee.versions?.publie_le ?? undefined, langue);
  const action = actionVisuelle(donnee);
  const restreinte = estRestreinte(donnee);
  const zoneActions = useRef<HTMLDivElement>(null);
  const telechargeable = !restreinte && donnee.ressources.length > 0;

  return (
    <section className="border-b border-emerald-900/5 bg-gradient-to-b from-emerald-50 via-white to-gray-50 pt-16 dark:border-white/5 dark:from-[#03140f] dark:via-gray-900 dark:to-gray-900">
      <div className="container mx-auto px-4 pb-10 pt-6 md:pb-12">
        <nav aria-label={t("fiche.filAriane")} className="mb-5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link to={routes.catalogue} className="hover:text-foreground">
            {t("fiche.catalogue")}
          </Link>
          {donnee.categories && nomCategorie && (
            <>
              <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
              <Link to={catalogueParCategorie(donnee.categories.slug)} className="hover:text-foreground">
                {nomCategorie}
              </Link>
            </>
          )}
        </nav>

        {/* minmax(0,1fr) : un titre ou un lien long n'élargit jamais la grille au-delà de l'écran. */}
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-12">
          {/* Illustration : en premier sur mobile, à droite sur grand écran */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            // Téléphone : toute la largeur de l'écran (on annule la marge du conteneur).
            className="-mx-4 sm:mx-0 lg:order-last"
          >
            {/* Les illustrations ont un fond blanc (souvent en vague) : pas de carte, de bordure ni d'ombre autour.
                En clair, « multiply » fond ce blanc dans le dégradé de l'en-tête ; en sombre, simples coins arrondis.
                Format d'origine (1200 × 720, 5/3) : rien n'est rogné. */}
            <div className="relative aspect-[5/3]">
              <img
                src={urlIllustration(donnee)}
                alt=""
                decoding="async"
                onError={(e) => (e.currentTarget.style.display = "none")}
                className="h-full w-full object-contain mix-blend-multiply dark:mix-blend-normal dark:sm:rounded-2xl"
              />
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {donnee.categories && (
                <Link to={catalogueParCategorie(donnee.categories.slug)} className="transition-opacity hover:opacity-80">
                  <BadgeCategorie nom={donnee.categories.nom} icone={donnee.categories.icone} taille="md" />
                </Link>
              )}
              {/* Pas de « Source vérifiée » sur une donnée que data-dz ne peut pas redistribuer. */}
              {donnee.sources?.verifiee && !restreinte && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/30 bg-white/70 px-3 py-1 text-xs font-medium text-emerald-800 dark:bg-white/5 dark:text-emerald-300">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                  {t("fiche.sourceVerifiee")}
                </span>
              )}
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white md:text-5xl">{titre}</h1>
            {resume && <p className="mt-4 max-w-2xl text-lg text-gray-600 dark:text-gray-400">{resume}</p>}
            {donnee.sources && <p className="mt-3 text-sm text-muted-foreground">{t("fiche.sourceNom", { nom: donnee.sources.nom })}</p>}
            <ProposePar datasetId={donnee.id} />

            {/* Trois chiffres clés */}
            <div className="mt-6 grid max-w-xl grid-cols-3 gap-4 border-y border-gray-200/80 py-4 dark:border-white/10">
              {chiffre && (
                <ChiffreCle
                  valeur={formaterNombre(chiffre.nombre, langue)}
                  libelle={chiffre.genre === "compte" ? chiffre.unite : t("catalogue.carte.indicateurs", { count: chiffre.nombre })}
                />
              )}
              {wilayas !== null && <ChiffreCle valeur={formaterNombre(wilayas, langue)} libelle={t("fiche.entete.wilayas", { count: wilayas })} />}
              {fraicheur && <ChiffreCle valeur={fraicheur} libelle={t("fiche.entete.miseAJour")} />}
            </div>

            <div className="mt-4 grid max-w-xl grid-cols-2 gap-3">
              <div className="flex min-w-0 items-center gap-3 rounded-xl border border-emerald-900/10 bg-white/70 px-3.5 py-3 shadow-sm dark:border-white/10 dark:bg-white/5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                  <Eye className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-bold tabular-nums text-gray-900 dark:text-white">{formaterNombre(nombreVues ?? donnee.nb_vues ?? 0, langue)}</span>
                  <span className="block text-xs text-muted-foreground">{t("fiche.entete.vues", { count: nombreVues ?? donnee.nb_vues ?? 0 })}</span>
                </span>
              </div>
              <div className="flex min-w-0 items-center gap-3 rounded-xl border border-emerald-900/10 bg-white/70 px-3.5 py-3 shadow-sm dark:border-white/10 dark:bg-white/5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                  <Download className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-bold tabular-nums text-gray-900 dark:text-white">{formaterNombre(donnee.nb_telechargements ?? 0, langue)}</span>
                  <span className="block text-xs text-muted-foreground">{t("fiche.entete.telechargements", { count: donnee.nb_telechargements ?? 0 })}</span>
                </span>
              </div>
            </div>

            {/* Actions */}
            <div ref={zoneActions} className="mt-6 flex flex-wrap items-center gap-2">
              {restreinte ? (
                <ObtenirPaquet lien={donnee.lien_paquet} explication={false} />
              ) : (
                donnee.ressources.length > 0 && <BoutonTelecharger ressources={donnee.ressources} slug={donnee.slug} />
              )}
              {action && (
                <Button asChild size="lg" variant="outline" className="gap-2 bg-white/80 dark:bg-white/5">
                  <a href="#visuel">
                    {action === "carte" ? <IconeCarte className="h-5 w-5" aria-hidden /> : action === "calendrier" ? <CalendarDays className="h-5 w-5" aria-hidden /> : <ChartLine className="h-5 w-5" aria-hidden />}
                    {t(action === "carte" ? "fiche.entete.voirCarte" : action === "calendrier" ? "fiche.entete.voirCalendrier" : "fiche.entete.voirGraphique")}
                  </a>
                </Button>
              )}
              <BoutonModifierDonnee slug={donnee.slug} />
              <div className="flex items-center gap-2">
                <BoutonFavori donnee={donnee} taille="icone" className="border-gray-200 dark:border-white/10" />
                <BoutonPartager titre={titre} />
              </div>
            </div>
            {restreinte && <p className="mt-3 max-w-xl text-sm text-muted-foreground">{t("fiche.restreinte.explication")}</p>}
            {telechargeable && <TelechargerFlottant zone={zoneActions} />}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

