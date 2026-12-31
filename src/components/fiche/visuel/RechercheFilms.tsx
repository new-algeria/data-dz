import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, Camera, Clapperboard } from "lucide-react";
import { EtatErreur } from "@/components/EtatErreur";
import { Fenetre } from "@/components/profil/Fenetre";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { useLignesFiche } from "@/hooks/use-lignes-fiche";
import { cleGenre, compterFiltres, correspondAuFiltre, filmsDesLignes, type Film, type FiltreFilms, type ImageFilm } from "@/lib/cinema";
import { localeNombres } from "@/lib/fichiers";
import { urlPageFichier } from "@/lib/photos-wilayas";
import { chercher } from "@/lib/recherche-fiche";
import type { Fichier } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChampRechercheFiche } from "./ChampRechercheFiche";

/** Lignes entières sur 2, 3, 4 et 6 colonnes. */
const PAS = 12;

/** Copie hébergée par le site, sinon Commons, sinon rien : le fond dessiné reste visible. */
const Photo = ({ image, className, alt = "", presse = false }: { image: ImageFilm; className?: string; alt?: string; presse?: boolean }) => {
  const [essai, setEssai] = useState(0);
  const adresse = [image.adresse, image.secours][essai];
  if (!adresse) return null;
  return <img src={adresse} alt={alt} loading={presse ? "eager" : "lazy"} decoding="async" onError={() => setEssai((numero) => numero + 1)} className={className} />;
};

