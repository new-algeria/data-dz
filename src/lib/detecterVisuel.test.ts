import { describe, expect, it } from "vitest";
import {
  analyserRoles,
  sansColonnesRedondantes,
  choisirFichierCarte,
  choisirFichierGraphique,
  codeWilaya,
  detecterDepuisLignes,
  detecterVisuel,
  donneesBarres,
  donneesCourbe,
  extraireLignes,
  optionsSeries,
  serieParDefaut,
  pointsDepuisLignes,
  titreCourbe,
  valeursTemps,
  valeursWilayas,
  visuelParDefaut,
  type Ligne,
  type VisuelCarte,
  type VisuelGraphique,
} from "./detecterVisuel";
import type { Fichier } from "./types";

// ------------------------------------------------------------------------------------------------
// Échantillons aux formats des vrais fichiers (valeurs fictives)
// ------------------------------------------------------------------------------------------------

const fichier = (nom: string, format: string, taille: number | null, principal = false): Fichier => ({
  id: `${nom}.${format}`,
  nom,
  format,
  principal,
  taille_octets: taille,
  url: `https://api.exemple/${nom}.${format}`,
  url_telechargement: `https://api.exemple/${nom}.${format}?download=1`,
});

// FMI, format long avec observations et projections
const fmi: Ligne[] = ["Dette publique brute", "Inflation, prix moyens", "Croissance du PIB réel"].flatMap((indicateur, i) =>
  Array.from({ length: 52 }, (_, k) => ({
    annee: 1980 + k,
    indicateur,
    code_indicateur: ["GGXWDG_NGDP", "PCPIPCH", "NGDP_RPCH"][i],
    valeur: 20 + i * 3 + k * 0.5,
    unite: i === 0 ? "% du PIB" : "%",
    type: 1980 + k > 2025 ? "projection" : "observation",
  }))
);

// Banque mondiale, format long multi-pays
const banqueMondiale: Ligne[] = ["Algérie", "Maroc", "Tunisie"].flatMap((pays, i) =>
  ["Population totale", "PIB (US$ courants)"].flatMap((indicateur) =>
    Array.from({ length: 10 }, (_, k) => ({
      pays,
      code_pays: ["DZA", "MAR", "TUN"][i],
      indicateur,
      code_indicateur: indicateur.startsWith("Pop") ? "SP.POP.TOTL" : "NY.GDP.MKTP.CD",
      annee: String(2014 + k),
      valeur: (i + 1) * 1000 + k,
    }))
  )
);

// Canicules par wilaya et par année
const NOMS = ["Adrar", "Chlef", "Laghouat", "Oum El Bouaghi", "Batna"];
const canicules: Ligne[] = NOMS.flatMap((wilaya, i) =>
  Array.from({ length: 5 }, (_, k) => ({ code_wilaya: String(i + 1).padStart(2, "0"), wilaya, annee: 2020 + k, nb_jours_canicule: 10 * (i + 1) + k }))
);

// FMI, format large (une colonne par indicateur)
const fmiParAnnee: Ligne[] = Array.from({ length: 12 }, (_, k) => ({
  annee: 2020 + k,
  pib_milliards_usd: 150 + k * 10,
  croissance_pib_reel: 3 + k * 0.1,
  inflation: 5 - k * 0.2,
  chomage: 12 - k * 0.1,
  dette_publique: 50 + k,
  type: 2020 + k > 2025 ? "Projection" : "Observation",
}));

// Pharmacies (GeoAlgeria) : coordonnées et code de wilaya, aucune mesure
const pharmacies: Ligne[] = Array.from({ length: 30 }, (_, k) => ({
  id: `01-${String(k).padStart(5, "0")}`,
  name: `Pharmacie ${k}`,
  wilaya_code: String((k % 48) + 1).padStart(2, "0"),
  commune_code: "0112",
  commune: k % 2 ? "Aoulef" : "Adrar",
  lat: 26.9 + k * 0.1,
  lng: 1.07 + k * 0.05,
  geo_precision: "exact",
}));

// ------------------------------------------------------------------------------------------------

