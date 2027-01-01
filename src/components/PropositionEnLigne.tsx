import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { DrapeauAlgerie } from "@/components/DrapeauAlgerie";
import { AvatarMembre } from "@/components/AvatarMembre";
import { OrnementZellige } from "@/components/ornement/OrnementZellige";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexte/ContexteAuth";
import { useMonOrnement } from "@/hooks/use-ornement";
import { usePropositionsAFeter } from "@/hooks/use-propositions-a-feter";
import { accueilEnAttente, modeBienvenue, prenomBienvenue } from "@/lib/bienvenue";
import { feterPublication } from "@/lib/confettis";
import { urlIllustration } from "@/lib/illustrations";
import { niveauAFeter, noterOrnementVu } from "@/lib/ornements";
import { noterPropositionsFetees, type PropositionFetee } from "@/lib/proposition-fetee";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";

/**
 * « Merci <prénom> ! » : à la première visite après la mise en ligne d'une de ses propositions, fenêtre avec le fennec,
 * les confettis et le lien vers sa donnée (voir src/lib/proposition-fetee.ts). Jamais par-dessus un téléchargement,
 * DjazAI ou une nouvelle proposition, ni pendant la visite où s'affiche l'accueil d'un nouveau compte.
 */
export const PropositionEnLigne = () => {
  const { t, i18n } = useTranslation();
  const { utilisateur, profil, chargement } = useAuth();
  const { pathname, search } = useLocation();
  const naviguer = useNavigate();
  const clientRequetes = useQueryClient();
  const [propositions, setPropositions] = useState<PropositionFetee[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const decide = useRef<string | null>(null);
  const uid = utilisateur?.id;
  const attente = utilisateur ? accueilEnAttente(utilisateur) : false;
  const pageOk = !chargement && modeBienvenue(pathname, search) === "fenetre";

  // L'accueil d'un nouveau compte passe d'abord : le remerciement attend la visite suivante.
  useEffect(() => {
    if (uid && attente) decide.current = uid;
  }, [uid, attente]);

  const { data } = usePropositionsAFeter(uid, pageOk && !attente && decide.current !== uid);

  useEffect(() => {
    if (!uid || !pageOk || decide.current === uid || !data) return;
    decide.current = uid;
    if (data.length === 0) return;
    setPropositions(data);
    setOuvert(true);
    window.setTimeout(() => void feterPublication(), 350);
    void noterPropositionsFetees(data)
      .then(() => clientRequetes.invalidateQueries({ queryKey: ["notifications", uid] }))
      .catch(() => undefined);
  }, [uid, pageOk, data, clientRequetes]);

  // La donnée mise en ligne fait gagner un niveau : il est annoncé ici, et la carte « Nouvel ornement » n'apparaît pas.
  const niveau = niveauAFeter(useMonOrnement(uid, ouvert).data);
  const aNoter = ouvert ? niveau?.niveau : undefined;
  useEffect(() => {
    if (aNoter) void noterOrnementVu(aNoter).catch(() => undefined);
  }, [aNoter]);

  const prenom = prenomBienvenue(profil, utilisateur);
  const plusieurs = propositions.length > 1;

  return (
    <Dialog open={ouvert && Boolean(uid)} onOpenChange={setOuvert}>
      <DialogContent
        onOpenAutoFocus={(evenement) => {
          evenement.preventDefault();
          (evenement.currentTarget as HTMLElement | null)?.focus();
        }}
        className="max-w-[calc(100vw-2rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-visible rounded-[28px] border-border px-6 pb-6 pt-24 text-center outline-none sm:max-w-[460px] sm:rounded-[28px] sm:px-9 [&>button:last-child]:hidden"
      >
        <DrapeauAlgerie className="pointer-events-none absolute -top-6 start-6 h-10 w-[60px] -rotate-12 rounded-md shadow-lg rtl:rotate-12 sm:-top-7 sm:start-8 sm:h-12 sm:w-[72px]" />
        <img
          src="/mascotte/fennec.webp"
          alt=""
          aria-hidden
          className="pointer-events-none absolute -top-20 left-1/2 w-28 -translate-x-1/2 drop-shadow-xl motion-safe:animate-[bienvenue-saut_0.9s_cubic-bezier(.3,1.6,.5,1)_both_0.2s] sm:-top-24 sm:w-32"
        />
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700 rtl:tracking-normal dark:text-emerald-400">
          {t(plusieurs ? "propositionEnLigne.surtitrePluriel" : "propositionEnLigne.surtitre")}
        </p>
        <DialogTitle className="mb-3 text-[clamp(2.25rem,9vw,3.25rem)] font-extrabold leading-[1.05] tracking-tight">
          {t("propositionEnLigne.titre")}
          {prenom && (
            <span className="block text-emerald-700 dark:text-emerald-400" dir="auto">
              {prenom}
            </span>
          )}
        </DialogTitle>
        <DialogDescription className="mx-auto mb-5 max-w-[36ch] text-base leading-relaxed text-muted-foreground">
          {t(plusieurs ? "propositionEnLigne.textePluriel" : "propositionEnLigne.texte")}
        </DialogDescription>
        <ul className="mb-5 grid gap-2">
          {propositions.map(({ donnee }) => (
            <li key={donnee.slug}>
              <Link
                to={routes.donnee(donnee.slug)}
                onClick={() => setOuvert(false)}
                className="group flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-2.5 text-start transition hover:border-emerald-600/50 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src={urlIllustration(donnee, "petite")}
                  alt=""
                  width={100}
                  height={60}
                  className="h-[54px] w-[90px] shrink-0 rounded-xl bg-white object-cover"
                  onError={(evenement) => {
                    evenement.currentTarget.style.display = "none";
                  }}
                />
                <span className="line-clamp-2 min-w-0 flex-1 text-[15px] font-semibold leading-snug" dir="auto">
                  {texteTraduit(donnee.titre, i18n.language)}
                </span>
                {plusieurs && <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />}
              </Link>
            </li>
          ))}
        </ul>
        {niveau && profil && (
          <div className="mb-5 flex items-center justify-center gap-6 text-start motion-safe:animate-in motion-safe:fade-in">
            <span className="relative m-3 inline-flex shrink-0">
              <AvatarMembre profil={profil} className="h-12 w-12 text-sm" />
              <OrnementZellige niveau={niveau.niveau} className="absolute -left-[30%] -top-[30%] h-[160%] w-[160%]" />
            </span>
            <span>
              <span className="block text-sm text-muted-foreground">{t("ornements.nouveau")}</span>
              <span className="block text-xl font-extrabold tracking-tight">{t(`ornements.niveaux.${niveau.code}`)}</span>
            </span>
          </div>
        )}
        {!plusieurs && propositions[0] && (
          <button
            type="button"
            onClick={() => {
              setOuvert(false);
              naviguer(routes.donnee(propositions[0].donnee.slug));
            }}
            className="w-full rounded-2xl bg-emerald-800 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-900/30 transition hover:-translate-y-0.5 hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {t("propositionEnLigne.bouton")}
          </button>
        )}
        <button type="button" onClick={() => setOuvert(false)} className="mx-auto mt-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
          {t("propositionEnLigne.fermer")}
        </button>
      </DialogContent>
    </Dialog>
  );
};
