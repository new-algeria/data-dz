import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useDefilementAuto } from "@/hooks/use-defilement-auto";
import { useLangue } from "@/hooks/use-langue";
import { specialitesWilaya, type Specialite } from "@/lib/specialites-wilayas";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";

/** « Ce qui fait Oran » : un plat, une musique, un lieu… avec sa photo et sa source. Rien pour une wilaya sans anecdote. */
export const SpecialitesWilaya = ({ code, nom }: { code: string; nom: string }) => {
  const { t } = useTranslation();
  const specialites = specialitesWilaya(code);
  if (specialites.length === 0) return null;
  // Cinq cartes : deux grandes, puis trois. Sinon, une seule rangée.
  const cinq = specialites.length === 5;
  return (
    <SectionCarrousel id="titre-specialites" titre={t("wilayas.specialites.titre", { nom })} className="mt-12" grille={cn("md:gap-5", cinq ? "md:grid-cols-6" : specialites.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2", specialites.length === 4 && "lg:grid-cols-4")}>
      {specialites.map((specialite, rang) => (
        <CarteSpecialite key={specialite.id} specialite={specialite} seule={specialites.length === 1} grande={cinq && rang < 2} className={cinq ? (rang < 2 ? "md:col-span-3" : "md:col-span-2") : undefined} />
      ))}
    </SectionCarrousel>
  );
};

/** Une section de cartes : carrousel qui avance seul sur téléphone, grille à partir de `md` (`grille` : ses colonnes). */
export const SectionCarrousel = ({ id, titre, grille, className, children }: { id: string; titre: string; grille: string; className?: string; children: ReactNode }) => {
  const section = useRef<HTMLElement>(null);
  const piste = useRef<HTMLUListElement>(null);
  useDefilementAuto(piste, section);
  return (
    <section ref={section} className={className} aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-bold tracking-tight md:text-3xl">
        {titre}
      </h2>
      <ul
        ref={piste}
        className={cn(
          "-mx-4 mt-5 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-0",
          grille
        )}
      >
        {children}
      </ul>
    </section>
  );
};

/** Une photo qui ne se charge pas laisse la place au nom, en grand, dans l'autre écriture. `grande` : carte deux fois plus large. */
const CarteSpecialite = ({ specialite, seule, grande, className }: { specialite: Specialite; seule: boolean; grande: boolean; className?: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [echec, setEchec] = useState(false);
  const { photo, source } = specialite;
  return (
    <li className={cn("flex shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-gray-800 md:w-auto", seule ? "w-full" : "w-[72%] min-[480px]:w-[46%]", className)}>
      {photo && echec && (
        <div className={cn("flex aspect-[4/3] items-center justify-center bg-emerald-900 p-6 text-center text-3xl font-extrabold text-white", grande && "md:aspect-[2/1]")} aria-hidden>
          <span lang={langue === "ar" ? "fr" : "ar"} dir="auto">
            {langue === "ar" ? specialite.titre.fr : specialite.titre.ar}
          </span>
        </div>
      )}
      {photo && !echec && (
        <figure className={cn("relative aspect-[4/3] overflow-hidden bg-gray-200 dark:bg-white/10", grande && "md:aspect-[2/1]")}>
          <img
            src={photo.image}
            alt={texteTraduit(specialite.titre, langue)}
            loading="lazy"
            decoding="async"
            onError={() => setEchec(true)}
            className="h-full w-full object-cover"
            style={{ objectPosition: photo.cadrage }}
          />
          <CreditImage {...photo} />
        </figure>
      )}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">{texteTraduit(specialite.titre, langue)}</h3>
        <p className="mt-1.5 leading-relaxed text-gray-600 dark:text-gray-300">{texteTraduit(specialite.texte, langue)}</p>
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="mt-auto pt-3 text-xs text-muted-foreground hover:underline">
          {t("wilayas.specialites.source", { nom: source.nom })}
        </a>
      </div>
    </li>
  );
};

/** Auteur et licence, en petit dans le coin de la photo (obligatoire pour les licences libres). */
export const CreditImage = ({ auteur, licence, page, className }: { auteur: string; licence: string | null; page: string | null; className?: string }) => {
  const texte = `${licence === "Public domain" ? "" : "© "}${auteur}${licence ? ` · ${licence}` : ""}`;
  const classes = cn("absolute bottom-2 right-2 rtl:left-2 rtl:right-auto max-w-[80%] truncate rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white/90", className);
  return page ? (
    <a href={page} dir="ltr" target="_blank" rel="noopener noreferrer" className={cn(classes, "hover:bg-black/70")}>
      {texte}
    </a>
  ) : (
    <span dir="ltr" className={classes}>
      {texte}
    </span>
  );
};
