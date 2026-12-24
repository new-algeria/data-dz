import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexte/ContexteAuth";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import { cleErreur } from "@/lib/erreurs";
import {
  FORMAT_PSEUDO,
  FORMAT_SITE_WEB,
  LONGUEUR_MAX_BIO,
  LONGUEUR_MAX_NOM,
  mettreAJourProfil,
  normaliserPseudo,
  normaliserSiteWeb,
  verifierPseudo,
  type EtatPseudo,
  type Profil as ProfilMembre,
} from "@/lib/profils";
import { cn } from "@/lib/utils";

const erreurParEtatPseudo: Record<Exclude<EtatPseudo, "valide">, string> = {
  format: "erreurs.pseudoInvalide",
  reserve: "erreurs.pseudoReserve",
  pris: "erreurs.pseudoPris",
};

const Compteur = ({ valeur, max }: { valeur: number; max: number }) => (
  <span className={cn("text-xs tabular-nums", valeur > max ? "text-red-600" : "text-muted-foreground")}>
    {valeur} / {max}
  </span>
);

/** Indicateur en direct sous le champ pseudo. */
const EtatDuPseudo = ({ etat }: { etat: EtatPseudo | "verification" | null }) => {
  const { t } = useTranslation();
  if (!etat) return <p className="text-xs text-muted-foreground">{t("profil.pseudoAide")}</p>;
  if (etat === "verification") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
        {t("profil.pseudoVerification")}
      </p>
    );
  }
  const valide = etat === "valide";
  return (
    <p className={cn("flex items-center gap-1.5 text-xs", valide ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400")} role="status">
      {valide ? <Check className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
      {valide ? t("profil.pseudoDisponible") : t(erreurParEtatPseudo[etat])}
    </p>
  );
};

/** Pseudo, nom affiché, bio et site web, dans la fenêtre « Modifier le profil ». `onEnregistre` la referme. */
export const FormulaireProfil = ({ profil, onEnregistre }: { profil: ProfilMembre; onEnregistre: () => void }) => {
  const { t } = useTranslation();
  const { rechargerProfil } = useAuth();
  const clientRequetes = useQueryClient();

  const [pseudo, setPseudo] = useState(profil.pseudo);
  const [nomAffiche, setNomAffiche] = useState(profil.nom_affiche ?? "");
  const [bio, setBio] = useState(profil.bio ?? "");
  const [siteWeb, setSiteWeb] = useState(profil.site_web ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Vérification du pseudo pendant la saisie (format, nom réservé, disponibilité).
  const pseudoNormalise = normaliserPseudo(pseudo);
  const pseudoDiffere = useValeurDifferee(pseudoNormalise, 400);
  const pseudoChange = pseudoNormalise !== profil.pseudo;
  const formatPseudoOk = FORMAT_PSEUDO.test(pseudoNormalise);
  const requetePseudo = useQuery({
    queryKey: ["pseudo-disponible", pseudoDiffere, profil.id],
    queryFn: () => verifierPseudo(pseudoDiffere, profil.id),
    enabled: pseudoChange && formatPseudoOk && pseudoDiffere === pseudoNormalise,
    staleTime: 30 * 1000,
  });
  const etatPseudo: EtatPseudo | "verification" | null = !pseudoChange
    ? null
    : !formatPseudoOk
      ? "format"
      : pseudoDiffere !== pseudoNormalise || requetePseudo.isPending
        ? "verification"
        : (requetePseudo.data ?? null);

  const siteNormalise = normaliserSiteWeb(siteWeb);
  const siteInvalide = siteNormalise !== null && !FORMAT_SITE_WEB.test(siteNormalise);

  const champs = {
    pseudo: pseudoNormalise,
    nom_affiche: nomAffiche.trim() || null,
    bio: bio.trim() || null,
    site_web: siteNormalise,
  };
  const modifie =
    champs.pseudo !== profil.pseudo ||
    champs.nom_affiche !== profil.nom_affiche ||
    champs.bio !== profil.bio ||
    champs.site_web !== profil.site_web;
  const invalide =
    !formatPseudoOk ||
    (pseudoChange && etatPseudo !== "valide" && etatPseudo !== "verification") ||
    nomAffiche.trim().length > LONGUEUR_MAX_NOM ||
    bio.length > LONGUEUR_MAX_BIO ||
    siteInvalide;

  const enregistrer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    setErreur(null);
    if (siteInvalide) return setErreur("erreurs.siteWebInvalide");

    setEnvoi(true);
    try {
      // Nouvelle vérification juste avant l'envoi : le pseudo a pu être pris entre-temps.
      if (pseudoChange) {
        const etat = await verifierPseudo(champs.pseudo, profil.id);
        if (etat !== "valide") {
          setErreur(erreurParEtatPseudo[etat]);
          return;
        }
      }
      await mettreAJourProfil(profil.id, champs);
      await rechargerProfil();
      clientRequetes.invalidateQueries({ queryKey: ["membre"] });
      toast.success(t("profil.enregistre"));
      onEnregistre();
    } catch (e) {
      setErreur(cleErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={enregistrer} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="pseudo">{t("profil.pseudo")}</Label>
        <div className="relative" dir="ltr">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">@</span>
          <Input
            id="pseudo"
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value.toLowerCase().replace(/\s/g, ""))}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={30}
            className="pl-7"
            aria-invalid={etatPseudo !== null && etatPseudo !== "valide" && etatPseudo !== "verification"}
          />
        </div>
        <EtatDuPseudo etat={etatPseudo} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="nom-affiche">{t("profil.nomAffiche")}</Label>
          <Compteur valeur={nomAffiche.trim().length} max={LONGUEUR_MAX_NOM} />
        </div>
        <Input id="nom-affiche" value={nomAffiche} onChange={(e) => setNomAffiche(e.target.value)} maxLength={LONGUEUR_MAX_NOM} autoComplete="name" dir="auto" />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="bio">{t("profil.bio")}</Label>
          <Compteur valeur={bio.length} max={LONGUEUR_MAX_BIO} />
        </div>
        <Textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={LONGUEUR_MAX_BIO}
          rows={4}
          placeholder={t("profil.bioExemple")}
          dir="auto"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="site-web">{t("profil.siteWeb")}</Label>
        <Input
          id="site-web"
          value={siteWeb}
          onChange={(e) => setSiteWeb(e.target.value)}
          inputMode="url"
          autoComplete="url"
          placeholder="https://"
          dir="ltr"
          aria-invalid={siteInvalide}
        />
        {siteInvalide && <p className="text-xs text-red-600 dark:text-red-400">{t("erreurs.siteWebInvalide")}</p>}
      </div>

      {erreur && <MessageAuth type="erreur">{t(erreur)}</MessageAuth>}

      <Button type="submit" className="h-11 w-full bg-emerald-700 text-white hover:bg-emerald-800" disabled={envoi || !modifie || invalide}>
        {envoi && <Loader2 className="h-4 w-4 animate-spin" />}
        {t("profil.enregistrer")}
      </Button>
    </form>
  );
};
