import { Code2, Coffee, Database, FilePlus2, Heart, HeartHandshake, Megaphone, Server, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { DrapeauAlgerie } from "@/components/DrapeauAlgerie";
import { routes } from "@/lib/routes";
import { URL_KOFI } from "@/lib/soutien";

const URL_DEPOT = "https://github.com/new-algeria/data-dz";

const ICONES_VALEURS = [HeartHandshake, ShieldCheck, UsersRound];
const ICONES_FRAIS = [Server, Database, Sparkles];

/** Bouton principal vers Ko-fi (nouvel onglet). */
const BoutonKofi = ({ grand = false }: { grand?: boolean }) => {
  const { t } = useTranslation();
  return (
    <a
      href={URL_KOFI}
      target="_blank"
      rel="noopener noreferrer"
      className={`group inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-700 to-emerald-600 font-semibold text-white shadow-lg shadow-emerald-900/25 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 motion-reduce:transition-none ${
        grand ? "px-7 py-4 text-lg" : "px-5 py-3 text-base"
      }`}
    >
      <Coffee className={`${grand ? "h-6 w-6" : "h-5 w-5"} transition-transform group-hover:-rotate-12 motion-reduce:transition-none`} aria-hidden />
      {t("soutien.bouton")}
    </a>
  );
};

/**
 * /support : soutenir data-dz financièrement (Ko-fi), avec le pourquoi, ce que couvre le soutien (sans montant
 * inventé) et les façons d'aider sans payer. Aucun paiement ne passe par le site.
 */
const PageSoutien = () => {
  const { t } = useTranslation();
  const valeurs = t("soutien.valeurs", { returnObjects: true }) as { titre: string; texte: string }[];
  const frais = t("soutien.frais.liste", { returnObjects: true }) as string[];

  const autrement = [
    { icone: Megaphone, titre: t("soutien.autrement.partager.titre"), texte: t("soutien.autrement.partager.texte"), lien: null },
    { icone: FilePlus2, titre: t("soutien.autrement.proposer.titre"), texte: t("soutien.autrement.proposer.texte"), lien: routes.proposer },
    { icone: Code2, titre: t("soutien.autrement.code.titre"), texte: t("soutien.autrement.code.texte"), lien: URL_DEPOT },
  ];

  return (
    <>
      <CustomMetaTags title={t("soutien.metaTitre")} description={t("soutien.metaDescription")} path={routes.soutien} />
      <Navbar />
      <main className="bg-muted/30">
        {/* Hero */}
        <section className="relative overflow-hidden px-4 pb-14 pt-28 sm:pt-32">
          <div className="pointer-events-none absolute -top-24 start-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl rtl:translate-x-1/2" aria-hidden />
          <div className="relative mx-auto max-w-2xl text-center">
            <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-rose-400/25 blur-xl motion-safe:animate-pulse" aria-hidden />
              <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-card shadow-xl ring-1 ring-border">
                <Heart className="h-9 w-9 fill-rose-500 text-rose-500 motion-safe:animate-[soutien-battement_1.6s_ease-in-out_infinite]" aria-hidden />
              </span>
              <DrapeauAlgerie className="absolute -end-3 -top-1 h-6 w-9 rotate-12 rounded shadow-md rtl:-rotate-12" />
            </div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700 rtl:tracking-normal dark:text-emerald-400">
              {t("soutien.surtitre")}
            </p>
            <h1 className="text-[clamp(2rem,6vw,3.25rem)] font-extrabold leading-[1.08] tracking-tight text-foreground">{t("soutien.titre")}</h1>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{t("soutien.texte")}</p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <BoutonKofi grand />
              <p className="text-xs text-muted-foreground">{t("soutien.securite")}</p>
            </div>
          </div>
        </section>

        {/* Pourquoi */}
        <section className="px-4 pb-14" aria-labelledby="soutien-pourquoi">
          <div className="mx-auto max-w-5xl">
            <h2 id="soutien-pourquoi" className="mb-6 text-center text-2xl font-bold tracking-tight text-foreground">{t("soutien.pourquoi")}</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {valeurs.map((valeur, indice) => {
                const Icone = ICONES_VALEURS[indice] ?? Heart;
                return (
                  <div key={valeur.titre} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                    <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Icone className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="font-semibold text-foreground">{valeur.titre}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{valeur.texte}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Ce que couvre le soutien */}
        <section className="px-4 pb-14" aria-labelledby="soutien-frais">
          <div className="mx-auto max-w-3xl rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <h2 id="soutien-frais" className="text-xl font-bold tracking-tight text-foreground">{t("soutien.frais.titre")}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{t("soutien.frais.texte")}</p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-3">
              {frais.map((element, indice) => {
                const Icone = ICONES_FRAIS[indice] ?? Server;
                return (
                  <li key={element} className="flex items-center gap-3 rounded-2xl bg-muted/60 px-4 py-3 text-sm font-medium text-foreground">
                    <Icone className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
                    {element}
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{t("soutien.frais.engagement")}</p>
          </div>
        </section>

        {/* Aider autrement */}
        <section className="px-4 pb-16" aria-labelledby="soutien-autrement">
          <div className="mx-auto max-w-5xl">
            <h2 id="soutien-autrement" className="text-center text-2xl font-bold tracking-tight text-foreground">{t("soutien.autrement.titre")}</h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">{t("soutien.autrement.texte")}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {autrement.map(({ icone: Icone, titre, texte, lien }) => {
                const contenu = (
                  <>
                    <Icone className="mb-3 h-6 w-6 text-emerald-700 dark:text-emerald-400" aria-hidden />
                    <h3 className="font-semibold text-foreground">{titre}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{texte}</p>
                  </>
                );
                const classe = "block h-full rounded-3xl border border-dashed border-emerald-600/40 bg-card/60 p-6 transition-colors";
                if (!lien) return <div key={titre} className={classe}>{contenu}</div>;
                return lien.startsWith("http") ? (
                  <a key={titre} href={lien} target="_blank" rel="noopener noreferrer" className={`${classe} hover:bg-emerald-50 dark:hover:bg-emerald-950/30`}>
                    {contenu}
                  </a>
                ) : (
                  <Link key={titre} to={lien} className={`${classe} hover:bg-emerald-50 dark:hover:bg-emerald-950/30`}>
                    {contenu}
                  </Link>
                );
              })}
            </div>
            <div className="mt-12 flex flex-col items-center gap-3 text-center">
              <p className="text-lg font-semibold text-foreground">{t("soutien.merci")}</p>
              <BoutonKofi />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
};

export default PageSoutien;
