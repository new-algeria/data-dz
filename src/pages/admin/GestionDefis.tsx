import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ExternalLink, Gavel, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { EtatErreur } from "@/components/EtatErreur";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useDefis, usePrixDefis } from "@/hooks/use-defis";
import { useLangue } from "@/hooks/use-langue";
import { useCatalogueParId } from "@/hooks/use-reutilisations";
import { cleErreur } from "@/lib/erreurs";
import {
  attribuerPrix,
  dateDefi,
  DONNEES_DEFI_MAX,
  enregistrerDefi,
  etatDefi,
  MOT_JURY_MAX,
  retirerPrix,
  supprimerDefi,
  TITRE_DEFI_MAX,
  validerDefi,
  valeursDefi,
  type ChampDefi,
  type Defi,
  type PrixDefi,
  type ValeursDefi,
} from "@/lib/defis";
import { chargerReutilisationsDefi, type Reutilisation } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import type { TexteMultilingue } from "@/lib/types";
import { cn } from "@/lib/utils";

const LANGUES = ["fr", "en", "ar"] as const;
type Langue = (typeof LANGUES)[number];
const SANS_PRIX = "_aucun";

/** Slug tiré d'un titre (« Défi n°1 : thème libre » → « defi-n-1-theme-libre »). */
const slugDepuis = (titre: string) =>
  titre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");

