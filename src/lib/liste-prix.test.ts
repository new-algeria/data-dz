import { describe, expect, it } from "vitest";

import { urlIconeAliment } from "./icones-aliments";
import { estReleveDePrix, nomEtQuantite, relevesDePrix } from "./liste-prix";

// Libellés exacts du relevé de Jijel (novembre 2026).
const PRODUITS = ["Abricot sec 1Kg", "Ail sec 1Kg", "Amandes 1Kg", "Betterave 1Kg", "Cafe 1Kg", "Carotte 1Kg", "Concentre de tomate 800 grs", "Concombre 1Kg", "Courgette 1Kg", "couscous ordinaire 1kg", "Dattes 1Kg", "Eau minerale 1.5 L", "Farine 1 Kg", "Farine infantile 250 grs", "Haricot vert 1Kg", "Haricots secs 1Kg", "Huiles alimentaires 5 L", "Lait en poudre adultes 500 grs", "Lait en poudre infantile 500 grs", "Lentilles 1Kg", "Levure seche 500 grs", "Melons 1Kg", "Navet 1Kg", "Oeufs 1Unite", "Oignon sec 1Kg", "Oranges 1Kg", "Pates alimentaires 1Kg", "Piment 1Kg", "Pois chiches 1Kg", "Poisson sardine 1Kg", "Poivron 1Kg", "Pommes locales 1Kg", "Pruneaux 1Kg", "Raisin 1Kg", "Raisin sec 1Kg", "Riz 1Kg", "Salade 1Kg", "Semoule superieure 25 kg", "Sucre blanc 1 Kg", "The 1Kg", "Thon entier (3p * 65 grs) 3p * 65 grs = 195 grs", "thon miettes (3p * 65 grs)", "Tomate fraiche 1Kg", "Viande blanche locale (poulet) 1 Kg", "Viande bovine importée sous vide 1 Kg", "Viande bovine locale 1Kg", "Viande bovines fraiches importée carcasse 1 Kg", "Viande ovine locale 1Kg"];

const ligne = (produit: string, date = "2026-11-11", plus = {}) => ({
  date_observation: date, code_wilaya: "18", wilaya: "Jijel", wilaya_ar: "جيجل", produit, categorie: "Produits d&rsquo;épicerie", prix_gros_da: 90, prix_detail_da: 100, ...plus,
});

describe("liste des prix", () => {
  it("reconnaît un relevé de prix à ses colonnes", () => {
    expect(estReleveDePrix(Object.keys(ligne("Riz 1Kg")))).toBe(true);
    expect(estReleveDePrix(["annee", "indicateur", "valeur"])).toBe(false);
  });

  it("sépare le nom et la quantité", () => {
    expect(nomEtQuantite("Ail sec 1Kg")).toEqual({ nom: "Ail sec", quantite: { genre: "kg", texte: "1 kg" } });
    expect(nomEtQuantite("Semoule superieure 25 kg")).toEqual({ nom: "Semoule supérieure", quantite: { genre: "texte", texte: "25 kg" } });
    expect(nomEtQuantite("Eau minerale 1.5 L")).toEqual({ nom: "Eau minérale", quantite: { genre: "texte", texte: "1,5 L" } });
    expect(nomEtQuantite("Oeufs 1Unite")).toEqual({ nom: "Œufs", quantite: { genre: "unite", texte: "1 u." } });
    expect(nomEtQuantite("Concentre de tomate 800 grs").quantite?.texte).toBe("800 g");
    expect(nomEtQuantite("Thon entier (3p * 65 grs) 3p * 65 grs = 195 grs")).toEqual({ nom: "Thon entier", quantite: { genre: "texte", texte: "3 × 65 g" } });
    expect(nomEtQuantite("Viande blanche locale (poulet) 1 Kg").nom).toBe("Viande blanche locale (poulet)");
  });

  it("donne une quantité et une icône à chaque produit du relevé", () => {
    const lus = PRODUITS.map(nomEtQuantite);
    expect(lus.filter(({ quantite }) => !quantite)).toEqual([]);
    expect(lus.filter(({ nom }) => !urlIconeAliment(nom))).toEqual([]);
  });

  it("garde le dernier relevé de chaque wilaya, le frais d'abord", () => {
    const releves = relevesDePrix([
      ligne("Riz 1Kg", "2026-10-01"),
      ligne("Riz 1Kg"),
      ligne("Tomate fraiche 1Kg", "2026-11-11", { categorie: "Légumes frais", prix_gros_da: null }),
      ligne("Salade 1Kg", "2026-11-11", { prix_gros_da: null, prix_detail_da: null }),
      ligne("Riz 1Kg", "2026-09-01", { code_wilaya: "16", wilaya: "Alger" }),
    ]);
    expect(releves.map((r) => [r.wilaya, r.date, r.produits.length])).toEqual([["Alger", "2026-09-01", 1], ["Jijel", "2026-11-11", 2]]);
    expect(releves[1].categories).toEqual(["Légumes frais", "Produits d’épicerie"]);
    expect(releves[1].produits[0]).toMatchObject({ nom: "Tomate fraîche", detail: 100, gros: null });
  });
});