describe("choix des fichiers", () => {
  it("prend le GeoJSON principal, sinon le premier, en ignorant ceux de plus de 8 Mo", () => {
    expect(choisirFichierCarte([fichier("a", "geojson", 100), fichier("b", "geojson", 200, true)])?.nom).toBe("b");
    expect(choisirFichierCarte([fichier("gros", "geojson", 9e6, true), fichier("petit", "geojson", 200)])?.nom).toBe("petit");
    expect(choisirFichierCarte([fichier("gros", "geojson", 9e6)])).toBeNull();
  });

  it("prend le JSON principal, sinon le plus léger", () => {
    expect(choisirFichierGraphique([fichier("a", "json", 900), fichier("b", "json", 100), fichier("c", "csv", 10)])?.nom).toBe("b");
    expect(choisirFichierGraphique([fichier("a", "json", 900, true), fichier("b", "json", 100)])?.nom).toBe("a");
    expect(choisirFichierGraphique([fichier("a", "json", 9e6, true), fichier("b", "json", 9e6)])).toBeNull();
  });
});

describe("colonnes jamais tracées", () => {
  it("ne trace pas le rang d'affichage des tranches", () => {
    const lignes = ["moins de 30 min", "30 min à 1 h", "plus de 1 h"].map((tranche, i) => ({ ordre: i + 1, tranche, part_pct: 80 - i * 30 }));
    expect(detecterVisuel([fichier("tranches", "json", 300, true)], lignes).graphique).toMatchObject({ genre: "barres", categorie: "tranche", mesures: ["part_pct"] });
  });
});

describe("lecture du contenu", () => {
  it("lit un tableau, un objet qui contient les lignes, ou les propriétés d'un GeoJSON", () => {
    expect(extraireLignes([{ a: 1 }, { a: 2 }])).toHaveLength(2);
    expect(extraireLignes({ metadata: { titre: "x" }, data: [{ a: 1 }] })).toEqual([{ a: 1 }]);
    expect(extraireLignes({ type: "FeatureCollection", features: [{ type: "Feature", properties: { nom: "A" }, geometry: null }] })).toEqual([{ nom: "A" }]);
    expect(extraireLignes("texte")).toBeNull();
    expect(extraireLignes([1, 2, 3])).toBeNull();
  });

  it("normalise les codes de wilaya", () => {
    expect(codeWilaya(1)).toBe("01");
    expect(codeWilaya("7")).toBe("07");
    expect(codeWilaya("58")).toBe("58");
    expect(codeWilaya(70)).toBeNull();
  });
});

describe("FMI (format long, observations et projections)", () => {
  const { graphique, carte } = detecterDepuisLignes(fmi, "fmi.json");

  it("donne une courbe avec une série par indicateur", () => {
    expect(carte).toBeNull();
    expect(graphique).toMatchObject({ genre: "courbe", temps: "annee", dimensions: ["indicateur"], mesures: ["valeur"], type: "type", unite: "unite" });
  });

  it("propose les séries par ordre alphabétique (la première est celle par défaut)", () => {
    expect(optionsSeries(fmi, ["indicateur"]).map((option) => option.libelle)).toEqual([
      "Croissance du PIB réel",
      "Dette publique brute",
      "Inflation, prix moyens",
    ]);
  });

  it("sépare la partie projetée et la raccorde au dernier point observé", () => {
    const courbe = donneesCourbe(fmi, graphique as Extract<VisuelGraphique, { genre: "courbe" }>, { serie: "Dette publique brute", mesures: ["valeur"] });
    expect(courbe.periode).toEqual(["1980", "2031"]);
    expect(courbe.unite).toBe("% du PIB");
    expect(courbe.series[0].aProjection).toBe(true);
    const p2025 = courbe.points.find((point) => point.temps === "2025");
    const p2026 = courbe.points.find((point) => point.temps === "2026");
    expect(p2025?.s0).toBe(42.5);
    expect(p2025?.s0_p).toBe(42.5);
    expect(p2026?.s0).toBeUndefined();
    expect(p2026?.s0_p).toBe(43);
    expect(titreCourbe("Dette publique brute", courbe.periode)).toBe("Dette publique brute, 1980-2031");
  });
});

describe("Banque mondiale (format long, plusieurs pays)", () => {
  it("combine pays et indicateur pour former les séries", () => {
    const { graphique } = detecterDepuisLignes(banqueMondiale, "bm.json");
    expect(graphique).toMatchObject({ genre: "courbe", dimensions: ["pays", "indicateur"], mesures: ["valeur"] });
    const options = optionsSeries(banqueMondiale, ["pays", "indicateur"]);
    expect(options).toHaveLength(6);
    expect(options[0].libelle).toBe("Algérie · PIB (US$ courants)");
    const courbe = donneesCourbe(banqueMondiale, graphique as Extract<VisuelGraphique, { genre: "courbe" }>, { serie: options[0].cle, mesures: ["valeur"] });
    expect(courbe.points).toHaveLength(10);
    expect(courbe.points[0]).toMatchObject({ temps: "2014", s0: 1000 });
  });

  it("ne trace jamais les codes", () => {
    const roles = analyserRoles(banqueMondiale);
    expect(roles.mesures).not.toContain("code_pays");
    expect(roles.dimensions).not.toContain("code_indicateur");
  });
});

