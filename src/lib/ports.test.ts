import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { WILAYAS_CONNUES } from "./wilayas";
import { anneesDe, bateauxDe, CARTE_PORTS, evolutionDe, fichierPorts, lirePorts, MESURES, NAVIRES, petitePhoto, PHOTOS_PORTS, rythmeDe, specialiteDe, tonnesDe, totalDe, type Navire } from "./ports";

const navires = (valeurs: Partial<Record<Navire, number>>) => ({ porte_conteneurs: 0, navires_citernes: 0, cargos: 0, vraquiers: 0, rouliers: 0, ...valeurs });
const ligne = (port: string, annee: number, escales: number) => ({
  port,
  port_ar: port === "Alger" ? "الجزائر" : null,
  annee,
  code_wilaya: 9,
  escales,
  dechargees_t: 2_000_000,
  chargees_t: null,
  escales_navires_citernes: escales,
});

describe("les ports algériens", () => {
  it("la vue n'apparaît que pour cette donnée et son fichier annuel", () => {
    const fichiers = [
      { nom: "trafic-mensuel", format: "json" },
      { nom: "trafic-annuel-par-port", format: "csv" },
      { nom: "trafic-annuel-par-port", format: "json" },
    ];
    expect(fichierPorts("activite-ports-algerie", fichiers)).toBe(fichiers[2]);
    expect(fichierPorts("ports-marinas", fichiers)).toBeNull();
    expect(fichierPorts("activite-ports-algerie", fichiers.slice(0, 2))).toBeNull();
  });

  it("chaque port a sa place sur la carte, des routes en mer, et son image, avec auteur et licence si elle vient de Commons", () => {
    const ports = Object.keys(CARTE_PORTS.ports);
    expect(ports).toHaveLength(9);
    expect(Object.keys(PHOTOS_PORTS).sort()).toEqual([...ports].sort());
    for (const port of ports) {
      const { x, y, routes } = CARTE_PORTS.ports[port];
      expect(x > 0 && x < CARTE_PORTS.largeur && y > 0 && y < CARTE_PORTS.hauteur, port).toBe(true);
      expect(routes.length, port).toBeGreaterThan(3);
      const photo = PHOTOS_PORTS[port];
      if (photo.fichier) {
        expect(photo.licence, port).toMatch(/^(CC0|CC BY(-SA)? \d\.\d|Public domain)/);
        expect(photo.auteur, port).toBeTruthy();
        expect(photo.page, port).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
      }
      for (const image of [photo.image, petitePhoto(photo)]) expect(existsSync(`public${image}`), image).toBe(true);
    }
    expect(petitePhoto(PHOTOS_PORTS.Oran)).toBe("/photos-ports/oran-480.webp");
  });

  it("lit les lignes : noms dans la langue, code de wilaya à deux chiffres, le port le plus fréquenté d'abord", () => {
    const lignes = [ligne("Oran", 2024, 10), ligne("Alger", 2024, 20), ligne("Alger", 2023, 5), ligne("Port inconnu", 2024, 99)];
    const ports = lirePorts(lignes, "ar");
    expect(ports.map((p) => [p.annee, p.port])).toEqual([[2023, "Alger"], [2024, "Alger"], [2024, "Oran"]]);
    expect(ports[0]).toMatchObject({ nom: "الجزائر", codeWilaya: "09", chargees_t: 0 });
    expect(lirePorts(lignes, "en").map((p) => p.nom)).toEqual(["Algiers", "Algiers", "Oran"]);
    expect(anneesDe(ports)).toEqual([2023, 2024]);
    expect(totalDe(ports, "escales")).toBe(35);
    expect(WILAYAS_CONNUES.some(({ code }) => code === ports[0].codeWilaya)).toBe(true);
  });

  it("dessine un bateau pour 150 escales, répartis entre les genres", () => {
    const bateaux = bateauxDe({ escales: 1500, navires: navires({ navires_citernes: 1000, cargos: 500 }) });
    expect(bateaux).toHaveLength(10);
    expect(bateaux.filter((b) => b === "navires_citernes")).toHaveLength(7);
    expect(bateauxDe({ escales: 20, navires: navires({ rouliers: 20 }) })).toEqual(["rouliers"]);
    expect(bateauxDe({ escales: 0, navires: navires({}) })).toEqual([]);
  });

  it("ne donne une spécialité qu'à un port où un genre domine vraiment", () => {
    expect(specialiteDe({ navires: navires({ navires_citernes: 70, cargos: 30 }) })).toBe("navires_citernes");
    expect(specialiteDe({ navires: navires({ navires_citernes: 45, cargos: 43, vraquiers: 12 }) })).toBeNull();
    expect(specialiteDe({ navires: navires({ vraquiers: 35, cargos: 25, porte_conteneurs: 20, navires_citernes: 20 }) })).toBeNull();
    expect(specialiteDe({ navires: navires({}) })).toBeNull();
  });

  it("dit le rythme, l'évolution et les tonnes sans fausse précision", () => {
    expect(rythmeDe(5872, 2025)).toEqual({ unite: "minutes", nombre: 90 });
    expect(rythmeDe(1383, 2025)).toEqual({ unite: "heures", nombre: 6 });
    expect(rythmeDe(118, 2025)).toEqual({ unite: "jours", nombre: 3 });
    expect(rythmeDe(0, 2025)).toBeNull();
    expect(evolutionDe(150, 100)).toBe(50);
    expect(evolutionDe(150, 0)).toBeNull();
    expect(tonnesDe(8_232_680)).toEqual({ unite: "millions", nombre: 8.2 });
    expect(tonnesDe(999_700)).toEqual({ unite: "millions", nombre: 1 });
    expect(tonnesDe(203_735)).toEqual({ unite: "tonnes", nombre: 204_000 });
  });

  it("chaque genre de bateau et chaque mesure a ses textes", () => {
    for (const { visuel } of [fr, en, ar]) {
      for (const navire of NAVIRES) expect(visuel.ports.navires[navire] && visuel.ports.specialites[navire]).toBeTruthy();
      for (const mesure of MESURES) expect(visuel.ports.titres[mesure] && visuel.ports.valeurs[mesure] && visuel.ports.onglets[mesure]).toBeTruthy();
    }
  });
});
