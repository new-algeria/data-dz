import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Droplets, Heart, History, LayoutGrid, PawPrint, Search, ShieldAlert, Sun, Trees, Waves, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLangue } from "@/hooks/use-langue";
import type { Ligne } from "@/lib/detecterVisuel";
import { localeNombres } from "@/lib/fichiers";
import { animauxDesLignes, compterFiltres, estDisparu, filtrerAnimaux, type AnimalGalerie, type EtatAnimal, type FiltreAnimaux } from "@/lib/galerie-animaux";
import { urlPageFichier } from "@/lib/photos-wilayas";
import { cn } from "@/lib/utils";

/** Animaux montrés avant « Afficher les N animaux » (lignes entières sur 2, 3 et 4 colonnes). */
const ANIMAUX_VISIBLES = 12;

const FILTRES: Record<FiltreAnimaux, { icone: LucideIcon; couleur: string }> = {
  tous: { icone: LayoutGrid, couleur: "text-emerald-600 dark:text-emerald-400" },
  sahara: { icone: Sun, couleur: "text-amber-600 dark:text-amber-400" },
  foret: { icone: Trees, couleur: "text-green-700 dark:text-green-400" },
  eau: { icone: Droplets, couleur: "text-sky-600 dark:text-sky-400" },
  mer: { icone: Waves, couleur: "text-blue-700 dark:text-blue-400" },
  maison: { icone: Heart, couleur: "text-pink-600 dark:text-pink-400" },
  menace: { icone: ShieldAlert, couleur: "text-red-700 dark:text-red-400" },
  disparu: { icone: History, couleur: "text-stone-600 dark:text-stone-300" },
};

/** Fond de la pastille posée sur la photo : texte blanc lisible dans les deux thèmes. */
const FONDS: Record<NonNullable<EtatAnimal>, string> = {
  disparu: "bg-stone-800",
  disparuNord: "bg-stone-800",
  NT: "bg-yellow-800",
  VU: "bg-orange-700",
  EN: "bg-red-700",
  CR: "bg-red-900",
};

/** Photo hébergée par le site, sinon Commons, sinon une empreinte. Animal disparu : en noir et blanc. */
const PhotoAnimal = ({ animal, entiere = false }: { animal: AnimalGalerie; entiere?: boolean }) => {
  const [essai, setEssai] = useState(0);
  const adresse = [animal.photo, animal.photoSecours][essai];
  if (!adresse) {
    return (
      <span className="flex h-full min-h-32 w-full items-center justify-center bg-muted text-muted-foreground">
        <PawPrint className="h-10 w-10 opacity-50" aria-hidden />
      </span>
    );
  }
  return (
    <img
      src={adresse}
      alt=""
      loading={entiere ? "eager" : "lazy"}
      decoding="async"
      onError={() => setEssai((numero) => numero + 1)}
      className={cn(
        entiere ? "max-h-[46dvh] w-full object-contain" : "h-full w-full object-cover object-[50%_30%] transition-transform duration-500 motion-safe:group-hover:scale-105",
        estDisparu(animal) && "grayscale"
      )}
    />
  );
};

const DetailAnimal = ({ animal }: { animal: AnimalGalerie }) => {
  const { t } = useTranslation();
  const locale = localeNombres(useLangue());
  const statut = animal.etat ? t(`visuel.animaux.etats.${animal.etat}`) : animal.nonMenace ? t("visuel.animaux.etats.LC") : null;
  const infos: [string, string, boolean?][] = [
    [t("visuel.animaux.ou"), animal.zone],
    ...(statut ? [[t("visuel.animaux.statut"), estDisparu(animal) ? statut : t("visuel.animaux.dansLeMonde", { statut })] as [string, string]] : []),
    [t("visuel.animaux.scientifique"), animal.scientifique, true],
    ...(animal.signalements
      ? [
          [
            t("visuel.animaux.signalements"),
            t("visuel.animaux.nbSignalements", { count: animal.signalements, nombre: animal.signalements.toLocaleString(locale), annee: animal.derniereAnnee ?? "–" }),
          ] as [string, string],
        ]
      : []),
  ];
  return (
    <div className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-start sm:p-6">
      <div>
        <DialogTitle className="text-2xl font-bold leading-tight sm:text-3xl">{animal.nom}</DialogTitle>
        <p className="mt-1 text-lg text-muted-foreground">
          <bdi lang={animal.autreLangue}>{animal.autreNom}</bdi>
        </p>
      </div>
      <DialogDescription className="text-base leading-relaxed text-foreground sm:text-lg">{animal.texte}</DialogDescription>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        {infos.map(([nom, valeur, latin]) => (
          <div key={nom} className="contents">
            <dt className="text-muted-foreground">{nom}</dt>
            <dd className="font-medium">
              <bdi className={latin ? "italic" : undefined} lang={latin ? "la" : undefined}>
                {valeur}
              </bdi>
            </dd>
          </div>
        ))}
      </dl>
      {animal.signalements && <p className="text-xs text-muted-foreground">{t("visuel.animaux.noteSignalements")}</p>}
      {animal.photo && (
        <p className="border-t pt-3 text-xs text-muted-foreground">
          {t("visuel.animaux.photo")} <bdi>{[animal.auteur ?? t("visuel.animaux.auteurInconnu"), animal.licence, "Wikimedia Commons"].filter(Boolean).join(" · ")}</bdi>
        </p>
      )}
    </div>
  );
};

