import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Check, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { Fenetre } from "@/components/profil/Fenetre";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useEcoleMembre } from "@/hooks/use-ecole-membre";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import {
  aUneEcole,
  ECOLE_AUTRE,
  enregistrerEcole,
  filtrerEcoles,
  LONGUEUR_AUTRE,
  QUESTIONS_DJAZAI,
  QUESTIONS_DJAZAI_ECOLE,
  saisieDepuis,
  valeursEcole,
  type SaisieEcole,
} from "@/lib/ecole-membre";
import { regrouperParFamille } from "@/lib/etablissements";
import { cn } from "@/lib/utils";

const LIGNE =
  "flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 text-start text-sm transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-emerald-500";

/** Fenêtre « Ton école » de /profile : donner, changer, masquer ou retirer son école à tout moment (loi 18-07). */
export const FenetreEcole = ({ idMembre, ouverte, onFermer }: { idMembre: string; ouverte: boolean; onFermer: () => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const clientRequetes = useQueryClient();
  const ecole = useEcoleMembre(idMembre);
  const etablissements = useEtablissements();
  const [saisie, setSaisie] = useState<SaisieEcole>(saisieDepuis(null));
  const [terme, setTerme] = useState("");
  const [envoi, setEnvoi] = useState<"enregistrer" | "retirer" | null>(null);

  // À chaque ouverture, on repart de l'école enregistrée.
  useEffect(() => {
    if (!ouverte) return;
    setSaisie(saisieDepuis(ecole.data));
    setTerme("");
  }, [ouverte, ecole.data]);

  const liste = useMemo(
    () => filtrerEcoles(regrouperParFamille(etablissements.data ?? [], langue).flatMap((g) => g.etablissements), terme),
    [etablissements.data, langue, terme]
  );
  const valeurs = valeursEcole(saisie);
  const changee = JSON.stringify(saisie) !== JSON.stringify(saisieDepuis(ecole.data));
  const autre = saisie.choix === ECOLE_AUTRE;

  const envoyer = async (action: "enregistrer" | "retirer") => {
    setEnvoi(action);
    try {
      if (action === "retirer") await enregistrerEcole(null, null, true);
      else if (valeurs) await enregistrerEcole(valeurs.etablissementId, valeurs.autre, saisie.publique);
      await clientRequetes.invalidateQueries({ queryKey: ["ecole-membre", idMembre] });
      toast.success(t(action === "retirer" ? "ecoleMembre.retiree" : "ecoleMembre.enregistree"));
      onFermer();
    } catch {
      toast.error(t("ecoleMembre.erreur"));
    } finally {
      setEnvoi(null);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={onFermer} titre={<>🎓 {t("ecoleMembre.titre")}</>} texte={t("ecoleMembre.explication", { base: QUESTIONS_DJAZAI, bonus: QUESTIONS_DJAZAI_ECOLE })}>
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={terme}
            onChange={(e) => setTerme(e.target.value)}
            placeholder={t("ecoleMembre.chercher")}
            aria-label={t("ecoleMembre.chercher")}
            className="h-11 !ps-9 text-base"
            dir="auto"
          />
        </div>
        <div role="radiogroup" aria-label={t("ecoleMembre.champ")} className="-mx-1 max-h-[34dvh] overflow-y-auto overscroll-contain px-1">
          {liste.map((e) => {
            const choisie = saisie.choix === e.id;
            return (
              <label key={e.id} className={cn(LIGNE, choisie && "bg-emerald-50 hover:bg-emerald-50 dark:bg-emerald-500/10")}>
                <input type="radio" name="ecole" className="sr-only" checked={choisie} onChange={() => setSaisie({ ...saisie, choix: e.id })} />
                <LogoEtablissement etablissement={e} taille="sm" className="h-9 w-9" />
                <span className="min-w-0 flex-1" dir="auto">
                  <span className="block truncate font-semibold">{e.sigle || e.nom}</span>
                  {e.sigle && <span className="block truncate text-xs text-muted-foreground">{e.nom}</span>}
                </span>
                {choisie && <Check className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />}
              </label>
            );
          })}
          <label className={cn(LIGNE, autre && "bg-emerald-50 hover:bg-emerald-50 dark:bg-emerald-500/10")}>
            <input
              type="radio"
              name="ecole"
              className="sr-only"
              checked={autre}
              // Une recherche sans résultat devient le nom proposé : pas besoin de le retaper.
              onChange={() => setSaisie({ ...saisie, choix: ECOLE_AUTRE, autre: saisie.autre || (liste.length === 0 ? terme.trim() : "") })}
            />
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-dashed text-muted-foreground" aria-hidden>
              <Plus className="h-4 w-4" />
            </span>
            <span className="flex-1 font-medium">{t("ecoleMembre.autre")}</span>
            {autre && <Check className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />}
          </label>
        </div>
        {autre && (
          <Input
            value={saisie.autre}
            onChange={(e) => setSaisie({ ...saisie, autre: e.target.value })}
            maxLength={LONGUEUR_AUTRE.max}
            placeholder={t("ecoleMembre.exempleAutre")}
            aria-label={t("ecoleMembre.champAutre")}
            className="h-11 text-base"
            dir="auto"
          />
        )}
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-4 border-t pt-4 text-sm font-medium">
        {t("ecoleMembre.publique")}
        <Switch checked={saisie.publique} onCheckedChange={(publique) => setSaisie({ ...saisie, publique })} />
      </label>
      <div className="space-y-1">
        <Button onClick={() => void envoyer("enregistrer")} disabled={!valeurs || !changee || envoi !== null} className="h-11 w-full gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
          {envoi === "enregistrer" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {t("ecoleMembre.enregistrer")}
        </Button>
        {aUneEcole(ecole.data) && (
          <Button variant="ghost" onClick={() => void envoyer("retirer")} disabled={envoi !== null} className="h-11 w-full gap-2 text-red-600 hover:text-red-700 dark:text-red-400">
            {envoi === "retirer" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
            {t("ecoleMembre.retirer")}
          </Button>
        )}
      </div>
    </Fenetre>
  );
};
