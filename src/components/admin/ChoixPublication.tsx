import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { champAlger, dateValide, type ValeurPublication } from "@/lib/publication";

interface Propos {
  valeur: ValeurPublication;
  onChange: (valeur: ValeurPublication) => void;
  desactive?: boolean;
}

/** Date et heure de publication, à l'heure d'Alger. */
export const DatePublication = ({ valeur, onChange, desactive }: Propos) => {
  const { t } = useTranslation();
  const id = useId();
  const valide = dateValide(valeur);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t("adminDonnees.publication.date")}</Label>
      <Input
        id={id}
        type="datetime-local"
        dir="ltr"
        min={champAlger(Date.now())}
        value={valeur.date}
        disabled={desactive}
        aria-invalid={!valide}
        onChange={(e) => onChange({ ...valeur, date: e.target.value.slice(0, 16) })}
        className="w-full max-w-72 dark:[color-scheme:dark]"
      />
      {!valide && <p className="text-xs text-red-600 dark:text-red-400">{t("adminDonnees.publication.datePassee")}</p>}
    </div>
  );
};

/** « Présenter comme une nouveauté », cochée par défaut. */
export const CocheNouveau = ({ valeur, onChange, desactive }: Propos) => {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="flex items-start gap-2.5">
      <Checkbox id={id} checked={valeur.nouveau} disabled={desactive} onCheckedChange={(coche) => onChange({ ...valeur, nouveau: coche === true })} className="mt-0.5" />
      <Label htmlFor={id} className="grid cursor-pointer gap-1 leading-snug">
        {t("adminDonnees.publication.nouveau")}
        <span className="text-xs font-normal opacity-75">{t("adminDonnees.publication.nouveauAide")}</span>
      </Label>
    </div>
  );
};

/** Publier maintenant ou plus tard, avec ou sans le badge « Nouveau ». */
export const ChoixPublication = (propos: Propos) => {
  const { valeur, onChange, desactive } = propos;
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="grid gap-4 text-start">
      <RadioGroup
        value={valeur.programmer ? "plus-tard" : "maintenant"}
        onValueChange={(choix) => onChange({ ...valeur, programmer: choix === "plus-tard" })}
        disabled={desactive}
        aria-label={t("adminDonnees.publication.quand")}
        className="flex flex-wrap gap-x-6 gap-y-3"
      >
        {(["maintenant", "plus-tard"] as const).map((choix) => (
          <div key={choix} className="flex items-center gap-2">
            <RadioGroupItem value={choix} id={`${id}-${choix}`} />
            <Label htmlFor={`${id}-${choix}`} className="cursor-pointer">
              {t(`adminDonnees.publication.${choix === "maintenant" ? "maintenant" : "plusTard"}`)}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {valeur.programmer && <DatePublication {...propos} />}
      <CocheNouveau {...propos} />
    </div>
  );
};
