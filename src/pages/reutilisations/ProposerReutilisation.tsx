import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ArrowLeft, Eye, Heart, ImagePlus, Loader2, Search, Trash2, X } from "lucide-react";
import { Carte, MiseEnPage } from "@/components/MiseEnPage";
import { MessageAuth } from "@/components/auth/MessageAuth";
import { Fenetre } from "@/components/profil/Fenetre";
import { ApercuProjet3D, CarteApercu } from "@/components/reutilisations/ApercuProjet";
import { BadgeStatutReutilisation } from "@/components/reutilisations/BadgeStatutReutilisation";
import { AvatarMembre } from "@/components/AvatarMembre";
import { LogoPlateforme } from "@/components/reutilisations/LogoPlateforme";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectGroup, SelectLabel, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexte/ContexteAuth";
import { chargerCategories } from "@/lib/catalogue";
import { useCatalogueParId, useEtablissements } from "@/hooks/use-reutilisations";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { regrouperParFamille } from "@/lib/etablissements";
import { usePermissions } from "@/hooks/use-roles";
import { useLangue } from "@/hooks/use-langue";
import { useDefis } from "@/hooks/use-defis";
import { defisOuverts } from "@/lib/defis";
import { preparerIllustration } from "@/lib/admin-donnees";
import { feterEnvoi } from "@/lib/confettis";
import { cleErreur } from "@/lib/erreurs";
import {
  apercuReutilisation,
  AUTEURS_MAX,
  chargerMesReutilisations,
  chargerReutilisation,
  creerReutilisation,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  DONNEES_MAX,
  envoyerImage,
  ETABLISSEMENT_AUTRE,
  LIMITE_EN_ATTENTE,
  modifierReutilisation,
  modifierReutilisationEquipe,
  plateformeCode,
  plateformeDemo,
  problemeImage,
  STATUTS_MODIFIABLES,
  supprimerImage,
  TITRE_MAX,
  TITRE_MIN,
  TYPES_REUTILISATION,
  validerReutilisation,
  valeursDepuis,
  valeursVides,
  type ChampReutilisation,
  type ErreursReutilisation,
  type Plateforme,
  type TypeReutilisation,
  type ValeursReutilisation,
} from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

const SANS_ETABLISSEMENT = "aucun";
const SANS_DEFI = "aucun";
const SUGGESTIONS_MAX = 8;

/** Texte sans accents ni casse, pour chercher une donnée par son titre dans les trois langues. */
const normaliser = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const Champ = ({ id, label, aide, erreur, children }: { id: string; label: ReactNode; aide?: ReactNode; erreur?: string; children: ReactNode }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {erreur ? (
      <p id={`${id}-erreur`} className="text-sm text-red-600 dark:text-red-400">
        {erreur}
      </p>
    ) : (
      aide && <p className="text-xs text-muted-foreground">{aide}</p>
    )}
  </div>
);

/** Champ d'une adresse : le logo de la plateforme reconnue apparaît au bout (toujours à droite, l'adresse se lit de gauche à droite). */
const ChampLien = ({ plateforme, children }: { plateforme: Plateforme | null; children: ReactNode }) => (
  <div className="relative">
    {children}
    {plateforme && (
      <span key={plateforme.id} className="pointer-events-none absolute right-3 top-1/2 -mt-2.5 motion-safe:animate-in motion-safe:zoom-in-50">
        <LogoPlateforme plateforme={plateforme} className="block h-5 w-5" />
      </span>
    )}
  </div>
);

/**
 * /reuses/submit : un membre propose un projet fait avec les données (lien du code obligatoire, en https), ou modifie
 * le sien avec ?edit=<id> tant qu'il n'est ni publié ni refusé. ?dataset=<slug> précoche une donnée (lien de la fiche).
 * Aperçu de la carte pendant la saisie : à droite, penché en 3D, à partir de `lg` ; en dessous, un bouton l'ouvre.
 * /moderation/reuses/:id (`equipe`) : le même formulaire pour l'équipe, sur le projet d'un membre, quel que soit son statut.
 */
