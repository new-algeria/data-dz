import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ImageUp, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { EtatErreur } from "@/components/EtatErreur";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { cleErreur } from "@/lib/erreurs";
import {
  envoyerLogo,
  FAMILLES_ETABLISSEMENT,
  lireCodesMesrs,
  problemeLogo,
  supprimerLogo,
  type FamilleEtablissement,
} from "@/lib/etablissements";
import { lireDomaines } from "@/lib/comptes";
import { changerLogoEtablissement, enregistrerEtablissement, supprimerEtablissement, tableAbsente, type Etablissement } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";

interface Brouillon {
  id?: string;
  nom: string;
  sigle: string;
  ville: string;
  actif: boolean;
  famille: FamilleEtablissement | null;
  codes: string;
  domaines: string;
  /** Logo en base ; `fichier` le remplace à l'enregistrement, `retirerLogo` le supprime. */
  logo: string | null;
  fichier: File | null;
  retirerLogo: boolean;
}

const vide: Brouillon = { nom: "", sigle: "", ville: "", actif: true, famille: null, codes: "", domaines: "", logo: null, fichier: null, retirerLogo: false };
const SANS_FAMILLE = "_aucune";

const versBrouillon = (e: Etablissement): Brouillon => ({
  id: e.id,
  nom: e.nom,
  sigle: e.sigle ?? "",
  ville: e.ville ?? "",
  actif: e.actif,
  famille: e.famille ?? null,
  codes: (e.codes_mesrs ?? []).join(", "),
  domaines: (e.domaines ?? []).join(", "),
  logo: e.logo_url ?? null,
  fichier: null,
  retirerLogo: false,
});

/**
 * /admin/schools (admin) : établissements proposés dans le formulaire des réutilisations, avec leur logo (choisi et
 * déposé par un admin, jamais copié automatiquement ; le site rappelle qu'il n'indique aucun partenariat), leur
 * famille (regroupement à l'affichage) et leurs codes MESRS (lien avec les séries des moyennes du BAC).
 * Un établissement masqué reste sur les projets déjà publiés ; supprimé, ses projets perdent leur établissement.
 */