/** Affiche ou photo du film ; sinon une affiche dessinée avec son titre et, s'il existe, le portrait de qui l'a réalisé. */
const AfficheFilm = ({ film }: { film: Film }) => (
  <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-gradient-to-b from-emerald-800 to-gray-950 text-white">
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-3 text-center" aria-hidden>
      {film.portrait ? (
        <Photo image={film.portrait} className="h-20 w-20 rounded-full border-2 border-white/70 object-cover object-top sm:h-24 sm:w-24" />
      ) : (
        <Clapperboard className="h-9 w-9 opacity-60" />
      )}
      {/* Reste dessous : visible tant que l'image n'est pas chargée, ou si elle manque. */}
      <span className="line-clamp-5 break-words text-base font-extrabold leading-tight" dir="auto">
        {film.titre}
      </span>
    </span>
    {film.affiche && <Photo image={film.affiche} className="relative h-full w-full bg-gray-950 object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />}
    {film.prix.length > 0 && (
      <span className="absolute end-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow">
        <Award className="h-4 w-4" aria-hidden />
      </span>
    )}
  </span>
);

const DetailFilm = ({ film }: { film: Film }) => {
  const { t } = useTranslation();
  const image = film.affiche ?? film.portrait;
  const champs: [string, string][] = [
    ["annee", String(film.annee)],
    ["realisation", film.realisation],
    ["genre", [film.type === "Fiction" ? "" : t(`visuel.films.types.${cleGenre(film.type)}`), ...film.genres.map((genre) => t(`visuel.films.genres.${cleGenre(genre)}`, { defaultValue: genre }))].filter(Boolean).join(", ")],
    ["duree", film.duree ? t("visuel.films.minutes", { nombre: film.duree }) : ""],
    ["pays", film.pays.join(", ")],
  ];
  return (
    <div className="space-y-4 text-start">
      {film.autreTitre && (
        <p className="-mt-2 text-lg text-muted-foreground">
          <bdi lang={film.autreLangue}>{film.autreTitre}</bdi>
        </p>
      )}
      {image && (
        <figure>
          <Photo
            key={film.id}
            image={image}
            presse
            alt={film.affiche ? t(`visuel.films.${film.affiche.genre}`, { titre: film.titre }) : (film.portrait?.nom ?? "")}
            className={cn("mx-auto rounded-xl object-contain", film.affiche ? "max-h-[46dvh] max-w-full" : "max-h-48")}
          />
          <figcaption className="mt-2 text-center text-xs text-muted-foreground">
            {film.portrait && <span className="block font-medium text-foreground">{t("visuel.films.portrait", { nom: film.portrait.nom })}</span>}
            <Camera className="me-1 inline h-3 w-3" aria-hidden />
            <bdi>{[image.auteur ?? t("visuel.films.auteurInconnu"), image.licence, "Wikimedia Commons"].filter(Boolean).join(" · ")}</bdi>
          </figcaption>
        </figure>
      )}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        {champs
          .filter(([, valeur]) => valeur)
          .map(([cle, valeur]) => (
            <div key={cle} className="contents">
              <dt className="text-muted-foreground">{t(`visuel.films.champs.${cle}`)}</dt>
              <dd className="break-words font-medium">
                <bdi>{valeur}</bdi>
              </dd>
            </div>
          ))}
      </dl>
      {film.prix.length > 0 && (
        <div className="rounded-2xl bg-amber-50 p-4 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <h4 className="flex items-center gap-1.5 font-semibold">
            <Award className="h-4 w-4" aria-hidden />
            {t("visuel.films.champs.prix")}
          </h4>
          <ul className="mt-1 space-y-1 text-sm" lang="fr">
            {film.prix.map((prix) => (
              <li key={prix}>
                <bdi>{prix}</bdi>
              </li>
            ))}
          </ul>
        </div>
      )}
      {film.article && (
        <a href={film.article} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-400">
          {t("visuel.films.article")}
        </a>
      )}
    </div>
  );
};

/** « Cherche un film algérien » : par titre, réalisation, année ou genre ; les films qui ont une image d'abord. */
const RechercheFilms = ({ fichier }: { fichier: Fichier }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data: lignes, isError } = useLignesFiche(fichier);
  const films = useMemo(() => filmsDesLignes(lignes ?? [], langue), [lignes, langue]);
  const [terme, setTerme] = useState("");
  const [filtre, setFiltre] = useState<FiltreFilms>("tous");
  const [montres, setMontres] = useState(PAS);
  const [choisi, setChoisi] = useState<string | null>(null);
  const termeDiffere = useDeferredValue(terme.trim());
  const { trouves, approche } = useMemo(() => (termeDiffere ? chercher(films, termeDiffere) : { trouves: films, approche: false }), [films, termeDiffere]);
  const filtres = useMemo(() => compterFiltres(trouves), [trouves]);
  const actif = filtres.some((element) => element.filtre === filtre) ? filtre : "tous";
  const visibles = trouves.filter((film) => correspondAuFiltre(film, actif));
  const film = films.find(({ id }) => id === choisi) ?? null;
  const credites = films.flatMap((element) => (element.affiche ? [{ id: element.id, nom: element.titre, image: element.affiche as ImageFilm }] : []));
  const portraits = [...new Map(films.flatMap((element) => (element.portrait ? [[element.portrait.fichier, { id: element.portrait.fichier, nom: element.portrait.nom, image: element.portrait as ImageFilm }] as const] : []))).values()];
  const pret = films.length > 0;
  const nombre = (valeur: number) => valeur.toLocaleString(localeNombres(langue));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold md:text-2xl">{t("visuel.films.titre")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("visuel.films.aide")}</p>
      </div>
      <ChampRechercheFiche
        valeur={terme}
        onChange={(valeur) => {
          setTerme(valeur);
          setMontres(PAS);
        }}
        indication={t("visuel.films.chercher")}
        libelle={t("visuel.films.chercherLabel")}
        attente={Boolean(terme) && !pret && !isError}
      />
      {isError ? (
        <EtatErreur message={t("visuel.erreur")} />
      ) : (
        // La place de la galerie est gardée pendant le chargement : rien ne saute.
        <div className={cn("space-y-4", !pret && "min-h-[68rem] sm:min-h-[52rem]")}>
          {pret && filtres.length > 1 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label={t("visuel.films.filtrer")}>
              {filtres.map((element) => (
                <button
                  key={element.filtre}
                  type="button"
                  aria-pressed={element.filtre === actif}
                  onClick={() => {
                    setFiltre(element.filtre);
                    setMontres(PAS);
                  }}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                    element.filtre === actif ? "border-emerald-700 bg-emerald-700 text-white" : "border-border bg-card text-foreground hover:border-emerald-600"
                  )}
                >
                  {t(`visuel.films.filtres.${element.filtre}`)}
                  <span className="font-normal tabular-nums opacity-75">{nombre(element.nombre)}</span>
                </button>
              ))}
            </div>
          )}
          {pret && (
            <p role="status" className={cn("text-sm", approche ? "rounded-xl bg-amber-50 p-3 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "text-muted-foreground")}>
              {visibles.length === 0 ? t("visuel.films.aucun") : approche ? t("visuel.films.approche") : t("visuel.films.resultats", { count: visibles.length, nombre: nombre(visibles.length) })}
            </p>
          )}
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-6">
            {visibles.slice(0, montres).map((element, rang) => (
              // Téléphone : 3 lignes d'abord, pour garder la suite de la fiche à portée de doigt.
              <li key={element.id} className={cn("min-w-0", rang >= PAS / 2 && montres === PAS && visibles.length > PAS && "max-sm:hidden")}>
                <button type="button" onClick={() => setChoisi(element.id)} className="group block w-full rounded-xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2">
                  <AfficheFilm film={element} />
                  <span className="mt-2 line-clamp-2 break-words text-[15px] font-semibold leading-tight">
                    <bdi>{element.titre}</bdi>
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                    <bdi className="tabular-nums">{element.annee}</bdi> · <bdi>{element.realisation}</bdi>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {visibles.length > montres && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setMontres((total) => total + PAS)}>
                {t("visuel.films.plus")}
              </Button>
            </div>
          )}
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.films.note")}</p>
      {credites.length + portraits.length > 0 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium">{t("visuel.films.credits")}</summary>
          <ul className="mt-2 columns-1 gap-6 sm:columns-2 lg:columns-3">
            {[...credites, ...portraits].map(({ id, nom, image }) => (
              <li key={id} className="break-inside-avoid py-0.5">
                <bdi>{nom}</bdi> :{" "}
                <a href={urlPageFichier(image.fichier)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground" dir="auto">
                  {[image.auteur ?? t("visuel.films.auteurInconnu"), image.licence].filter(Boolean).join(" · ")}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <Fenetre ouverte={film !== null} onFermer={() => setChoisi(null)} titre={<bdi>{film?.titre}</bdi>}>
        {film && <DetailFilm film={film} />}
      </Fenetre>
    </div>
  );
};

export default RechercheFilms;
