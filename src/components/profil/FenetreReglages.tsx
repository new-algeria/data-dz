import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight, KeyRound, LogOut, Mail } from "lucide-react";
import { SuppressionCompte } from "@/components/compte/SuppressionCompte";
import { VisibiliteAccueil } from "@/components/compte/VisibiliteAccueil";
import { Fenetre } from "@/components/profil/Fenetre";
import { useAuth } from "@/contexte/ContexteAuth";
import { deconnecter } from "@/lib/auth";
import type { Profil } from "@/lib/profils";
import { routes } from "@/lib/routes";
import { CLASSES_REGLAGE } from "@/components/profil/classes";

/** Roue de « Mon profil » : email, mot de passe, visibilité sur l'accueil, déconnexion, suppression du compte. */
export const FenetreReglages = ({ profil, ouverte, onFermer }: { profil: Profil; ouverte: boolean; onFermer: () => void }) => {
  const { t } = useTranslation();
  const naviguer = useNavigate();
  const { utilisateur } = useAuth();
  const quitter = async () => {
    try {
      await deconnecter();
    } finally {
      naviguer(routes.accueil);
    }
  };
  return (
    <Fenetre ouverte={ouverte} onFermer={onFermer} titre={t("profil.reglages")}>
      <div className="divide-y">
        <div className={CLASSES_REGLAGE}>
          <Mail className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block">{t("auth.email")}</span>
            <span className="block break-all text-start text-xs font-normal text-muted-foreground">
              <bdi dir="ltr">{utilisateur?.email}</bdi>
            </span>
          </span>
        </div>
        <Link to={routes.nouveauMotDePasse} className={CLASSES_REGLAGE}>
          <KeyRound className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
          <span className="flex-1">{t("profil.changerMotDePasse")}</span>
          <ChevronRight className="h-4 w-4 text-muted-foreground rtl:rotate-180" aria-hidden />
        </Link>
        <VisibiliteAccueil idMembre={profil.id} />
        <button type="button" onClick={() => void quitter()} className={CLASSES_REGLAGE}>
          <LogOut className="h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
          <span className="flex-1">{t("auth.deconnexion")}</span>
        </button>
        <SuppressionCompte idUtilisateur={profil.id} pseudo={profil.pseudo} />
      </div>
    </Fenetre>
  );
};
