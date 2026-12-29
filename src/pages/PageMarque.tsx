import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, ImageDown, Mail, Package, ThumbsDown, ThumbsUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { DrapeauAlgerie } from "@/components/DrapeauAlgerie";
import { chargerStatistiques } from "@/lib/catalogue";
import { EMAIL_CONTACT } from "@/lib/contact";
import { albumPossible, enregistrerDansAlbum } from "@/lib/enregistrer-images";
import { routes } from "@/lib/routes";
import {
  APERCUS,
  ARCHIVE_MARQUE,
  COULEURS,
  LOGOS,
  MASCOTTE,
  RESEAUX,
  VIDEOS,
  encreSur,
  formatFichier,
  listeCouleurs,
  urlMarque,
  videoTransparenteLisible,
  type FichierMarque,
  type FondMarque,
  type VideoMarque,
} from "@/lib/marque";

/** Damier gris clair des images à fond transparent. */
const DAMIER: CSSProperties = {
  backgroundColor: "#ffffff",
  backgroundImage:
    "linear-gradient(45deg,#e5e7eb 25%,transparent 25%),linear-gradient(-45deg,#e5e7eb 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e5e7eb 75%),linear-gradient(-45deg,transparent 75%,#e5e7eb 75%)",
  backgroundSize: "20px 20px",
  backgroundPosition: "0 0,0 10px,10px -10px,-10px 0",
};

const STYLE_FOND: Record<FondMarque, CSSProperties> = {
  clair: { backgroundColor: "#ffffff" },
  sombre: { backgroundColor: "#121419" },
  damier: DAMIER,
  photo: { backgroundColor: "#ffffff" },
};

/** Copie un texte et le confirme par un message éphémère. */
function useCopie() {
  const { t } = useTranslation();
  const [copie, setCopie] = useState<string | null>(null);
  const copier = async (cle: string, texte: string) => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(cle);
      toast.success(t("marque.copie"));
      window.setTimeout(() => setCopie((actuelle) => (actuelle === cle ? null : actuelle)), 2000);
    } catch {
      toast.error(t("marque.copieImpossible"));
    }
  };
  return { copie, copier };
}

/**
 * iPhone et iPad : enregistre des images dans Photos par le menu de partage d'Apple (« Enregistrer l'image »).
 * `possible` reste faux ailleurs, où le lien de téléchargement ordinaire suffit.
 */
function useAlbum() {
  const { t } = useTranslation();
  const [possible, setPossible] = useState(false);
  useEffect(() => setPossible(albumPossible()), []);
  const enregistrer = async (fichiers: FichierMarque[]) => {
    const resultat = await enregistrerDansAlbum(fichiers.map(({ fichier }) => ({ url: urlMarque(fichier), nom: fichier })));
    if (resultat === "a-refaire") toast(t("marque.album.refaire"));
    if (resultat === "impossible") toast.error(t("marque.album.erreur"));
  };
  return { possible, enregistrer };
}

type Album = ReturnType<typeof useAlbum>;

