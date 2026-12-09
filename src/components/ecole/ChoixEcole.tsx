import { useTranslation } from "react-i18next";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLangue } from "@/hooks/use-langue";
import { ECOLE_AUTRE, LONGUEUR_AUTRE, type SaisieEcole } from "@/lib/ecole-membre";
import { regrouperParFamille } from "@/lib/etablissements";
import type { Etablissement } from "@/lib/reutilisations";

/** Choix de l'école (liste par famille avec logos, ou « Autre établissement ») et visibilité sur le profil public. */
export const ChoixEcole = ({
  id,
  saisie,
  onChange,
  etablissements,
}: {
  id: string;
  saisie: SaisieEcole;
  onChange: (saisie: SaisieEcole) => void;
  etablissements: Etablissement[];
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  return (
    <div className="space-y-3 text-start">
      <Select value={saisie.choix || undefined} onValueChange={(choix) => onChange({ ...saisie, choix })}>
        <SelectTrigger id={id} aria-label={t("ecoleMembre.champ")} className="w-full min-w-0 bg-white dark:bg-gray-900 [&>span]:min-w-0 [&>span]:truncate">
          <SelectValue placeholder={t("ecoleMembre.choisir")} />
        </SelectTrigger>
        <SelectContent>
          {regrouperParFamille(etablissements, langue).map((groupe) => (
            <SelectGroup key={groupe.famille ?? "aucune"}>
              {groupe.famille && (
                <SelectLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(`etablissements.familles.${groupe.famille}`)}</SelectLabel>
              )}
              {groupe.etablissements.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  <span className="flex min-w-0 items-center gap-2">
                    <LogoEtablissement etablissement={e} taille="xs" />
                    <span className="truncate" dir="auto">
                      {e.sigle ? `${e.sigle} · ${e.nom}` : e.nom}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
          <SelectItem value={ECOLE_AUTRE}>{t("ecoleMembre.autre")}</SelectItem>
        </SelectContent>
      </Select>
      {saisie.choix === ECOLE_AUTRE && (
        <Input
          value={saisie.autre}
          onChange={(e) => onChange({ ...saisie, autre: e.target.value })}
          maxLength={LONGUEUR_AUTRE.max}
          placeholder={t("ecoleMembre.exempleAutre")}
          aria-label={t("ecoleMembre.champAutre")}
          className="bg-white dark:bg-gray-900"
          dir="auto"
        />
      )}
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox checked={saisie.publique} onCheckedChange={(v) => onChange({ ...saisie, publique: v === true })} className="mt-0.5" />
        <span>{t("ecoleMembre.publique")}</span>
      </label>
    </div>
  );
};
