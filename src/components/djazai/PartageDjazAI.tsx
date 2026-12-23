import { useState } from "react";
import { Check, Copy, Download, LoaderCircle, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { URL_SITE_PUBLIC } from "@/components/MetaTags";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ErreurApi } from "@/lib/api";
import { creerPartage, urlImagePartage, type APartager } from "@/lib/djazai";
import { routes } from "@/lib/routes";

const LogoWhatsApp = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
    <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.66-1.6-.91-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.42.25-.7.25-1.29.18-1.41-.07-.13-.27-.2-.57-.35M12.05 21.78h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.5-5.26c0-5.45 4.43-9.88 9.88-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.33.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45h.01c6.55 0 11.89-5.34 11.89-11.9a11.82 11.82 0 0 0-3.49-8.41" />
  </svg>
);

/**
 * « Partager » sous une réponse de DjazAI : un mot d'explication (la page est publique, sans nom), puis le lien et
 * l'image. Sur téléphone, l'image part directement vers Instagram ou WhatsApp par le menu de partage.
 */
export const BoutonPartageDjazAI = ({ reponse }: { reponse: APartager }) => {
  const { t } = useTranslation();
  const [id, setId] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<"lien" | "image" | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);
  const [imagePrete, setImagePrete] = useState(false);
  const lien = id ? `${URL_SITE_PUBLIC}${routes.reponsePartagee(id)}?lng=${reponse.langue}` : "";
  const partageNatif = typeof navigator !== "undefined" && "share" in navigator;

  const creer = async () => {
    setEnCours("lien");
    setErreur(null);
    try {
      setId(await creerPartage(reponse));
    } catch (raison) {
      setErreur(t(raison instanceof ErreurApi && raison.code === "share_removed" ? "ia.partage.retiree" : "ia.partage.erreur"));
    } finally {
      setEnCours(null);
    }
  };

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(lien);
      setCopie(true);
      window.setTimeout(() => setCopie(false), 2000);
    } catch {
      toast.error(t("ia.partage.erreurCopie"));
    }
  };

  const envoyerImage = async () => {
    if (!id) return;
    setEnCours("image");
    try {
      const reponseImage = await fetch(urlImagePartage(id, "post"));
      if (!reponseImage.ok) throw new Error(String(reponseImage.status));
      const fichier = new File([await reponseImage.blob()], `djazai-${id}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [fichier] }) && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ files: [fichier] });
        return;
      }
      const url = URL.createObjectURL(fichier);
      const ancre = document.createElement("a");
      ancre.href = url;
      ancre.download = fichier.name;
      ancre.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (raison) {
      // Menu de partage refermé par le visiteur : ce n'est pas une erreur.
      if ((raison as Error).name !== "AbortError") toast.error(t("ia.partage.erreurImage"));
    } finally {
      setEnCours(null);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:border-[#2f80ed]/50 hover:bg-[#2f80ed]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f80ed]"
        >
          <Share2 className="h-3.5 w-3.5 text-[#2f80ed]" aria-hidden />
          {t("ia.partage.bouton")}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-2rem)] max-w-md gap-4 overflow-y-auto rounded-2xl p-5">
        <DialogHeader className="space-y-1.5 text-start">
          <DialogTitle className="pe-8 text-start text-lg font-bold">{t(id ? "ia.partage.titrePret" : "ia.partage.titre")}</DialogTitle>
          <DialogDescription className="text-start leading-relaxed">{t(id ? "ia.partage.textePret" : "ia.partage.texte")}</DialogDescription>
        </DialogHeader>
        {!id ? (
          <>
            <p dir="auto" className="line-clamp-4 rounded-xl bg-muted px-4 py-3 text-sm font-medium text-foreground">{reponse.question}</p>
            {erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
            <Button type="button" onClick={() => void creer()} disabled={enCours !== null} className="h-11 w-full gap-2 bg-[#1f6fd6] text-white hover:bg-[#195db5]">
              {enCours ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
              {t("ia.partage.creer")}
            </Button>
          </>
        ) : (
          <>
            <div className="relative aspect-[1200/630] w-full overflow-hidden rounded-xl bg-[#0c2547]">
              {!imagePrete && <LoaderCircle className="absolute inset-0 m-auto h-6 w-6 animate-spin text-white/70" aria-hidden />}
              <img
                src={urlImagePartage(id)}
                alt={t("ia.partage.altImage")}
                onLoad={() => setImagePrete(true)}
                className={imagePrete ? "h-full w-full animate-in fade-in duration-300" : "h-full w-full opacity-0"}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button asChild className="h-11 gap-2 bg-[#1b8f4d] text-white hover:bg-[#15753e]">
                <a href={`https://wa.me/?text=${encodeURIComponent(`${reponse.question}\n${lien}`)}`} target="_blank" rel="noopener noreferrer">
                  <LogoWhatsApp />
                  WhatsApp
                </a>
              </Button>
              <Button type="button" variant="outline" onClick={() => void envoyerImage()} disabled={enCours !== null} className="h-11 gap-2">
                {enCours === "image" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
                {t("ia.partage.image")}
              </Button>
              <Button type="button" variant="outline" onClick={() => void copier()} className={partageNatif ? "h-11 gap-2" : "col-span-2 h-11 gap-2"}>
                {copie ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                {t(copie ? "ia.partage.copie" : "ia.partage.copier")}
              </Button>
              {partageNatif && (
                <Button type="button" variant="outline" onClick={() => void navigator.share({ title: reponse.question, url: lien }).catch(() => {})} className="h-11 gap-2">
                  <Share2 className="h-4 w-4" aria-hidden />
                  {t("ia.partage.autre")}
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
