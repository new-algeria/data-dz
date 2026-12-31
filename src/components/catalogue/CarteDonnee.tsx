import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Box, CalendarDays, Check, ChartLine, Tag, Download, Eye, Map as IconeCarte, Package, PawPrint, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BadgeCategorie } from "@/components/BadgeCategorie";
import { BorderBeam } from "@/components/ui/border-beam";
import { BoutonFavori } from "@/components/communaute/BoutonFavori";
import { Tour3D } from "@/components/Tour3D";
import { DialogueTelechargement } from "@/components/fiche/DialogueTelechargement";
import { chargerLicencesApi } from "@/lib/admin-donnees";
import { useSeuilNouveautes } from "@/hooks/use-nouveautes";
import { actionVisuelle, apercuSurvol, chiffreCarte, compteurVisible, DELAI_APERCU_MS, estLibre, estNouvelle, estRestreinte, ilYA, JOURS_NOUVEAU, sourceCarte, sourceCourte } from "@/lib/carte-catalogue";
import { urlVignette } from "@/lib/api";
import { telechargementsRessource } from "@/lib/fiche";
import { urlIllustration } from "@/lib/illustrations";
import { texteTraduit } from "@/lib/traduction";
import { formaterNombre } from "@/lib/fichiers";
import { useLangue } from "@/hooks/use-langue";
import type { Categorie, ResumeDonnee } from "@/lib/types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

interface CarteDonneeProps {
  donnee: ResumeDonnee;
  categorie?: Categorie;
  /** Wilaya citée dans la recherche : la fiche s'ouvre sur sa carte de cette wilaya. */
  zone?: string | null;
}

/**
 * Carte d'une donnée, version grand public : illustration en grand, titre et résumé, un chiffre en vraies unités,
 * licence / source / fraîcheur, puis « Voir la carte » ou « Graphique » et « Télécharger ».
 * Toute la carte mène à la fiche (lien du titre étendu) ; l'étoile et les boutons passent au-dessus.
 */
