import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { FICHIERS_ALIMENTS, urlIconeAliment } from "./icones-aliments";

const DOSSIER = resolve(__dirname, "../../public/icones/aliments");

// Noms exacts des séries publiées (décembre 2026).
const ALIMENTATION = ["Abricots", "Ail", "Artichauts", "Aubergines", "Café", "Carottes et navets", "Choux", "Choux-fleurs et brocolis", "Citrons", "Concombres", "Courgettes et courges", "Dattes", "Farine et semoule de blé", "Figues", "Fèves fraîches", "Haricots secs", "Huile d'olive", "Huile de soja", "Lait et produits laitiers (sans le beurre)", "Mandarines et clémentines", "Oignons", "Olives de table", "Oranges", "Pastèques", "Petits pois", "Poires", "Pois chiches", "Poissons et fruits de mer", "Poivrons et piments", "Pommes", "Pommes de terre", "Poulet", "Prunes", "Pêches et nectarines", "Raisins", "Riz", "Sucre", "Tomates fraîches", "Viande bovine", "Viande de mouton", "Œufs"];
const AGRICULTURE = ["Céréales (total)", "Blé", "Orge", "Légumes (total)", "Pommes de terre", "Tomates", "Oignons", "Pastèques", "Carottes et navets", "Fruits (total)", "Dattes", "Olives", "Agrumes (total)", "Oranges", "Mandarines et clémentines", "Raisins", "Pommes", "Abricots", "Figues", "Amandes", "Lait (total)", "Viandes (total)", "Viande de volaille", "Viande ovine et caprine", "Œufs", "Moutons (cheptel)", "Chèvres (cheptel)", "Bovins (cheptel)", "Dromadaires (cheptel)", "Poulets (cheptel)"];
const AUTRES = ["65 ans et plus", "Abonnements au mobile", "Accès à l'électricité", "Accès à une eau potable gérée en toute sécurité", "Achèvement du primaire", "Acier brut", "Administration publique et défense", "Afrique", "Agriculture et vétérinaire", "Agriculture et élevage", "Agriculture, forêt et pêche", "Ambassades et organisations internationales", "Ammoniac (azote contenu)", "Amérique du Nord", "Aquaculture (total)", "Aquaculture en eau douce", "Aquaculture en eau saumâtre", "Aquaculture marine", "Argent", "Arts, sports et loisirs", "Asie", "Autres services (coiffure, réparation, associations…)", "Banques et assurances", "Baryte", "Belgique", "Bentonite", "Bâtiments", "Calcaire pour ciment", "Canada", "Chômage", "Chômage des 15–24 ans", "Ciment", "Commerce et réparation automobile", "Commerce, gestion et droit", "Construction", "Copublications internationales", "Croissance de la population", "Croissance du PIB", "Croissance du PIB réel", "Dette publique brute", "Dioxyde de carbone (CO₂)", "Déchets", "Décès", "Dépenses de santé", "Dépenses publiques d'éducation", "Eau, assainissement et déchets", "Emplois chez les particuliers", "Enfants par femme", "Enseignement", "Espagne", "Espérance de vie des femmes", "Espérance de vie des hommes", "Espérance de vie à la naissance", "Europe", "Exportations (total)", "Exportations d'hydrocarbures", "Exportations de biens et services", "Exportations hors hydrocarbures", "Femmes", "Fer de réduction directe", "Fonte", "Forêts et usage des sols", "France", "Fécondité", "Gaz fluorés", "Gaz naturel : consommation", "Gaz naturel : exportations", "Gaz naturel : production", "Gypse", "Hommes", "Hors France", "Hélium", "Hôtels, cafés et restaurants", "Immobilier", "Importations (total)", "Importations alimentaires", "Importations de biens et services", "Industrie", "Industrie et fabrication", "Inflation (fin d'année)", "Inflation (moyenne annuelle des prix)", "Inflation (prix à la consommation)", "Informatique et numérique", "Informatique, télécoms et médias", "Ingénierie, industrie et construction", "Internautes", "Investissements directs étrangers (entrées nettes)", "Italie", "Jeux olympiques : médailles", "Jeux olympiques : médailles d'or", "Jeux paralympiques : médailles", "Jeux paralympiques : médailles d'or", "Kaolin", "Lettres, langues et arts", "Liquides de gaz naturel : production", "Mercure", "Minerai de fer", "Mines et carrières", "Mines, pétrole et gaz (extraction)", "Moins de 15 ans", "Mortalité des moins de 5 ans", "Mortalité infantile", "Médecine (recrutement national)", "Médecine dentaire (recrutement national)", "Médecins", "Méthane (CH₄)", "Naissances", "Or", "PIB", "PIB en parité de pouvoir d'achat", "PIB par habitant", "PIB par habitant en parité de pouvoir d'achat", "Part de copublications internationales", "Part des 15–64 ans", "Part des 65 ans et plus", "Part des moins de 15 ans", "Part du PIB mondial (en parité de pouvoir d'achat)", "Part en accès ouvert", "Pharmacie (recrutement national)", "Phosphate (minerai)", "Plomb (contenu du minerai)", "Pluie annuelle", "Population", "Pouzzolane", "Production d'électricité", "Protoxyde d'azote (N₂O)", "Publications en accès ouvert", "Publications scientifiques", "Pétrole brut : exportations", "Pétrole brut : production", "Pétrole et autres liquides : consommation", "Pétrole et autres liquides : production", "Pétrole et gaz", "Pêche en eaux continentales", "Pêche en mer", "Pêche et aquaculture (total)", "Santé et action sociale", "Sciences naturelles et mathématiques", "Sciences sociales, journalisme et information", "Sel", "Services", "Services aux entreprises (sécurité, nettoyage…)", "Solde budgétaire de l'État", "Solde commercial", "Solde du compte courant", "Solde migratoire", "Surface végétalisée", "Taux de chômage", "Total", "Total des émissions", "Tous les secteurs", "Transport et entreposage", "Transports", "Université M'Hamed Bougara de Boumerdès : hydrocarbures", "Université M'Hamed Bougara de Boumerdès : électronique (enseignement en anglais)", "Université des sciences et de la technologie Houari Boumediene (USTHB), Alger : informatique", "Université des sciences et de la technologie Houari Boumediene (USTHB), Alger : sciences et technologies", "Verdure moyenne (NDVI)", "Zinc (contenu du minerai)", "Âge médian", "Écart de verdure à la normale 2001–2020", "École des hautes études commerciales (EHEC), Koléa", "École nationale polytechnique (ENP), Alger", "École nationale polytechnique d'Oran (ENPO)", "École nationale supérieure d'informatique (ESI), Alger", "École nationale supérieure de mathématiques (ENSM), Alger", "École nationale supérieure des nanosciences et nanotechnologies (ENSNN), Alger", "École nationale supérieure des systèmes autonomes (ENSSA), Alger", "École nationale supérieure des technologies avancées (ENSTA), Alger : informatique", "École nationale supérieure des technologies avancées (ENSTA), Alger : sciences et technologies", "École nationale supérieure en intelligence artificielle (ENSIA), Alger", "École nationale supérieure polytechnique de Constantine (ENSPC)", "École polytechnique d'architecture et d'urbanisme (EPAU), Alger", "École supérieure en informatique (ESI), Sidi Bel Abbès", "École supérieure en sciences et technologies de l'informatique et du numérique (ESTIN), Béjaïa", "Éducation et formation des enseignants", "Électricité et gaz (distribution)", "Émissions de CO₂ par habitant", "Énergies renouvelables", "Études, conseil et recherche"];

