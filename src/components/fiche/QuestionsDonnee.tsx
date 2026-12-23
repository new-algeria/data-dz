import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AvatarDjazAI, BadgeQuota, ComplementsReponse, IndicateurReflexion, InvitationConnexion, ReponseMarkdown } from "@/components/djazai/ContenuDjazAI";
import { useAuth } from "@/contexte/ContexteAuth";
import { ecrireQuestionEnAttente, historiquePourApi, lireQuestionEnAttente, stockageNavigateur, type MessageConversation } from "@/lib/conversations-djazai";
import { cleErreurDjazAI, contenuReponse, demandeConnexion, interrogerDjazAI, type QuotaDjazAI } from "@/lib/djazai";
import { ANCRE_QUESTIONS } from "@/lib/fiche";
import { questionsPretes } from "@/lib/questions-fiche";
import { routes } from "@/lib/routes";
import type { Donnee } from "@/lib/types";
import { cn } from "@/lib/utils";

const nouvelId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * « Demande à cette donnée » : DjazAI sur la fiche, qui sait déjà de quelle donnée on parle. Trois questions prêtes et
 * un champ ; les réponses s'ajoutent ici, sans quitter la page. Rien n'est demandé à l'API avant la première question.
 */
export const QuestionsDonnee = ({ donnee }: { donnee: Donnee }) => {
  const { t } = useTranslation();
  const { session, chargement: chargementAuth } = useAuth();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<MessageConversation[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [etape, setEtape] = useState(0);
  const [quota, setQuota] = useState<QuotaDjazAI | null>(null);
  const derniereRef = useRef<HTMLDivElement>(null);
  const champRef = useRef<HTMLInputElement>(null);
  const etapes = t("ia.etapesChargement", { returnObjects: true }) as string[];
  const utilisateurId = session?.user.id ?? null;
  const suggestions = questionsPretes(donnee).map(({ cle, params }) => t(`fiche.djazai.questions.${cle}`, params));
  const posees = new Set(messages.filter((message) => message.role === "user").map((message) => message.contenu));

  // Retour de connexion : la question posée en visiteur revient dans le champ, sans partir toute seule.
  useEffect(() => {
    if (!utilisateurId) return;
    const enAttente = lireQuestionEnAttente(stockageNavigateur(), donnee.slug);
    if (!enAttente) return;
    ecrireQuestionEnAttente(stockageNavigateur(), null, donnee.slug);
    setQuestion(enAttente);
    toast.success(t("pageDjazai.questionReprise"));
    if (window.location.hash === `#${ANCRE_QUESTIONS}`) window.setTimeout(() => champRef.current?.scrollIntoView({ block: "center" }), 400);
  }, [utilisateurId, donnee.slug, t]);

  useEffect(() => {
    if (!enCours) return;
    const minuteur = window.setInterval(() => setEtape((courante) => (courante + 1) % Math.max(etapes.length, 1)), 1300);
    return () => window.clearInterval(minuteur);
  }, [enCours, etapes.length]);

  // La question reste à l'écran et sa réponse se lit depuis son début ; rien ne bouge si elle est déjà visible.
  useEffect(() => {
    if (messages.length === 0) return;
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    derniereRef.current?.scrollIntoView({ block: "nearest", behavior: doux ? "smooth" : "auto" });
  }, [messages.length]);

  const poser = async (valeur: string) => {
    const texte = valeur.trim();
    if (!texte || enCours || chargementAuth) return;
    const historique = historiquePourApi(messages);
    setQuestion("");
    setEtape(0);
    setEnCours(true);
    const ajouter = (message: Omit<MessageConversation, "id">) => setMessages((courants) => [...courants, { id: nouvelId(), ...message }]);
    ajouter({ role: "user", contenu: texte });
    try {
      const resultat = await interrogerDjazAI(texte, historique, [], donnee.slug);
      if (resultat.quota) setQuota(resultat.quota);
      ajouter({ role: "assistant", ...contenuReponse(resultat, texte) });
    } catch (erreur) {
      if (demandeConnexion(erreur, Boolean(session))) {
        ecrireQuestionEnAttente(stockageNavigateur(), texte, donnee.slug);
        ajouter({ role: "assistant", contenu: "", verrouille: true });
      } else ajouter({ role: "assistant", contenu: t(cleErreurDjazAI(erreur)), erreur: true });
    } finally {
      setEnCours(false);
    }
  };

  const soumettre = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    void poser(question);
  };

  const indiceDerniere = messages.map((message) => message.role).lastIndexOf("user");

  return (
    <section
      id={ANCRE_QUESTIONS}
      aria-labelledby="titre-questions"
      className="scroll-mt-32 overflow-hidden rounded-2xl border border-[#2f80ed]/25 bg-white shadow-sm dark:border-[#2f80ed]/35 dark:bg-gray-800"
    >
      <div className="bg-gradient-to-b from-[#2f80ed]/[0.08] to-transparent p-5 md:p-6">
        <div className="flex items-center gap-3">
          <AvatarDjazAI className="h-10 w-10" />
          <div className="min-w-0">
            <h2 id="titre-questions" className="text-lg font-semibold leading-snug">{t("fiche.djazai.titre")}</h2>
            <p className="text-sm text-muted-foreground">{t("fiche.djazai.texte")}</p>
          </div>
        </div>

        {messages.length > 0 && (
          <div role="log" aria-live="polite" className="mt-5 space-y-4">
            {messages.map((message, indice) =>
              message.role === "user" ? (
                <div key={message.id} ref={indice === indiceDerniere ? derniereRef : undefined} className="flex scroll-mb-40 scroll-mt-32 justify-end">
                  <p dir="auto" className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-ee-md bg-emerald-700 px-4 py-2.5 text-sm leading-relaxed text-white">{message.contenu}</p>
                </div>
              ) : message.verrouille ? (
                <InvitationConnexion key={message.id} suite={`${routes.donnee(donnee.slug)}#${ANCRE_QUESTIONS}`} />
              ) : (
                <div key={message.id} className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
                  <div
                    className={cn(
                      "rounded-2xl rounded-ss-md border px-4 py-3 text-sm leading-relaxed",
                      message.erreur ? "border-amber-300/70 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100" : "border-border bg-card text-card-foreground",
                    )}
                  >
                    {message.erreur ? message.contenu : <ReponseMarkdown contenu={message.contenu} />}
                  </div>
                  {!message.erreur && <ComplementsReponse message={message} fiche={donnee.slug} />}
                </div>
              ),
            )}
            {enCours && <IndicateurReflexion etape={etapes[etape] ?? t("ia.chargement")} />}
          </div>
        )}

        <ul className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {suggestions.filter((suggestion) => !posees.has(suggestion)).map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => void poser(suggestion)}
                disabled={enCours || chargementAuth}
                className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[#2f80ed]/30 bg-white px-3.5 py-2 text-start text-sm font-medium text-foreground transition-colors hover:border-[#2f80ed] hover:bg-[#2f80ed]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed] disabled:opacity-50 dark:bg-gray-900/60 sm:min-h-10 sm:rounded-full"
              >
                {suggestion}
                <ArrowRight className="h-4 w-4 shrink-0 text-[#2f80ed] rtl:-scale-x-100" aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={soumettre} className="relative mt-3">
          <input
            ref={champRef}
            value={question}
            onChange={(evenement) => setQuestion(evenement.target.value)}
            maxLength={1200}
            dir={question ? "auto" : undefined}
            enterKeyHint="send"
            aria-label={t("fiche.djazai.champ")}
            placeholder={t("fiche.djazai.champ")}
            // Marges gauche / droite selon la page, pas selon la langue tapée (`dir`). Plugin Flowbite : « ! » remplace son style imposé ; 16 px pour éviter le zoom d'iOS.
            className="!h-12 !w-full !rounded-xl !border !border-border !bg-white ltr:!pl-4 ltr:!pr-14 rtl:!pl-14 rtl:!pr-4 !text-base !text-foreground placeholder:!text-muted-foreground focus:!border-[#2f80ed] focus:!ring-2 focus:!ring-[#2f80ed]/20 dark:!bg-gray-900"
          />
          <button
            type="submit"
            disabled={!question.trim() || enCours || chargementAuth}
            aria-label={t("ia.envoyer")}
            className="absolute end-1.5 top-1.5 flex h-9 w-10 items-center justify-center rounded-lg bg-[#1f6fd6] text-white transition-colors hover:bg-[#195db5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed] focus-visible:ring-offset-2 disabled:opacity-40"
          >
            {enCours ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
          </button>
        </form>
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
