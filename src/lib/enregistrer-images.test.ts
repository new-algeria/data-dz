import { afterEach, describe, expect, it, vi } from "vitest";
import { albumPossible, enregistrerDansAlbum, estAppareilApple, typeImage } from "./enregistrer-images";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";

const erreur = (name: string) => Object.assign(new Error(name), { name });

function simuler(agent: string, share: () => Promise<void> = () => Promise.resolve(), pointsTactiles = 5) {
  const partage = vi.fn(share);
  vi.stubGlobal("navigator", { userAgent: agent, maxTouchPoints: pointsTactiles, canShare: () => true, share: partage });
  const charge = vi.fn(async () => new Response(new Blob(["x"])));
  vi.stubGlobal("fetch", charge);
  return { partage, charge };
}

afterEach(() => vi.unstubAllGlobals());

describe("enregistrer dans l'album", () => {
  it("reconnaît iPhone et iPad, pas un Mac ni Android", () => {
    expect(estAppareilApple(IPHONE, 5)).toBe(true);
    expect(estAppareilApple(MAC, 5)).toBe(true); // iPad récent
    expect(estAppareilApple(MAC, 0)).toBe(false);
    expect(estAppareilApple(ANDROID, 5)).toBe(false);
  });

  it("type d'après le nom, seulement pour une image", () => {
    expect(typeImage("a.png")).toBe("image/png");
    expect(typeImage("a.JPG")).toBe("image/jpeg");
    expect(typeImage("a.zip")).toBeNull();
  });

  it("proposé seulement sur un appareil Apple qui sait partager un fichier", () => {
    simuler(IPHONE);
    expect(albumPossible()).toBe(true);
    simuler(ANDROID);
    expect(albumPossible()).toBe(false);
    vi.stubGlobal("navigator", { userAgent: IPHONE, maxTouchPoints: 5 });
    expect(albumPossible()).toBe(false);
  });

  it("partage toutes les images d'un coup, avec leur nom et leur type", async () => {
    const { partage } = simuler(IPHONE);
    expect(await enregistrerDansAlbum([{ url: "/t1.png", nom: "t1.png" }, { url: "/t2.jpg", nom: "t2.jpg" }])).toBe("partagee");
    const { files } = (partage.mock.calls as unknown as [{ files: File[] }][])[0][0];
    expect(files.map((f) => [f.name, f.type])).toEqual([["t1.png", "image/png"], ["t2.jpg", "image/jpeg"]]);
  });

  it("geste trop ancien : le second toucher ne recharge rien", async () => {
    let essais = 0;
    const { charge } = simuler(IPHONE, () => (essais++ ? Promise.resolve() : Promise.reject(erreur("NotAllowedError"))));
    const image = [{ url: "/t3.png", nom: "t3.png" }];
    expect(await enregistrerDansAlbum(image)).toBe("a-refaire");
    expect(await enregistrerDansAlbum(image)).toBe("partagee");
    expect(charge).toHaveBeenCalledTimes(1);
  });

  it("menu refermé, puis image introuvable", async () => {
    simuler(IPHONE, () => Promise.reject(erreur("AbortError")));
    expect(await enregistrerDansAlbum([{ url: "/t4.png", nom: "t4.png" }])).toBe("annulee");
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    expect(await enregistrerDansAlbum([{ url: "/t5.png", nom: "t5.png" }])).toBe("impossible");
  });
});