describe("urlIconeAliment", () => {
  it("donne une icône à chaque série des données alimentation et agriculture", () => {
    expect([...ALIMENTATION, ...AGRICULTURE].filter((nom) => !urlIconeAliment(nom))).toEqual([]);
  });

  it("n'en donne à aucune série des autres données du catalogue", () => {
    expect(AUTRES.filter((nom) => urlIconeAliment(nom))).toEqual([]);
  });

  it("prend le début le plus long, en mot entier", () => {
    expect(urlIconeAliment("Pommes de terre")).toBe("/icones/aliments/pommes-de-terre.svg");
    expect(urlIconeAliment("Pommes")).toBe("/icones/aliments/pommes.svg");
    expect(urlIconeAliment("Choux")).toBe("/icones/aliments/choux.svg");
    expect(urlIconeAliment("Choux-fleurs et brocolis")).toBe("/icones/aliments/brocolis.svg");
    expect(urlIconeAliment("Poulets (cheptel)")).toBe("/icones/aliments/poulets.svg");
    expect(urlIconeAliment("Huile d’olive")).toBe("/icones/aliments/huile-olive.svg");
    expect(urlIconeAliment("Thé")).toBe("/icones/aliments/the.svg");
    expect(urlIconeAliment("The number of births")).toBeNull();
    expect(urlIconeAliment("Laiton")).toBeNull();
    expect(urlIconeAliment("Pêche en mer")).toBeNull();
    expect(urlIconeAliment(null)).toBeNull();
  });

  it("a une image pour chaque icône, et aucune image inutilisée", () => {
    const fichiers = FICHIERS_ALIMENTS;
    expect(fichiers.filter((fichier) => !existsSync(resolve(DOSSIER, `${fichier}.svg`)))).toEqual([]);
    expect(readdirSync(DOSSIER).filter((nom) => nom.endsWith(".svg") && !fichiers.includes(nom.slice(0, -4)))).toEqual([]);
  });
});