/** Édition d'un défi : textes dans les trois langues, période, données conseillées, publication. */
const DialogueDefi = ({ defi, onFermer }: { defi: Defi | null; onFermer: () => void }) => {
  const { t } = useTranslation();
  const langueSite = useLangue();
  const client = useQueryClient();
  const catalogue = useCatalogueParId();
  const [valeurs, setValeurs] = useState<ValeursDefi>(() => valeursDefi(defi ?? undefined));
  const [langue, setLangue] = useState<Langue>("fr");
  const [erreurs, setErreurs] = useState<ChampDefi[]>([]);
  const [recherche, setRecherche] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const slugTouche = Boolean(defi);
  const [slugManuel, setSlugManuel] = useState(slugTouche);

  const parSlug = useMemo(() => new Map((catalogue.data ?? []).map((d) => [d.slug, d])), [catalogue.data]);
  const suggestions = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    if (terme.length < 2) return [];
    return (catalogue.data ?? [])
      .filter((d) => !valeurs.donnees.includes(d.slug))
      .filter((d) => [d.titre.fr, d.titre.en, d.titre.ar, d.slug].some((x) => x?.toLowerCase().includes(terme)))
      .slice(0, 8);
  }, [recherche, catalogue.data, valeurs.donnees]);

  const texte = (champ: "titre" | "description" | "regles") => valeurs[champ][langue] ?? "";
  const changerTexte = (champ: "titre" | "description" | "regles", valeur: string) => {
    setValeurs((v) => {
      const suivant: TexteMultilingue = { ...v[champ], [langue]: valeur };
      const slug = champ === "titre" && langue === "fr" && !slugManuel ? slugDepuis(valeur) : v.slug;
      return { ...v, [champ]: suivant, slug };
    });
    setErreurs([]);
  };
  const changer = <C extends keyof ValeursDefi>(champ: C, valeur: ValeursDefi[C]) => {
    setValeurs((v) => ({ ...v, [champ]: valeur }));
    setErreurs([]);
  };

  const enregistrer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    const trouvees = validerDefi(valeurs);
    setErreurs(trouvees);
    if (trouvees.length) {
      if (trouvees.includes("titre")) setLangue("fr");
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await enregistrerDefi(valeurs, defi?.id);
      await client.invalidateQueries({ queryKey: ["defis"] });
      toast.success(t("defis.admin.enregistre"));
      onFermer();
    } catch (e) {
      setErreur(t(cleErreur(e)));
    } finally {
      setEnCours(false);
    }
  };

  const messageErreur = (champ: ChampDefi) =>
    erreurs.includes(champ) ? <p className="text-sm text-red-600 dark:text-red-400">{t(`defis.admin.erreurs.${champ}`, { max: DONNEES_DEFI_MAX })}</p> : null;

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{t(defi ? "defis.admin.modifier" : "defis.admin.nouveau")}</DialogTitle>
        <DialogDescription>{t("defis.admin.aideDialogue")}</DialogDescription>
      </DialogHeader>
      <form onSubmit={enregistrer} className="space-y-4" noValidate>
        <div className="inline-flex rounded-xl bg-muted p-1" role="tablist" aria-label={t("defis.admin.langue")}>
          {LANGUES.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={langue === l}
              onClick={() => setLangue(l)}
              className={cn("rounded-lg px-3 py-1 text-sm font-medium", langue === l ? "bg-background shadow-sm" : "text-muted-foreground")}
            >
              {t(`defis.admin.langues.${l}`)}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="defi-titre">{t("defis.admin.champTitre")}{langue === "fr" && " *"}</Label>
          <Input id="defi-titre" value={texte("titre")} onChange={(e) => changerTexte("titre", e.target.value)} maxLength={TITRE_DEFI_MAX} dir={langue === "ar" ? "rtl" : "ltr"} />
          {messageErreur("titre")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="defi-description">{t("defis.admin.champDescription")}</Label>
          <Textarea id="defi-description" rows={4} value={texte("description")} onChange={(e) => changerTexte("description", e.target.value)} maxLength={2000} dir={langue === "ar" ? "rtl" : "ltr"} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="defi-regles">{t("defis.admin.champRegles")}</Label>
          <Textarea id="defi-regles" rows={5} value={texte("regles")} onChange={(e) => changerTexte("regles", e.target.value)} maxLength={2000} dir={langue === "ar" ? "rtl" : "ltr"} />
          <p className="text-xs text-muted-foreground">{t("defis.admin.aideRegles")}</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="defi-slug">{t("defis.admin.champSlug")}</Label>
          <Input
            id="defi-slug"
            value={valeurs.slug}
            onChange={(e) => {
              setSlugManuel(true);
              changer("slug", e.target.value.toLowerCase());
            }}
            dir="ltr"
            maxLength={60}
          />
          <p className="text-xs text-muted-foreground">{t("defis.admin.aideSlug", { adresse: routes.defi(valeurs.slug || "…") })}</p>
          {messageErreur("slug")}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="defi-debut">{t("defis.admin.champDebut")}</Label>
            <Input id="defi-debut" type="date" value={valeurs.debut} onChange={(e) => changer("debut", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="defi-fin">{t("defis.admin.champFin")}</Label>
            <Input id="defi-fin" type="date" value={valeurs.fin} onChange={(e) => changer("fin", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="defi-resultats">{t("defis.admin.champResultats")}</Label>
            <Input id="defi-resultats" type="date" value={valeurs.resultats} onChange={(e) => changer("resultats", e.target.value)} />
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">{t("defis.admin.aideDates")}</p>
        {messageErreur("dates")}

        <div className="space-y-2">
          <Label htmlFor="defi-donnees">{t("defis.admin.champDonnees")}</Label>
          <p className="text-xs text-muted-foreground">{t("defis.admin.aideDonnees", { max: DONNEES_DEFI_MAX })}</p>
          {valeurs.donnees.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {valeurs.donnees.map((slug) => {
                const d = parSlug.get(slug);
                return (
                  <li key={slug} className="inline-flex max-w-full items-center gap-2 rounded-full bg-emerald-50 py-1 pe-1 ps-1 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200">
                    {d && <MiniatureDonnee donnee={d} className="h-6 w-10 rounded-full" />}
                    <span className="truncate">{d ? texteTraduit(d.titre, langueSite) : slug}</span>
                    <button
                      type="button"
                      onClick={() => changer("donnees", valeurs.donnees.filter((s) => s !== slug))}
                      className="rounded-full p-1 hover:bg-emerald-100 dark:hover:bg-emerald-400/20"
                      aria-label={t("defis.admin.retirerDonnee")}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {valeurs.donnees.length < DONNEES_DEFI_MAX && (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="defi-donnees" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t("defis.admin.rechercheDonnee")} className="ps-9" autoComplete="off" />
              {suggestions.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border bg-popover p-1 shadow-lg">
                  {suggestions.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-accent"
                        onClick={() => {
                          changer("donnees", [...valeurs.donnees, d.slug]);
                          setRecherche("");
                        }}
                      >
                        <MiniatureDonnee donnee={d} />
                        <span className="line-clamp-2">{texteTraduit(d.titre, langueSite)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {messageErreur("donnees")}
        </div>

        <label className="flex items-center justify-between gap-3 rounded-xl border p-3">
          <span>
            <span className="block text-sm font-medium">{t("defis.admin.champPublie")}</span>
            <span className="block text-xs text-muted-foreground">{t("defis.admin.aidePublie")}</span>
          </span>
          <Switch checked={valeurs.publie} onCheckedChange={(v) => changer("publie", v)} />
        </label>

        {erreur && <MessageAuth type="erreur">{erreur}</MessageAuth>}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onFermer}>
            {t("defis.admin.annuler")}
          </Button>
          <Button type="submit" disabled={enCours} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
            {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {t("defis.admin.enregistrer")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
};

/** Une ligne du jury : prix (aucun, lauréat, mention), ordre et mot du jury pour un projet publié du défi. */
const LigneJury = ({ defi, projet, prixActuel }: { defi: Defi; projet: Reutilisation; prixActuel?: { prix: PrixDefi; ordre: number; mot_jury: string | null } }) => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [prix, setPrix] = useState<string>(prixActuel?.prix ?? SANS_PRIX);
  const [ordre, setOrdre] = useState(String(prixActuel?.ordre ?? 1));
  const [mot, setMot] = useState(prixActuel?.mot_jury ?? "");
  const [enCours, setEnCours] = useState(false);

  const enregistrer = async () => {
    setEnCours(true);
    try {
      if (prix === SANS_PRIX) {
        if (prixActuel) await retirerPrix(defi.id, projet.id);
      } else {
        const rang = Math.min(20, Math.max(1, Number.parseInt(ordre, 10) || 1));
        await attribuerPrix({ defi_id: defi.id, reutilisation_id: projet.id, prix: prix as PrixDefi, ordre: rang, mot_jury: mot });
      }
      await client.invalidateQueries({ queryKey: ["defis"] });
      toast.success(t("defis.admin.prixEnregistre"));
    } catch (e) {
      toast.error(t(cleErreur(e)));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <li className="space-y-3 rounded-xl border p-4">
      <div className="min-w-0">
        <a href={projet.url_code} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 font-semibold hover:underline" dir="auto">
          <span className="truncate">{projet.titre}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </a>
        <p className="text-xs text-muted-foreground">
          {projet.profils ? `@${projet.profils.pseudo}` : ""}
          {projet.etablissements ? ` · ${projet.etablissements.sigle || projet.etablissements.nom}` : projet.etablissement_autre ? ` · ${projet.etablissement_autre}` : ""}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_6rem]">
        <Select value={prix} onValueChange={setPrix}>
          <SelectTrigger aria-label={t("defis.admin.prix")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SANS_PRIX}>{t("defis.admin.sansPrix")}</SelectItem>
            <SelectItem value="laureat">{t("defis.prix.laureat")}</SelectItem>
            <SelectItem value="mention">{t("defis.prix.mention")}</SelectItem>
          </SelectContent>
        </Select>
        <Input type="number" min={1} max={20} value={ordre} onChange={(e) => setOrdre(e.target.value)} disabled={prix === SANS_PRIX} aria-label={t("defis.admin.ordre")} title={t("defis.admin.ordre")} />
      </div>
      {prix !== SANS_PRIX && (
        <Textarea rows={2} value={mot} onChange={(e) => setMot(e.target.value)} maxLength={MOT_JURY_MAX} placeholder={t("defis.admin.motJury")} dir="auto" />
      )}
      <div className="flex justify-end">
        <Button size="sm" onClick={() => void enregistrer()} disabled={enCours} className="gap-2">
          {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {t("defis.admin.enregistrer")}
        </Button>
      </div>
    </li>
  );
};

const DialogueJury = ({ defi }: { defi: Defi }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const projets = useQuery({ queryKey: ["reutilisations", "defi", defi.id], queryFn: () => chargerReutilisationsDefi(defi.id) });
  const prix = usePrixDefis(defi.id);
  const parProjet = new Map((prix.data ?? []).map((p) => [p.reutilisation_id, p]));

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{t("defis.admin.juryTitre", { titre: texteTraduit(defi.titre, langue) })}</DialogTitle>
        <DialogDescription>{t("defis.admin.juryTexte")}</DialogDescription>
      </DialogHeader>
      {projets.isPending || prix.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : projets.isError ? (
        <MessageAuth type="erreur">{t(cleErreur(projets.error))}</MessageAuth>
      ) : (projets.data ?? []).length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("defis.admin.aucunProjet")}</p>
      ) : (
        <ul className="space-y-3">
          {projets.data!.map((r) => (
            <LigneJury key={r.id} defi={defi} projet={r} prixActuel={parProjet.get(r.id)} />
          ))}
        </ul>
      )}
    </DialogContent>
  );
};

/**
 * /admin/challenges (admin) : défis pour les écoles. Créer, modifier, publier, supprimer, et jury : lauréats et mentions
 * parmi les projets publiés du défi (notification à l'auteur, badge sur son profil, mise en avant sur la page du défi).
 */
const GestionDefis = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const defis = useDefis(true);
  const [edition, setEdition] = useState<{ defi: Defi | null } | null>(null);
  const [jury, setJury] = useState<Defi | null>(null);

  const supprimer = async (defi: Defi) => {
    if (!window.confirm(t("defis.admin.confirmerSuppression", { titre: texteTraduit(defi.titre, langue) }))) return;
    try {
      await supprimerDefi(defi.id);
      await client.invalidateQueries({ queryKey: ["defis"] });
      toast.success(t("defis.admin.supprime"));
    } catch (e) {
      toast.error(t(cleErreur(e)));
    }
  };

  return (
    <MiseEnPage
      titre={t("defis.admin.titre")}
      sousTitre={t("defis.admin.sousTitre")}
      chemin={routes.adminDefis}
      largeur="large"
      actions={
        <Button onClick={() => setEdition({ defi: null })} className="gap-2 bg-emerald-700 text-white hover:bg-emerald-800">
          <Plus className="h-4 w-4" aria-hidden />
          {t("defis.admin.nouveau")}
        </Button>
      }
    >
      {defis.isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : defis.isError ? (
        <EtatErreur message={t(cleErreur(defis.error))} onReessayer={() => void defis.refetch()} />
      ) : (defis.data ?? []).length === 0 ? (
        <MessageAuth type="info">{t("defis.admin.vide")}</MessageAuth>
      ) : (
        <ul className="space-y-3">
          {defis.data!.map((d) => {
            const etat = etatDefi(d, 0);
            return (
              <li key={d.id} className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-gray-800">
                <div className="min-w-0">
                  <p className="font-semibold" dir="auto">
                    {texteTraduit(d.titre, langue)}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", d.publie ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300" : "bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-gray-300")}>
                      {t(d.publie ? "defis.admin.publie" : "defis.admin.brouillon")}
                    </span>
                    {d.publie && <span>{t(`defis.etats.${etat === "jury" ? "jury" : etat}`)}</span>}
                    <span>{t("defis.periode", { debut: dateDefi(d.debut, langue), fin: dateDefi(d.fin, langue) })}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setJury(d)}>
                    <Gavel className="h-4 w-4" aria-hidden />
                    {t("defis.admin.jury")}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEdition({ defi: d })}>
                    <Pencil className="h-4 w-4" aria-hidden />
                    {t("defis.admin.modifier")}
                  </Button>
                  {d.publie && (
                    <Button asChild variant="outline" size="sm" className="gap-1.5">
                      <Link to={routes.defi(d.slug)}>
                        <ExternalLink className="h-4 w-4" aria-hidden />
                        {t("defis.admin.voir")}
                      </Link>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="gap-1.5 text-red-600 hover:text-red-700" onClick={() => void supprimer(d)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                    <span className="sr-only sm:not-sr-only">{t("defis.admin.supprimer")}</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(edition)} onOpenChange={(ouvert) => !ouvert && setEdition(null)}>
        {edition && <DialogueDefi key={edition.defi?.id ?? "nouveau"} defi={edition.defi} onFermer={() => setEdition(null)} />}
      </Dialog>
      <Dialog open={Boolean(jury)} onOpenChange={(ouvert) => !ouvert && setJury(null)}>
        {jury && <DialogueJury defi={jury} />}
      </Dialog>
    </MiseEnPage>
  );
};

export default GestionDefis;