/** Les animaux d'Algérie en photos : filtres par milieu, recherche dans les trois langues, une fenêtre par animal. */
export const GalerieAnimaux = ({ lignes }: { lignes: Ligne[] }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const animaux = useMemo(() => animauxDesLignes(lignes, langue), [lignes, langue]);
  const filtres = useMemo(() => compterFiltres(animaux), [animaux]);
  const [filtre, setFiltre] = useState<FiltreAnimaux>("tous");
  const [recherche, setRecherche] = useState("");
  const [tout, setTout] = useState(false);
  const [choisi, setChoisi] = useState<string | null>(null);
  const fenetre = useRef<HTMLDivElement>(null);

  const trouves = useMemo(() => filtrerAnimaux(animaux, filtre, recherche), [animaux, filtre, recherche]);
  const visibles = tout ? trouves : trouves.slice(0, ANIMAUX_VISIBLES);
  const animal = animaux.find((element) => element.id === choisi) ?? null;
  const credites = animaux.filter((element) => element.fichier);

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={recherche}
          onChange={(evenement) => setRecherche(evenement.target.value)}
          placeholder={t("visuel.animaux.chercher")}
          aria-label={t("visuel.animaux.chercherLabel")}
          className="!h-11 !w-full !rounded-xl !border !border-input !bg-background !py-0 !pe-3 !ps-9 !text-base !text-foreground placeholder:!text-muted-foreground focus:!border-emerald-600 focus:!ring-1 focus:!ring-emerald-600"
        />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label={t("visuel.animaux.filtrer")}>
        {filtres.map(({ filtre: cle, nombre }) => {
          const { icone: Icone, couleur } = FILTRES[cle];
          const actif = cle === filtre;
          return (
            <button
              key={cle}
              type="button"
              aria-pressed={actif}
              onClick={() => setFiltre(cle)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                actif ? "border-gray-800 bg-gray-800 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-900" : "border-border bg-card text-foreground hover:bg-accent"
              )}
            >
              <Icone className={cn("h-4 w-4", !actif && couleur)} aria-hidden />
              {t(`visuel.animaux.filtres.${cle}`)}
              <span className="font-normal tabular-nums opacity-70">{nombre}</span>
            </button>
          );
        })}
      </div>

      <p className="sr-only" role="status">
        {t("visuel.animaux.nombre", { count: trouves.length })}
      </p>
      {trouves.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("visuel.animaux.aucun")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visibles.map((element) => (
            <li key={element.id} className="flex">
              <button
                type="button"
                onClick={() => setChoisi(element.id)}
                className="group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-start transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <span className="relative block aspect-square w-full overflow-hidden bg-muted sm:aspect-[4/3]">
                  <PhotoAnimal animal={element} />
                  {element.etat && (
                    <span className={cn("absolute bottom-2 start-2 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none text-white sm:text-xs", FONDS[element.etat])}>
                      {t(`visuel.animaux.etats.${element.etat}`)}
                    </span>
                  )}
                </span>
                <span className="block w-full p-3">
                  <span className="block text-[15px] font-semibold leading-tight sm:text-base">{element.nom}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    <bdi lang={element.autreLangue}>{element.autreNom}</bdi>
                  </span>
                  <span className="mt-1.5 block text-xs text-muted-foreground sm:text-[13px]">{element.zone}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {trouves.length > ANIMAUX_VISIBLES && (
        <div className="flex justify-center">
          <Button variant="outline" aria-expanded={tout} onClick={() => setTout((etat) => !etat)}>
            {tout ? t("visuel.animaux.reduire") : t("visuel.animaux.afficher", { nombre: trouves.length })}
          </Button>
        </div>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.animaux.note")}</p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium">{t("visuel.animaux.credits")}</summary>
        <ul className="mt-2 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {credites.map((element) => (
            <li key={element.id} className="break-inside-avoid py-0.5">
              {element.nom} :{" "}
              <a href={urlPageFichier(element.fichier as string)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground" dir="auto">
                {[element.auteur ?? t("visuel.animaux.auteurInconnu"), element.licence].filter(Boolean).join(" · ")}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <Dialog open={animal !== null} onOpenChange={(ouvrir) => !ouvrir && setChoisi(null)}>
        {animal && (
          <DialogContent
            ref={fenetre}
            tabIndex={-1}
            onOpenAutoFocus={(evenement) => {
              evenement.preventDefault();
              fenetre.current?.focus();
            }}
            className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] content-start gap-0 overflow-y-auto overscroll-contain rounded-3xl p-0 !outline-none max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=closed]:slide-out-to-left-0 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=open]:slide-in-from-left-0 sm:max-w-[560px] sm:rounded-3xl [&>button:last-child]:hidden"
          >
            <div className="relative bg-muted">
              <PhotoAnimal key={animal.id} animal={animal} entiere />
              <DialogClose
                aria-label={t("visuel.animaux.fermer")}
                className="absolute end-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-5 w-5" aria-hidden />
              </DialogClose>
            </div>
            <DetailAnimal animal={animal} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
};
