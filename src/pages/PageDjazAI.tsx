import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ArrowLeft,
  History,
  LoaderCircle,
  LogIn,
  MessageSquarePlus,
  Send,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags, URL_SITE_PUBLIC } from "@/components/MetaTags";
import { Textarea } from "@/components/ui/textarea";
import { SOURCES_ACCUEIL, type SourceBandeau } from "@/components/accueil/sources-accueil";
import { EnTravauxDjazAI } from "@/components/djazai/EnTravauxDjazAI";
import { HeroDjazAI } from "@/components/djazai/HeroDjazAI";
import { AvatarDjazAI, BadgeQuota, ComplementsReponse, IndicateurReflexion, NomDjazAI, ReponseMarkdown } from "@/components/djazai/ContenuDjazAI";
import { useAuth } from "@/contexte/ContexteAuth";
import { useDjazaiFerme } from "@/hooks/use-djazai";
import { useLangue } from "@/hooks/use-langue";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePleinEcran } from "@/hooks/use-plein-ecran";
import { ErreurApi } from "@/lib/api";
import { ilYA } from "@/lib/carte-catalogue";
import {
  ajouterMessage,
  ecrireQuestionEnAttente,
  enregistrerConversations,
  historiquePourApi,
  lireConversations,
  lireQuestionEnAttente,
  nouvelIdentifiant,
  slugsRecents,
  stockageNavigateur,
  type ConversationDjazAI,
  type MessageConversation,
} from "@/lib/conversations-djazai";
import { chargerQuotaDjazAI, cleErreurDjazAI, contenuReponse, defilerVersEchange, demandeConnexion, interrogerDjazAI, peutPoser, quotaApresLimite, type QuotaDjazAI } from "@/lib/djazai";
import { avecSuite, routes } from "@/lib/routes";
import { BLEU_DJAZAI } from "@/lib/sections";
import { cn } from "@/lib/utils";

/** Ancre de la conversation (retour après connexion). Sur téléphone, elle l'ouvre en plein écran : « Retour » la ferme. */
const ANCRE_CONVERSATION = "chat";

const BOUTON_EN_TETE =
  "flex h-14 w-11 shrink-0 items-center justify-center text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2f80ed] disabled:opacity-50";

/** Motif d'étoiles à huit branches, discret, en fond de la section conversation (clin d'œil au zellige). */
const MOTIF_ZELLIGE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23047857' stroke-width='1'%3E%3Cpath d='M28 8l6 14 14 6-14 6-6 14-6-14-14-6 14-6z'/%3E%3Crect x='18' y='18' width='20' height='20' transform='rotate(45 28 28)'/%3E%3C/g%3E%3C/svg%3E\")";

/** Question d'un visiteur qui demande l'IA : on le dit franchement (rien n'a été calculé) et on l'invite à se connecter. */
const InvitationConnexion = ({ suite }: { suite: string }) => {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl rounded-ss-md border border-border bg-card px-4 py-4 shadow-sm">
      <p className="text-base font-bold text-foreground">{t("pageDjazai.verrou.titre")}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("pageDjazai.verrou.texte")}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to={avecSuite(routes.connexion, suite)}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
        >
          <LogIn className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t("pageDjazai.verrou.seConnecter")}
        </Link>
        <Link
          to={avecSuite(routes.inscription, suite)}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <UserPlus className="h-4 w-4" aria-hidden />
          {t("ia.creerCompte")}
        </Link>
      </div>
    </div>
  );
};