describe("Canicules par wilaya", () => {
  const detection = detecterDepuisLignes(canicules, "canicules.json");

  it("donne une carte des wilayas et une courbe par wilaya", () => {
    expect(detection.carte).toMatchObject({ genre: "wilayas", code: "code_wilaya", nom: "wilaya", mesures: ["nb_jours_canicule"], temps: "annee" });
    expect(detection.graphique).toMatchObject({ genre: "courbe", dimensions: ["wilaya"], mesures: ["nb_jours_canicule"] });
    expect(visuelParDefaut(detection)).toBe("carte");
    expect(optionsSeries(canicules, ["wilaya"])[0].libelle).toBe("Adrar");
  });

  it("donne la valeur de chaque wilaya pour l'année choisie", () => {
    const carte = detection.carte as Extract<VisuelCarte, { genre: "wilayas" }>;
    expect(valeursTemps(canicules, "annee")).toEqual(["2020", "2021", "2022", "2023", "2024"]);
    const valeurs = valeursWilayas(canicules, carte, { mesure: "nb_jours_canicule", temps: "2024" });
    expect(valeurs.get("01")).toBe(14);
    expect(valeurs.get("05")).toBe(54);
    expect(valeurs.size).toBe(5);
  });
});

describe("FMI par année (format large)", () => {
  it("donne une courbe multi-séries, une par colonne numérique", () => {
    const { graphique } = detecterDepuisLignes(fmiParAnnee, "fmi-large.json");
    expect(graphique).toMatchObject({ genre: "courbe", dimensions: [], type: "type" });
    expect((graphique as Extract<VisuelGraphique, { genre: "courbe" }>).mesures).toEqual([
      "pib_milliards_usd",
      "croissance_pib_reel",
      "inflation",
      "chomage",
      "dette_publique",
    ]);
    const courbe = donneesCourbe(fmiParAnnee, graphique as Extract<VisuelGraphique, { genre: "courbe" }>, {
      serie: null,
      mesures: ["inflation", "chomage"],
    });
    expect(courbe.series.map((serie) => serie.libelle)).toEqual(["Inflation", "Chomage"]);
    expect(courbe.series.every((serie) => serie.aProjection)).toBe(true);
  });
});

describe("Pharmacies (GeoJSON + coordonnées dans le JSON)", () => {
  const fichiers = [fichier("pharmacies", "geojson", 2_500_000, true), fichier("pharmacies", "json", 1_800_000, true)];

  it("préfère le GeoJSON pour la carte, sans graphique", () => {
    expect(detecterVisuel(fichiers, pharmacies)).toEqual({ carte: { genre: "points", origine: "geojson", fichierId: "pharmacies.geojson" }, graphique: null });
  });

  it("sans GeoJSON, place les points à partir de lat / lng", () => {
    const detection = detecterVisuel([fichiers[1]], pharmacies);
    expect(detection.carte).toEqual({ genre: "points", origine: "json", fichierId: "pharmacies.json", latitude: "lat", longitude: "lng" });
    const geojson = pointsDepuisLignes(pharmacies, "lat", "lng");
    expect(geojson.features).toHaveLength(30);
    expect(geojson.features[0].geometry.coordinates).toEqual([1.07, 26.9]);
  });

  it("ne prend jamais identifiants, codes ni coordonnées comme mesures", () => {
    expect(analyserRoles(pharmacies).mesures).toEqual([]);
  });
});

describe("Barres et jeux sans visuel", () => {
  it("donne des barres (top 15) pour catégorie + nombre sans temps", () => {
    const lignes = Array.from({ length: 20 }, (_, k) => ({ commune: `Commune ${k}`, nombre_ecoles: k * 3 }));
    const { graphique } = detecterDepuisLignes(lignes, "ecoles.json");
    expect(graphique).toMatchObject({ genre: "barres", categorie: "commune", mesures: ["nombre_ecoles"] });
    const barres = donneesBarres(lignes, "commune", "nombre_ecoles");
    expect(barres).toHaveLength(15);
    expect(barres[0]).toEqual({ categorie: "Commune 19", valeur: 57 });
  });

  it("ne donne rien pour des données uniquement textuelles", () => {
    const lignes = [
      { nom: "A", adresse: "rue 1" },
      { nom: "B", adresse: "rue 2" },
    ];
    expect(detecterVisuel([fichier("liste", "json", 100)], lignes)).toEqual({ carte: null, graphique: null });
    expect(visuelParDefaut({ carte: null, graphique: null })).toBeNull();
  });

  it("ne donne rien sans fichier utilisable", () => {
    expect(detecterVisuel([fichier("gros", "json", 9e6)], null)).toEqual({ carte: null, graphique: null });
  });
});

