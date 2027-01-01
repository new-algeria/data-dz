import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award, Code2, ExternalLink, Flag, GraduationCap, Trophy, Users } from "lucide-react";
import { AvatarOrne } from "@/components/ornement/AvatarOrne";
import { useLangue } from "@/hooks/use-langue";
import { urlIllustration } from "@/lib/illustrations";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { LogoPlateforme } from "@/components/reutilisations/LogoPlateforme";
import { nomEtablissement, plateformeCode, plateformeDemo, type Reutilisation } from "@/lib/reutilisations";
import type { PrixDefi } from "@/lib/defis";
import type { TexteMultilingue } from "@/lib/types";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { ResumeDonnee } from "@/lib/types";
import { cn } from "@/lib/utils";

const DONNEES_AFFICHEES = 3;

interface CarteReutilisationProps {
  reutilisation: Reutilisation;
  /** Catalogue indexé par identifiant (titres et liens des données). */
  catalogue: Map<string, ResumeDonnee>;
  /** Masque les puces des données (sur la fiche d'une donnée, elles seraient redondantes). */
  sansDonnees?: boolean;
  /** Défi auquel le projet participe (pastille vers la page du défi), masqué sur la page du défi elle-même. */
  defi?: { slug: string; titre: TexteMultilingue } | null;
  /** Prix du jury : ruban sur l'image, et mot du jury sous le résumé. */
  prix?: { prix: PrixDefi; mot_jury: string | null } | null;
  className?: string;
}

/**
 * Carte d'un projet publié : capture (sinon l'illustration de la première donnée, sinon le fennec codeur), type, titre, résumé, établissement
 * (logo déposé par un admin, sinon sigle), auteurs, données utilisées et liens vers le code et la démo (nouvel onglet).
 */
export const CarteReutilisation = ({ reutilisation: r, catalogue, sansDonnees = false, defi, prix, className }: CarteReutilisationProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  // Adresse de l'image illisible : une autre image (aperçu du formulaire) a de nouveau sa chance.
  const [imageCassee, setImageCassee] = useState<string | null>(null);
  const donnees = r.donnees.map((d) => catalogue.get(d.dataset_id)).filter((d): d is ResumeDonnee => Boolean(d));
  const image = r.image_url ?? (donnees[0] ? urlIllustration(donnees[0], "petite") : null);
  const etablissement = nomEtablissement(r);
  const hebergeur = plateformeCode(r.url_code);
  const siteDemo = r.url_demo ? plateformeDemo(r.url_demo) : null;

  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-gray-800",
        prix?.prix === "laureat" && "border-amber-300 ring-2 ring-amber-300/60 dark:border-amber-400/40 dark:ring-amber-400/30",
        className
      )}
    >
      <div className="relative aspect-[5/3] bg-gray-100 dark:bg-gray-900">
        {image && imageCassee !== image ? (
          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setImageCassee(image)} />
        ) : (
          <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-br from-emerald-200 via-emerald-100 to-teal-50 dark:from-emerald-800 dark:via-emerald-900 dark:to-gray-900" aria-hidden>
            <img src="/mascotte/fennec-codeur.webp" alt="" loading="lazy" className="h-[88%] w-auto drop-shadow-md" />
          </div>
        )}
        <span className="absolute start-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-gray-800 shadow-sm">
          {t(`reutilisations.types.${r.type}`)}
        </span>
        {prix && (
          <span
            className={cn(
              "absolute end-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold shadow-sm",
              prix.prix === "laureat" ? "bg-amber-400 text-amber-950" : "bg-white/95 text-amber-800"
            )}
          >
            {prix.prix === "laureat" ? <Trophy className="h-3.5 w-3.5" aria-hidden /> : <Award className="h-3.5 w-3.5" aria-hidden />}
            {t(`defis.prix.${prix.prix}`)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1.5">
          <h3 className="break-words text-lg font-bold leading-snug" dir="auto">
            {r.titre}
          </h3>
          <p className="line-clamp-3 break-words text-sm text-muted-foreground" dir="auto">
            {r.description}
          </p>
          {prix?.mot_jury && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200" dir="auto">
              <span className="font-semibold">{t("defis.motJury")} </span>
              {prix.mot_jury}
            </p>
          )}
        </div>

        <div className="space-y-1.5 text-sm">
          {defi && (
            <Link
              to={routes.defi(defi.slug)}
              className="flex w-fit max-w-full items-center gap-2 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-400/10 dark:text-amber-300"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{texteTraduit(defi.titre, langue)}</span>
            </Link>
          )}
          {etablissement && (
            <p className="flex items-center gap-2 font-medium text-gray-800 dark:text-gray-200" title={etablissement.complet}>
              {etablissement.sigle || etablissement.logo ? (
                <LogoEtablissement etablissement={{ nom: etablissement.complet, sigle: etablissement.sigle, logo_url: etablissement.logo }} taille="xs" />
              ) : (
                <GraduationCap className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
              )}
              <span className="truncate" dir="auto">
                {etablissement.court}
              </span>
            </p>
          )}
          {r.profils && (
            <Link to={routes.membre(r.profils.pseudo)} className="flex w-fit items-center gap-3 text-muted-foreground hover:text-foreground">
              <AvatarOrne profil={r.profils} className="h-6 w-6 text-[10px]" />
              <span className="truncate" dir="auto">{r.profils.nom_affiche || `@${r.profils.pseudo}`}</span>
            </Link>
          )}
          {r.auteurs && (
            <p className="flex items-start gap-2 text-muted-foreground">
              <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span className="line-clamp-2" dir="auto">
                {t("reutilisations.avec", { auteurs: r.auteurs })}
              </span>
            </p>
          )}
        </div>

        {!sansDonnees && donnees.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label={t("reutilisations.donneesUtilisees")}>
            {donnees.slice(0, DONNEES_AFFICHEES).map((d) => (
              <Link
                key={d.id}
                to={routes.donnee(d.slug)}
                className="max-w-full truncate rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-400/10 dark:text-emerald-300"
              >
                {texteTraduit(d.titre, langue)}
              </Link>
            ))}
            {donnees.length > DONNEES_AFFICHEES && (
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-muted-foreground dark:bg-white/10">
                +{donnees.length - DONNEES_AFFICHEES}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <a
            href={r.url_code}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
          >
            {hebergeur ? <LogoPlateforme plateforme={hebergeur} /> : <Code2 className="h-4 w-4" aria-hidden />}
            {hebergeur ? t("reutilisations.codeSur", { hebergeur: hebergeur.nom }) : t("reutilisations.code")}
          </a>
          {r.url_demo && (
            <a
              href={r.url_demo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 px-3.5 py-2 text-sm font-semibold hover:bg-gray-50 dark:border-white/20 dark:hover:bg-white/5"
            >
              {siteDemo ? <LogoPlateforme plateforme={siteDemo} /> : <ExternalLink className="h-4 w-4" aria-hidden />}
              {t("reutilisations.demo")}
            </a>
          )}
        </div>
      </div>
    </article>
  );
};