const GestionEtablissements = () => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const requete = useEtablissements(true);
  const [brouillon, setBrouillon] = useState<Brouillon | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champLogo = useRef<HTMLInputElement>(null);
  // Colonnes de la migration 20261223000062 : sans elles, les champs logo, famille et codes sont masqués.
  const logosDisponibles = (requete.data ?? []).some((e) => "codes_mesrs" in e);
  // Migration 20261224000063 : domaines d'email (école des membres dans /admin/users).
  const domainesDisponibles = (requete.data ?? []).some((e) => "domaines" in e);

  const choisirLogo = (evenement: ChangeEvent<HTMLInputElement>) => {
    const fichier = evenement.target.files?.[0];
    evenement.target.value = "";
    if (!fichier || !brouillon) return;
    const probleme = problemeLogo(fichier);
    if (probleme) {
      setErreur(t(`etablissements.logo.erreur.${probleme}`));
      return;
    }
    setErreur(null);
    setBrouillon({ ...brouillon, fichier, retirerLogo: false });
  };

  const rafraichir = () => client.invalidateQueries({ queryKey: ["etablissements"] });

  const enregistrer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    if (!brouillon) return;
    const nom = brouillon.nom.trim();
    if (nom.length < 2) {
      setErreur(t("reutilisations.etablissements.nomTropCourt"));
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      const id = await enregistrerEtablissement({
        id: brouillon.id,
        nom,
        sigle: brouillon.sigle.trim(),
        ville: brouillon.ville.trim(),
        actif: brouillon.actif,
        ...(logosDisponibles ? { famille: brouillon.famille, codes_mesrs: lireCodesMesrs(brouillon.codes) } : {}),
        ...(domainesDisponibles ? { domaines: lireDomaines(brouillon.domaines) } : {}),
      });
      // Logo : nouveau fichier déposé puis l'ancien supprimé ; retrait : colonne vidée puis fichier supprimé.
      if (logosDisponibles && brouillon.fichier) {
        const url = await envoyerLogo(id, brouillon.fichier);
        await changerLogoEtablissement(id, url);
        if (brouillon.logo) await supprimerLogo(brouillon.logo).catch(() => undefined);
      } else if (logosDisponibles && brouillon.retirerLogo && brouillon.logo) {
        await changerLogoEtablissement(id, null);
        await supprimerLogo(brouillon.logo).catch(() => undefined);
      }
      await rafraichir();
      toast.success(t("reutilisations.etablissements.enregistre"));
      setBrouillon(null);
    } catch (e) {
      setErreur(t(cleErreur(e)));
    } finally {
      setEnCours(false);
    }
  };

  const supprimer = async (e: Etablissement) => {
    if (!window.confirm(t("reutilisations.etablissements.confirmerSuppression", { nom: e.nom }))) return;
    try {
      await supprimerEtablissement(e.id);
      if (e.logo_url) await supprimerLogo(e.logo_url).catch(() => undefined);
      await rafraichir();
      toast.success(t("reutilisations.etablissements.supprime"));
    } catch (err) {
      toast.error(t(cleErreur(err)));
    }
  };

  return (
    <MiseEnPage
      titre={t("reutilisations.etablissements.titre")}
      sousTitre={t("reutilisations.etablissements.sousTitre")}
      chemin={routes.adminEtablissements}
      actions={
        <Button className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => (setErreur(null), setBrouillon({ ...vide }))}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("reutilisations.etablissements.ajouter")}
        </Button>
      }
    >
      {requete.isPending ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : requete.isError ? (
        tableAbsente(requete.error) ? (
          <MessageAuth type="info">{t("reutilisations.migrationAbsente")}</MessageAuth>
        ) : (
          <EtatErreur message={t(cleErreur(requete.error))} onReessayer={() => requete.refetch()} />
        )
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:divide-white/10 dark:border-white/10 dark:bg-gray-800">
          {requete.data.map((e) => (
            <li key={e.id} className="flex items-center gap-3 p-4">
              <LogoEtablissement etablissement={e} taille="md" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {e.sigle && <span className="me-2 font-bold">{e.sigle}</span>}
                  {e.nom}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[
                    e.ville,
                    e.famille ? t(`etablissements.familles.${e.famille}`) : null,
                    e.codes_mesrs?.length ? `MESRS ${e.codes_mesrs.join(", ")}` : null,
                    e.domaines?.length ? e.domaines.map((d) => `@${d}`).join(", ") : null,
                    e.actif ? null : t("reutilisations.etablissements.masque"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("reutilisations.etablissements.modifier")}
                onClick={() => (setErreur(null), setBrouillon(versBrouillon(e)))}
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </Button>
              <Button size="icon" variant="ghost" className="text-red-600 hover:text-red-700" aria-label={t("reutilisations.etablissements.supprimer")} onClick={() => void supprimer(e)}>
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={Boolean(brouillon)} onOpenChange={(ouvert) => !ouvert && setBrouillon(null)}>
        <DialogContent>
          {brouillon && (
            <form onSubmit={enregistrer} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{t(brouillon.id ? "reutilisations.etablissements.modifier" : "reutilisations.etablissements.ajouter")}</DialogTitle>
                <DialogDescription>{t("reutilisations.etablissements.aide")}</DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor="etablissement-nom">{t("reutilisations.etablissements.nom")}</Label>
                <Input id="etablissement-nom" value={brouillon.nom} maxLength={150} onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })} dir="auto" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="etablissement-sigle">{t("reutilisations.etablissements.sigle")}</Label>
                  <Input id="etablissement-sigle" value={brouillon.sigle} maxLength={20} onChange={(e) => setBrouillon({ ...brouillon, sigle: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="etablissement-ville">{t("reutilisations.etablissements.ville")}</Label>
                  <Input id="etablissement-ville" value={brouillon.ville} maxLength={80} onChange={(e) => setBrouillon({ ...brouillon, ville: e.target.value })} dir="auto" />
                </div>
              </div>
              {logosDisponibles && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="etablissement-famille">{t("etablissements.famille")}</Label>
                      <Select
                        value={brouillon.famille ?? SANS_FAMILLE}
                        onValueChange={(v) => setBrouillon({ ...brouillon, famille: v === SANS_FAMILLE ? null : (v as FamilleEtablissement) })}
                      >
                        <SelectTrigger id="etablissement-famille">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={SANS_FAMILLE}>{t("etablissements.sansFamille")}</SelectItem>
                          {FAMILLES_ETABLISSEMENT.map((famille) => (
                            <SelectItem key={famille} value={famille}>
                              {t(`etablissements.familles.${famille}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="etablissement-codes">{t("etablissements.codesMesrs")}</Label>
                      <Input
                        id="etablissement-codes"
                        value={brouillon.codes}
                        maxLength={60}
                        placeholder="P04"
                        onChange={(e) => setBrouillon({ ...brouillon, codes: e.target.value })}
                        dir="ltr"
                      />
                    </div>
                  </div>
                  <p className="-mt-2 text-xs text-muted-foreground">{t("etablissements.aideCodes")}</p>
                  {domainesDisponibles && (
                    <div className="space-y-1.5">
                      <Label htmlFor="etablissement-domaines">{t("etablissements.domaines")}</Label>
                      <Input
                        id="etablissement-domaines"
                        value={brouillon.domaines}
                        maxLength={200}
                        placeholder="ensia.edu.dz"
                        onChange={(e) => setBrouillon({ ...brouillon, domaines: e.target.value })}
                        dir="ltr"
                      />
                      <p className="text-xs text-muted-foreground">{t("etablissements.aideDomaines")}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>{t("etablissements.logo.titre")}</Label>
                    <div className="flex flex-wrap items-center gap-3">
                      <ApercuLogo brouillon={brouillon} />
                      <input ref={champLogo} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={choisirLogo} />
                      <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => champLogo.current?.click()}>
                        <ImageUp className="h-4 w-4" aria-hidden />
                        {t(brouillon.logo || brouillon.fichier ? "etablissements.logo.changer" : "etablissements.logo.ajouter")}
                      </Button>
                      {(brouillon.fichier || (brouillon.logo && !brouillon.retirerLogo)) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="gap-1 text-red-600 hover:text-red-700"
                          onClick={() => setBrouillon({ ...brouillon, fichier: null, retirerLogo: Boolean(brouillon.logo) })}
                        >
                          <X className="h-4 w-4" aria-hidden />
                          {t("etablissements.logo.retirer")}
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{t("etablissements.logo.aide")}</p>
                  </div>
                </>
              )}
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={brouillon.actif} onCheckedChange={(actif) => setBrouillon({ ...brouillon, actif })} />
                {t("reutilisations.etablissements.actif")}
              </label>
              {erreur && <MessageAuth type="erreur">{erreur}</MessageAuth>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setBrouillon(null)}>
                  {t("reutilisations.annuler")}
                </Button>
                <Button type="submit" disabled={enCours} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
                  {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  {t("reutilisations.etablissements.enregistrer")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </MiseEnPage>
  );
};

/** Aperçu du logo dans le dialogue : fichier choisi (pas encore envoyé), logo en base, ou sigle. */
const ApercuLogo = ({ brouillon }: { brouillon: Brouillon }) => {
  const [url, setUrl] = useState<string | null>(null);
  const fichier = brouillon.fichier;
  useEffect(() => {
    if (!fichier) return setUrl(null);
    const lien = URL.createObjectURL(fichier);
    setUrl(lien);
    return () => URL.revokeObjectURL(lien);
  }, [fichier]);
  const logo = url ?? (brouillon.retirerLogo ? null : brouillon.logo);
  return <LogoEtablissement key={logo ?? "sans"} etablissement={{ nom: brouillon.nom || "?", sigle: brouillon.sigle || null, logo_url: logo }} taille="lg" />;
};

export default GestionEtablissements;
