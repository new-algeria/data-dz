import { useTranslation } from "react-i18next";
import { GraduationCap, Lock } from "lucide-react";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { useAuth } from "@/contexte/ContexteAuth";
import { useEcoleMembre } from "@/hooks/use-ecole-membre";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { aUneEcole } from "@/lib/ecole-membre";

/** École déclarée sous le pseudo (page publique et « Mon profil ») ; privée : visible du membre seul, avec un cadenas. */
export const BadgeEcole = ({ idMembre }: { idMembre: string }) => {
  const { t } = useTranslation();
  const { utilisateur } = useAuth();
  const ecole = useEcoleMembre(idMembre);
  const etablissements = useEtablissements();
  if (!aUneEcole(ecole.data)) return null;
  const soi = utilisateur?.id === idMembre;
  if (!ecole.data.publique && !soi) return null;
  const etablissement = ecole.data.etablissement_id ? etablissements.data?.find((e) => e.id === ecole.data!.etablissement_id) : undefined;
  if (ecole.data.etablissement_id && !etablissement) return null;
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 dark:border-white/10 dark:bg-gray-800 dark:text-gray-200"
      title={ecole.data.publique ? etablissement?.nom ?? undefined : t("ecoleMembre.privee")}
    >
      {etablissement ? <LogoEtablissement etablissement={etablissement} taille="xs" /> : <GraduationCap className="h-3.5 w-3.5 text-emerald-600" aria-hidden />}
      <span className="truncate" dir="auto">
        {etablissement ? etablissement.sigle || etablissement.nom : ecole.data.etablissement_autre}
      </span>
      {!ecole.data.publique && <Lock className="h-3 w-3 text-muted-foreground" aria-label={t("ecoleMembre.privee")} />}
    </span>
  );
};
