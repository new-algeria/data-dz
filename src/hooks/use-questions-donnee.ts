import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@/contexte/ContexteAuth";
import { ecrireQuestionEnAttente, historiquePourApi, lireQuestionEnAttente, stockageNavigateur, type MessageConversation } from "@/lib/conversations-djazai";
import { cleErreurDjazAI, contenuReponse, demandeConnexion, interrogerDjazAI, type QuotaDjazAI } from "@/lib/djazai";
import { questionsPretes } from "@/lib/questions-fiche";
import type { Donnee } from "@/lib/types";

const nouvelId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Conversation DjazAI sur une donnée (bloc de la fiche sur ordinateur, plein écran sur téléphone).
 * Rien n'est demandé à l'API avant la première question. `actif` : cette présentation est celle qu'on voit ;
 * elle seule reprend la question gardée avant la connexion.
 */
export function useQuestionsDonnee(donnee: Donnee, actif: boolean) {
  const { t } = useTranslation();
  const { session, chargement: chargementAuth } = useAuth();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<MessageConversation[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [etape, setEtape] = useState(0);
  const [quota, setQuota] = useState<QuotaDjazAI | null>(null);
  const [suggestionsOuvertes, setSuggestionsOuvertes] = useState(true);
  // Questions retirées de la liste : figées pendant que la liste se referme, pour que rien ne saute.
  const [retirees, setRetirees] = useState<string[]>([]);
  /** Place du bouton cliqué : la question part de là pour rejoindre la conversation. */
  const departRef = useRef<{ origine: DOMRect | null; instant: number } | null>(null);
  const etapes = t("ia.etapesChargement", { returnObjects: true }) as string[];
  const utilisateurId = session?.user.id ?? null;

  const pretes = questionsPretes(donnee).map(({ cle, params }) => t(`fiche.djazai.questions.${cle}`, params));
  const posees = messages.filter((message) => message.role === "user").map((message) => message.contenu);

  // Retour de connexion : la question posée en visiteur revient dans le champ, sans partir toute seule.
  useEffect(() => {
    if (!utilisateurId || !actif) return;
    const enAttente = lireQuestionEnAttente(stockageNavigateur(), donnee.slug);
    if (!enAttente) return;
    ecrireQuestionEnAttente(stockageNavigateur(), null, donnee.slug);
    setQuestion(enAttente);
    toast.success(t("pageDjazai.questionReprise"));
  }, [utilisateurId, actif, donnee.slug, t]);

  useEffect(() => {
    if (!enCours) return;
    const minuteur = window.setInterval(() => setEtape((courante) => (courante + 1) % Math.max(etapes.length, 1)), 1300);
    return () => window.clearInterval(minuteur);
  }, [enCours, etapes.length]);

  const poser = async (valeur: string, origine: DOMRect | null = null) => {
    const texte = valeur.trim();
    if (!texte || enCours || chargementAuth) return;
    const historique = historiquePourApi(messages);
    departRef.current = { origine, instant: performance.now() };
    setQuestion("");
    setEtape(0);
    setEnCours(true);
    setSuggestionsOuvertes(false);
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

  const rouvrirSuggestions = () => {
    setRetirees(posees);
    setSuggestionsOuvertes(true);
  };

  /** Départ de la question qui vient d'être posée ; rien pour une ancienne (conversation rouverte sur téléphone). */
  const departQuestion = useCallback(() => {
    const depart = departRef.current;
    return depart && performance.now() - depart.instant < 300 ? depart : null;
  }, []);

  return {
    question,
    setQuestion,
    messages,
    enCours,
    bloque: enCours || chargementAuth,
    etape: etapes[etape] ?? t("ia.chargement"),
    quota,
    posees,
    suggestions: pretes.filter((suggestion) => !retirees.includes(suggestion)),
    suggestionsOuvertes,
    /** « Autres questions » : la liste est refermée, la réponse est là et il en reste. */
    peutRouvrir: !suggestionsOuvertes && !enCours && pretes.some((suggestion) => !posees.includes(suggestion)),
    rouvrirSuggestions,
    poser,
    departQuestion,
  };
}

export type ConversationDonnee = ReturnType<typeof useQuestionsDonnee>;