/** Une bulle de la conversation. */
const BulleMessage = ({ message, suite }: { message: MessageConversation; suite: string }) => {
  if (message.role === "user") {
    return (
      <div data-role="user" className="flex justify-end animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
        <p dir="auto" className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-ee-md bg-emerald-700 px-4 py-3 text-sm leading-relaxed text-white shadow-sm">
          {message.contenu}
        </p>
      </div>
    );
  }
  return (
    <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
      <div className="flex w-full max-w-[94%] items-start gap-2.5 sm:max-w-[88%]">
        <AvatarDjazAI className="mt-0.5 h-8 w-8" />
        <div className="min-w-0 flex-1 space-y-3">
          {message.verrouille ? (
            <InvitationConnexion suite={suite} />
          ) : message.erreur ? (
            <p className="rounded-2xl rounded-ss-md border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
              {message.contenu}
            </p>
          ) : (
            <div className="rounded-2xl rounded-ss-md border border-border bg-card px-4 py-3 text-sm leading-relaxed text-card-foreground shadow-sm">
              <ReponseMarkdown contenu={message.contenu} />
            </div>
          )}
          {!message.verrouille && !message.erreur && <ComplementsReponse message={message} />}
        </div>
      </div>
    </div>
  );
};

/** Une tuile du marquee : logo officiel s'il existe (public/sources/), sinon l'icône dans une pastille. */
const TuileSource = ({ source, copie }: { source: SourceBandeau; copie: boolean }) => {
  const { t } = useTranslation();
  const Icone = source.icone;
  return (
    <li className="shrink-0">
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={copie ? -1 : undefined}
        className="group/tuile flex h-20 items-center gap-3 rounded-2xl border border-border bg-card px-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-600/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
      >
        {source.logo ? (
          <img src={source.logo} alt="" className="h-10 w-10 object-contain" loading="lazy" />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Icone className="h-5 w-5" aria-hidden />
          </span>
        )}
        <span className="whitespace-nowrap text-base font-semibold text-foreground">{t(`accueil.sources.noms.${source.cle}`)}</span>
      </a>
    </li>
  );
};

/**
 * Sources sur lesquelles DjazAI s'appuie : le catalogue data-dz en tête, puis les sources du bandeau de l'accueil,
 * en tuiles qui défilent (deux copies, la seconde masquée ; sens inversé en arabe ; pause au survol ;
 * grille fixe avec « réduire les animations »).
 */
