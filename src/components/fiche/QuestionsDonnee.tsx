import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, ChevronRight, LoaderCircle, Send, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AvatarDjazAI, BadgeQuota, ComplementsReponse, IndicateurReflexion, InvitationConnexion, NomDjazAI, ReponseMarkdown } from "@/components/djazai/ContenuDjazAI";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/contexte/ContexteAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuestionsDonnee, type ConversationDonnee } from "@/hooks/use-questions-donnee";
import { lireQuestionEnAttente, stockageNavigateur } from "@/lib/conversations-djazai";
import { defilerVersEchange } from "@/lib/djazai";
import { ANCRE_QUESTIONS } from "@/lib/fiche";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { Donnee } from "@/lib/types";
import { cn } from "@/lib/utils";

const animationsReduites = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Question du membre : partie d'un bouton, elle glisse de ce bouton jusqu'à sa place dans la conversation. */
const QuestionPosee = ({ contenu, departQuestion }: { contenu: string; departQuestion: ConversationDonnee["departQuestion"] }) => {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const depart = departQuestion();
    const element = ref.current;
    if (!depart || !element?.animate || animationsReduites()) return;
    const { origine } = depart;
    const place = element.getBoundingClientRect();
    const transform = origine
      ? `translate(${origine.x + origine.width / 2 - place.x - place.width / 2}px, ${origine.y + origine.height / 2 - place.y - place.height / 2}px)`
      : "translateY(10px)";
    const animation = element.animate([{ transform, opacity: origine ? 0.6 : 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    return () => animation.cancel();
  }, [departQuestion]);
  return (
    <p ref={ref} dir="auto" className="relative z-10 max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-ee-md bg-emerald-700 px-4 py-2.5 text-sm leading-relaxed text-white">
      {contenu}
    </p>
  );
};

const FilQuestions = ({ conversation, slug, onOuvrir }: { conversation: ConversationDonnee; slug: string; onOuvrir?: () => void }) => (
  <>
    {conversation.messages.map((message) =>
      message.role === "user" ? (
        <div key={message.id} data-role="user" className="flex scroll-mb-40 scroll-mt-32 justify-end">
          <QuestionPosee contenu={message.contenu} departQuestion={conversation.departQuestion} />
        </div>
      ) : message.verrouille ? (
        <InvitationConnexion key={message.id} onOuvrir={onOuvrir} suite={`${routes.donnee(slug)}#${ANCRE_QUESTIONS}`} />
      ) : (
        <div key={message.id} className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          <div
            className={cn(
              "rounded-2xl rounded-ss-md border px-4 py-3 text-sm leading-relaxed",
              message.erreur ? "border-amber-300/70 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100" : "border-border bg-card text-card-foreground",
            )}
          >
            {message.erreur ? message.contenu : <ReponseMarkdown contenu={message.contenu} onOuvrir={onOuvrir} />}
          </div>
          {!message.erreur && <ComplementsReponse message={message} fiche={slug} onOuvrir={onOuvrir} />}
        </div>
      ),
    )}
    {conversation.enCours && <IndicateurReflexion etape={conversation.etape} />}
  </>
);

/** Questions prêtes : la liste se referme dès qu'une question est posée, « Autres questions » la fait revenir. */
const QuestionsPretes = ({ conversation, onPosee }: { conversation: ConversationDonnee; onPosee?: () => void }) => {
  const { t } = useTranslation();
  const listeRef = useRef<HTMLUListElement>(null);
  const { suggestionsOuvertes: ouvertes, posees } = conversation;

  const rouvrir = () => {
    conversation.rouvrirSuggestions();
    // Le bouton disparaît : le clavier continue sur la première question, dès que la liste est redevenue visible.
    window.setTimeout(() => listeRef.current?.querySelector("button")?.focus({ preventScroll: true }), 80);
  };

  return (
    <>
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none",
          ouvertes ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="-mx-1 min-h-0 overflow-hidden px-1">
          <ul ref={listeRef} className="flex flex-col gap-2 pb-1 pt-4 md:flex-row md:flex-wrap">
            {conversation.suggestions.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={(evenement) => {
                    void conversation.poser(suggestion, evenement.currentTarget.getBoundingClientRect());
                    onPosee?.();
                  }}
                  disabled={conversation.bloque}
                  className={cn(
                    "group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[#2f80ed]/30 bg-white px-3.5 py-2 text-start text-sm font-medium text-foreground transition-colors hover:border-[#2f80ed] hover:bg-[#2f80ed]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2f80ed] dark:bg-gray-900/60 md:min-h-10 md:rounded-full",
                    // Devenue un message : son bouton laisse un vide pendant que la liste se referme.
                    posees.includes(suggestion) && "opacity-0",
                  )}
                >
                  {suggestion}
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#2f80ed] rtl:-scale-x-100" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {conversation.peutRouvrir && (
        <button
          type="button"
          onClick={rouvrir}
          className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-[#1f6fd6] animate-in fade-in duration-300 hover:bg-[#2f80ed]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed] motion-reduce:animate-none dark:text-[#7db2f7]"
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          {t("fiche.djazai.autres")}
        </button>
      )}
    </>
  );
};

const ChampQuestion = ({ conversation, champRef, className }: { conversation: ConversationDonnee; champRef: RefObject<HTMLInputElement>; className?: string }) => {
  const { t } = useTranslation();
  const { question, bloque, enCours } = conversation;
  return (
    <form
      onSubmit={(evenement) => {
        evenement.preventDefault();
        void conversation.poser(question);
      }}
      className={cn("relative", className)}
    >
      <input
        ref={champRef}
        value={question}
        onChange={(evenement) => conversation.setQuestion(evenement.target.value)}
        maxLength={1200}
        dir={question ? "auto" : undefined}
        enterKeyHint="send"
        aria-label={t("fiche.djazai.champ")}
        placeholder={t("fiche.djazai.champ")}
        // Marges gauche / droite selon la page, pas selon la langue tapée (`dir`). Plugin Flowbite : « ! » remplace son style imposé ; 16 px pour éviter le zoom d'iOS.
        className="!h-12 !w-full !rounded-xl !border !border-border !bg-white ltr:!pl-4 ltr:!pr-14 rtl:!pl-14 rtl:!pr-4 !text-base !text-foreground !outline-none placeholder:!text-muted-foreground focus:!border-[#2f80ed] focus:!ring-2 focus:!ring-[#2f80ed]/30 dark:!bg-gray-900"
      />
      <button
        type="submit"
        disabled={!question.trim() || bloque}
        aria-label={t("ia.envoyer")}
        className="absolute end-1.5 top-1.5 flex h-9 w-10 items-center justify-center rounded-lg bg-[#1f6fd6] text-white transition-colors hover:bg-[#195db5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed] focus-visible:ring-offset-2 disabled:opacity-40"
      >
        {enCours ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
      </button>
    </form>
  );
};

/**
 * « Demande à cette donnée » (à partir de `md`) : DjazAI sur la fiche, qui sait déjà de quelle donnée on parle.
 * Trois questions prêtes et un champ ; la conversation s'ajoute ici, sans quitter la page.
 */
export const QuestionsDonnee = ({ donnee }: { donnee: Donnee }) => {
  const { t } = useTranslation();
  const telephone = useIsMobile();
  const conversation = useQuestionsDonnee(donnee, !telephone && typeof window !== "undefined" && !window.matchMedia("(max-width: 767px)").matches);
  const { messages, quota, question } = conversation;
  const filRef = useRef<HTMLDivElement>(null);
  const champRef = useRef<HTMLInputElement>(null);

  // Question reprise après la connexion : on revient sur le champ.
  const reprise = Boolean(question) && messages.length === 0;
  useEffect(() => {
    if (!reprise || window.location.hash !== `#${ANCRE_QUESTIONS}`) return;
    const minuteur = window.setTimeout(() => {
      if (document.activeElement !== champRef.current) champRef.current?.scrollIntoView({ block: "center" });
    }, 400);
    return () => window.clearTimeout(minuteur);
  }, [reprise]);

  // La question reste à l'écran et sa réponse se lit depuis son début ; rien ne bouge si elle est déjà visible.
  useEffect(() => {
    if (messages.length === 0) return;
    const derniere = [...(filRef.current?.querySelectorAll('[data-role="user"]') ?? [])].at(-1);
    derniere?.scrollIntoView({ block: "nearest", behavior: animationsReduites() ? "auto" : "smooth" });
  }, [messages.length]);

  return (
    <section
      id={ANCRE_QUESTIONS}
      aria-labelledby="titre-questions"
      className="hidden scroll-mt-32 overflow-hidden rounded-2xl border border-[#2f80ed]/25 bg-white shadow-sm dark:border-[#2f80ed]/35 dark:bg-gray-800 md:block"
    >
      <div className="bg-gradient-to-b from-[#2f80ed]/[0.08] to-transparent p-6">
        <div className="flex items-center gap-3">
          <AvatarDjazAI className="h-10 w-10" />
          <div className="min-w-0">
            <h2 id="titre-questions" className="text-lg font-semibold leading-snug">{t("fiche.djazai.titre")}</h2>
            <p className="text-sm text-muted-foreground">{t("fiche.djazai.texte")}</p>
          </div>
        </div>

        <div ref={filRef} role="log" aria-live="polite" className={messages.length > 0 ? "mt-5 space-y-4" : undefined}>
          <FilQuestions conversation={conversation} slug={donnee.slug} />
        </div>

        {/* Le bouton cliqué disparaît : le curseur passe dans le champ, prêt pour la suite. */}
        <QuestionsPretes conversation={conversation} onPosee={() => champRef.current?.focus({ preventScroll: true })} />
        <ChampQuestion conversation={conversation} champRef={champRef} className="mt-3" />

        {messages.length > 0 && (
          <div className="mt-3 space-y-2">
            {quota && <BadgeQuota quota={quota} />}
            <p className="text-xs leading-relaxed text-muted-foreground">{t("ia.avertissement")}</p>
          </div>
        )}
      </div>
    </section>
  );
};

/**
 * Téléphone (sous `md`) : une seule ligne après les fichiers, pour laisser la place à la carte et au téléchargement.
 * Elle ouvre la même conversation en plein écran ; la conversation est gardée quand on la ferme.
 */
export const LigneQuestionsDonnee = ({ donnee }: { donnee: Donnee }) => {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const telephone = useIsMobile();
  const [ouverte, setOuverte] = useState(false);
  const conversation = useQuestionsDonnee(donnee, telephone && ouverte);
  const { messages, enCours, quota } = conversation;
  const filRef = useRef<HTMLDivElement>(null);
  const champRef = useRef<HTMLInputElement>(null);
  const fermer = () => setOuverte(false);
  const connecte = Boolean(session);

  // Retour de connexion : la conversation se rouvre d'elle-même, avec la question dans le champ.
  useEffect(() => {
    if (telephone && connecte && window.location.hash === `#${ANCRE_QUESTIONS}` && lireQuestionEnAttente(stockageNavigateur(), donnee.slug)) setOuverte(true);
  }, [telephone, connecte, donnee.slug]);

  useEffect(() => {
    if (ouverte) defilerVersEchange(filRef.current);
  }, [messages.length, enCours, ouverte]);

  return (
    <Dialog open={ouverte} onOpenChange={setOuverte}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-[#2f80ed]/25 bg-white px-4 py-2.5 text-start text-sm font-medium shadow-sm transition-colors active:bg-[#2f80ed]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed] dark:border-[#2f80ed]/35 dark:bg-gray-800 md:hidden"
        >
          <AvatarDjazAI className="h-8 w-8" />
          <span className="min-w-0 flex-1">{t("fiche.djazai.ligne")}</span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#2f80ed] rtl:-scale-x-100" aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent
        dir={i18n.dir()}
        // Pas de focus automatique : le clavier cacherait les questions prêtes.
        onOpenAutoFocus={(evenement) => evenement.preventDefault()}
        className="flex h-[100dvh] w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 !outline-none data-[state=closed]:slide-out-to-top-0 data-[state=open]:slide-in-from-top-0 [&>button:last-child]:hidden"
      >
        <DialogHeader className="shrink-0 space-y-0 border-b border-border px-3 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] text-start">
          <div className="flex items-center gap-2.5">
            <AvatarDjazAI className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-start text-base font-bold leading-tight tracking-tight">
                <NomDjazAI />
              </DialogTitle>
              <DialogDescription dir="auto" className="truncate text-start text-xs">
                {texteTraduit(donnee.titre, i18n.language)}
              </DialogDescription>
            </div>
            <DialogClose
              aria-label={t("ia.fermer")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed]"
            >
              <X className="h-5 w-5" aria-hidden />
            </DialogClose>
          </div>
        </DialogHeader>

        <div ref={filRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-muted/30 px-4 py-5">
          {messages.length === 0 && (
            <div className="pb-2 pt-4 text-center">
              <AvatarDjazAI className="mx-auto mb-3 h-14 w-14" />
              <h2 className="text-lg font-semibold">{t("fiche.djazai.titre")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("fiche.djazai.texte")}</p>
            </div>
          )}
          <div role="log" aria-live="polite" className="space-y-4">
            <FilQuestions conversation={conversation} slug={donnee.slug} onOuvrir={fermer} />
          </div>
          <QuestionsPretes conversation={conversation} />
          {quota && <BadgeQuota quota={quota} className="mx-auto mt-4" />}
        </div>

        <div className="shrink-0 border-t border-border bg-background px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2.5">
          <ChampQuestion conversation={conversation} champRef={champRef} />
          <p className="mt-1.5 px-1 text-center text-[10px] leading-snug text-muted-foreground">{t("ia.avertissement")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
};
