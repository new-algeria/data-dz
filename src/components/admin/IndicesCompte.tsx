import { useTranslation } from "react-i18next";
import { Building2, GraduationCap, Mail } from "lucide-react";
import { LogoFournisseur } from "@/components/auth/LogoFournisseur";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { NOMS_FOURNISSEURS } from "@/lib/auth";
import { domaineEmail, etablissementDuDomaine, fournisseurAffiche, genreDomaine, type CompteMembre, type GenreDomaine } from "@/lib/comptes";
import { identiteDomaine, type DomaineEmail } from "@/lib/domaines-email";
import type { Etablissement } from "@/lib/reutilisations";

const PASTILLE = "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white text-muted-foreground dark:border-white/10 dark:bg-gray-800";

/**
 * À droite du nom dans /admin/users, deux petits indices (trois au plus), l'email en infobulle :
 * 1. le mode d'inscription (G de Google, GitHub, Facebook ; enveloppe pour email + mot de passe) ;
 * 2. l'école d'après le domaine de l'email (logo, sinon sigle), une toque pour un autre établissement
 *    (.edu.dz, univ-…), un immeuble pour un organisme ; rien pour une messagerie personnelle (gmail…).
 *    Sans école reconnue par l'email, l'école déclarée par le membre (`ecoleDeclaree`, migration 20261228000067) ;
 * 3. l'organisme de l'email à côté de l'école déclarée (ancien d'une école, inscrit avec l'email de son entreprise).
 */
export const IndicesCompte = ({
  compte,
  etablissements,
  ecoleDeclaree,
  genreEmail,
  nomDomaine,
  organisme,
}: {
  compte: CompteMembre | undefined;
  etablissements: Etablissement[];
  ecoleDeclaree?: string | null;
  /** Genre et nom du domaine d'après la base (classement de l'équipe) ; sans eux, genre deviné ici. */
  genreEmail?: GenreDomaine | null;
  nomDomaine?: string | null;
  /** Organisme reconnu : son logo remplace l'immeuble. */
  organisme?: DomaineEmail;
}) => {
  const { t } = useTranslation();
  if (!compte?.email) return null;
  const email = compte.email;
  const fournisseur = fournisseurAffiche(compte.fournisseurs);
  const domaine = domaineEmail(email);
  const parEmail = etablissementDuDomaine(domaine, etablissements);
  const declaree = !parEmail && ecoleDeclaree ? etablissements.find((e) => e.id === ecoleDeclaree) : undefined;
  const etablissement = parEmail ?? declaree;
  // Genre de l'email seul : une école déclarée ne cache pas l'organisme.
  const genre = parEmail ? "etablissement" : (genreEmail ?? genreDomaine(domaine, false));
  const titreGenre = `${nomDomaine || t(`admin.comptes.genres.${genre}`)} · ${email}`;
  const inscription = fournisseur ? t("admin.comptes.avec", { fournisseur: NOMS_FOURNISSEURS[fournisseur] }) : t("admin.comptes.parEmail");
  const titreEcole = declaree ? `${t("admin.comptes.declaree", { nom: declaree.nom })} · ${email}` : `${etablissement?.nom} · ${email}`;

  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <span className={PASTILLE} title={`${inscription} · ${email}`} aria-label={`${inscription} · ${email}`} role="img">
        {fournisseur ? (
          <span className="scale-[0.8]">
            <LogoFournisseur fournisseur={fournisseur} />
          </span>
        ) : (
          <Mail className="h-3 w-3" aria-hidden />
        )}
      </span>
      {etablissement && (
        <span title={titreEcole} aria-label={titreEcole} role="img" className="inline-flex">
          <LogoEtablissement etablissement={etablissement} taille="xs" />
        </span>
      )}
      {genre === "organisme" && organisme?.logo_url ? (
        <span title={titreGenre} aria-label={titreGenre} role="img" className="inline-flex">
          <LogoEtablissement etablissement={identiteDomaine(organisme)} taille="xs" />
        </span>
      ) : (genre === "organisme" || genre === "academique") && (
        <span title={titreGenre} aria-label={titreGenre} role="img" className={PASTILLE}>
          {genre === "academique" ? <GraduationCap className="h-3 w-3" aria-hidden /> : <Building2 className="h-3 w-3" aria-hidden />}
        </span>
      )}
    </span>
  );
};