describe("unités", () => {
  it("lit la colonne unite, sinon la déduit du nom de la mesure", async () => {
    const { uniteDepuisMesure, premiereValeur } = await import("./detecterVisuel");
    expect(uniteDepuisMesure("nb_jours", null)).toBe("jours");
    expect(uniteDepuisMesure("nombre_de_lits", null)).toBe("lits");
    expect(uniteDepuisMesure("valeur", "% du PIB")).toBe("% du PIB");
    expect(uniteDepuisMesure("pib", null)).toBeNull();
    expect(uniteDepuisMesure("production_pv_kwh_kwc_an", null)).toBe("kWh/kWc par an");
    expect(uniteDepuisMesure("vitesse_vent_100m_ms", null)).toBe("m/s");
    expect(uniteDepuisMesure("densite_puissance_100m_w_m2", null)).toBe("W/m²");
    expect(uniteDepuisMesure("part_territoire_pct", null)).toBe("%");
    expect(uniteDepuisMesure("surface_batie_km2", null)).toBe("km²");
    expect(uniteDepuisMesure("pluie_annuelle_mm", null)).toBe("mm");
    const { libelleColonne } = await import("./detecterVisuel");
    expect(libelleColonne("vitesse_vent_100m_ms")).toBe("Vitesse vent 100m");
    expect(libelleColonne("production_pv_kwh_kwc_an")).toBe("Production pv");
    expect(libelleColonne("dette_publique_brute")).toBe("Dette publique brute");
    expect(libelleColonne("pct")).toBe("Pct");
    expect(libelleColonne("perte_couvert_arbore_ha")).toBe("Perte couvert arbore");
    expect(libelleColonne("neige_cumulee_km2_mois")).toBe("Neige cumulee");
    expect(uniteDepuisMesure("neige_cumulee_km2_mois", null)).toBe("km² × mois");
    expect(uniteDepuisMesure("perte_couvert_arbore_ha", null)).toBe("ha");
    expect(uniteDepuisMesure("volume_2025_millions_m3", null)).toBe("millions de m³");
    expect(libelleColonne("volume_2025_millions_m3")).toBe("Volume 2025");
    expect(uniteDepuisMesure("emissions_mt_co2e", null)).toBe("Mt CO₂e");
    expect(uniteDepuisMesure("emissions_2025_t_co2e", null)).toBe("t CO₂e");
    expect(libelleColonne("emissions_mt_co2e")).toBe("Emissions");
    expect(uniteDepuisMesure("temps_voiture_minutes", null)).toBe("min");
    expect(libelleColonne("temps_voiture_minutes")).toBe("Temps voiture");
    expect(uniteDepuisMesure("tendance_cm_par_an", null)).toBe("cm par an");
    expect(libelleColonne("tendance_km3_par_an")).toBe("Tendance");
    expect(uniteDepuisMesure("variation_depuis_2003_km3", null)).toBe("km³");
    expect(uniteDepuisMesure("eau_stockee_ecart_cm", null)).toBe("cm");
    expect(libelleColonne("autoroutes_km")).toBe("Autoroutes");
    expect(libelleColonne("densite_km_pour_100km2")).toBe("Densite");
    expect(libelleColonne("routes_km_pour_1000_hab")).toBe("Routes");
    expect(libelleColonne("altitude_moyenne_m")).toBe("Altitude moyenne");
    expect(libelleColonne("carbone_organique_g_kg")).toBe("Carbone organique");
    expect(libelleColonne("cec_cmol_kg")).toBe("Cec");
    expect(libelleColonne("densite_apparente_kg_dm3")).toBe("Densite apparente");
    expect(libelleColonne("stock_carbone_t_ha")).toBe("Stock carbone");
    expect(libelleColonne("stock_carbone_total_mt")).toBe("Stock carbone total");
    expect(uniteDepuisMesure("batiments_par_km2", null)).toBe("par km²");
    expect(uniteDepuisMesure("surface_batiments_km2", null)).toBe("km²");
    expect(uniteDepuisMesure("surface_moyenne_batiment_m2", null)).toBe("m²");
    expect(uniteDepuisMesure("batiments_pour_1000_hab", null)).toBe("pour 1 000 habitants");
    expect(libelleColonne("batiments_pour_1000_hab")).toBe("Batiments");
    expect(uniteDepuisMesure("tmax_moyenne_fort_degc", null)).toBe("°C");
    expect(libelleColonne("ecart_tmax_intermediaire_degc")).toBe("Ecart tmax intermediaire");
    expect(uniteDepuisMesure("or_kg", null)).toBe("kg");
    expect(uniteDepuisMesure("phosphate_t", null)).toBe("t");
    expect(uniteDepuisMesure("temperature_min", null)).not.toBe("min");
    expect(uniteDepuisMesure("spi_3", null)).toBe("indice SPI");
    expect(uniteDepuisMesure("precipitation_mm", null)).toBe("mm");
    expect(uniteDepuisMesure("anomalie_precipitation_pct", null)).toBe("%");
    expect(uniteDepuisMesure("humidite_sol_0_100_cm", null)).toBe("m³/m³");
    expect(uniteDepuisMesure("temperature_moyenne_c", null)).toBe("°C");
    expect(premiereValeur(fmi, "unite")).toBe("% du PIB");
  });
});

