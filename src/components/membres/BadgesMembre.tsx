import { useTranslation } from "react-i18next";
import { Pin, PinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBadgeEpingle, useBadges, useEpinglerBadge } from "@/hooks/use-badges";
import { badgesAffiches, imageBadge } from "@/lib/badges";
import type { Profil } from "@/lib/profils";
import { cn } from "@/lib/utils";

type Membre = Pick<Profil, "id" | "pseudo" | "cree_le">;

/**
 * Badges de contribution en une ligne de médailles ; un clic explique chacune (logique dans `src/lib/badges.ts`). Page
 * publique : seulement les badges obtenus, rien s'il n'y en a aucun. Son propre profil (`soi`) : aussi les prochains à
 * gagner, en gris, et de quoi épingler un badge obtenu sur sa photo. Jamais de classement entre membres.
 */
export const BadgesMembre = ({ membre, soi = false, className }: { membre: Membre; soi?: boolean; className?: string }) => {
  const { t } = useTranslation();
  const tous = useBadges(membre);
  const epingle = useBadgeEpingle(membre.id);
  const epingler = useEpinglerBadge(membre.id);
  if (!tous) return null;
  const badges = badgesAffiches(tous, soi);
  if (!badges.some((b) => b.obtenu) && !soi) return null;

  return (
    <section aria-labelledby="titre-badges" className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titre-badges" className="text-[15px] font-semibold">
          {t("membre.badges.titre")}
        </h2>
        {soi && <p className="text-sm text-muted-foreground">{t("membre.badges.compte", { obtenus: badges.filter((b) => b.obtenu).length, total: badges.length })}</p>}
      </div>
      {/* Toujours une seule ligne : les médailles rétrécissent sur un petit écran. */}
      <ul className="mt-2.5 flex gap-1.5 sm:gap-3">
        {badges.map(({ code, obtenu }) => {
          const nom = t(`membre.badges.liste.${code}.nom`);
          const pose = epingle === code;
          return (
            <li key={code} className="min-w-0 max-w-[56px] flex-1">
              <Popover>
                <PopoverTrigger
                  title={nom}
                  aria-label={`${nom} (${t(obtenu ? "membre.badges.obtenu" : "membre.badges.aGagner")})`}
                  className="block aspect-square w-full rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 motion-reduce:transform-none dark:focus-visible:ring-offset-gray-900"
                >
                  <img src={imageBadge(code)} alt="" width={56} height={56} className={cn("h-full w-full", !obtenu && "opacity-35 grayscale")} />
                </PopoverTrigger>
                <PopoverContent className="w-72 rounded-2xl p-4 text-sm" collisionPadding={12}>
                  <div className="flex items-center gap-3.5">
                    <img src={imageBadge(code)} alt="" width={56} height={56} className={cn("h-14 w-14 shrink-0", !obtenu && "opacity-35 grayscale")} />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">{t(obtenu ? "membre.badges.obtenu" : "membre.badges.aGagner")}</p>
                      <p className="text-base font-bold leading-tight">{nom}</p>
                      <p className="mt-0.5 text-muted-foreground">{t(`membre.badges.liste.${code}.${obtenu ? "texte" : "objectif"}`)}</p>
                    </div>
                  </div>
                  {/* Épinglage inconnu (migration absente) : pas de bouton. */}
                  {soi && obtenu && epingle !== undefined && (
                    <Button
                      type="button"
                      variant={pose ? "outline" : "default"}
                      disabled={epingler.isPending}
                      onClick={() => epingler.mutate(pose ? null : code)}
                      className={cn("mt-3.5 h-11 w-full gap-2 rounded-xl", !pose && "bg-emerald-700 text-white hover:bg-emerald-800")}
                    >
                      {pose ? <PinOff className="h-4 w-4" aria-hidden /> : <Pin className="h-4 w-4" aria-hidden />}
                      {t(pose ? "membre.badges.retirer" : "membre.badges.epingler")}
                    </Button>
                  )}
                </PopoverContent>
              </Popover>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/** Badge épinglé, en bas de la photo (côté opposé à l'appareil photo) ; rien s'il n'est pas vraiment obtenu. */
export const BadgeEpingle = ({ membre }: { membre: Membre }) => {
  const { t } = useTranslation();
  const code = useBadgeEpingle(membre.id);
  const badges = useBadges(membre);
  if (!code || !badges?.some((b) => b.code === code && b.obtenu)) return null;
  const nom = t(`membre.badges.liste.${code}.nom`);
  return (
    <img
      src={imageBadge(code)}
      alt={nom}
      title={`${nom} : ${t(`membre.badges.liste.${code}.texte`)}`}
      width={40}
      height={40}
      className="absolute -bottom-1 -start-1 h-8 w-8 rounded-full bg-white p-[2px] shadow-md motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-50 sm:h-10 sm:w-10"
    />
  );
};
