import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleSecrete, NOM_CLE } from "./cle";

// Même bibliothèque que la fonction, prise dans npm : seul le réseau est simulé.
vi.mock("jsr:@supabase/supabase-js@2", async () => await import("@supabase/supabase-js"));

const CLE = "sb_secret_cle-des-emails";
const ANCIENNE = "ancienne-cle-service-role";

describe("cleSecrete", () => {
  it("lit la clé par son nom", () => {
    expect(cleSecrete(JSON.stringify({ autre: "sb_secret_autre", [NOM_CLE]: CLE }))).toBe(CLE);
  });
  it.each([undefined, "", "pas du JSON", "null", "{}", JSON.stringify({ default: CLE }), JSON.stringify({ [NOM_CLE]: ANCIENNE })])(
    "renvoie null si la clé manque ou n'est pas une clé secrète (%s)",
    (cles) => expect(cleSecrete(cles)).toBeNull()
  );
});

describe("la fonction envoyer-email", () => {
  let traiter: (requete: Request) => Promise<Response>;
  let variables: Record<string, string>;
  let appels: Request[];

  beforeAll(async () => {
    vi.stubGlobal("Deno", { env: { get: (nom: string) => variables[nom] }, serve: (f: typeof traiter) => (traiter = f) });
    vi.stubGlobal("fetch", async (entree: RequestInfo | URL, options?: RequestInit) => {
      const appel = new Request(entree, options);
      appels.push(appel);
      if (appel.url.includes("/rest/v1/notifications")) {
        return Response.json({ utilisateur_id: "11111111-1111-4111-8111-111111111111", type: "publiee", donnees: { titre: "Essai" }, lien: "/datasets/essai" });
      }
      if (appel.url.includes("/auth/v1/admin/users/")) return Response.json({ id: "11111111-1111-4111-8111-111111111111", email: "membre@exemple.dz", email_confirmed_at: "2026-01-01T00:00:00Z" });
      return Response.json({ id: "envoi" });
    });
    await import("./index");
  });
  beforeEach(() => {
    appels = [];
    variables = {
      SUPABASE_URL: "https://exemple.supabase.co",
      SUPABASE_SECRET_KEYS: JSON.stringify({ [NOM_CLE]: CLE }),
      SUPABASE_SERVICE_ROLE_KEY: ANCIENNE,
      EMAILS_SECRET: "secret-partage",
      RESEND_API_KEY: "re_essai",
    };
  });
  afterAll(() => vi.unstubAllGlobals());

  const appeler = (secret = "secret-partage") =>
    traiter(new Request("https://fonction.exemple", { method: "POST", headers: { "x-emails-secret": secret }, body: JSON.stringify({ notification_id: "n1" }) }));

  it("lit la notification et le compte avec la nouvelle clé, jamais l'ancienne, puis envoie l'email", async () => {
    const reponse = await appeler();
    expect(await reponse.json()).toEqual({ envoye: true });
    const [notification, compte, envoi] = appels;
    expect(notification!.headers.get("apikey")).toBe(CLE);
    expect(compte!.headers.get("apikey")).toBe(CLE);
    expect(new URL(envoi!.url).hostname).toBe("api.resend.com");
    for (const appel of appels) expect([...appel.headers.values()].join(" ")).not.toContain(ANCIENNE);
  });

  it("s'arrête avec une erreur claire si la clé n'existe pas, sans se servir de l'ancienne", async () => {
    variables.SUPABASE_SECRET_KEYS = "{}";
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    const reponse = await appeler();
    expect(reponse.status).toBe(500);
    expect(appels).toHaveLength(0);
    expect(journal).toHaveBeenCalledWith(expect.stringContaining(NOM_CLE));
    journal.mockRestore();
  });

  it("refuse un mauvais secret partagé", async () => {
    expect((await appeler("mauvais-secret")).status).toBe(401);
    expect(appels).toHaveLength(0);
  });
});