const SectionSources = () => {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="titre-sources-djazai" className="overflow-hidden border-y border-border bg-background py-12">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-8">
        <h2 id="titre-sources-djazai" className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {t("pageDjazai.sources.titre")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{t("pageDjazai.sources.texte")}</p>
      </div>
      <div className="group mt-8 flex gap-[var(--gap)] [--duration:40s] [--gap:1rem] [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] motion-reduce:[mask-image:none]">
        {[false, true].map((copie) => (
          <ul
            key={String(copie)}
            aria-hidden={copie || undefined}
            className={cn(
              "flex shrink-0 items-center gap-[var(--gap)] py-2 animate-marquee rtl:animate-marquee-rtl group-hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:shrink motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:px-4",
              copie && "motion-reduce:hidden",
            )}
          >
            <li className="shrink-0">
              <Link
                to={routes.catalogue}
                tabIndex={copie ? -1 : undefined}
                className="flex h-20 items-center gap-3 rounded-2xl bg-emerald-700 px-5 text-white shadow-md shadow-emerald-900/20 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <img src="/data_dz_logo_icon.png" alt="" className="h-10 w-10 rounded-xl bg-white/95 object-contain p-1" />
                <span className="flex flex-col leading-tight">
                  <span className="text-base font-extrabold">data-dz</span>
                  <span className="text-xs font-medium text-emerald-50/90">{t("pageDjazai.sources.catalogue")}</span>
                </span>
              </Link>
            </li>
            {SOURCES_ACCUEIL.map((source) => (
              <TuileSource key={source.cle} source={source} copie={copie} />
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
};

/**
 * Page DjazAI (`/djazai`) : hero animé, sources, puis une conversation en grand avec l'historique
 * gardé dans le navigateur ; sur téléphone, la conversation s'ouvre en plein écran (`#chat`).
 * Le champ du hero et celui de la conversation partagent le même texte.
 * Visiteur : l'API répond aux questions simples (calculées sans IA) ; pour les autres, une invitation à se
 * connecter, et la question est reprise après la connexion.
 */
export default function PageDjazAI() {
  const { t } = useTranslation();
  const langue = useLangue();
  const { session, chargement: chargementAuth } = useAuth();
  const ferme = useDjazaiFerme();
  const utilisateurId = session?.user.id ?? null;

  const [conversations, setConversations] = useState<ConversationDjazAI[]>([]);
  const [conversationId, setConversationId] = useState<string>(() => nouvelIdentifiant());
  const [question, setQuestion] = useState("");
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [etape, setEtape] = useState(0);
  const [quota, setQuota] = useState<QuotaDjazAI | null>(null);
  const [quotaEnCours, setQuotaEnCours] = useState(false);
  const [erreurQuota, setErreurQuota] = useState(false);
  const [historiqueOuvert, setHistoriqueOuvert] = useState(false);
  /** Compte dont les conversations sont chargées : on n'écrit rien avant de les avoir lues. */
  const [chargeesPour, setChargeesPour] = useState<string | null | undefined>(undefined);

  const emplacement = useLocation();
  const naviguer = useNavigate();
  const telephone = useIsMobile();
  /** Conversation ouverte en plein écran : téléphone seulement, jamais pendant les travaux (rien à y faire). */
  const ouverteEnGrand = !ferme && emplacement.hash === `#${ANCRE_CONVERSATION}`;
  const pleinEcran = telephone && ouverteEnGrand;

  const sectionRef = useRef<HTMLElement>(null);
  const filRef = useRef<HTMLDivElement>(null);
  const champRef = useRef<HTMLTextAreaElement>(null);
  const panneauRef = useRef<HTMLDivElement>(null);

  const etapes = t("ia.etapesChargement", { returnObjects: true }) as string[];
  const suite = `${routes.djazai}#${ANCRE_CONVERSATION}`;
  const conversation = conversations.find((element) => element.id === conversationId);
  const messages = conversation?.messages ?? [];
  const visiteur = !chargementAuth && !session;
  // Visiteur : seulement des questions qui marchent sans compte.
  const suggestions = t(session ? "ia.suggestions" : "pageDjazai.suggestionsLibres", { returnObjects: true }) as string[];

  const fermerPleinEcran = useCallback(() => {
    // Ouverte depuis la page : « Retour » du navigateur ; arrivée directe sur #chat : on enlève l'ancre.
    if ((emplacement.state as { depuisPage?: boolean } | null)?.depuisPage) naviguer(-1);
    else naviguer({ pathname: routes.djazai, search: emplacement.search }, { replace: true });
  }, [emplacement.state, emplacement.search, naviguer]);
  const zoneVisible = usePleinEcran(pleinEcran, fermerPleinEcran);

  useEffect(() => {
    if (pleinEcran) panneauRef.current?.focus({ preventScroll: true });
    else setHistoriqueOuvert(false);
  }, [pleinEcran]);

  const versConversation = useCallback(() => {
    if (telephone && !ferme) {
      naviguer({ search: emplacement.search, hash: ANCRE_CONVERSATION }, { state: { depuisPage: true } });
      return;
    }
    sectionRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    window.setTimeout(() => champRef.current?.focus({ preventScroll: true }), 500);
  }, [telephone, ferme, naviguer, emplacement.search]);

  // Conversations du compte (ou du visiteur), relues à chaque changement de compte.
  useEffect(() => {
    if (chargementAuth) return;
    setConversations(lireConversations(stockageNavigateur(), utilisateurId));
    setConversationId(nouvelIdentifiant());
    setChargeesPour(utilisateurId);
    setQuota(null);
    setErreurQuota(false);
    // Retour de connexion : la question posée en visiteur revient dans le champ.
    if (utilisateurId) {
      const enAttente = lireQuestionEnAttente(stockageNavigateur());
      if (enAttente) {
        setQuestion(enAttente);
        ecrireQuestionEnAttente(stockageNavigateur(), null);
        toast.success(t("pageDjazai.questionReprise"));
      }
    }
  }, [chargementAuth, utilisateurId, t]);

  useEffect(() => {
    if (chargeesPour === undefined || chargeesPour !== utilisateurId) return;
    enregistrerConversations(stockageNavigateur(), utilisateurId, conversations);
  }, [conversations, chargeesPour, utilisateurId]);

  // Arrivée sur #chat (retour de connexion, lien partagé) : directement à la conversation.
  useEffect(() => {
    if (window.location.hash === `#${ANCRE_CONVERSATION}`) {
      const minuteur = window.setTimeout(() => sectionRef.current?.scrollIntoView(), 200);
      return () => window.clearTimeout(minuteur);
    }
  }, []);

  const rechargerQuota = useCallback(async () => {
    setQuotaEnCours(true);
    setErreurQuota(false);
    try {
      setQuota(await chargerQuotaDjazAI());
    } catch {
      setErreurQuota(true);
    } finally {
      setQuotaEnCours(false);
    }
  }, []);

  useEffect(() => {
    // En travaux : aucun appel à l'API, pas même pour le quota.
    if (chargementAuth || !utilisateurId || ferme) return;
    void rechargerQuota();
  }, [chargementAuth, utilisateurId, rechargerQuota, ferme]);

  // Le fil défile jusqu'à la dernière question (sans faire défiler la page).
  useEffect(() => {
    defilerVersEchange(filRef.current);
  }, [messages.length, envoiEnCours, pleinEcran]);

  useEffect(() => {
    if (!envoiEnCours) return;
    const minuteur = window.setInterval(() => setEtape((courante) => (courante + 1) % Math.max(etapes.length, 1)), 1300);
    return () => window.clearInterval(minuteur);
  }, [envoiEnCours, etapes.length]);

  // Le champ grandit avec le texte (8 rem au plus).
  useEffect(() => {
    const champ = champRef.current;
    if (!champ) return;
    champ.style.height = "auto";
    champ.style.height = `${Math.min(champ.scrollHeight, 128)}px`;
  }, [question]);

  const ajouter = (id: string, message: MessageConversation) =>
    setConversations((courantes) => ajouterMessage(courantes, id, message));

  const quotaEpuise = Boolean(session && quota && !peutPoser(quota));
  const champBloque = ferme || chargementAuth || envoiEnCours || (Boolean(session) && (quotaEnCours || erreurQuota || !quota));

  const envoyer = async (valeur: string) => {
    const texte = valeur.trim();
    if (!texte || champBloque) return;
    const id = conversationId;
    const historique = historiquePourApi(messages);
    const slugs = slugsRecents(messages);
    setQuestion("");
    setEtape(0);
    setEnvoiEnCours(true);
    ajouter(id, { id: nouvelIdentifiant(), role: "user", contenu: texte });

    try {
      const resultat = await interrogerDjazAI(texte, historique, slugs);
      if (resultat.quota) setQuota(resultat.quota);
      ajouter(id, { id: nouvelIdentifiant(), role: "assistant", ...contenuReponse(resultat) });
    } catch (erreur) {
      if (demandeConnexion(erreur, Boolean(session))) {
        ecrireQuestionEnAttente(stockageNavigateur(), texte);
        ajouter(id, { id: nouvelIdentifiant(), role: "assistant", contenu: "", verrouille: true });
        return;
      }
      if (erreur instanceof ErreurApi && erreur.code === "assistant_daily_limit") setQuota((courant) => quotaApresLimite(courant, erreur));
      if (erreur instanceof ErreurApi && erreur.code === "assistant_quota_unavailable") setErreurQuota(true);
      ajouter(id, { id: nouvelIdentifiant(), role: "assistant", contenu: t(cleErreurDjazAI(erreur)), erreur: true });
    } finally {
      setEnvoiEnCours(false);
    }
  };

  /** Question posée depuis le hero : envoyée si possible, sinon gardée dans le champ de la conversation (qui dit pourquoi). */
  const envoyerDepuisHero = (valeur: string) => {
    if (champBloque) setQuestion(valeur);
    else void envoyer(valeur);
    versConversation();
  };

  const soumettre = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void envoyer(question);
  };

  const toucheQuestion = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void envoyer(question);
    }
  };

  const nouvelleConversation = () => {
    if (envoiEnCours) return;
    setConversationId(nouvelIdentifiant());
    setQuestion("");
    setHistoriqueOuvert(false);
    // Sur téléphone, le clavier cacherait les exemples.
    if (!telephone) champRef.current?.focus();
  };

  const ouvrirConversation = (id: string) => {
    if (envoiEnCours) return;
    setConversationId(id);
    setHistoriqueOuvert(false);
  };

  const supprimerConversation = (id: string) => {
    if (envoiEnCours) return;
    setConversations((courantes) => courantes.filter((element) => element.id !== id));
    if (id === conversationId) setConversationId(nouvelIdentifiant());
  };

  const toutEffacer = () => {
    if (envoiEnCours || !window.confirm(t("pageDjazai.historique.confirmerEffacer"))) return;
    setConversations([]);
    setConversationId(nouvelIdentifiant());
  };

  const listeConversations = (
    <div className="flex h-full flex-col">
      <button
        type="button"
        onClick={nouvelleConversation}
        disabled={envoiEnCours}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
      >
        <MessageSquarePlus className="h-4 w-4" aria-hidden />
        {t("ia.nouvelle")}
      </button>
      <p className="mt-5 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("pageDjazai.historique.titre")}</p>
      {conversations.length === 0 ? (
        <p className="mt-2 px-1 text-sm text-muted-foreground">{t("pageDjazai.historique.vide")}</p>
      ) : (
        <ul className="mt-2 space-y-1 overflow-y-auto lg:max-h-[52vh]">
          {conversations.map((element) => (
            <li key={element.id} className="group relative">
              <button
                type="button"
                onClick={() => ouvrirConversation(element.id)}
                aria-current={element.id === conversationId ? "true" : undefined}
                className={cn(
                  "w-full rounded-lg py-2 pe-9 ps-3 text-start transition-colors hover:bg-muted",
                  element.id === conversationId && "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100",
                )}
              >
                <span dir="auto" className="block truncate text-sm font-medium">{element.titre || t("ia.nouvelle")}</span>
                <span className="block text-xs text-muted-foreground">{ilYA(element.misAJourLe, langue)}</span>
              </button>
              <button
                type="button"
                onClick={() => supprimerConversation(element.id)}
                aria-label={t("pageDjazai.historique.supprimer", { titre: element.titre })}
                className="absolute end-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground opacity-70 transition hover:bg-background hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {conversations.length > 0 && (
        <button type="button" onClick={toutEffacer} className="mt-3 px-1 text-start text-xs text-muted-foreground underline-offset-2 hover:text-destructive hover:underline">
          {t("pageDjazai.historique.toutEffacer")}
        </button>
      )}
      <p className="mt-auto px-1 pt-4 text-[11px] leading-snug text-muted-foreground">{t("pageDjazai.historique.local")}</p>
    </div>
  );

  return (
    <>
      <CustomMetaTags title={t("pageDjazai.metaTitre")} description={t("pageDjazai.metaDescription")} path={routes.djazai} image={`${URL_SITE_PUBLIC}/og-djazai.jpg`} />
      <div data-fond-plein-ecran><Navbar /></div>
      <main>
        <div data-fond-plein-ecran>
          <HeroDjazAI
            versConversation={versConversation}
            question={question}
            onQuestion={setQuestion}
            onEnvoyer={envoyerDepuisHero}
            suggestions={suggestions}
            ferme={ferme}
          />
          <SectionSources />
        </div>

        <section
          ref={sectionRef}
          id={ANCRE_CONVERSATION}
          aria-labelledby="titre-conversation-djazai"
          // Marge basse : la hauteur du fennec du pied de page, qui dépasse sur la section.
          className="relative scroll-mt-16 bg-muted/40 pb-36 pt-10 sm:pt-14 md:pb-48"
        >
          <div className="pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.12]" style={{ backgroundImage: MOTIF_ZELLIGE }} aria-hidden />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
            <div data-fond-plein-ecran className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="titre-conversation-djazai" className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                  {t("pageDjazai.conversation.titre")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("pageDjazai.conversation.texte")}</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoriqueOuvert((ouvert) => !ouvert)}
                aria-expanded={historiqueOuvert}
                className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-sm lg:hidden", !ferme && "max-md:hidden")}
              >
                <History className="h-4 w-4" aria-hidden />
                {t("pageDjazai.historique.bouton", { count: conversations.length })}
              </button>
            </div>

            {/* Téléphone : la conversation s'ouvre en plein écran depuis ce bouton (ou depuis le hero). */}
            {!ferme && (
              <button
                type="button"
                data-fond-plein-ecran
                onClick={versConversation}
                className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-start shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed] md:hidden"
              >
                <AvatarDjazAI className="h-11 w-11" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-foreground">{t("pageDjazai.conversation.ouvrir")}</span>
                  <span dir="auto" className="block truncate text-sm text-muted-foreground">{conversations[0]?.titre || t("ia.bienvenue")}</span>
                </span>
                <ArrowLeft className="h-5 w-5 shrink-0 -scale-x-100 text-muted-foreground rtl:scale-x-100" aria-hidden />
              </button>
            )}

            <div
              ref={panneauRef}
              tabIndex={-1}
              {...(pleinEcran ? { role: "dialog", "aria-modal": true, "aria-label": "DjazAI" } : {})}
              style={pleinEcran ? zoneVisible : undefined}
              className={cn(
                "grid gap-4 outline-none lg:grid-cols-[260px_minmax(0,1fr)]",
                !ferme && (ouverteEnGrand ? "max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-50 max-md:block max-md:h-[100dvh] max-md:bg-background" : "max-md:hidden"),
              )}
            >
              <aside
                aria-label={t("pageDjazai.historique.titre")}
                className={cn(
                  "rounded-2xl border border-border bg-card p-3 shadow-sm lg:block",
                  historiqueOuvert ? "block" : "hidden",
                  ouverteEnGrand && "max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:top-[calc(3.5rem+env(safe-area-inset-top))] max-md:z-10 max-md:overflow-y-auto max-md:rounded-none max-md:border-0 max-md:p-4",
                )}
              >
                {listeConversations}
              </aside>

              <div className={cn(
                "flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-xl shadow-blue-950/5",
                ouverteEnGrand && "max-md:h-full max-md:rounded-none max-md:border-0 max-md:shadow-none",
              )}>
                <div className={cn("h-1 shrink-0", ouverteEnGrand && "max-md:hidden")} style={{ backgroundColor: BLEU_DJAZAI }} aria-hidden />

                {/* En-tête du plein écran (téléphone) : retour, historique, nouvelle conversation. */}
                {ouverteEnGrand && (
                  <div className="flex shrink-0 items-center gap-1 border-b border-border px-1.5 pt-[env(safe-area-inset-top)] md:hidden">
                    <button type="button" onClick={fermerPleinEcran} aria-label={t("ia.fermer")} className={BOUTON_EN_TETE}>
                      <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
                    </button>
                    <AvatarDjazAI className="h-8 w-8" />
                    <NomDjazAI className="ms-1 flex-1 text-start text-lg font-bold tracking-tight" />
                    <button
                      type="button"
                      onClick={() => setHistoriqueOuvert((ouvert) => !ouvert)}
                      aria-expanded={historiqueOuvert}
                      aria-label={t("pageDjazai.historique.bouton", { count: conversations.length })}
                      className={BOUTON_EN_TETE}
                    >
                      <History className="h-5 w-5" aria-hidden />
                    </button>
                    <button type="button" onClick={nouvelleConversation} disabled={envoiEnCours} aria-label={t("ia.nouvelle")} className={BOUTON_EN_TETE}>
                      <MessageSquarePlus className="h-5 w-5" aria-hidden />
                    </button>
                  </div>
                )}

                <div
                  ref={filRef}
                  role="log"
                  aria-live="polite"
                  aria-relevant="additions text"
                  className={cn(
                    "min-h-[380px] space-y-5 overflow-y-auto overscroll-contain px-3 py-5 sm:px-6",
                    // En travaux, sans conversation à relire : la zone prend la hauteur du message (rien de coupé).
                    ferme && messages.length === 0 ? "" : "h-[min(62vh,620px)]",
                    ouverteEnGrand && "max-md:h-auto max-md:min-h-0 max-md:flex-1",
                  )}
                >
                  {ferme && messages.length === 0 ? (
                    <div className="flex min-h-full items-center justify-center">
                      <EnTravauxDjazAI />
                    </div>
                  ) : chargementAuth ? (
                    <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
                      <LoaderCircle className="h-5 w-5 animate-spin text-emerald-700" aria-hidden />
                      {t("ia.verificationConnexion")}
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center text-center">
                      <AvatarDjazAI className="mb-4 h-16 w-16" />
                      <p className="text-lg font-bold text-foreground">{t("ia.bienvenue")}</p>
                      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                        {visiteur ? t("pageDjazai.conversation.accueilVisiteur") : t("ia.premiere")}
                      </p>
                      {session && erreurQuota && !quotaEnCours ? (
                        <button type="button" onClick={() => void rechargerQuota()} className="mt-5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:bg-muted">
                          {t("ia.reessayer")}
                        </button>
                      ) : (
                        <div className="mt-6 flex flex-wrap justify-center gap-2">
                          {suggestions.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() => void envoyer(suggestion)}
                              disabled={champBloque}
                              className="rounded-full border border-border bg-card px-3.5 py-2 text-start text-sm text-foreground shadow-sm transition-colors hover:border-emerald-600/50 hover:bg-emerald-50 disabled:opacity-50 dark:hover:bg-emerald-950/40"
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Ancienne conversation relue pendant les travaux : un rappel discret en haut du fil. */}
                      {ferme && <EnTravauxDjazAI compact />}
                      {messages.map((message) => <BulleMessage key={message.id} message={message} suite={suite} />)}
                    </>
                  )}
                  {envoiEnCours && (
                    <div className="flex justify-start gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
                      <AvatarDjazAI className="mt-0.5 h-8 w-8" anime />
                      <IndicateurReflexion etape={etapes[etape] ?? t("ia.chargement")} />
                    </div>
                  )}
                </div>

                <div className="shrink-0 border-t border-border bg-card/60 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-5">
                  <div className="mb-2 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                    {ferme ? (
                      <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
                        <span className="h-2 w-2 rounded-full bg-amber-500 motion-safe:animate-pulse" aria-hidden />
                        {t("ia.travaux.statut")}
                      </span>
                    ) : visiteur ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
                        {t("pageDjazai.conversation.reserve")}
                      </span>
                    ) : quota ? (
                      <BadgeQuota quota={quota} />
                    ) : quotaEnCours ? (
                      <span>{t("ia.verificationQuota")}</span>
                    ) : erreurQuota ? (
                      <span role="alert" className="text-amber-700 dark:text-amber-300">{t("ia.quotaIndisponible")}</span>
                    ) : null}
                  </div>
                  {quotaEpuise && (
                    <p role="status" className="mb-2 rounded-lg bg-muted px-3 py-2 text-center text-sm text-muted-foreground">{t("ia.quotaAtteint")}</p>
                  )}
                  <form onSubmit={soumettre} className="flex items-end gap-2">
                    <Textarea
                      ref={champRef}
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      onKeyDown={toucheQuestion}
                      placeholder={ferme ? t("ia.travaux.placeholder") : t("pageDjazai.placeholder")}
                      aria-label={t("ia.question")}
                      maxLength={1200}
                      rows={1}
                      disabled={champBloque}
                      className="min-h-[48px] max-h-32 resize-none overflow-y-auto rounded-3xl border-border bg-background px-4 py-3 text-base leading-6 shadow-sm focus-visible:ring-emerald-600"
                    />
                    <button
                      type="submit"
                      aria-label={t("ia.envoyer")}
                      disabled={champBloque || !question.trim()}
                      className="mb-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-white shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 dark:bg-white dark:text-neutral-950"
                    >
                      {envoiEnCours ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <Send className="h-5 w-5 rtl:-scale-x-100" aria-hidden />}
                    </button>
                  </form>
                  <p className="mt-2 px-1 text-center text-[11px] leading-snug text-muted-foreground">{t("ia.avertissement")}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <div data-fond-plein-ecran><Footer /></div>
    </>
  );
}
