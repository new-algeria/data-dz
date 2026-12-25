import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IconeAliment } from "@/components/IconeAliment";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLangue } from "@/hooks/use-langue";
import type { Ligne } from "@/lib/detecterVisuel";
import { localeNombres } from "@/lib/fichiers";
import { relevesDePrix, type Quantite } from "@/lib/liste-prix";
import { cn } from "@/lib/utils";

/** Produits montrés avant « Afficher les N produits ». */
const PRODUITS_VISIBLES = 12;

/** Relevé de prix en liste : icône, produit, quantité, prix de détail (en grand) et de gros, par rayon. */
export const ListePrix = ({ lignes }: { lignes: Ligne[] }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const releves = useMemo(() => relevesDePrix(lignes), [lignes]);
  const [code, setCode] = useState<string | null>(null);
  const [rayon, setRayon] = useState<string | null>(null);
  const [tout, setTout] = useState(false);

  const releve = releves.find((element) => element.code === code) ?? releves[0];
  if (!releve) return <p className="py-8 text-center text-sm text-muted-foreground">{t("visuel.aucuneValeur")}</p>;

  const rayonActif = rayon && releve.categories.includes(rayon) ? rayon : null;
  const produits = releve.produits.filter((produit) => !rayonActif || produit.categorie === rayonActif);
  const visibles = tout ? produits : produits.slice(0, PRODUITS_VISIBLES);
  const locale = localeNombres(langue);
  const enDinars = (nombre: number) => t("visuel.prix.da", { nombre: nombre.toLocaleString(locale) });
  const texteQuantite = (quantite: Quantite) => (quantite.genre === "texte" ? quantite.texte : t(`visuel.prix.le.${quantite.genre}`));
  const nomWilaya = (element: typeof releve) => (langue === "ar" && element.wilayaAr) || element.wilaya;
  const date = new Date(`${releve.date}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="me-auto min-w-0 text-base font-semibold leading-snug">{t("visuel.prix.titre", { wilaya: nomWilaya(releve), date })}</h3>
        {releves.length > 1 && (
          <Select value={releve.code} onValueChange={setCode}>
            <SelectTrigger className="h-9 w-auto min-w-[10rem]" aria-label={t("visuel.prix.wilaya")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {releves.map((element) => (
                <SelectItem key={element.code} value={element.code}>
                  {nomWilaya(element)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {releve.categories.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("visuel.prix.categories")}>
          {[null, ...releve.categories].map((nom) => (
            <button
              key={nom ?? ""}
              type="button"
              aria-pressed={nom === rayonActif}
              onClick={() => setRayon(nom)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                nom === rayonActif ? "border-emerald-700 bg-emerald-700 text-white" : "border-border bg-card text-foreground hover:bg-accent"
              )}
            >
              {nom ?? t("visuel.prix.tous")}
            </button>
          ))}
        </div>
      )}

      <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((produit, indice) => (
          <li key={`${produit.nom}-${indice}`} className="flex items-center gap-3 border-b border-border/60 py-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted/60">
              <IconeAliment nom={produit.nom} className="h-7 w-7" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="line-clamp-2 text-sm font-medium">
                <bdi>{produit.nom}</bdi>
              </span>
              {produit.quantite && <span className="text-xs text-muted-foreground">{texteQuantite(produit.quantite)}</span>}
            </span>
            <span className="shrink-0 text-end leading-tight">
              <span className="block text-base font-semibold tabular-nums">
                {produit.detail === null ? "–" : enDinars(produit.detail)}
                <span className="sr-only"> ({t("visuel.prix.detail")})</span>
              </span>
              {produit.gros !== null && <span className="text-xs tabular-nums text-muted-foreground">{t("visuel.prix.gros", { prix: enDinars(produit.gros) })}</span>}
            </span>
          </li>
        ))}
      </ul>

      {produits.length > PRODUITS_VISIBLES && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" aria-expanded={tout} onClick={() => setTout((etat) => !etat)}>
            {tout ? t("visuel.prix.reduire") : t("visuel.prix.afficher", { nombre: produits.length })}
          </Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t("visuel.prix.note")}</p>
    </div>
  );
};
