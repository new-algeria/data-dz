import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ImageUp, Link2, Loader2, PenLine, Pencil, Plus, Trash2, UsersRound, X } from "lucide-react";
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
import { PARAMETRE_DOMAINE } from "@/lib/domaines-email";
import { chargerMembresParEcole } from "@/lib/admin-membres";
import { DialogueRattachement } from "@/components/admin/DialogueRattachement";
import { chargerEcolesAutres, rattacherEcoleAutre, type EcoleAutre } from "@/lib/ecole-membre";
import { changerLogoEtablissement, enregistrerEtablissement, supprimerEtablissement, tableAbsente, type Etablissement } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";

interface Brouillon {
  id?: string;
  /** École tapée par des membres à rattacher une fois l'établissement créé. */
  depuis?: string;
  nom: string;
  sigle: string;
  ville: string;
  actif: boolean;
  famille: FamilleEtablissement | null;
  codes: string;
  domaines: string;
  /** Accueil : ordre d'épinglage (vide = selon le nombre de membres) ; jamais sur l'accueil. */
  ordreAccueil: string;
  masqueAccueil: boolean;
  /** Logo en base ; `fichier` le remplace à l'enregistrement, `retirerLogo` le supprime. */
  logo: string | null;
  fichier: File | null;
  retirerLogo: boolean;
}

const vide: Brouillon = { nom: "", sigle: "", ville: "", actif: true, famille: null, codes: "", domaines: "", ordreAccueil: "", masqueAccueil: false, logo: null, fichier: null, retirerLogo: false };
const SANS_FAMILLE = "_aucune";
/** « 2 » → 2 ; vide ou hors de 1 à 99 → null (école non épinglée). */
const ordreAccueil = (texte: string) => {
  const n = Number.parseInt(texte, 10);
  return Number.isInteger(n) && n >= 1 && n <= 99 ? n : null;
};

