import { useTranslation } from "react-i18next";
import { Building2, GraduationCap, Mail } from "lucide-react";
import { LogoFournisseur } from "@/components/auth/LogoFournisseur";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { NOMS_FOURNISSEURS } from "@/lib/auth";
import { domaineEmail, etablissementDuDomaine, fournisseurAffiche, genreDomaine, type CompteMembre } from "@/lib/comptes";
import type { Etablissement } from "@/lib/reutilisations";

const PASTILLE = "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white text-muted-foreground dark:border-white/10 dark:bg-gray-800";

/**
 * À droite du nom dans /admin/users, deux petits indices au plus, l'email en infobulle :
 * 1. le mode d'inscription (G de Google, GitHub, Facebook ; enveloppe pour email + mot de passe) ;
 * 2. l'école d'après le domaine de l'email (logo, sinon sigle), une toque pour un autre établissement
 *    (.edu.dz, univ-…), un immeuble pour un organisme ; rien pour une messagerie personnelle (gmail…).
 */
export const IndicesCompte = ({ compte, etablissements }: { compte: CompteMembre | undefined; etablissements: Etablissement[] }) => {
  const { t } = useTranslation();
  if (!compte?.email) return null;
  const email = compte.email;
  const fournisseur = fournisseurAffiche(compte.fournisseurs);
  const domaine = domaineEmail(email);
  const etablissement = etablissementDuDomaine(domaine, etablissements);
  const genre = genreDomaine(domaine, Boolean(etablissement));
  const inscription = fournisseur ? t("admin.comptes.avec", { fournisseur: NOMS_FOURNISSEURS[fournisseur] }) : t("admin.comptes.parEmail");
  const titreEcole = etablissement ? `${etablissement.nom} · ${email}` : `${t(`admin.comptes.genres.${genre}`)} · ${email}`;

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
      {genre !== "personnel" && (
        <span title={titreEcole} aria-label={titreEcole} role="img" className="inline-flex">
          {etablissement ? (
            <LogoEtablissement etablissement={etablissement} taille="xs" />
          ) : (
            <span className={PASTILLE}>{genre === "academique" ? <GraduationCap className="h-3 w-3" aria-hidden /> : <Building2 className="h-3 w-3" aria-hidden />}</span>
          )}
        </span>
      )}
    </span>
  );
};
