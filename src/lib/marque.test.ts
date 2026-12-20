import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ARCHIVE_MARQUE, COULEURS, FICHIERS_MARQUE, VIDEOS, contraste, encreSur, formatFichier, listeCouleurs, luminance, urlMarque, videoTransparenteLisible } from "./marque";

const dossier = resolve(__dirname, "../../public/media-kit");

describe("kit média", () => {
  it("chaque fichier annoncé existe dans public/media-kit, avec l'archive", () => {
    for (const { fichier } of FICHIERS_MARQUE) expect(existsSync(resolve(dossier, fichier)), fichier).toBe(true);
    expect(existsSync(resolve(dossier, ARCHIVE_MARQUE))).toBe(true);
  });

  it("l'archive contient chaque fichier et le LISEZMOI", () => {
    const archive = readFileSync(resolve(dossier, ARCHIVE_MARQUE)).toString("latin1");
    for (const { fichier } of FICHIERS_MARQUE) expect(archive, fichier).toContain(`data-dz-kit-media/${fichier}`);
    expect(archive).toContain("data-dz-kit-media/LISEZMOI.txt");
  });

  it("logo animé : WebM dans le zip, MOV à part, affiche existante", () => {
    const archive = readFileSync(resolve(dossier, ARCHIVE_MARQUE)).toString("latin1");
    for (const { webm, mov, affiche } of VIDEOS) {
      for (const fichier of [webm, mov, affiche]) expect(existsSync(resolve(dossier, fichier)), fichier).toBe(true);
      expect(archive).toContain(`data-dz-kit-media/${webm}`);
      expect(archive).not.toContain(`data-dz-kit-media/${mov}`);
      expect(readFileSync(resolve(dossier, webm)).readUInt32BE(0)).toBe(0x1a45dfa3); // en-tête EBML (WebM)
    }
  });

  it("transparence des vidéos : WebKit lit l'image fixe", () => {
    expect(videoTransparenteLisible("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")).toBe(true);
    expect(videoTransparenteLisible("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0")).toBe(true);
    expect(videoTransparenteLisible("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15")).toBe(false);
    expect(videoTransparenteLisible("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1")).toBe(false);
  });

  it("identifiants et fichiers uniques", () => {
    const ids = [...FICHIERS_MARQUE, ...VIDEOS].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(COULEURS.map((c) => c.id)).size).toBe(COULEURS.length);
  });

  it("les dimensions annoncées sont celles des PNG", () => {
    for (const { fichier, largeur, hauteur } of FICHIERS_MARQUE.filter((f) => f.fichier.endsWith(".png"))) {
      const octets = readFileSync(resolve(dossier, fichier));
      expect([octets.readUInt32BE(16), octets.readUInt32BE(20)], fichier).toEqual([largeur, hauteur]);
    }
  });

  it("couleurs en #RRGGBB", () => {
    for (const { hex } of COULEURS) expect(hex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("contraste et encre lisible sur chaque pastille", () => {
    expect(luminance("#FFFFFF")).toBeCloseTo(1);
    expect(contraste("#000000", "#FFFFFF")).toBeCloseTo(21);
    expect(encreSur("#111827")).toBe("#FFFFFF");
    expect(encreSur("#34D399")).toBe("#111827");
    // Le code de la couleur est écrit en gros (18 px et plus) sur la pastille : seuil WCAG de 3.
    for (const { hex } of COULEURS) expect(contraste(hex, encreSur(hex))).toBeGreaterThanOrEqual(3);
    expect(() => luminance("vert")).toThrow();
  });

  it("adresse, format et liste à copier", () => {
    expect(urlMarque("data-dz-logo.png")).toBe("/media-kit/data-dz-logo.png");
    expect(formatFichier("apercu-api.jpg")).toBe("JPG");
    expect(listeCouleurs((id) => id).split("\n")[0]).toBe("encreLogo : #111827");
  });
});
