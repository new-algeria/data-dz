import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderGit2,
  Lightbulb,
  Loader2,
  MessageSquare,
  Search,
  ShieldCheck,
  Star,
  ThumbsUp,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { EtatErreur } from "@/components/EtatErreur";
import { AvatarMembre } from "@/components/AvatarMembre";
import { FicheMembreAdmin } from "@/components/admin/FicheMembreAdmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import { useRoles } from "@/hooks/use-roles";
import { useAuth } from "@/contexte/ContexteAuth";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import {
  activitesDisponibles,
  chargerActivites,
  chargerResumeActivites,
  curseurSuivant,
  debutPeriode,
  grouperParJour,
  jourAlger,
  lienActivite,
  estNouvelle,
  lireDerniereVisite,
  noterVisite,
  PERIODES_ACTIVITE,
  TYPES_ACTIVITE,
  type Activite,
  type PeriodeActivite,
  type TypeActivite,
} from "@/lib/activites";
import type { MembreEtendu } from "@/lib/admin-membres";
import { masquerCommentaire } from "@/lib/commentaires";
import { formaterNombre, localeNombres } from "@/lib/fichiers";
import { nomRole, trouverRole } from "@/lib/roles";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

const ICONES: Record<TypeActivite, ComponentType<{ className?: string }>> = {
  commentaire: MessageSquare,
  proposition: Lightbulb,
  projet: FolderGit2,
  inscription: UserPlus,
  telechargement: Download,
  vote: ThumbsUp,
  favori: Star,
  equipe: ShieldCheck,
};

