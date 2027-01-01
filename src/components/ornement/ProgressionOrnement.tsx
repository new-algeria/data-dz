import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ChevronDown, FilePlus2, FolderGit2, RefreshCw, Trophy } from "lucide-react";
import { AvatarMembre } from "@/components/AvatarMembre";
import { BarreCarreaux } from "@/components/ornement/BarreCarreaux";
import { OrnementZellige } from "@/components/ornement/OrnementZellige";
import { useMesFavoris } from "@/hooks/use-communaute";
import { useCarreaux } from "@/hooks/use-ornement";
import { CARREAUX_MAX, NIVEAUX, prochainNiveau, roleEquipe } from "@/lib/ornements";
import type { Profil } from "@/lib/profils";
import { routes } from "@/lib/routes";

const MISSIONS = [
  { cle: "donnee", icone: FilePlus2, vers: routes.proposer },
  { cle: "miseAJour", icone: RefreshCw, vers: routes.proposer },
  { cle: "projet", icone: FolderGit2, vers: routes.proposerReutilisation },
  { cle: "defi", icone: Trophy, vers: routes.defis },
] as const;

/** Avant le premier carreau : deux petites étapes faciles, puis la première contribution. */
const PremiersPas = ({ profil }: { profil: Profil }) => {
  const { t } = useTranslation();
  const favoris = useMesFavoris().data;
  const etapes = [
    { cle: "photo", fait: Boolean(profil.avatar_url), vers: null },
    { cle: "suivre", fait: favoris !== undefined && [...favoris].length > 0, vers: routes.catalogue },
    { cle: "contribuer", fait: false, vers: routes.proposer },
  ] as const;
  return (
    <ol className="mt-4 grid gap-1.5 text-sm">
      {etapes.map(({ cle, fait, vers }, i) => (
        <li key={cle} className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${fait ? "bg-emerald-700 text-white" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"}`}
          >
            {fait ? <Check className="h-3.5 w-3.5" aria-label={t("ornements.fait")} /> : i + 1}
          </span>
          {vers && !fait ? (
            <Link to={vers} className="py-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400">
              {t(`ornements.premiersPas.${cle}`)}
            </Link>
          ) : (
            <span className={fait ? "py-1 text-muted-foreground" : "py-1"}>{t(`ornements.premiersPas.${cle}`)}</span>
          )}
        </li>
      ))}
    </ol>
  );
};

/**
 * « Plus que 2 carreaux pour débloquer Rosace », sur son propre profil : sa photo avec l'ornement suivant, les carreaux
 * posés et, repliées, les façons d'en gagner. Jamais montré aux autres membres.
 */
export const ProgressionOrnement = ({ profil }: { profil: Profil }) => {
  const { t } = useTranslation();
  const carreaux = useCarreaux(profil.pseudo);
  // Sans réponse de la base, rien plutôt qu'un faux zéro.
  if (carreaux === undefined) return null;
  const role = roleEquipe(profil.role);
  const suivant = prochainNiveau(carreaux);
  const nom = suivant ? t(`ornements.niveaux.${suivant.code}`) : "";
  const titre = !suivant
    ? t("ornements.complet")
    : carreaux === 0
      ? t("ornements.premier")
      : suivant.manquants === 1
        ? t("ornements.resteUn", { niveau: nom })
        : t("ornements.reste", { n: suivant.manquants, niveau: nom });

  return (
    <section aria-labelledby="titre-ornement" className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-gray-800/60 sm:p-5">
      <div className="flex items-center gap-4 sm:gap-5">
        {suivant && (
          <span className="relative m-2 inline-flex shrink-0" title={nom}>
            <AvatarMembre profil={profil} className="h-12 w-12 text-sm opacity-60" />
            <OrnementZellige niveau={suivant.niveau} className="absolute -left-[30%] -top-[30%] h-[160%] w-[160%] opacity-70" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 id="titre-ornement" className="text-[15px] font-semibold leading-snug">
            {titre}
          </h2>
          <BarreCarreaux carreaux={carreaux} className="mt-2.5" />
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            {carreaux > CARREAUX_MAX ? t("ornements.total", { n: carreaux }) : t("ornements.compte", { n: carreaux, total: CARREAUX_MAX })}
          </p>
        </div>
      </div>
      {role && <p className="mt-3 text-[13px] text-muted-foreground">{t("ornements.equipe.note", { ornement: t(`ornements.equipe.${role}`) })}</p>}
      {carreaux === 0 && <PremiersPas profil={profil} />}
      <details className="group mt-3 border-t border-gray-100 pt-1 dark:border-white/10">
        <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-medium text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-400 [&::-webkit-details-marker]:hidden">
          {t("ornements.comment")}
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <ul className="grid gap-1">
          {MISSIONS.map(({ cle, icone: Icone, vers }) => (
            <li key={cle}>
              <Link to={vers} className="group/lien -mx-2 flex min-h-[44px] items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-white/5">
                <Icone className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">{t(`ornements.missions.${cle}`)}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <ul className="mt-3 grid grid-cols-4 gap-1 text-center text-xs">
          {NIVEAUX.map((n) => (
            <li key={n.code} className={carreaux >= n.seuil ? undefined : "opacity-60"}>
              <OrnementZellige niveau={n.niveau} simple className="mx-auto h-14 w-14" />
              <span className="mt-1 block font-medium leading-tight">{t(`ornements.niveaux.${n.code}`)}</span>
              <span className="text-muted-foreground">{n.seuil === 1 ? t("ornements.seuilUn") : t("ornements.seuil", { n: n.seuil })}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">{t("ornements.regle")}</p>
      </details>
    </section>
  );
};

/** Version courte pour le menu du compte : barre et prochain ornement, lien vers le profil. */
export const ProgressionCompacte = ({ pseudo }: { pseudo: string }) => {
  const { t } = useTranslation();
  const carreaux = useCarreaux(pseudo);
  if (carreaux === undefined) return null;
  const suivant = prochainNiveau(carreaux);
  return (
    <Link to={routes.profil} className="mb-3 block rounded-lg text-xs text-muted-foreground hover:text-foreground">
      <BarreCarreaux carreaux={carreaux} />
      <span className="mt-1.5 flex justify-between gap-3">
        <span className="shrink-0">{suivant ? t("ornements.compte", { n: carreaux, total: CARREAUX_MAX }) : t("ornements.total", { n: carreaux })}</span>
        <span className="truncate">{suivant ? t("ornements.prochain", { niveau: t(`ornements.niveaux.${suivant.code}`) }) : t("ornements.niveaux.grandeMosaique")}</span>
      </span>
    </Link>
  );
};
