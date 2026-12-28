import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import { useDefilementAuto } from "@/hooks/use-defilement-auto";
import { deNom } from "@/lib/wilayas";
import { chargerPhotosWilaya, fichiersWilaya, type PhotoWilaya } from "@/lib/photos-wilayas";
import { cn } from "@/lib/utils";

const HAUTEUR = "h-56 md:h-72";

/**
 * « {Wilaya} en images » : photos Wikimedia Commons de la wilaya et de son chef-lieu, côte à côte sur toute la
 * largeur (bande qui avance seule sur téléphone), avec auteur et licence sur chaque photo (lien vers sa page Commons). Rien n'est affiché si la wilaya n'a pas de photo.
 */
export const GaleriePhotosWilaya = ({ code, nom }: { code: string; nom: string }) => {
  const { t } = useTranslation();
  const fichiers = fichiersWilaya(code);
  const aDesPhotos = fichiers.length > 0;
  const section = useRef<HTMLElement>(null);
  const piste = useRef<HTMLUListElement>(null);
  useDefilementAuto(piste, section);
  // Photos qui n'ont pas pu se charger : si aucune ne reste, la section disparaît (pas de titre sur du vide).
  const [enEchec, setEnEchec] = useState<Set<string>>(() => new Set());
  const { data: photos } = useQuery({
    queryKey: ["photos-wilaya", code],
    queryFn: () => chargerPhotosWilaya(code),
    enabled: aDesPhotos,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
  });

  if (!aDesPhotos || (photos && photos.every((photo) => enEchec.has(photo.fichier)))) return null;

  const visibles = photos?.filter((photo) => !enEchec.has(photo.fichier));

  return (
    <section ref={section} className="mt-12" aria-labelledby="titre-photos">
      <div className="flex items-end justify-between gap-3">
        <h2 id="titre-photos" className="text-2xl font-bold tracking-tight md:text-3xl">
          {t("wilayas.photos.titre", { nom })}
        </h2>
        <p className="hidden text-xs text-muted-foreground md:block">{t("wilayas.photos.source")}</p>
      </div>
      <ul
        ref={piste}
        className="-mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] md:mx-0 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {visibles
          ? visibles.map((photo, indice) => (
              <li key={photo.fichier} className={cn("shrink-0 snap-start md:w-auto md:min-w-0 md:flex-1", visibles.length === 1 ? "w-full" : "w-[72%] min-[480px]:w-[46%]")}>
                <CartePhoto photo={photo} nom={nom} premiere={indice === 0} seule={visibles.length === 1} onEchec={() => setEnEchec((avant) => new Set(avant).add(photo.fichier))} />
              </li>
            ))
          : // Place gardée, sans rectangle gris : les photos apparaissent en fondu.
            <li className={cn("w-full shrink-0", HAUTEUR, fichiers.length === 1 && "md:h-96")} aria-hidden />}
      </ul>
      <p className="mt-1 text-xs text-muted-foreground md:hidden">{t("wilayas.photos.source")}</p>
    </section>
  );
};

const CartePhoto = ({ photo, nom, premiere, seule, onEchec }: { photo: PhotoWilaya; nom: string; premiere: boolean; seule: boolean; onEchec: () => void }) => {
  const { t } = useTranslation();
  const [chargee, setChargee] = useState(false);
  const [erreur, setErreur] = useState(false);
  if (erreur) return null;
  // Une photo en hauteur, seule, serait coupée en bandeau : elle garde une largeur raisonnable.
  const enHauteur = seule && Boolean(photo.largeur && photo.hauteur && photo.largeur < photo.hauteur * 1.2);

  return (
    <figure
      className={cn(
        "relative overflow-hidden rounded-2xl transition-opacity duration-500",
        chargee ? "opacity-100 shadow-sm" : "opacity-0",
        HAUTEUR,
        seule && !enHauteur && "md:h-96",
        enHauteur && "md:max-w-md"
      )}
    >
      <a href={photo.page} target="_blank" rel="noopener noreferrer" className="group block h-full" aria-label={t("wilayas.photos.voir", { nom, deNom: deNom(nom) })}>
        <img
          src={photo.vignette}
          alt={t("wilayas.photos.alt", { nom, deNom: deNom(nom) })}
          loading={premiere ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setChargee(true)}
          onError={() => {
            setErreur(true);
            onEchec();
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 text-[11px] text-white/90">
          <span className="min-w-0 truncate">
            {photo.auteur ? `© ${photo.auteur}` : t("wilayas.photos.commons")}
            {photo.licence && ` · ${photo.licence}`}
          </span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
        </figcaption>
      </a>
    </figure>
  );
};