const versBrouillon = (e: Etablissement): Brouillon => ({
  id: e.id,
  nom: e.nom,
  sigle: e.sigle ?? "",
  ville: e.ville ?? "",
  actif: e.actif,
  famille: e.famille ?? null,
  codes: (e.codes_mesrs ?? []).join(", "),
  domaines: (e.domaines ?? []).join(", "),
  ordreAccueil: e.ordre_accueil ? String(e.ordre_accueil) : "",
  masqueAccueil: e.masque_accueil ?? false,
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
  const [parametres, setParametres] = useSearchParams();
  // ?domain= (« Ajouter comme école » de /admin/users) : formulaire ouvert avec ce domaine, puis paramètre retiré.
  const [brouillon, setBrouillon] = useState<Brouillon | null>(() => {
    const [domaine] = lireDomaines(parametres.get(PARAMETRE_DOMAINE) ?? "");
    return domaine ? { ...vide, domaines: domaine } : null;
  });
  useEffect(() => {
    if (!parametres.has(PARAMETRE_DOMAINE)) return;
    const suite = new URLSearchParams(parametres);
    suite.delete(PARAMETRE_DOMAINE);
    setParametres(suite, { replace: true });
  }, [parametres, setParametres]);
  const [aRattacher, setARattacher] = useState<EcoleAutre | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champLogo = useRef<HTMLInputElement>(null);
  // Membres par école (email ou école déclarée, rpc admin_membres_par_ecole) et écoles « Autre » tapées par les membres.
  const parEcole = useQuery({ queryKey: ["admin", "membres", "par-ecole"], queryFn: chargerMembresParEcole, staleTime: 5 * 60 * 1000 });
  const membresDe = new Map((parEcole.data ?? []).map((l) => [l.etablissement_id, l]));
  const autres = useQuery({ queryKey: ["admin", "ecoles-autres"], queryFn: chargerEcolesAutres, staleTime: 5 * 60 * 1000 });
  // Colonnes de la migration 20261223000062 : sans elles, les champs logo, famille et codes sont masqués.
  const logosDisponibles = (requete.data ?? []).some((e) => "codes_mesrs" in e);
  // Migration 20261224000063 : domaines d'email (école des membres dans /admin/users).
  const domainesDisponibles = (requete.data ?? []).some((e) => "domaines" in e);
  // Migration 20270104000074 : écoles sur l'accueil (« Rejoins N membres. Tu viens de … ? »).
  const accueilDisponible = (requete.data ?? []).some((e) => "masque_accueil" in e);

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

  const rafraichir = () => {
    // Un domaine ajouté ou retiré change aussi l'école des membres (/admin/users).
    void client.invalidateQueries({ queryKey: ["admin", "membres"] });
    return client.invalidateQueries({ queryKey: ["etablissements"] });
  };

  const rattacher = async (nom: string, etablissementId: string) => {
    const nombre = await rattacherEcoleAutre(nom, etablissementId);
    // La liste des écoles tapées, l'école des membres et leur nombre changent.
    await Promise.all([client.invalidateQueries({ queryKey: ["admin", "ecoles-autres"] }), rafraichir()]);
    toast.success(t("etablissements.autres.rattaches", { count: nombre }));
  };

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
        ...(accueilDisponible ? { ordre_accueil: ordreAccueil(brouillon.ordreAccueil), masque_accueil: brouillon.masqueAccueil } : {}),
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
      // L'école est créée : un rattachement raté se refait depuis la liste, sans la recréer.
      if (brouillon.depuis) await rattacher(brouillon.depuis, id).catch((e) => toast.error(t(cleErreur(e))));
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
                    e.ordre_accueil ? t("etablissements.accueil.epinglee", { ordre: e.ordre_accueil }) : null,
                    e.masque_accueil ? t("etablissements.accueil.jamais") : null,
                    e.actif ? null : t("reutilisations.etablissements.masque"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {membresDe.get(e.id) && (
                <Link
                  to={routes.adminMembresEcole(e.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 sm:gap-1.5 sm:px-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  title={t("etablissements.membres.voir")}
                  aria-label={t("admin.membres.ecoles.membres", { count: membresDe.get(e.id)!.membres })}
                >
                  <UsersRound className="h-3.5 w-3.5" aria-hidden />
                  <span className="tabular-nums sm:hidden">{membresDe.get(e.id)!.membres}</span>
                  <span className="hidden tabular-nums sm:inline">{t("admin.membres.ecoles.membres", { count: membresDe.get(e.id)!.membres })}</span>
                </Link>
              )}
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

      {(autres.data?.length ?? 0) > 0 && (
        <section aria-labelledby="titre-ecoles-autres" className="mt-8 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800 sm:p-5">
          <h2 id="titre-ecoles-autres" className="flex items-center gap-2 font-semibold">
            <PenLine className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden />
            {t("etablissements.autres.titre")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("etablissements.autres.texte")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {autres.data!.map((a) => (
              <li key={a.nom}>
                <button
                  type="button"
                  onClick={() => setARattacher(a)}
                  title={t("etablissements.autres.rattacher")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50 dark:border-white/10 dark:hover:bg-white/5"
                >
                  <span dir="auto">{a.nom}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">· {a.membres}</span>
                  <Link2 className="h-3 w-3 text-emerald-700 dark:text-emerald-400" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {aRattacher && (
        <DialogueRattachement
          ecole={aRattacher}
          etablissements={requete.data ?? []}
          onFermer={() => setARattacher(null)}
          onRattacher={async (e) => {
            await rattacher(aRattacher.nom, e.id);
            setARattacher(null);
          }}
          onCreer={() => {
            setErreur(null);
            setBrouillon({ ...vide, nom: aRattacher.nom, depuis: aRattacher.nom });
            setARattacher(null);
          }}
        />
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
              {accueilDisponible && (
                <div className="space-y-3 rounded-lg border p-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="etablissement-ordre-accueil">{t("etablissements.accueil.ordre")}</Label>
                    <Input
                      id="etablissement-ordre-accueil"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={99}
                      value={brouillon.ordreAccueil}
                      disabled={brouillon.masqueAccueil}
                      onChange={(e) => setBrouillon({ ...brouillon, ordreAccueil: e.target.value })}
                      className="max-w-32"
                    />
                    <p className="text-xs text-muted-foreground">{t("etablissements.accueil.aide")}</p>
                  </div>
                  <label className="flex items-center gap-3 text-sm">
                    <Switch checked={brouillon.masqueAccueil} onCheckedChange={(masqueAccueil) => setBrouillon({ ...brouillon, masqueAccueil })} />
                    {t("etablissements.accueil.masquer")}
                  </label>
                </div>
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