describe("colonnes texte qui répètent la catégorie", () => {
  const bac = [2023, 2024, 2025, 2026].flatMap((annee, i) => [
    { annee, indicateur: "Médecine (recrutement national)", filiere: "MEDECINE", domaine: "Sciences médicales et vétérinaires", etablissement: "RECRUTEMENT NATIONAL", valeur: 16.5 + i / 10, unite: "/20", code_filiere: "P01MAL01" },
    { annee, indicateur: "École nationale supérieure d'informatique (ESI), Alger", filiere: "INFORMATIQUE", domaine: "Mathématiques et informatique", etablissement: "ESI ALGER", valeur: 18 + i / 10, unite: "/20", code_filiere: "C00CAN01" },
    { annee, indicateur: "USTHB : informatique", filiere: "INFORMATIQUE", domaine: "Mathématiques et informatique", etablissement: "USTHB", valeur: 15 + i / 10, unite: "/20", code_filiere: "C01TCL02" },
  ]);

  it("garde une seule catégorie quand les autres en dépendent", () => {
    expect(analyserRoles(bac).dimensions).toEqual(["indicateur"]);
    const { graphique } = detecterDepuisLignes(bac, "series-phares.json");
    expect(graphique).toMatchObject({ genre: "courbe", dimensions: ["indicateur"], mesures: ["valeur"] });
    expect(optionsSeries(bac, ["indicateur"])).toHaveLength(3);
  });

  it("garde les colonnes indépendantes et préfère le nom de wilaya", () => {
    const lignes = [
      { pays: "Algérie", indicateur: "PIB", wilaya_ar: "أدرار", wilaya: "Adrar" },
      { pays: "Algérie", indicateur: "Population", wilaya_ar: "الشلف", wilaya: "Chlef" },
      { pays: "Tunisie", indicateur: "PIB", wilaya_ar: "أدرار", wilaya: "Adrar" },
    ];
    expect(sansColonnesRedondantes(lignes, ["pays", "indicateur"])).toEqual(["pays", "indicateur"]);
    expect(sansColonnesRedondantes(lignes, ["wilaya", "wilaya_ar"])).toEqual(["wilaya"]);
  });
});

describe("série affichée à l'ouverture", () => {
  const options = (noms: string[]) => noms.map((nom) => ({ cle: nom, libelle: nom }));

  it("commence par le blé pour l'alimentation, par la première série ailleurs", () => {
    const aliments = options(["Abricots", "Dattes", "Farine et semoule de blé"]);
    expect(serieParDefaut(aliments, "alimentation-algerie")).toBe("Farine et semoule de blé");
    expect(serieParDefaut(aliments, "production-agricole-algerie")).toBe("Abricots");
    expect(serieParDefaut(options(["Construction", "Tous les secteurs"]), "emploi-secteurs-algerie")).toBe("Tous les secteurs");
    expect(serieParDefaut(options(["Banques et assurances", "Tous les salariés"]), "salaires-algerie")).toBe("Tous les salariés");
    expect(serieParDefaut(options(["Agriculture et vétérinaire", "Informatique et numérique"]), "diplomes-superieur-algerie")).toBe("Informatique et numérique");
  });

  it("revient à la première série si le nom choisi a disparu, à rien sans série", () => {
    expect(serieParDefaut(options(["Abricots", "Ail"]), "alimentation-algerie")).toBe("Abricots");
    expect(serieParDefaut([], "alimentation-algerie")).toBeNull();
  });
});