export function CarteDonnee({ donnee, categorie, zone = null }: CarteDonneeProps) {
  const { t } = useTranslation();
  const langue = useLangue();
  const titre = texteTraduit(donnee.titre, langue);
  const description = texteTraduit(donnee.description, langue);
  const { data: licences = [] } = useQuery({ queryKey: ["licences-api"], queryFn: chargerLicencesApi, staleTime: 60 * 60 * 1000 });
  const libre = estLibre(licences.find((licence) => licence.code === donnee.licence_code));
  const chiffre = chiffreCarte(donnee, titre, langue === "ar" || langue === "en" ? langue : "fr");
  const action = actionVisuelle(donnee);
  const ressources = donnee.ressources ?? [];
  const principal = (ressources.find((ressource) => ressource.principal) ?? ressources[0])?.nom;
  const formats = [...new Set(ressources.flatMap((ressource) =>
    telechargementsRessource(ressource).map((telechargement) => telechargement.format.toLowerCase())
  ))].sort();
  const infos = donnee.infos_source ?? {};
  const source = sourceCarte(donnee);
  const periodeBrute = typeof infos.periode === "string" ? infos.periode.trim() : "";
  const anneeDebut = infos.premiere_annee_observee;
  const anneeFin = infos.derniere_annee_projetee ?? infos.derniere_annee_observee;
  const anneeValide = (valeur: unknown) => (typeof valeur === "number" || (typeof valeur === "string" && /^\d{4}$/.test(valeur))) && Number.isFinite(Number(valeur));
  const periode = periodeBrute || (anneeValide(anneeDebut) || anneeValide(anneeFin)
    ? [anneeValide(anneeDebut) ? String(anneeDebut) : null, anneeValide(anneeFin) ? String(anneeFin) : null].filter(Boolean).join("–")
    : "");
  const montrerPeriode = Boolean(periode) && (!chiffre || chiffre.genre !== "serie" || chiffre.debut === null || chiffre.fin === null);
  const fraicheur = ilYA(donnee.mis_a_jour_le, langue);
  const seuilNouveautes = useSeuilNouveautes();
  const nouvelle = estNouvelle(donnee, seuilNouveautes);
  const apercu = useApercuSurvol(apercuSurvol(donnee) !== null);
  const montrerApercu = apercu.montre && apercu.charge && !apercu.echec;

  return (
    // Le lien du titre couvre toute la carte (after:inset-0) ; l'étoile et les boutons passent au-dessus (z-10).
    <div className="relative h-full w-full" {...apercu.gestionnaires}>
      <Card className="group relative isolate flex h-full flex-col overflow-hidden bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-900/10 focus-within:ring-2 focus-within:ring-emerald-500 dark:bg-gray-800">
        <BorderBeam size={300} duration={20} colorFrom="#1a365d" colorTo="#10b981" className="opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* 1. Illustration en grand, badges et étoile par-dessus */}
        <div className="relative h-[125px] w-full shrink-0 overflow-hidden bg-muted sm:h-[150px]">
          <img
            src={urlIllustration(donnee, "petite")}
            alt=""
            aria-hidden
            loading="lazy"
            decoding="async"
            onError={(e) => (e.currentTarget.style.display = "none")}
            className={cn(
              "h-full w-full object-cover transition-[transform,opacity] duration-300 group-hover:scale-105 motion-reduce:transition-none",
              montrerApercu && "opacity-0"
            )}
          />
          <Tour3D slug={donnee.slug} taille="petite" className="group-hover:scale-105" />
          {/* Aperçu au survol : petite carte ou petit graphique de la donnée (vignette de l'API), chargé à la première intention. */}
          {apercu.demande && !apercu.echec && (
            <img
              src={urlVignette(donnee.slug, donnee.mis_a_jour_le)}
              alt=""
              aria-hidden
              decoding="async"
              onLoad={apercu.surChargement}
              onError={apercu.surEchec}
              className={cn(
                "absolute inset-0 h-full w-full object-contain px-1 pb-4 pt-5 transition-opacity duration-300 motion-reduce:transition-none",
                montrerApercu ? "opacity-100" : "opacity-0"
              )}
            />
          )}
          {apercu.disponible && !apercu.echec && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100" aria-hidden>
              <span className={cn("h-1.5 rounded-full bg-white/90 shadow transition-all duration-300", montrerApercu ? "w-1.5 opacity-60" : "w-4")} />
              <span className={cn("h-1.5 rounded-full bg-white/90 shadow transition-all duration-300", montrerApercu ? "w-4" : "w-1.5 opacity-60")} />
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/35 to-transparent" aria-hidden />
          {/* Place laissée à l'étoile, plus large quand elle affiche le nombre de favoris (à partir de 2). */}
          <div className={`absolute inset-x-3 top-3 flex items-start gap-2 ${donnee.nb_favoris > 1 ? "pe-[4.5rem]" : "pe-11"}`}>
            {categorie && (
              <BadgeCategorie nom={categorie.nom} icone={categorie.icone} className="shadow-sm dark:bg-gray-900/85" />
            )}
            {nouvelle && (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 shadow-sm dark:bg-amber-400 dark:text-amber-950"
                title={t("catalogue.carte.nouveauAide", { count: JOURS_NOUVEAU })}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                {t("catalogue.carte.nouveau")}
              </span>
            )}
          </div>
          <BoutonFavori donnee={donnee} taille="icone" className="absolute end-3 top-3 z-10" />
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4 md:p-5">
          {/* 2. Titre et résumé */}
          <div className="space-y-1.5">
            <h3 className="line-clamp-2 text-lg font-semibold leading-snug">
              <Link to={routes.donnee(donnee.slug, zone)} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
                {titre}
              </Link>
            </h3>
            {description && <p className="line-clamp-1 text-sm text-gray-600 dark:text-gray-400 sm:line-clamp-2">{description}</p>}
          </div>

          {/* 3. Le chiffre, en vraies unités */}
          {chiffre && (
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formaterNombre(chiffre.nombre, langue)}</span>
              <span className="text-gray-600 dark:text-gray-300">
                {chiffre.genre === "compte" ? (
                  chiffre.unite
                ) : (
                  <>
                    {t("catalogue.carte.indicateurs", { count: chiffre.nombre })}
                    {chiffre.debut !== null && chiffre.fin !== null && (
                      <>
                        {t("catalogue.carte.separateurPeriode")}
                        {/* bdi : les années gardent leur ordre gauche → droite, même en arabe */}
                        <bdi dir="ltr">
                          {chiffre.debut} → {chiffre.fin}
                        </bdi>
                      </>
                    )}
                  </>
                )}
              </span>
            </p>
          )}

          {/* 4. Compteurs, période et formats disponibles (masqués sur téléphone : compteurs regroupés plus bas) */}
          <div className="hidden space-y-2 text-xs text-muted-foreground sm:block">
            {(compteurVisible(donnee.nb_vues) || compteurVisible(donnee.nb_telechargements)) && (
              <div className="hidden flex-wrap items-center gap-x-4 gap-y-1 sm:flex">
                {compteurVisible(donnee.nb_vues) && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formaterNombre(donnee.nb_vues, langue)} {t("catalogue.carte.vues", { count: donnee.nb_vues })}
                  </span>
                )}
                {compteurVisible(donnee.nb_telechargements) && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {formaterNombre(donnee.nb_telechargements, langue)} {t("catalogue.carte.telechargements", { count: donnee.nb_telechargements })}
                  </span>
                )}
              </div>
            )}
            {montrerPeriode && (
              <p className="flex items-start gap-1.5">
                <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="line-clamp-1">{t("catalogue.carte.periode", { periode })}</span>
              </p>
            )}
            {formats.length > 0 && (
              <p className="hidden items-start gap-1.5 sm:flex">
                <span className="shrink-0 font-medium">{t("catalogue.carte.formats")}:</span>
                <span className="flex min-w-0 flex-wrap gap-1">
                  {formats.slice(0, 4).map((format) => (
                    <span key={format} className="rounded bg-muted px-1.5 py-0.5 font-mono uppercase leading-none text-[10px]">{format}</span>
                  ))}
                  {formats.length > 4 && <span className="text-[10px]">+{formats.length - 4}</span>}
                </span>
              </p>
            )}
          </div>

          <div className="mt-auto space-y-1 text-xs text-muted-foreground">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {libre && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  {t("catalogue.carte.libre")}
                </span>
              )}
              {source?.nom && <span className="truncate">{t("catalogue.carte.source", { nom: sourceCourte(source.nom) })}</span>}
            </p>
            {fraicheur && <p className="hidden sm:block">{t("catalogue.carte.misAJour", { quand: fraicheur })}</p>}
            {/* Téléphone : vues, téléchargements et fraîcheur sur une seule ligne */}
            <p className="line-clamp-1 tabular-nums sm:hidden">
              {[
                compteurVisible(donnee.nb_vues) && `${formaterNombre(donnee.nb_vues, langue)} ${t("catalogue.carte.vues", { count: donnee.nb_vues })}`,
                compteurVisible(donnee.nb_telechargements) &&
                  `${formaterNombre(donnee.nb_telechargements, langue)} ${t("catalogue.carte.telechargements", { count: donnee.nb_telechargements })}`,
                fraicheur,
              ].filter(Boolean).join(" · ")}
            </p>
          </div>

          {/* 5. Actions (données non redistribuables : lien vers le paquet de la source à la place) */}
          {estRestreinte(donnee) && donnee.lien_paquet && (
            <div className="relative z-10 pt-1">
              <Button asChild variant="outline" className="w-full gap-2 dark:border-white/15 dark:bg-transparent dark:hover:bg-white/10">
                <a href={donnee.lien_paquet} target="_blank" rel="noopener noreferrer">
                  <Package className="h-4 w-4" aria-hidden />
                  {t("fiche.restreinte.bouton")}
                </a>
              </Button>
            </div>
          )}
          {(action || principal) && (
            <div className={cn("relative z-10 grid gap-2 pt-1", action && principal ? "grid-cols-2" : "grid-cols-1")}>
              {action && (
                <Button asChild className="min-w-0 gap-1.5 bg-emerald-700 px-2 text-[13px] text-white md:gap-2 md:px-4 md:text-sm hover:bg-emerald-800">
                  <Link to={routes.donnee(donnee.slug, zone)}>
                    {action === "3d" ? <Box className="h-4 w-4" aria-hidden /> : action === "carte" ? <IconeCarte className="h-4 w-4" aria-hidden /> : action === "calendrier" ? <CalendarDays className="h-4 w-4" aria-hidden /> : action === "prix" ? <Tag className="h-4 w-4" aria-hidden /> : action === "animaux" ? <PawPrint className="h-4 w-4" aria-hidden /> : <ChartLine className="h-4 w-4" aria-hidden />}
                    {t(action === "3d" ? "catalogue.carte.voir3d" : action === "carte" ? "catalogue.carte.voirCarte" : action === "calendrier" ? "catalogue.carte.calendrier" : action === "prix" ? "catalogue.carte.prix" : action === "animaux" ? "catalogue.carte.animaux" : "catalogue.carte.graphique")}
                  </Link>
                </Button>
              )}
              {principal && (
                <DialogueTelechargement
                  ressources={ressources}
                  slug={donnee.slug}
                  nomInitial={principal}
                  declencheur={
                    <Button variant="outline" className="min-w-0 gap-1.5 px-2 text-[13px] md:gap-2 md:px-4 md:text-sm dark:border-white/15 dark:bg-transparent dark:hover:bg-white/10" aria-label={t("catalogue.carte.telechargerDonnee", { titre })}>
                      <Download className="h-4 w-4" aria-hidden />
                      {t("fiche.telecharger")}
                    </Button>
                  }
                />
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

/**
 * Survol d'une carte : à la souris, la vignette est demandée dès l'entrée et l'aperçu s'affiche après un court délai ;
 * au clavier, dès que la carte reçoit le focus. Rien sur écran tactile (pas de survol) : la fiche montre le visuel.
 */
function useApercuSurvol(disponible: boolean) {
  const [demande, setDemande] = useState(false);
  const [montre, setMontre] = useState(false);
  const [charge, setCharge] = useState(false);
  const [echec, setEchec] = useState(false);
  const minuteur = useRef<number>();
  const arreter = () => window.clearTimeout(minuteur.current);
  useEffect(() => () => window.clearTimeout(minuteur.current), []);

  const afficher = () => {
    setDemande(true);
    setMontre(true);
  };
  const cacher = () => {
    arreter();
    setMontre(false);
  };
  const gestionnaires = disponible
    ? {
        onPointerEnter: (evenement: PointerEvent) => {
          if (evenement.pointerType !== "mouse") return;
          arreter();
          // La vignette se charge pendant le délai : elle est souvent prête quand l'aperçu s'affiche.
          setDemande(true);
          minuteur.current = window.setTimeout(() => setMontre(true), DELAI_APERCU_MS);
        },
        onPointerLeave: cacher,
        onFocus: afficher,
        onBlur: (evenement: FocusEvent) => {
          if (!evenement.currentTarget.contains(evenement.relatedTarget as Node | null)) cacher();
        },
      }
    : {};
  return { disponible, demande, montre, charge, echec, gestionnaires, surChargement: () => setCharge(true), surEchec: () => setEchec(true) };
}

export function CarteDonneeSquelette() {
  return (
    <Card className="h-full overflow-hidden bg-white dark:bg-gray-800">
      <div className="h-[125px] animate-pulse bg-muted sm:h-[150px]" />
      <div className="space-y-3 p-4 md:p-5">
        <div className="h-6 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-8 w-1/3 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-2 gap-2 pt-2">
          <div className="h-10 animate-pulse rounded-md bg-muted" />
          <div className="h-10 animate-pulse rounded-md bg-muted" />
        </div>
      </div>
    </Card>
  );
}

