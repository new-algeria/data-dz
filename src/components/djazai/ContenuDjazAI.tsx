import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ExternalLink, Mail, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Link } from "react-router-dom";
import { BoutonsConnexionSociale } from "@/components/auth/BoutonsConnexionSociale";
import { Button } from "@/components/ui/button";
import { BoutonPartageDjazAI } from "@/components/djazai/PartageDjazAI";
import type { MessageConversation } from "@/lib/conversations-djazai";
import { cheminInterne, defilerVersEchange, montantDollars, type ImageDjazAI, type QuotaDjazAI, type SourceDjazAI } from "@/lib/djazai";
import { QUESTIONS_DJAZAI, QUESTIONS_DJAZAI_ECOLE } from "@/lib/ecole-membre";
import { urlIllustration } from "@/lib/illustrations";
import { avecSuite, routes } from "@/lib/routes";
import { BLEU_DJAZAI, LOGO_DJAZAI } from "@/lib/sections";
import { cn } from "@/lib/utils";

function dateLisible(dateTexte: string | null, langue: string): string | null {
  if (!dateTexte) return null;
  const date = new Date(dateTexte);
  if (Number.isNaN(date.getTime())) return dateTexte;
  return date.toLocaleDateString(langue, { day: "numeric", month: "short", year: "numeric" });
}

/** Réponse de DjazAI en Markdown (HTML brut désactivé). Un lien vers data-dz reste dans le site, les autres ouvrent un onglet. */
export const ReponseMarkdown = ({ contenu, onOuvrir }: { contenu: string; onOuvrir?: () => void }) => (
  <div dir="auto" className="prose prose-sm max-w-none break-words dark:prose-invert prose-p:my-2 prose-a:text-emerald-800 prose-a:underline prose-a:underline-offset-2 dark:prose-a:text-emerald-300 prose-li:my-0">
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => {
          const chemin = cheminInterne(href);
          if (chemin) return <Link to={chemin} onClick={onOuvrir}>{children}</Link>;
          return href ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <>{children}</>;
        },
        // Un tableau large défile dans la bulle au lieu de l'élargir.
        table: ({ children }) => <div className="overflow-x-auto"><table className="my-2 [&_thead]:border-border [&_tr]:border-border">{children}</table></div>,
      }}
    >
      {contenu}
    </ReactMarkdown>
  </div>
);

