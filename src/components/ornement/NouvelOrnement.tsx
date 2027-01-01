import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { AvatarMembre } from "@/components/AvatarMembre";
import { OrnementZellige } from "@/components/ornement/OrnementZellige";
import { useAuth } from "@/contexte/ContexteAuth";
import { useMonOrnement } from "@/hooks/use-ornement";
import { usePropositionsAFeter } from "@/hooks/use-propositions-a-feter";
import { accueilEnAttente, modeBienvenue } from "@/lib/bienvenue";
import { niveauAFeter, noterOrnementVu, type NIVEAUX } from "@/lib/ornements";
import { routes } from "@/lib/routes";

const DUREE_MS = 10_000;

/**
 * « Nouvel ornement : Rosace », petite carte sous la photo de l'en-tête, une seule fois par niveau (noté dans la base).
 * Une donnée vient d'être mise en ligne : c'est la fenêtre « Merci » qui l'annonce (`PropositionEnLigne`), jamais les
 * deux. Se ferme seule, sauf pendant qu'on la survole ou qu'on y est au clavier.
 */
export const NouvelOrnement = () => {
  const { t } = useTranslation();
  const { utilisateur, profil, chargement } = useAuth();
  const { pathname, search } = useLocation();
  const [niveau, setNiveau] = useState<(typeof NIVEAUX)[number] | null>(null);
  const [retenue, setRetenue] = useState(false);
  const decide = useRef<string | null>(null);
  const uid = utilisateur?.id;
  const actif = !chargement && Boolean(utilisateur && !accueilEnAttente(utilisateur)) && modeBienvenue(pathname, search) === "fenetre";

  const propositions = usePropositionsAFeter(uid, actif).data;
  const mien = useMonOrnement(uid, actif && propositions?.length === 0).data;

  useEffect(() => {
    if (!uid || !actif || !mien || propositions?.length !== 0 || decide.current === uid) return;
    const nouveau = niveauAFeter(mien);
    if (!nouveau) return;
    const attente = window.setTimeout(() => {
      decide.current = uid;
      // Une autre fenêtre est ouverte : la carte attend la visite suivante.
      if (document.querySelector('[role="dialog"]')) return;
      setNiveau(nouveau);
      void noterOrnementVu(nouveau.niveau).catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(attente);
  }, [uid, actif, mien, propositions]);

  useEffect(() => {
    if (!niveau || retenue) return;
    const fin = window.setTimeout(() => setNiveau(null), DUREE_MS);
    return () => window.clearTimeout(fin);
  }, [niveau, retenue]);

  if (!niveau || !profil || !uid) return null;
  return (
    <div
      role="status"
      onMouseEnter={() => setRetenue(true)}
      onMouseLeave={() => setRetenue(false)}
      onFocus={() => setRetenue(true)}
      onBlur={() => setRetenue(false)}
      className="fixed inset-x-4 top-[72px] z-40 flex items-center rounded-3xl border border-border bg-popover py-3 pe-2 ps-3 text-popover-foreground shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 sm:start-auto sm:w-[23rem]"
    >
      <Link to={routes.profil} onClick={() => setNiveau(null)} className="flex min-w-0 flex-1 items-center gap-6 rounded-2xl p-2 ps-4">
        <span className="relative inline-flex shrink-0">
          <AvatarMembre profil={profil} className="h-12 w-12 text-sm" />
          <OrnementZellige niveau={niveau.niveau} className="absolute -left-[30%] -top-[30%] h-[160%] w-[160%]" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-emerald-700 dark:text-emerald-400">{t("ornements.nouveau")}</span>
          <span className="block text-lg font-extrabold leading-tight tracking-tight">{t(`ornements.niveaux.${niveau.code}`)}</span>
          <span className="block text-[13px] text-muted-foreground">{t("ornements.merci")}</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => setNiveau(null)}
        aria-label={t("ornements.fermer")}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center self-start rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
};