const COULEURS: Record<TypeActivite, string> = {
  commentaire: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  proposition: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  projet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  inscription: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  telechargement: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  vote: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  favori: "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-300",
  equipe: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

const TYPES_MEMBRES = TYPES_ACTIVITE.filter((t) => t !== "equipe");

/** Membre auteur d'une activité, au format attendu par la fiche de /admin/users (sans email ni blocage : chargés par la fiche). */
const membreDe = (a: Activite): MembreEtendu | null =>
  a.membre_id && a.membre_pseudo
    ? {
        id: a.membre_id,
        pseudo: a.membre_pseudo,
        nom_affiche: a.membre_nom,
        avatar_url: a.membre_avatar,
        role: (a.membre_role ?? "membre") as MembreEtendu["role"],
        role_code: a.membre_role_code,
        reputation: null,
        cree_le: a.membre_cree_le ?? a.cree_le,
        blocage: null,
      }
    : null;

/**
 * /admin/activity (admins seulement) : fil de tout ce que font les membres (commentaires, propositions, projets,
 * inscriptions, téléchargements regroupés par jour, votes, favoris) et, à part, les actions de l'équipe
 * (rôles, blocages, commentaires masqués, décisions). Ouvrir l'élément, masquer un commentaire, ouvrir la fiche du membre.
 */
export default function PageActivites() {
  const { t } = useTranslation();
  const langue = useLangue();
  const clientRequetes = useQueryClient();
  const { data: roles = [] } = useRoles();
  const etablissements = useEtablissements(true);
  const [types, setTypes] = useState<TypeActivite[]>([]);
  const [periode, setPeriode] = useState<PeriodeActivite>("7j");
  const [saisie, setSaisie] = useState("");
  const terme = useValeurDifferee(saisie.trim(), 300);
  const [fiche, setFiche] = useState<MembreEtendu | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const { utilisateur } = useAuth();
  const uid = utilisateur?.id;
  // Visite précédente (pastilles « Nouveau »), puis la visite est notée et le compteur du menu remis à zéro.
  const [visitePrecedente, setVisitePrecedente] = useState<string | null>(null);
  useEffect(() => {
    if (!uid) return;
    setVisitePrecedente(lireDerniereVisite(uid));
    noterVisite(uid);
    clientRequetes.setQueryData(["admin", "activites", "nouveautes", uid], 0);
  }, [uid, clientRequetes]);
  // Début figé au changement de période (sinon « maintenant » changerait la clé de cache à chaque rendu).
  const depuis = useMemo(() => debutPeriode(periode), [periode]);

  const resume = useQuery({
    queryKey: ["admin", "activites", "resume", depuis],
    queryFn: () => chargerResumeActivites(depuis),
  });
  const fil = useInfiniteQuery({
    queryKey: ["admin", "activites", "fil", types, terme, depuis],
    queryFn: ({ pageParam }) => chargerActivites({ types, terme, periode }, depuis, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (derniere) => curseurSuivant(derniere),
  });

  const activites = useMemo(() => fil.data?.pages.flat() ?? [], [fil.data]);
  const groupes = useMemo(() => grouperParJour(activites), [activites]);
  const filtresActifs = types.length > 0 || saisie.trim() !== "" || periode !== "7j";

  const basculerType = (type: TypeActivite) =>
    setTypes((actuels) => (actuels.includes(type) ? actuels.filter((x) => x !== type) : [...actuels, type]));
  const effacer = () => {
    setTypes([]);
    setSaisie("");
    setPeriode("7j");
  };

  const formatHeure = new Intl.DateTimeFormat(localeNombres(langue), { timeStyle: "short", timeZone: "Africa/Algiers" });
  const formatJour = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "full", timeZone: "UTC" });
  const aujourdhui = jourAlger(new Date().toISOString());
  const hier = jourAlger(new Date(Date.now() - 86_400_000).toISOString());
  const libelleJour = (jour: string) =>
    jour === aujourdhui ? t("activites.aujourdhui") : jour === hier ? t("activites.hier") : formatJour.format(new Date(`${jour}T12:00:00Z`));
  const libelleRole = (code: unknown) => (typeof code === "string" ? nomRole(trouverRole(roles, code), code, langue, t) : "—");

  const moderer = async (a: Activite) => {
    if (!a.objet_id) return;
    const masquer = !a.details.masque;
    setEnCours(a.objet_id);
    try {
      await masquerCommentaire(a.objet_id, masquer);
      toast.success(t(masquer ? "activites.masque" : "activites.affiche"));
      await clientRequetes.invalidateQueries({ queryKey: ["admin", "activites"] });
      void clientRequetes.invalidateQueries({ queryKey: ["commentaires"] });
    } catch {
      toast.error(t("activites.erreurModeration"));
    } finally {
      setEnCours(null);
    }
  };

  /** Phrase d'une activité (le nom du membre est affiché à part, en lien vers sa fiche). */
  const phrase = (a: Activite): string => {
    const donnee = a.dataset_titre ? texteTraduit(a.dataset_titre, langue) : a.dataset_slug ?? t("activites.donneeInconnue");
    const d = a.details;
    const cible = typeof d.cible_pseudo === "string" ? `@${d.cible_pseudo}` : t("activites.membreSupprime");
    switch (a.type) {
      case "commentaire":
        return t(d.reponse ? "activites.phrases.reponse" : "activites.phrases.commentaire", { donnee });
      case "proposition":
        return t(d.type_soumission === "mise_a_jour" ? "activites.phrases.propositionMaj" : "activites.phrases.proposition", { titre: a.titre ?? "", donnee });
      case "projet":
        return t("activites.phrases.projet", { titre: a.titre ?? "" });
      case "inscription":
        return t("activites.phrases.inscription");
      case "telechargement": {
        const nombre = Number(d.nombre ?? 1);
        const nbDonnees = Number(d.nb_donnees ?? 1);
        return nbDonnees === 1
          ? t("activites.phrases.telechargementUne", { count: nombre, donnee })
          : t("activites.phrases.telechargementPlusieurs", { count: nombre, donnees: formaterNombre(nbDonnees, langue) });
      }
      case "vote":
        return t(Number(d.valeur) < 0 ? "activites.phrases.voteContre" : "activites.phrases.votePour", { donnee });
      case "favori":
        return t("activites.phrases.favori", { donnee });
      case "equipe":
        switch (a.titre) {
          case "role":
            return t("activites.equipe.role", { cible, ancien: libelleRole(d.ancien), nouveau: libelleRole(d.nouveau) });
          case "blocage":
            return t("activites.equipe.blocage", { cible });
          case "deblocage":
            return t("activites.equipe.deblocage", { cible });
          case "commentaire_masque":
            return t("activites.equipe.commentaireMasque", { cible, donnee });
          case "commentaire_affiche":
            return t("activites.equipe.commentaireAffiche", { cible, donnee });
          case "projet_decision":
            return t("activites.equipe.projet", { cible, titre: String(d.titre ?? ""), decision: t(`activites.decisions.${String(d.decision)}`) });
          case "projet_modification":
            return t("activites.equipe.projetModifie", { cible, titre: String(d.titre ?? "") });
          case "projet_suppression":
            return t("activites.equipe.projetSupprime", { cible, titre: String(d.titre ?? "") });
          case "proposition_decision":
            return t("activites.equipe.proposition", { cible, titre: String(d.titre ?? ""), decision: t(`activites.decisions.${String(d.decision)}`) });
          default:
            return a.titre ?? "";
        }
    }
  };

  /** Texte cité sous la phrase : commentaire, motif, mot de l'équipe… */
  const citation = (a: Activite): string | null => {
    if (a.type === "commentaire") return a.details.supprime ? t("activites.commentaireSupprime") : a.texte;
    if (a.type === "equipe") {
      const motif = a.details.motif ?? a.details.commentaire ?? a.details.extrait;
      return typeof motif === "string" && motif ? motif : a.texte;
    }
    return a.texte;
  };

  const puce = (type: TypeActivite) => {
    const actif = types.includes(type);
    const Icone = ICONES[type];
    const nombre = resume.data?.[type];
    return (
      <button
        key={type}
        type="button"
        onClick={() => basculerType(type)}
        aria-pressed={actif}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
          actif
            ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500"
            : "border-gray-200 bg-white text-foreground hover:bg-muted dark:border-white/10 dark:bg-gray-900",
        )}
      >
        <Icone className="h-4 w-4" aria-hidden />
        {t(`activites.types.${type}`)}
        {nombre !== undefined && (
          <span className={cn("tabular-nums text-xs", actif ? "text-white/80" : "text-muted-foreground")}>{formaterNombre(nombre, langue)}</span>
        )}
      </button>
    );
  };

  const ligne = (a: Activite, index: number) => {
    const Icone = ICONES[a.type];
    const membre = membreDe(a);
    const lien = lienActivite(a);
    const texte = citation(a);
    const modifiable = a.type === "commentaire" && a.objet_id && !a.details.supprime;
    const masque = Boolean(a.details.masque);
    return (
      <li key={`${a.type}-${a.objet_id ?? a.membre_id}-${a.cree_le}-${index}`} className="flex gap-3 px-4 py-3">
        <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", COULEURS[a.type])}>
          <Icone className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-6">
            {membre ? (
              <button type="button" onClick={() => setFiche(membre)} className="me-1 inline-flex items-center gap-1.5 align-middle font-semibold hover:underline">
                <AvatarMembre profil={membre} className="h-5 w-5 text-[9px]" />
                {membre.nom_affiche || membre.pseudo}
              </button>
            ) : (
              <span className="me-1 font-semibold text-muted-foreground">{t("activites.membreSupprime")}</span>
            )}
            <span className="text-foreground/80">{phrase(a)}</span>
          </p>
          {texte && (
            <p className={cn("mt-1 line-clamp-3 whitespace-pre-line rounded-lg bg-muted/60 px-3 py-2 text-sm", masque && "italic text-muted-foreground")} dir="auto">
              {texte}
            </p>
          )}
          {a.type === "telechargement" && Array.isArray(a.details.donnees) && Number(a.details.nb_donnees) > 1 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(a.details.donnees as { slug: string; titre: Record<string, string> }[]).map((d) => (
                <Link key={d.slug} to={routes.donnee(d.slug)} className="rounded-full bg-muted px-2 py-0.5 text-xs hover:underline">
                  {texteTraduit(d.titre, langue)}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {estNouvelle(a, visitePrecedente) && (
              <span className="rounded-full bg-emerald-100 px-1.5 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                {t("activites.nouveau")}
              </span>
            )}
            <time dateTime={a.cree_le}>{formatHeure.format(new Date(a.cree_le))}</time>
            {masque && (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                <EyeOff className="h-3.5 w-3.5" aria-hidden />
                {t("activites.estMasque")}
              </span>
            )}
            {lien && (
              <Link to={lien} className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                {t("activites.ouvrir")}
              </Link>
            )}
            {modifiable && (
              <button
                type="button"
                onClick={() => void moderer(a)}
                disabled={enCours === a.objet_id}
                className="inline-flex items-center gap-1 font-medium hover:text-foreground disabled:opacity-50"
              >
                {enCours === a.objet_id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : masque ? (
                  <Eye className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden />
                )}
                {t(masque ? "activites.afficher" : "activites.masquer")}
              </button>
            )}
          </div>
        </div>
      </li>
    );
  };

  return (
    <MiseEnPage titre={t("activites.titre")} sousTitre={t("activites.sousTitre")} chemin={routes.adminActivites} largeur="large">
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder={t("activites.rechercher")}
            aria-label={t("activites.rechercher")}
            className="ps-9 bg-white dark:bg-gray-900"
          />
        </div>
        <Select value={periode} onValueChange={(v) => setPeriode(v as PeriodeActivite)}>
          <SelectTrigger className="w-full bg-white dark:bg-gray-900 sm:w-52" aria-label={t("activites.periode")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODES_ACTIVITE.map((p) => (
              <SelectItem key={p} value={p}>
                {t(`activites.periodes.${p}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtresActifs && (
          <Button variant="ghost" onClick={effacer} className="gap-1.5 text-muted-foreground">
            <X className="h-4 w-4" aria-hidden />
            {t("activites.effacer")}
          </Button>
        )}
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        {TYPES_MEMBRES.map(puce)}
        <span className="mx-1 hidden h-6 w-px bg-gray-200 dark:bg-white/10 sm:block" aria-hidden />
        {puce("equipe")}
      </div>

      {fil.isError ? (
        <EtatErreur message={t("activites.erreur")} onReessayer={() => void fil.refetch()} />
      ) : fil.isPending ? (
        <div className="grid gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : !activitesDisponibles() ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          {t("activites.migration")}
        </p>
      ) : groupes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-muted-foreground dark:border-white/15">
          <UsersRound className="mx-auto mb-2 h-6 w-6" aria-hidden />
          {t("activites.vide")}
        </div>
      ) : (
        <div className="grid gap-6">
          {groupes.map((g) => (
            <section key={g.jour}>
              <h2 className="mb-2 text-sm font-semibold capitalize text-muted-foreground">{libelleJour(g.jour)}</h2>
              <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200/80 bg-white dark:divide-white/5 dark:border-white/10 dark:bg-gray-900">
                {g.activites.map(ligne)}
              </ul>
            </section>
          ))}
          {fil.hasNextPage && (
            <Button variant="outline" onClick={() => void fil.fetchNextPage()} disabled={fil.isFetchingNextPage} className="mx-auto gap-2">
              {fil.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {t("activites.chargerPlus")}
            </Button>
          )}
        </div>
      )}

      <FicheMembreAdmin
        membre={fiche}
        onFermer={() => setFiche(null)}
        etablissements={etablissements.data ?? []}
        actions={
          fiche && (
            <Button asChild variant="outline" className="w-full gap-2">
              <Link to={`${routes.adminMembres}?q=${encodeURIComponent(fiche.pseudo)}`}>
                <UsersRound className="h-4 w-4" aria-hidden />
                {t("activites.voirMembres")}
              </Link>
            </Button>
          )
        }
      />
    </MiseEnPage>
  );
}
