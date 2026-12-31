import { existsSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({ supabase: { rpc } }));

import { ACADEMIQUE, genreDomaine, MESSAGERIES } from "./comptes";
import { chargerDomainesEmail, classerDomaine, identiteDomaine, rangerDomaines, type DomaineEmail } from "./domaines-email";

const domaine = (d: Partial<DomaineEmail>): DomaineEmail => ({ domaine: "a.dz", genre: "organisme", nom: null, classe: false, membres: 1, nouveaux_30j: 0, ...d });
beforeEach(() => rpc.mockReset());

describe("genre d'un domaine", () => {
  it.each(["free.fr", "orange.fr", "laposte.net", "wanadoo.fr", "yahoo.co.uk", "yahoo.com.br", "pm.me", "privaterelay.appleid.com"])("%s : messagerie", (d) =>
    expect(genreDomaine(d, false)).toBe("personnel")
  );
  it.each(["orange.com", "mail.sonatrach.dz", "live.exemple.dz", "universal.com", "free.dz"])("%s : organisme", (d) => expect(genreDomaine(d, false)).toBe("organisme"));
  it.each(["univ-oran.dz", "etu.univ-lille.fr", "universite-paris.fr", "mit.edu"])("%s : établissement", (d) => expect(genreDomaine(d, false)).toBe("academique"));
  it("mêmes motifs que la base", () => {
    const sql = readFileSync("supabase/migrations/20270122000092_domaines_email.sql", "utf8");
    expect(sql).toContain(`d.domaine ~ '${MESSAGERIES.source}'`);
    expect(sql).toContain(`d.domaine ~ '${ACADEMIQUE.source}'`);
  });
});

describe("rangerDomaines", () => {
  it("sépare organismes reconnus, domaines à découvrir et ignorés", () => {
    const { organismes, aDecouvrir, ignores, aClasser } = rangerDomaines([
      domaine({ domaine: "petit.dz", classe: true, nom: "Petit" }),
      domaine({ domaine: "ecole.dz", genre: "academique", classe: true }),
      domaine({ domaine: "nouveau.dz" }),
      domaine({ domaine: "ignore.dz", genre: "personnel", classe: true }),
      domaine({ domaine: "grand.dz", membres: 4, classe: true }),
    ]);
    expect(organismes.map((d) => d.domaine)).toEqual(["grand.dz", "petit.dz"]);
    expect(aDecouvrir.map((d) => d.domaine)).toEqual(["nouveau.dz", "ecole.dz"]);
    expect(ignores.map((d) => d.domaine)).toEqual(["ignore.dz"]);
    expect(aClasser).toBe(1);
  });
});

describe("identiteDomaine", () => {
  it("donne le sigle avant la parenthèse, sinon le début du domaine", () => {
    expect(identiteDomaine(domaine({ nom: "ADE (Algérienne des eaux)" })).sigle).toBe("ADE");
    expect(identiteDomaine(domaine({ domaine: "exemple.dz" }))).toEqual({ nom: "exemple.dz", sigle: "exemple", logo_url: null });
  });
});

describe("annuaire de départ", () => {
  it("chaque logo servi par le site existe", () => {
    const sql = readFileSync("supabase/migrations/20270124000094_annuaire_organismes_ecoles.sql", "utf8");
    const logos = [...sql.matchAll(/https:\/\/www\.data-dz\.com\/([a-z0-9/-]+\.webp)/g)].map((m) => m[1]);
    expect(logos.length).toBeGreaterThan(0);
    for (const logo of logos) expect(existsSync(`public/${logo}`), logo).toBe(true);
  });
});

describe("appels à la base", () => {
  it("lit les nombres et rend null sans la migration", async () => {
    rpc.mockResolvedValueOnce({ data: [{ ...domaine({}), membres: "3", nouveaux_30j: "2" }], error: null });
    expect(await chargerDomainesEmail()).toEqual([domaine({ membres: 3, nouveaux_30j: 2 })]);
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    expect(await chargerDomainesEmail()).toBeNull();
  });
  it("envoie un nom vide comme absent", async () => {
    rpc.mockResolvedValueOnce({ error: null });
    await classerDomaine("a.dz", "organisme", "  ");
    expect(rpc).toHaveBeenCalledWith("admin_classer_domaine", { p_domaine: "a.dz", p_genre: "organisme", p_nom: null });
    rpc.mockResolvedValueOnce({ error: null });
    await classerDomaine("a.dz", "organisme", "A", "https://x/logo.png");
    expect(rpc).toHaveBeenLastCalledWith("admin_classer_domaine", { p_domaine: "a.dz", p_genre: "organisme", p_nom: "A", p_logo_url: "https://x/logo.png" });
  });
});