const ProposerReutilisation = ({ equipe = false }: { equipe?: boolean }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [envoye, setEnvoye] = useState(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  const { utilisateur, profil } = useAuth();
  const [parametres] = useSearchParams();
  const { id: idEquipe } = useParams();
  const { admin } = usePermissions();
  const idModifie = equipe ? idEquipe ?? null : parametres.get("edit");
  const slugDemande = parametres.get("dataset");
  const defiDemande = parametres.get("challenge");

  const catalogue = useCatalogueParId();
  const etablissements = useEtablissements();
  const defis = useDefis();
  const mesProjets = useQuery({
    queryKey: ["mes-reutilisations", utilisateur?.id],
    queryFn: () => chargerMesReutilisations(utilisateur!.id),
    enabled: Boolean(utilisateur) && !equipe,
  });
  const existant = useQuery({
    queryKey: ["reutilisation", idModifie],
    queryFn: () => chargerReutilisation(idModifie!),
    enabled: Boolean(idModifie),
  });

  const [valeurs, setValeurs] = useState<ValeursReutilisation>(valeursVides);
  const [erreurs, setErreurs] = useState<ErreursReutilisation>({});
  const [recherche, setRecherche] = useState("");
  const [image, setImage] = useState<{ blob: Blob; apercu: string } | null>(null);
  const [imageRetiree, setImageRetiree] = useState(false);
  const [erreurImage, setErreurImage] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [apercuOuvert, setApercuOuvert] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const initialise = useRef(false);

  // Défi demandé par sa page (?challenge=<slug>) : choisi dès que la liste est là, s'il est ouvert.
  const defiInitialise = useRef(false);
  useEffect(() => {
    if (defiInitialise.current || idModifie || !defiDemande || !defis.data) return;
    defiInitialise.current = true;
    const defi = defisOuverts(defis.data).find((d) => d.slug === defiDemande);
    if (defi) setValeurs((v) => ({ ...v, defi: defi.id }));
  }, [defiDemande, defis.data, idModifie]);

  // Défis proposés : les défis ouverts, plus celui du projet modifié même s'il est clos (il reste rattaché).
  const choixDefis = useMemo(() => {
    const ouverts = defisOuverts(defis.data ?? []);
    const actuel = valeurs.defi ? defis.parId.get(valeurs.defi) : undefined;
    return actuel && !ouverts.some((d) => d.id === actuel.id) ? [...ouverts, actuel] : ouverts;
  }, [defis.data, defis.parId, valeurs.defi]);
  const defiFerme = Boolean(valeurs.defi) && !defisOuverts(defis.data ?? []).some((d) => d.id === valeurs.defi);

  // Valeurs de départ : le projet modifié, ou la donnée demandée par la fiche.
  useEffect(() => {
    if (initialise.current) return;
    if (idModifie) {
      if (!existant.data) return;
      setValeurs(valeursDepuis(existant.data));
      initialise.current = true;
    } else if (slugDemande) {
      if (!catalogue.data) return;
      const donnee = catalogue.data.find((d) => d.slug === slugDemande);
      if (donnee) setValeurs((v) => ({ ...v, donnees: [donnee.id] }));
      initialise.current = true;
    } else {
      initialise.current = true;
    }
  }, [idModifie, existant.data, slugDemande, catalogue.data]);

  useEffect(() => () => void (image && URL.revokeObjectURL(image.apercu)), [image]);

  // Icônes des catégories : repli des miniatures quand une illustration ne se charge pas (même clé que l'en-tête).
  const categories = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, staleTime: 60 * 60 * 1000 });
  const icones = useMemo(() => new Map((categories.data ?? []).map((c) => [c.slug, c.icone])), [categories.data]);
  const suggestions = useMemo(() => {
    const terme = normaliser(recherche.trim());
    if (terme.length < 2 || !catalogue.data) return [];
    return catalogue.data
      .filter((d) => !valeurs.donnees.includes(d.id))
      .filter((d) => [d.titre.fr, d.titre.en, d.titre.ar, d.slug].some((texte) => texte && normaliser(texte).includes(terme)))
      .slice(0, SUGGESTIONS_MAX);
  }, [recherche, catalogue.data, valeurs.donnees]);

  const modifier = <C extends keyof ValeursReutilisation>(champ: C, valeur: ValeursReutilisation[C]) => {
    setValeurs((v) => ({ ...v, [champ]: valeur }));
    setErreurs((e) => ({ ...e, [champ]: undefined }));
  };

  const texteErreur = (champ: ChampReutilisation) => {
    const code = erreurs[champ];
    if (!code) return undefined;
    return t(`reutilisations.erreurs.${code}`, {
      min: champ === "titre" ? TITRE_MIN : DESCRIPTION_MIN,
      max: champ === "titre" ? TITRE_MAX : champ === "description" ? DESCRIPTION_MAX : champ === "auteurs" ? AUTEURS_MAX : DONNEES_MAX,
    });
  };

  const choisirImage = async (fichier: File | undefined) => {
    setErreurImage(null);
    if (!fichier) return;
    const probleme = problemeImage(fichier);
    if (probleme) {
      setErreurImage(t(`reutilisations.erreurs.image_${probleme}`));
      return;
    }
    try {
      const blob = await preparerIllustration(fichier);
      setImage({ blob, apercu: URL.createObjectURL(blob) });
      setImageRetiree(false);
    } catch {
      setErreurImage(t("reutilisations.erreurs.image_illisible"));
    }
  };

  const envoyer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    setErreurEnvoi(null);
    const trouvees = validerReutilisation(valeurs);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0 || !utilisateur) {
      document.getElementById(`reutilisation-${Object.keys(trouvees)[0]}`)?.focus();
      return;
    }
    setEnvoi(true);
    let nouvelleImage: string | null = null;
    try {
      if (image) nouvelleImage = await envoyerImage(existant.data?.auteur_id ?? utilisateur.id, image.blob);
      const ancienne = existant.data?.image_url ?? null;
      const imageFinale = nouvelleImage ?? (imageRetiree ? null : ancienne);
      if (existant.data) {
        await (equipe ? modifierReutilisationEquipe : modifierReutilisation)(existant.data, valeurs, imageFinale);
        if (ancienne && ancienne !== imageFinale) await supprimerImage(ancienne).catch(() => undefined);
      } else {
        await creerReutilisation(valeurs, imageFinale);
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: ["mes-reutilisations"] }),
        client.invalidateQueries({ queryKey: ["reutilisation"] }),
        client.invalidateQueries({ queryKey: ["reutilisations"] }),
        client.invalidateQueries({ queryKey: ["moderation"] }),
      ]);
      if (existant.data) {
        toast.success(t("reutilisations.formulaire.modifie"));
        navigate(equipe ? routes.moderationReutilisations : routes.mesReutilisations);
      } else {
        // Nouveau projet : écran de remerciement (et confettis) plutôt qu'un simple message éphémère.
        setEnvoye(true);
        window.scrollTo({ top: 0 });
        void feterEnvoi();
      }
    } catch (erreur) {
      if (nouvelleImage) await supprimerImage(nouvelleImage).catch(() => undefined);
      setErreurEnvoi(t(cleErreur(erreur)));
    } finally {
      setEnvoi(false);
    }
  };

  const retour = (
    <Link to={equipe ? routes.moderationReutilisations : routes.mesReutilisations} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
      {t(equipe ? "reutilisations.moderation.titre" : "reutilisations.mesTitre")}
    </Link>
  );
  const titre = t(equipe ? "reutilisations.moderation.titreModifier" : idModifie ? "reutilisations.formulaire.titreModifier" : "reutilisations.formulaire.titre");
  const page = (contenu: ReactNode, largeur?: "large") => (
    <MiseEnPage largeur={largeur} titre={titre} sousTitre={t(equipe ? "reutilisations.moderation.sousTitreModifier" : "reutilisations.formulaire.sousTitre")} chemin={equipe ? routes.moderationReutilisations : routes.proposerReutilisation} avant={retour}>
      {contenu}
    </MiseEnPage>
  );

  if (envoye) {
    return page(
      <div className="flex flex-col items-center rounded-3xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50 to-white px-6 py-12 text-center shadow-sm dark:border-emerald-400/20 dark:from-emerald-400/10 dark:to-gray-800" role="status">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-500 dark:bg-rose-400/15 dark:text-rose-300">
          <Heart className="h-8 w-8 fill-current motion-safe:animate-pulse" aria-hidden />
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight">{t("reutilisations.merci.titre")}</h2>
        <p className="mt-2 max-w-md text-muted-foreground">{t("reutilisations.merci.texte")}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
            <Link to={routes.mesReutilisations}>{t("reutilisations.merci.suivre")}</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl">
            <Link to={routes.reutilisations}>{t("reutilisations.merci.retour")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if ((idModifie && existant.isPending) || (!equipe && mesProjets.isPending)) {
    return page(<Skeleton className="h-[32rem] rounded-2xl" />);
  }
  if (idModifie) {
    const r = existant.data;
    if (existant.isError) return page(<MessageAuth type="erreur">{t(cleErreur(existant.error))}</MessageAuth>);
    // Comme dans la base : un modérateur ne passe pas par ici pour son propre projet.
    const permis = equipe ? admin || r?.auteur_id !== utilisateur?.id : r?.auteur_id === utilisateur?.id;
    if (!r || !permis) return page(<MessageAuth type="erreur">{t("reutilisations.formulaire.introuvable")}</MessageAuth>);
    if (!equipe && !STATUTS_MODIFIABLES.includes(r.statut)) return page(<MessageAuth type="info">{t("reutilisations.formulaire.nonModifiable")}</MessageAuth>);
  } else {
    const enCours = mesProjets.data?.filter((r) => STATUTS_MODIFIABLES.includes(r.statut)).length ?? 0;
    if (enCours >= LIMITE_EN_ATTENTE) {
      return page(<MessageAuth type="info">{t("reutilisations.formulaire.limite", { max: LIMITE_EN_ATTENTE })}</MessageAuth>);
    }
  }

  const apercuImage = image?.apercu ?? (imageRetiree ? null : existant.data?.image_url ?? null);
  const hebergeur = plateformeCode(valeurs.urlCode);
  const siteDemo = plateformeDemo(valeurs.urlDemo);
  const defiChoisi = valeurs.defi ? defis.parId.get(valeurs.defi) : undefined;
  const apercu = {
    reutilisation: apercuReutilisation(valeurs, {
      profil: equipe ? existant.data?.profils ?? null : profil,
      etablissements: etablissements.data ?? [],
      image: apercuImage,
      textes: { titre: t("reutilisations.vide.exemple.titre"), description: t("reutilisations.vide.exemple.texte") },
    }),
    catalogue: catalogue.parId,
    defi: defiChoisi ? { slug: defiChoisi.slug, titre: defiChoisi.titre } : null,
  };
  const commentaire = existant.data?.statut === "modifications_demandees" ? existant.data.commentaire_moderation : null;

  return page(
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-10 xl:gap-14">
      <form onSubmit={envoyer} noValidate className="min-w-0 space-y-5">
        {equipe && existant.data && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-gray-200/80 bg-white p-4 text-sm shadow-sm dark:border-white/10 dark:bg-gray-800">
            <BadgeStatutReutilisation statut={existant.data.statut} />
            {existant.data.profils && (
              <Link to={routes.membre(existant.data.profils.pseudo)} className="flex items-center gap-2 font-medium hover:underline">
                <AvatarMembre profil={existant.data.profils} className="h-6 w-6 text-[10px]" />
                <span dir="ltr">@{existant.data.profils.pseudo}</span>
              </Link>
            )}
          </div>
        )}
        {!equipe && commentaire && (
          <MessageAuth type="info">
            <span className="font-semibold">{t("reutilisations.motEquipe")} </span>
            <span dir="auto">{commentaire}</span>
          </MessageAuth>
        )}

        <Carte titre={t(equipe ? "reutilisations.moderation.projet" : "reutilisations.formulaire.projet")}>
          <div className="space-y-4">
            <Champ id="reutilisation-titre" label={t("reutilisations.formulaire.champTitre")} erreur={texteErreur("titre")}>
              <Input
                id="reutilisation-titre"
                value={valeurs.titre}
                onChange={(e) => modifier("titre", e.target.value)}
                maxLength={TITRE_MAX}
                placeholder={t("reutilisations.formulaire.exempleTitre")}
                dir="auto"
              />
            </Champ>
            <Champ id="reutilisation-type" label={t("reutilisations.formulaire.champType")}>
              <Select value={valeurs.type} onValueChange={(v) => modifier("type", v as TypeReutilisation)}>
                <SelectTrigger id="reutilisation-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES_REUTILISATION.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`reutilisations.types.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Champ>
            <Champ
              id="reutilisation-description"
              label={t("reutilisations.formulaire.champDescription")}
              aide={t("reutilisations.formulaire.aideDescription", { nombre: valeurs.description.trim().length, max: DESCRIPTION_MAX })}
              erreur={texteErreur("description")}
            >
              <Textarea
                id="reutilisation-description"
                value={valeurs.description}
                onChange={(e) => modifier("description", e.target.value)}
                maxLength={DESCRIPTION_MAX}
                rows={4}
                dir="auto"
              />
            </Champ>
          </div>
        </Carte>

        <Carte titre={t("reutilisations.formulaire.liens")}>
          <div className="space-y-4">
            <Champ
              id="reutilisation-urlCode"
              label={t("reutilisations.formulaire.champCode")}
              aide={hebergeur ? t("reutilisations.formulaire.hebergeurReconnu", { hebergeur: hebergeur.nom }) : t("reutilisations.formulaire.aideCode")}
              erreur={texteErreur("urlCode")}
            >
              <ChampLien plateforme={hebergeur}>
                <Input
                  id="reutilisation-urlCode"
                  type="url"
                  inputMode="url"
                  value={valeurs.urlCode}
                  onChange={(e) => modifier("urlCode", e.target.value)}
                  placeholder="https://github.com/…"
                  dir="ltr"
                  className="pr-11"
                />
              </ChampLien>
            </Champ>
            <Champ id="reutilisation-urlDemo" label={t("reutilisations.formulaire.champDemo")} aide={t("reutilisations.formulaire.aideDemo")} erreur={texteErreur("urlDemo")}>
              <ChampLien plateforme={siteDemo}>
                <Input
                  id="reutilisation-urlDemo"
                  type="url"
                  inputMode="url"
                  value={valeurs.urlDemo}
                  onChange={(e) => modifier("urlDemo", e.target.value)}
                  placeholder="https://…"
                  dir="ltr"
                  className="pr-11"
                />
              </ChampLien>
            </Champ>
          </div>
        </Carte>

        <Carte titre={t("reutilisations.formulaire.donnees")}>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{t("reutilisations.formulaire.aideDonnees", { max: DONNEES_MAX })}</p>
            {valeurs.donnees.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {valeurs.donnees.map((id) => {
                  const donnee = catalogue.parId.get(id);
                  return (
                    <li key={id} className={cn("inline-flex max-w-full items-center gap-2 rounded-full bg-emerald-50 py-1 pe-1 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200", donnee ? "ps-1" : "ps-3")}>
                      {donnee && <MiniatureDonnee donnee={donnee} icone={donnee.categorie_slug ? icones.get(donnee.categorie_slug) : null} className="h-6 w-10 rounded-full" />}
                      <span className="truncate">{donnee ? texteTraduit(donnee.titre, langue) : t("reutilisations.formulaire.donneeIndisponible")}</span>
                      <button
                        type="button"
                        onClick={() => modifier("donnees", valeurs.donnees.filter((d) => d !== id))}
                        className="rounded-full p-1 hover:bg-emerald-100 dark:hover:bg-emerald-400/20"
                        aria-label={t("reutilisations.formulaire.retirerDonnee")}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {valeurs.donnees.length < DONNEES_MAX && (
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="reutilisation-donnees"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder={t("reutilisations.formulaire.rechercheDonnee")}
                  className="ps-9 text-base"
                  aria-describedby={erreurs.donnees ? "reutilisation-donnees-erreur" : undefined}
                  autoComplete="off"
                />
                {suggestions.length > 0 && (
                  <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border bg-popover p-1 shadow-lg">
                    {suggestions.map((d) => (
                      <li key={d.id}>
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-accent"
                          onClick={() => {
                            modifier("donnees", [...valeurs.donnees, d.id]);
                            setRecherche("");
                          }}
                        >
                          <MiniatureDonnee donnee={d} icone={d.categorie_slug ? icones.get(d.categorie_slug) : null} />
                          <span className="line-clamp-2">{texteTraduit(d.titre, langue)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {erreurs.donnees && (
              <p id="reutilisation-donnees-erreur" className="text-sm text-red-600 dark:text-red-400">
                {texteErreur("donnees")}
              </p>
            )}
          </div>
        </Carte>

        <Carte titre={t("reutilisations.formulaire.equipe")}>
          <div className="space-y-4">
            <Champ id="reutilisation-etablissement" label={t("reutilisations.formulaire.champEtablissement")} aide={t("reutilisations.formulaire.aideEtablissement")}>
              <Select
                value={valeurs.etablissement || SANS_ETABLISSEMENT}
                onValueChange={(v) => modifier("etablissement", v === SANS_ETABLISSEMENT ? "" : v)}
              >
                <SelectTrigger id="reutilisation-etablissement">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SANS_ETABLISSEMENT}>{t("reutilisations.formulaire.sansEtablissement")}</SelectItem>
                  {regrouperParFamille(etablissements.data ?? [], langue).map((groupe) => (
                    <SelectGroup key={groupe.famille ?? "aucune"}>
                      {groupe.famille && <SelectLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(`etablissements.familles.${groupe.famille}`)}</SelectLabel>}
                      {groupe.etablissements.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          <span className="flex min-w-0 items-center gap-2">
                            <LogoEtablissement etablissement={e} taille="xs" />
                            <span className="truncate" dir="auto">
                              {e.sigle ? `${e.sigle} · ${e.nom}` : e.nom}
                              {e.ville && !e.nom.includes(e.ville) ? ` (${e.ville})` : ""}
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                  <SelectItem value={ETABLISSEMENT_AUTRE}>{t("reutilisations.formulaire.autreEtablissement")}</SelectItem>
                </SelectContent>
              </Select>
            </Champ>
            {valeurs.etablissement === ETABLISSEMENT_AUTRE && (
              <Champ id="reutilisation-etablissementAutre" label={t("reutilisations.formulaire.champEtablissementAutre")} erreur={texteErreur("etablissementAutre")}>
                <Input
                  id="reutilisation-etablissementAutre"
                  value={valeurs.etablissementAutre}
                  onChange={(e) => modifier("etablissementAutre", e.target.value)}
                  maxLength={150}
                  placeholder={t("reutilisations.formulaire.exempleEtablissement")}
                  dir="auto"
                />
              </Champ>
            )}
            {(choixDefis.length > 0 || valeurs.defi) && (
              <Champ
                id="reutilisation-defi"
                label={t("reutilisations.formulaire.champDefi")}
                aide={t(defiFerme ? "reutilisations.formulaire.defiFerme" : "reutilisations.formulaire.aideDefi")}
              >
                <Select value={valeurs.defi || SANS_DEFI} onValueChange={(v) => modifier("defi", v === SANS_DEFI ? "" : v)}>
                  <SelectTrigger id="reutilisation-defi">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SANS_DEFI}>{t("reutilisations.formulaire.sansDefi")}</SelectItem>
                    {choixDefis.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span dir="auto">{texteTraduit(d.titre, langue)}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Champ>
            )}
            <Champ
              id="reutilisation-auteurs"
              label={t("reutilisations.formulaire.champAuteurs")}
              aide={t("reutilisations.formulaire.aideAuteurs")}
              erreur={texteErreur("auteurs")}
            >
              <Input
                id="reutilisation-auteurs"
                value={valeurs.auteurs}
                onChange={(e) => modifier("auteurs", e.target.value)}
                maxLength={AUTEURS_MAX}
                dir="auto"
              />
            </Champ>
          </div>
        </Carte>

        <Carte titre={t("reutilisations.formulaire.capture")}>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{t("reutilisations.formulaire.aideCapture")}</p>
            {apercuImage ? (
              <div className="relative overflow-hidden rounded-xl border">
                <img src={apercuImage} alt={t("reutilisations.formulaire.apercuCapture")} className="aspect-[5/3] w-full object-cover" />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="absolute end-2 top-2 gap-1.5"
                  onClick={() => {
                    setImage(null);
                    setImageRetiree(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {t("reutilisations.formulaire.retirerCapture")}
                </Button>
              </div>
            ) : (
              <label
                htmlFor="reutilisation-image"
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 px-4 py-8 text-center text-sm text-muted-foreground hover:border-emerald-500 hover:text-foreground dark:border-white/15"
              >
                <ImagePlus className="h-8 w-8" aria-hidden />
                {t("reutilisations.formulaire.choisirCapture")}
              </label>
            )}
            <input
              id="reutilisation-image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                void choisirImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {erreurImage && <p className="text-sm text-red-600 dark:text-red-400">{erreurImage}</p>}
          </div>
        </Carte>

        <Button type="button" variant="outline" onClick={() => setApercuOuvert(true)} className="h-12 w-full gap-2 rounded-xl text-base lg:hidden">
          <Eye className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
          {t("reutilisations.formulaire.voirApercu")}
        </Button>

        {erreurEnvoi && <MessageAuth type="erreur">{erreurEnvoi}</MessageAuth>}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">{t(equipe ? "reutilisations.moderation.auteurPrevenu" : "reutilisations.formulaire.relecture")}</p>
          <Button type="submit" disabled={envoi} className={cn("gap-2 bg-emerald-700 text-white hover:bg-emerald-800", envoi && "opacity-80")}>
            {envoi && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {t(existant.data ? "reutilisations.formulaire.enregistrer" : "reutilisations.formulaire.envoyer")}
          </Button>
        </div>
      </form>

      <aside className="hidden lg:block">
        <figure className="sticky top-24">
          <figcaption className="mb-6 flex items-center gap-2 text-sm font-semibold">
            <Eye className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden />
            {t(equipe ? "reutilisations.moderation.apercu" : "reutilisations.formulaire.apercu")}
          </figcaption>
          <ApercuProjet3D {...apercu} />
        </figure>
      </aside>

      <Fenetre ouverte={apercuOuvert} onFermer={() => setApercuOuvert(false)} titre={t(equipe ? "reutilisations.moderation.apercu" : "reutilisations.formulaire.apercu")}>
        <CarteApercu {...apercu} />
      </Fenetre>
    </div>,
    "large"
  );
};

export default ProposerReutilisation;
