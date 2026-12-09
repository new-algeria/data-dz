import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";
import { ChoixEcole } from "@/components/ecole/ChoixEcole";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexte/ContexteAuth";
import { useEcoleMembre } from "@/hooks/use-ecole-membre";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { LOGO_DJAZAI } from "@/lib/sections";
import { cleBienvenue, estNouveauCompte } from "@/lib/bienvenue";
import {
  ecoleADemander,
  enregistrerEcole,
  noterEcoleVue,
  pageAccueillePourEcole,
  PARAMETRE_DECLARER_ECOLE,
  rechercheSansDeclarer, QUESTIONS_DJAZAI, QUESTIONS_DJAZAI_ECOLE, saisieDepuis, valeursEcole, type SaisieEcole } from "@/lib/ecole-membre";

/** L'accueil d'un nouveau compte n'est pas encore passé dans ce navigateur : il a la priorité. */
function accueilEnAttente(utilisateur: { id: string; created_at: string }): boolean {
  if (!estNouveauCompte(utilisateur)) return false;
  try {
    return window.localStorage.getItem(cleBienvenue(utilisateur.id)) === null;
  } catch {
    return false;
  }
}

/**
 * « Tu fais des études ? » : une seule fois, au premier retour d'un autre jour que l'inscription, si l'école n'est pas
 * reconnue par l'email (la base décide : rpc mon_ecole_a_demander). La fenêtre est notée dès qu'elle s'ouvre : fermée,
 * refusée ou remplie, elle ne revient jamais d'elle-même. En échange : badge sur le profil et 10 questions DjazAI par jour.
 * `?declare-school=1` (rappel de la cloche, migration 20261229000068) la rouvre à la demande, préremplie.
 */
export const InvitationEcole = () => {
  const { t } = useTranslation();
  const { utilisateur, chargement } = useAuth();
  const { pathname, search } = useLocation();
  const clientRequetes = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState<SaisieEcole>(saisieDepuis(null));
  const [envoi, setEnvoi] = useState(false);
  // Décision prise une fois par visite : rien ne s'ouvre juste après la fenêtre d'accueil.
  const decide = useRef<string | null>(null);
  const uid = utilisateur?.id;
  const attente = utilisateur ? accueilEnAttente(utilisateur) : false;
  const pageOk = Boolean(utilisateur) && !chargement && decide.current !== uid && pageAccueillePourEcole(pathname, search, attente);
  // Accueil d'un nouveau compte en cours dans ce navigateur : on attend la visite suivante.
  useEffect(() => {
    if (uid && attente) decide.current = uid;
  }, [uid, attente]);

  const demande = useQuery({ queryKey: ["ecole-a-demander", uid], queryFn: ecoleADemander, enabled: pageOk, staleTime: Infinity, retry: false });
  const etablissements = useEtablissements();

  // Rouverte à la demande (lien du rappel de la cloche) : le paramètre est retiré de l'adresse.
  const naviguer = useNavigate();
  const [aLaDemande, setALaDemande] = useState(false);
  const demandeExplicite = new URLSearchParams(search).has(PARAMETRE_DECLARER_ECOLE);
  useEffect(() => {
    if (!uid || chargement || !demandeExplicite) return;
    decide.current = uid;
    naviguer({ pathname, search: rechercheSansDeclarer(search) }, { replace: true });
    setALaDemande(true);
    setOuvert(true);
  }, [uid, chargement, demandeExplicite, pathname, search, naviguer]);
  const ecoleActuelle = useEcoleMembre(aLaDemande ? uid : undefined);
  useEffect(() => {
    if (aLaDemande && ecoleActuelle.data) setSaisie(saisieDepuis(ecoleActuelle.data));
  }, [aLaDemande, ecoleActuelle.data]);

  useEffect(() => {
    if (!uid || !pageOk || demande.data === undefined) return;
    decide.current = uid;
    if (!demande.data) return;
    setOuvert(true);
    clientRequetes.setQueryData(["ecole-a-demander", uid], false);
    void noterEcoleVue().catch(() => undefined);
  }, [uid, pageOk, demande.data, clientRequetes]);

  const valeurs = valeursEcole(saisie);
  const valider = async () => {
    if (!valeurs) return;
    setEnvoi(true);
    try {
      await enregistrerEcole(valeurs.etablissementId, valeurs.autre, saisie.publique);
      await clientRequetes.invalidateQueries({ queryKey: ["ecole-membre", uid] });
      toast.success(t("ecoleMembre.merci"));
      setOuvert(false);
    } catch {
      toast.error(t("ecoleMembre.erreur"));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogContent className="max-w-[calc(100vw-2rem)] grid-cols-[minmax(0,1fr)] rounded-3xl p-6 sm:max-w-[460px] sm:rounded-3xl sm:p-8">
        <img
          src="/mascotte/fennec-diplome.webp"
          alt=""
          aria-hidden
          width={144}
          height={160}
          className="mx-auto -mt-2 h-32 w-auto select-none drop-shadow-sm"
        />
        <DialogTitle className="text-center text-xl font-bold">{t("ecoleMembre.invitation.titre")}</DialogTitle>
        <DialogDescription className="text-center">{t(aLaDemande ? "ecoleMembre.invitation.texteRappel" : "ecoleMembre.invitation.texte")}</DialogDescription>
        <ul className="my-2 grid gap-2 text-sm">
          <li className="flex items-center gap-2.5 rounded-xl bg-muted/60 px-3 py-2">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
            {t("ecoleMembre.avantages.badge")}
          </li>
          <li className="flex items-center gap-2.5 rounded-xl bg-muted/60 px-3 py-2">
            <img src={LOGO_DJAZAI} alt="" aria-hidden className="h-4 w-4 shrink-0 object-contain" />
            {t("ecoleMembre.avantages.djazai", { base: QUESTIONS_DJAZAI, bonus: QUESTIONS_DJAZAI_ECOLE })}
          </li>
        </ul>
        <ChoixEcole id="invitation-ecole" saisie={saisie} onChange={setSaisie} etablissements={etablissements.data ?? []} />
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setOuvert(false)}>
            {t("ecoleMembre.invitation.nonMerci")}
          </Button>
          <Button onClick={() => void valider()} disabled={!valeurs || envoi} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
            {envoi && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {t("ecoleMembre.invitation.ajouter")}
          </Button>
        </div>
        <p className="text-center text-xs text-muted-foreground">{t("ecoleMembre.invitation.note")}</p>
      </DialogContent>
    </Dialog>
  );
};