/** « Télécharger », ou « Enregistrer » dans Photos sur iPhone et iPad. */
const BoutonImage = ({ fichier, album, className = "" }: { fichier: FichierMarque; album: Album; className?: string }) => {
  const { t } = useTranslation();
  const Icone = album.possible ? ImageDown : Download;
  const surClic = (evenement: MouseEvent) => {
    if (!album.possible) return;
    evenement.preventDefault();
    void album.enregistrer([fichier]);
  };
  return (
    <a
      href={urlMarque(fichier.fichier)}
      download={fichier.fichier}
      onClick={surClic}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-foreground px-3 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ${className}`}
    >
      <Icone className="h-4 w-4" aria-hidden />
      {t(album.possible ? "marque.album.enregistrer" : "marque.telecharger")}
    </a>
  );
};

const BoutonCopier = ({ actif, onClick, libelle }: { actif: boolean; onClick: () => void; libelle?: string }) => {
  const { t } = useTranslation();
  const Icone = actif ? Check : Copy;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
    >
      <Icone className={`h-4 w-4 ${actif ? "text-emerald-600" : "text-muted-foreground"}`} aria-hidden />
      {libelle ?? (actif ? t("marque.copie") : t("marque.copier"))}
    </button>
  );
};

/** Carte d'un fichier du kit : aperçu sur son fond, nom, usage, taille et bouton de téléchargement. */
const CarteFichier = ({ fichier, album, large = false }: { fichier: FichierMarque; album: Album; large?: boolean }) => {
  const { t } = useTranslation();
  const url = urlMarque(fichier.fichier);
  return (
    <figure className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div
        className={`relative flex items-center justify-center border-b border-border ${large ? "aspect-[1200/630]" : "h-40 p-5 sm:h-56 sm:p-6"}`}
        style={STYLE_FOND[fichier.fond]}
      >
        <img
          src={url}
          alt={t(`marque.fichiers.${fichier.id}.nom`)}
          loading="lazy"
          width={fichier.largeur}
          height={fichier.hauteur}
          className={fichier.fond === "photo" ? "absolute inset-0 h-full w-full object-cover" : "h-full w-full object-contain"}
        />
      </div>
      <figcaption className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex-1">
          <p className="font-semibold text-foreground">{t(`marque.fichiers.${fichier.id}.nom`)}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`marque.fichiers.${fichier.id}.usage`)}</p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-muted-foreground" dir="ltr">
            {formatFichier(fichier.fichier)} · {fichier.largeur} × {fichier.hauteur} px
          </span>
          <BoutonImage fichier={fichier} album={album} />
        </div>
      </figcaption>
    </figure>
  );
};

/** Carte d'une story, du post ou du sticker : image entière au format d'une story, bouton sur toute la largeur. */
const CarteReseau = ({ fichier, album }: { fichier: FichierMarque; album: Album }) => {
  const { t } = useTranslation();
  const nom = t(`marque.fichiers.${fichier.id}.nom`);
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="flex aspect-[9/16] items-center justify-center border-b border-border bg-muted" style={fichier.fond === "damier" ? DAMIER : undefined}>
        <img
          src={urlMarque(fichier.fichier)}
          alt={nom}
          loading="lazy"
          width={fichier.largeur}
          height={fichier.hauteur}
          className={`h-full w-full object-contain ${fichier.fond === "damier" ? "p-4" : ""}`}
        />
      </div>
      <figcaption className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex-1">
          <p className="font-semibold leading-snug text-foreground">{nom}</p>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{t(`marque.fichiers.${fichier.id}.usage`)}</p>
        </div>
        <BoutonImage fichier={fichier} album={album} className="w-full" />
      </figcaption>
    </figure>
  );
};

const BOUTON_TELECHARGER =
  "inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2";

/** Carte du logo animé : lecture en boucle (image fixe sous WebKit ou avec « réduire les animations »), WebM et MOV. */
const CarteVideo = ({ video }: { video: VideoMarque }) => {
  const { t } = useTranslation();
  const [lisible] = useState(
    () =>
      typeof window !== "undefined" &&
      videoTransparenteLisible(navigator.userAgent) &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const nom = t(`marque.fichiers.${video.id}.nom`);
  return (
    <figure className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="flex h-40 items-center justify-center border-b border-border p-5 sm:h-56 sm:p-6" style={STYLE_FOND[video.fond]}>
        {lisible ? (
          <video
            src={urlMarque(video.webm)}
            poster={urlMarque(video.affiche)}
            width={video.largeur}
            height={video.hauteur}
            autoPlay
            loop
            muted
            playsInline
            aria-label={nom}
            className="h-full w-full object-contain"
          />
        ) : (
          <img src={urlMarque(video.affiche)} alt={nom} loading="lazy" width={video.largeur} height={video.hauteur} className="h-full w-full object-contain" />
        )}
      </div>
      <figcaption className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex-1">
          <p className="font-semibold text-foreground">{nom}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`marque.fichiers.${video.id}.usage`)}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-muted-foreground" dir="ltr">
            {video.largeur} × {video.hauteur} px · 3,5 s
          </span>
          <div className="flex flex-wrap gap-2">
            <a href={urlMarque(video.webm)} download={video.webm} className={`${BOUTON_TELECHARGER} bg-foreground text-background`}>
              <Download className="h-4 w-4" aria-hidden />
              {t("marque.videos.webm")}
            </a>
            <a href={urlMarque(video.mov)} download={video.mov} className={`${BOUTON_TELECHARGER} border border-border bg-background text-foreground`}>
              <Download className="h-4 w-4" aria-hidden />
              {t("marque.videos.mov")}
            </a>
          </div>
        </div>
      </figcaption>
    </figure>
  );
};

const EnTeteSection = ({ id, titre, texte }: { id: string; titre: string; texte?: string }) => (
  <div className="mb-6">
    <h2 id={id} className="text-2xl font-bold tracking-tight text-foreground">{titre}</h2>
    {texte && <p className="mt-1.5 max-w-2xl text-muted-foreground">{texte}</p>}
  </div>
);

/** Chiffres du jour, lus dans l'API (rien d'écrit en dur) ; masqués si l'API ne répond pas. */
const ChiffresDuJour = () => {
  const { t, i18n } = useTranslation();
  const { data, isError } = useQuery({ queryKey: ["statistiques"], queryFn: chargerStatistiques });
  if (isError) return null;
  const nombre = new Intl.NumberFormat(i18n.language);
  const date = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const chiffres = [
    { valeur: data?.nbDonnees, libelle: t("marque.enBref.donnees") },
    { valeur: data?.totalLignes, libelle: t("marque.enBref.lignes") },
    { valeur: data?.nbMembres, libelle: t("marque.enBref.membres") },
  ];
  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
      <p className="text-sm font-semibold text-foreground">{t("marque.enBref.chiffres", { date })}</p>
      <dl className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
        {chiffres.map(({ valeur, libelle }) => (
          <div key={libelle} className="min-w-0">
            <dt className="sr-only">{libelle}</dt>
            <dd className="text-3xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
              {valeur === undefined ? <span className="inline-block h-7 w-16 animate-pulse rounded-lg bg-muted" /> : nombre.format(valeur)}
            </dd>
            <dd className="mt-0.5 text-sm text-muted-foreground" aria-hidden>{libelle}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">{t("marque.enBref.noteChiffres")}</p>
    </div>
  );
};

/**
 * /brand : kit média de data-dz pour la presse et les partenaires (logos, couleurs, règles, mascotte,
 * images de partage, textes de présentation). Fichiers dans public/media-kit/ (voir src/lib/marque.ts).
 */
const PageMarque = () => {
  const { t } = useTranslation();
  const { copie, copier } = useCopie();
  const album = useAlbum();
  const faire = t("marque.regles.faire.liste", { returnObjects: true }) as string[];
  const eviter = t("marque.regles.eviter.liste", { returnObjects: true }) as string[];
  const lienContact = `mailto:${EMAIL_CONTACT}?subject=${encodeURIComponent(t("marque.contact.sujet"))}`;
  const citation = t("marque.citer.exemple", { source: t("marque.citer.sourceExemple") });
  const nomCouleur = (id: string) => t(`marque.couleurs.${id}`);

  const textes = [
    { cle: "court", libelle: t("marque.enBref.labelCourt"), texte: t("marque.enBref.court") },
    { cle: "long", libelle: t("marque.enBref.labelLong"), texte: t("marque.enBref.long") },
  ];

  return (
    <>
      <CustomMetaTags title={t("marque.metaTitre")} description={t("marque.metaDescription")} path={routes.marque} />
      <Navbar />
      <main className="bg-muted/30">
        {/* Hero */}
        <section className="relative overflow-hidden px-4 pb-12 pt-28 sm:pt-32">
          <div className="pointer-events-none absolute -top-24 start-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl rtl:translate-x-1/2" aria-hidden />
          <div className="relative mx-auto max-w-3xl text-center">
            <div className="relative mx-auto mb-6 w-fit">
              <img src={urlMarque("data-dz-logo.png")} alt="data-dz" width={1586} height={576} className="h-20 w-auto max-w-full dark:hidden sm:h-24" />
              <img src={urlMarque("data-dz-logo-clair.png")} alt="data-dz" width={1586} height={576} className="hidden h-20 w-auto max-w-full dark:block sm:h-24" />
              <DrapeauAlgerie className="absolute -end-2 top-4 h-5 w-8 rotate-12 rounded shadow-md rtl:-rotate-12" />
            </div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700 rtl:tracking-normal dark:text-emerald-400">{t("marque.surtitre")}</p>
            <h1 className="text-[clamp(2rem,6vw,3.25rem)] font-extrabold leading-[1.08] tracking-tight text-foreground">{t("marque.titre")}</h1>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{t("marque.texte")}</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={urlMarque(ARCHIVE_MARQUE)}
                download={ARCHIVE_MARQUE}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-700 to-emerald-600 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-900/25 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                <Package className="h-5 w-5" aria-hidden />
                {t("marque.toutTelecharger")}
              </a>
              <a
                href={lienContact}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-6 py-3.5 text-base font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <Mail className="h-5 w-5" aria-hidden />
                {t("marque.contactPresse")}
              </a>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("marque.contenuArchive")}</p>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-16 px-4 pb-20">
          {/* En bref */}
          <section aria-labelledby="marque-en-bref">
            <EnTeteSection id="marque-en-bref" titre={t("marque.enBref.titre")} texte={t("marque.enBref.texte")} />
            <div className="grid items-start gap-4 lg:grid-cols-[1fr_minmax(0,22rem)]">
              <div className="space-y-4">
                {textes.map(({ cle, libelle, texte }) => (
                  <div key={cle} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-foreground">{libelle}</p>
                      <BoutonCopier actif={copie === cle} onClick={() => copier(cle, texte)} />
                    </div>
                    <p className="leading-relaxed text-muted-foreground">{texte}</p>
                  </div>
                ))}
              </div>
              <ChiffresDuJour />
            </div>
          </section>

          {/* Logos */}
          <section aria-labelledby="marque-logos">
            <EnTeteSection id="marque-logos" titre={t("marque.logos.titre")} texte={t("marque.logos.texte")} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {LOGOS.map((fichier) => (
                <CarteFichier key={fichier.id} fichier={fichier} album={album} />
              ))}
            </div>
          </section>

          {/* Stories, post et sticker */}
          <section id="stories" aria-labelledby="marque-reseaux" className="scroll-mt-24">
            <EnTeteSection id="marque-reseaux" titre={t("marque.reseaux.titre")} texte={t("marque.reseaux.texte")} />
            {album.possible && (
              <div className="-mt-2 mb-6">
                <button
                  type="button"
                  onClick={() => void album.enregistrer(RESEAUX)}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl bg-emerald-700 px-5 font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
                >
                  <ImageDown className="h-5 w-5" aria-hidden />
                  {t("marque.album.tout", { nombre: RESEAUX.length })}
                </button>
                <p className="mt-2 text-sm text-muted-foreground">{t("marque.album.aide")}</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {RESEAUX.map((fichier) => (
                <CarteReseau key={fichier.id} fichier={fichier} album={album} />
              ))}
            </div>
          </section>

          {/* Logo animé */}
          <section aria-labelledby="marque-videos">
            <EnTeteSection id="marque-videos" titre={t("marque.videos.titre")} texte={t("marque.videos.texte")} />
            <div className="grid gap-4 sm:grid-cols-2">
              {VIDEOS.map((video) => (
                <CarteVideo key={video.id} video={video} />
              ))}
            </div>
          </section>

          {/* Couleurs */}
          <section aria-labelledby="marque-couleurs">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="marque-couleurs" className="text-2xl font-bold tracking-tight text-foreground">{t("marque.couleurs.titre")}</h2>
                <p className="mt-1.5 text-muted-foreground">{t("marque.couleurs.texte")}</p>
              </div>
              <BoutonCopier actif={copie === "couleurs"} onClick={() => copier("couleurs", listeCouleurs(nomCouleur))} libelle={t("marque.couleurs.toutCopier")} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
              {COULEURS.map(({ id, hex }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => copier(id, hex)}
                  aria-label={`${nomCouleur(id)} ${hex}, ${t("marque.copier")}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-start shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 motion-reduce:transition-none"
                >
                  <span className="flex h-24 shrink-0 items-end justify-between p-3" style={{ backgroundColor: hex, color: encreSur(hex) }}>
                    <span className="text-lg font-semibold tabular-nums" dir="ltr">{hex}</span>
                    {copie === id ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />}
                  </span>
                  <span className="block p-3">
                    <span className="block text-sm font-semibold text-foreground">{nomCouleur(id)}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{t(`marque.couleurs.usages.${id}`)}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Règles */}
          <section aria-labelledby="marque-regles">
            <EnTeteSection id="marque-regles" titre={t("marque.regles.titre")} texte={t("marque.regles.nom")} />
            <div className="grid gap-4 md:grid-cols-2">
              {[
                { cle: "faire", liste: faire, Icone: ThumbsUp, classe: "text-emerald-700 dark:text-emerald-400" },
                { cle: "eviter", liste: eviter, Icone: ThumbsDown, classe: "text-rose-600 dark:text-rose-400" },
              ].map(({ cle, liste, Icone, classe }) => (
                <div key={cle} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                  <h3 className={`flex items-center gap-2 font-semibold ${classe}`}>
                    <Icone className="h-5 w-5" aria-hidden />
                    {t(`marque.regles.${cle}.titre`)}
                  </h3>
                  <ul className="mt-4 space-y-2.5">
                    {liste.map((element) => (
                      <li key={element} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
                        <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${cle === "faire" ? "bg-emerald-600" : "bg-rose-500"}`} aria-hidden />
                        {element}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Mascotte */}
          <section aria-labelledby="marque-mascotte">
            <EnTeteSection id="marque-mascotte" titre={t("marque.mascotte.titre")} texte={t("marque.mascotte.texte")} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MASCOTTE.map((fichier) => (
                <CarteFichier key={fichier.id} fichier={fichier} album={album} />
              ))}
            </div>
          </section>

          {/* Images de partage */}
          <section aria-labelledby="marque-apercus">
            <EnTeteSection id="marque-apercus" titre={t("marque.apercus.titre")} texte={t("marque.apercus.texte")} />
            <div className="grid gap-4 md:grid-cols-2">
              {APERCUS.map((fichier) => (
                <CarteFichier key={fichier.id} fichier={fichier} album={album} large />
              ))}
            </div>
          </section>

          {/* Citer */}
          <section aria-labelledby="marque-citer" className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <h2 id="marque-citer" className="text-xl font-bold tracking-tight text-foreground">{t("marque.citer.titre")}</h2>
            <p className="mt-1.5 text-muted-foreground">{t("marque.citer.texte")}</p>
            <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-medium text-foreground">{citation}</p>
              <BoutonCopier actif={copie === "citation"} onClick={() => copier("citation", citation)} />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t("marque.citer.note")}</p>
          </section>

          {/* Contact */}
          <section aria-labelledby="marque-contact" className="text-center">
            <h2 id="marque-contact" className="text-2xl font-bold tracking-tight text-foreground">{t("marque.contact.titre")}</h2>
            <p className="mx-auto mt-2 max-w-xl text-muted-foreground">{t("marque.contact.texte")}</p>
            <a href={lienContact} className="mt-5 inline-flex items-center gap-2 text-lg font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              <Mail className="h-5 w-5" aria-hidden />
              {EMAIL_CONTACT}
            </a>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default PageMarque;
