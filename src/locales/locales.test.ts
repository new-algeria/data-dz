import i18next from "i18next";
import { describe, expect, it } from "vitest";
import ar from "./ar/translation.json";
import en from "./en/translation.json";
import fr from "./fr/translation.json";

/**
 * Seule la langue affichée est téléchargée (src/i18n.ts) : il n'y a plus de français de secours, un texte oublié
 * s'afficherait comme « fiche.titre ». Chaque texte doit donc exister dans les trois langues, pluriels compris.
 */
const SUFFIXE = /(_ordinal)?_(zero|one|two|few|many|other)$/;
const cles = (objet: object, prefixe = ""): string[] =>
  Object.entries(objet).flatMap(([cle, valeur]) => (valeur && typeof valeur === "object" ? cles(valeur, `${prefixe}${cle}.`) : [`${prefixe}${cle}`]));

const langues = { fr, en, ar };
const NOMBRES = [0, 1, 2, 3, 11, 100];

describe.each(Object.keys(langues) as (keyof typeof langues)[])("textes en %s", (langue) => {
  const i18n = i18next.createInstance();
  void i18n.init({ lng: langue, fallbackLng: false, initImmediate: false, resources: { [langue]: { translation: langues[langue] } } });

  it("aucun texte ne manque par rapport aux autres langues", () => {
    const attendues = new Map<string, { pluriel: boolean; ordinal: boolean }>();
    for (const autre of Object.values(langues)) {
      for (const cle of cles(autre)) {
        const suffixe = SUFFIXE.exec(cle);
        const base = cle.replace(SUFFIXE, "");
        const deja = attendues.get(base);
        attendues.set(base, { pluriel: Boolean(suffixe) || Boolean(deja?.pluriel), ordinal: Boolean(suffixe?.[1]) || Boolean(deja?.ordinal) });
      }
    }
    const manquantes = [...attendues].flatMap(([cle, { pluriel, ordinal }]) => {
      if (!pluriel) return i18n.exists(cle) ? [] : [cle];
      return NOMBRES.filter((count) => !i18n.exists(cle, { count, ordinal })).map((count) => `${cle} (${count})`);
    });
    expect(manquantes).toEqual([]);
  });
});