/** Images des données dont parle la réponse : une grande, ou deux à trois côte à côte. Chacune ouvre sa fiche. */
export const ImagesDjazAI = ({ images, zone, onOuvrir }: { images: ImageDjazAI[]; zone?: string | null; onOuvrir?: () => void }) => {
  const { t } = useTranslation();
  if (images.length === 0) return null;
  const seule = images.length === 1;
  return (
    <ul className={cn("grid gap-2.5", seule ? "max-w-sm grid-cols-1" : images.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
      {images.map((image) => (
        // Trois images sur téléphone : la première prend toute la largeur, sans case vide.
        <li key={image.id} className={cn(images.length === 3 && "max-sm:first:col-span-2")}>
          <Link
            to={routes.donnee(image.id, zone)}
            onClick={onOuvrir}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card text-start shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {/* Fond blanc : beaucoup d'illustrations ont un fond blanc ou transparent. */}
            <span className="block aspect-[5/3] overflow-hidden bg-white">
              <img
                src={urlIllustration({ slug: image.id, illustration_url: image.illustration_url }, seule ? "grande" : "petite")}
                alt=""
                loading="lazy"
                decoding="async"
                onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
              />
            </span>
            <span className="flex flex-1 items-start justify-between gap-2 px-3 py-2.5">
              <span className={cn("font-semibold leading-snug text-foreground", seule ? "text-sm" : "line-clamp-2 text-xs sm:text-sm")}>{image.titre}</span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 rtl:-scale-x-100 dark:text-emerald-300" aria-hidden />
            </span>
            <span className="sr-only">{t("ia.ouvrirFiche")}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

/** Sous une réponse : images, fiches citées, partage et, pour l'équipe, ce qu'elle a coûté. `fiche` : donnée déjà affichée autour. */
export const ComplementsReponse = ({ message, onOuvrir, fiche }: { message: MessageConversation; onOuvrir?: () => void; fiche?: string }) => {
  const { t, i18n } = useTranslation();
  const autres = <T extends { id: string }>(liste: T[] | undefined) => (liste ?? []).filter((element) => element.id !== fiche);
  const images = autres(message.images);
  const cout = message.cout ?? null;
  return (
    <div className="space-y-3 empty:hidden">
      <ImagesDjazAI images={images} zone={message.zone} onOuvrir={onOuvrir} />
      <SourcesDjazAI sources={autres(message.sources)} zone={message.zone} onOuvrir={onOuvrir} />
      {message.partage && (
        <BoutonPartageDjazAI
          reponse={{ ...message.partage, answer_markdown: message.contenu, slugs: (message.sources ?? []).map((source) => source.id), zone: message.zone ?? null }}
        />
      )}
      {cout !== null && message.mode && (
        <p className="text-xs text-muted-foreground">
          {t(`ia.mode.${message.mode}`)}
          {message.mode === "modele" && ` · ${montantDollars(cout, i18n.resolvedLanguage ?? "fr", 4)}`}
        </p>
      )}
    </div>
  );
};

/** Questions restantes du membre, ou dépense du mois pour l'équipe. */
export const BadgeQuota = ({ quota, className }: { quota: QuotaDjazAI; className?: string }) => {
  const { t, i18n } = useTranslation();
  const langue = i18n.resolvedLanguage ?? "fr";
  return (
    <div role="status" className={cn("flex w-fit items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground", className)}>
      {quota.is_admin ? <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden /> : <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden />}
      {!quota.is_admin
        ? t("ia.quotaRestante", { count: quota.remaining ?? 0 })
        : quota.budget
          ? t("ia.quotaEquipe", { depense: montantDollars(quota.budget.depense_usd, langue), plafond: montantDollars(quota.budget.plafond_usd, langue) })
          : t("ia.quotaAdmin")}
    </div>
  );
};

/** Une fiche citée, sur une ligne (titre et organisme source) ; formats, date, version et licence au clic sur la flèche. */
const LigneSource = ({ source, zone, onOuvrir }: { source: SourceDjazAI; zone?: string | null; onOuvrir?: () => void }) => {
  const { t, i18n } = useTranslation();
  const [ouverte, setOuverte] = useState(false);
  const idDetails = useId();
  const date = dateLisible(source.mis_a_jour_le, i18n.resolvedLanguage ?? "fr");
  return (
    <li>
      <div className="flex items-center gap-1 pe-1 ps-3">
        <Link to={routes.donnee(source.id, zone)} onClick={onOuvrir} className="group min-w-0 flex-1 py-2 focus-visible:outline-none">
          <span className="block truncate text-[13px] font-semibold leading-snug text-foreground group-hover:underline group-focus-visible:underline">{source.titre}</span>
          {source.source_nom && <span className="block truncate text-[11px] leading-snug text-muted-foreground">{source.source_nom}</span>}
        </Link>
        <button
          type="button"
          onClick={() => setOuverte((valeur) => !valeur)}
          aria-expanded={ouverte}
          aria-controls={idDetails}
          aria-label={t("ia.detailsSource", { titre: source.titre })}
          title={t("ia.details")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed]"
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", ouverte && "rotate-180")} aria-hidden />
        </button>
      </div>
      <div id={idDetails} hidden={!ouverte} className="px-3 pb-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {source.formats && source.formats.length > 0 && <span>{source.formats.slice(0, 4).join(" · ")}</span>}
          {date && <span>{t("ia.misAJour")}: {date}</span>}
          {source.version && <span>{t("ia.version")}: {source.version}</span>}
          {source.licence_code && (
            source.licence_url
              ? <a href={source.licence_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{t("ia.licence")}: {source.licence_code}</a>
              : <span>{t("ia.licence")}: {source.licence_code}</span>
          )}
          {source.source_url && (
            <a href={source.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground">
              {t("ia.sourceOfficielle")}
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          )}
        </div>
      </div>
    </li>
  );
};

/** Fiches citées par une réponse : une ligne chacune, pour laisser la place à la réponse. */
export const SourcesDjazAI = ({ sources, zone, onOuvrir }: { sources: SourceDjazAI[]; zone?: string | null; onOuvrir?: () => void }) => {
  const { t } = useTranslation();
  if (sources.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{t("ia.sources")}</p>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-start">
        {sources.map((source) => <LigneSource key={source.id} source={source} zone={zone} onOuvrir={onOuvrir} />)}
      </ul>
    </div>
  );
};

/**
 * Question d'un visiteur qui demande l'IA : on le dit franchement (rien n'a été calculé), avec le fennec et la connexion
 * directe (Google, Facebook, GitHub : ceux activés dans Supabase), comme pour un téléchargement.
 * Retour à `suite` (par défaut la conversation de la page DjazAI), où la question gardée revient dans le champ.
 */
export const InvitationConnexion = ({ onOuvrir, suite = `${routes.djazai}#chat` }: { onOuvrir?: () => void; suite?: string }) => {
  const { t } = useTranslation();
  const [erreur, setErreur] = useState<string | null>(null);
  const carteRef = useRef<HTMLDivElement>(null);

  // Les boutons arrivent juste après la carte (réglages lus en ligne) : le fil redéfile pour qu'elle se voie en entier.
  useEffect(() => {
    const carte = carteRef.current;
    if (!carte) return;
    const observateur = new ResizeObserver(() => defilerVersEchange(carte.closest<HTMLElement>("[role=log]")));
    observateur.observe(carte);
    const minuteur = window.setTimeout(() => observateur.disconnect(), 2500);
    return () => {
      window.clearTimeout(minuteur);
      observateur.disconnect();
    };
  }, []);

  return (
    <div ref={carteRef} className="max-w-md rounded-2xl rounded-ss-md border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-3">
        <img src="/mascotte/fennec.webp" alt="" aria-hidden width={241} height={332} className="h-24 w-auto shrink-0 drop-shadow-md" />
        <div className="min-w-0">
          <p className="text-base font-bold leading-snug text-foreground">{t("pageDjazai.verrou.titre")}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("pageDjazai.verrou.texte")}</p>
        </div>
      </div>
      <div className="mt-4 space-y-3">
        <BoutonsConnexionSociale suite={suite} surErreur={(cle) => setErreur(t(cle))} />
        <Button asChild variant="ghost" className="h-11 w-full gap-2 text-muted-foreground hover:text-foreground">
          <Link to={avecSuite(routes.connexion, suite)} onClick={onOuvrir}>
            <Mail className="h-4 w-4" aria-hidden />
            {t("telechargement.connexion.autreMode")}
          </Link>
        </Button>
      </div>
      {erreur && <p role="alert" className="mt-2 text-center text-sm text-destructive">{erreur}</p>}
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {t("pageDjazai.verrou.quota", { base: QUESTIONS_DJAZAI, bonus: QUESTIONS_DJAZAI_ECOLE })}
      </p>
    </div>
  );
};

/** Trois points qui rebondissent et l'étape en cours (« Je parcours le catalogue… »). */
export const IndicateurReflexion = ({ etape }: { etape: string }) => (
  <div className="flex items-center gap-3 rounded-2xl rounded-ss-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm" role="status">
    <span className="inline-flex items-center gap-1" aria-hidden>
      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-700 [animation-delay:-0.24s] motion-reduce:animate-none" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.12s] motion-reduce:animate-none" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500 motion-reduce:animate-none" />
    </span>
    <span key={etape} className="animate-in fade-in duration-300">{etape}</span>
  </div>
);

/** Logo bleu de DjazAI, utilisé comme avatar de l'assistant (bulle, page, indicateur). */
export const AvatarDjazAI = ({ className, anime = false }: { className?: string; anime?: boolean }) => (
  <img
    src={LOGO_DJAZAI}
    alt=""
    aria-hidden
    className={cn("shrink-0 select-none object-contain", anime && "animate-pulse motion-reduce:animate-none", className ?? "h-8 w-8")}
  />
);

/** « DjazAI », avec « AI » dans le bleu de la section. */
export const NomDjazAI = ({ className }: { className?: string }) => (
  <span className={className} dir="ltr">
    Djaz<span style={{ color: BLEU_DJAZAI }}>AI</span>
  </span>
);
