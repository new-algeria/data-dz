import { Suspense, type ReactNode } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams, type Params } from "react-router-dom";
import { Toaster } from "sonner";
import { useTranslation } from "react-i18next";
import { SansEntree } from "./components/SansEntree";
import ScrollToTop from "./components/ScrollToTop";
import { LimiteErreurParPage } from "./components/LimiteErreur";
import { BulleIA } from "./components/BulleIA";
import { BienvenueMembre } from "./components/BienvenueMembre";
import { PropositionEnLigne } from "./components/PropositionEnLigne";
import { NouvelOrnement } from "./components/ornement/NouvelOrnement";
import { InvitationEcole } from "./components/ecole/InvitationEcole";
import { FaviconSection } from "./components/FaviconSection";
import { RouteProtegee } from "./components/auth/RouteProtegee";
import { RouteModerateur } from "./components/moderation/RouteModerateur";
import { RouteAdmin } from "./components/admin/RouteAdmin";
import { lazyAvecRechargement } from "./lib/rechargement";
import { routes } from "./lib/routes";
import Catalogue from "./pages/Catalogue";
import FicheDonnee from "./pages/FicheDonnee";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";

// Pages chargées à la demande pour ne pas alourdir l'accueil.
const Connexion = lazyAvecRechargement(() => import("./pages/auth/Connexion"));
const Inscription = lazyAvecRechargement(() => import("./pages/auth/Inscription"));
const MotDePasseOublie = lazyAvecRechargement(() => import("./pages/auth/MotDePasseOublie"));
const NouveauMotDePasse = lazyAvecRechargement(() => import("./pages/auth/NouveauMotDePasse"));
const RetourAuth = lazyAvecRechargement(() => import("./pages/auth/RetourAuth"));
const Profil = lazyAvecRechargement(() => import("./pages/Profil"));
const PageMembre = lazyAvecRechargement(() => import("./pages/PageMembre"));
const Confidentialite = lazyAvecRechargement(() => import("./pages/legal/Confidentialite"));
const Conditions = lazyAvecRechargement(() => import("./pages/legal/Conditions"));
const Proposer = lazyAvecRechargement(() => import("./pages/propositions/Proposer"));
const MesPropositions = lazyAvecRechargement(() => import("./pages/propositions/MesPropositions"));
const MaProposition = lazyAvecRechargement(() => import("./pages/propositions/MaProposition"));
const FileModeration = lazyAvecRechargement(() => import("./pages/moderation/FileModeration"));
const RevueProposition = lazyAvecRechargement(() => import("./pages/moderation/RevueProposition"));
const ModerationDatasets = lazyAvecRechargement(() => import("./pages/moderation/ModerationDatasets"));
const Favoris = lazyAvecRechargement(() => import("./pages/communaute/Favoris"));
const GestionMembres = lazyAvecRechargement(() => import("./pages/admin/GestionMembres"));
const GestionRoles = lazyAvecRechargement(() => import("./pages/admin/GestionRoles"));
const GestionDonnees = lazyAvecRechargement(() => import("./pages/admin/GestionDonnees"));
const ApercuDonneeAdmin = lazyAvecRechargement(() => import("./components/admin/ApercuDonneeAdmin").then((module) => ({ default: module.ApercuDonneeAdmin })));
const GestionSynchros = lazyAvecRechargement(() => import("./pages/admin/GestionSynchros"));
const PageAnalytics = lazyAvecRechargement(() => import("./pages/admin/PageAnalytics"));
const PageActivites = lazyAvecRechargement(() => import("./pages/admin/PageActivites"));
const PageDonneesIA = lazyAvecRechargement(() => import("./pages/PageDonneesIA"));
const PageNettoyage = lazyAvecRechargement(() => import("./pages/PageNettoyage"));
const PageApi = lazyAvecRechargement(() => import("./pages/PageApi"));
const PageThematiques = lazyAvecRechargement(() => import("./pages/PageThematiques"));
const PageThematique = lazyAvecRechargement(() => import("./pages/PageThematique"));
const PageReponseDjazAI = lazyAvecRechargement(() => import("./pages/PageReponseDjazAI"));
const PageDjazAI = lazyAvecRechargement(() => import("./pages/PageDjazAI"));
const PageWilayas = lazyAvecRechargement(() => import("./pages/PageWilayas"));
const PageWilaya = lazyAvecRechargement(() => import("./pages/PageWilaya"));
const PageThemeWilaya = lazyAvecRechargement(() => import("./pages/PageThemeWilaya"));
const PageConstellation = lazyAvecRechargement(() => import("./pages/PageConstellation"));
const PageBalade = lazyAvecRechargement(() => import("./pages/PageBalade"));
const PageSoutien = lazyAvecRechargement(() => import("./pages/PageSoutien"));
const PageMarque = lazyAvecRechargement(() => import("./pages/PageMarque"));
const PageReutilisations = lazyAvecRechargement(() => import("./pages/reutilisations/PageReutilisations"));
const ProposerReutilisation = lazyAvecRechargement(() => import("./pages/reutilisations/ProposerReutilisation"));
const MesReutilisations = lazyAvecRechargement(() => import("./pages/reutilisations/MesReutilisations"));
const ModerationReutilisations = lazyAvecRechargement(() => import("./pages/moderation/ModerationReutilisations"));
const GestionEtablissements = lazyAvecRechargement(() => import("./pages/admin/GestionEtablissements"));
const GestionDefis = lazyAvecRechargement(() => import("./pages/admin/GestionDefis"));
const PageNonTrouvee = lazyAvecRechargement(() => import("./pages/PageNonTrouvee"));
const PageDefi = lazyAvecRechargement(() => import("./pages/PageDefi"));

/**
 * Redirige une ancienne URL française vers la nouvelle, en gardant ?… et #… :
 * indispensable pour les liens d'email déjà envoyés (?code=, ?suite=…).
 */
const RedirectionAncienne = ({ vers }: { vers: (parametres: Params) => string }) => {
  const parametres = useParams();
  const emplacement = useLocation();
  return <Navigate to={`${vers(parametres)}${emplacement.search}${emplacement.hash}`} replace />;
};

const ancienneUrl = (chemin: string, vers: (parametres: Params) => string) => (
  <Route key={chemin} path={chemin} element={<RedirectionAncienne vers={vers} />} />
);

const ChargementPage = () => <ChargementDataDz />;

const protegee = (page: ReactNode) => <RouteProtegee>{page}</RouteProtegee>;
const moderateur = (page: ReactNode) => (
  <RouteProtegee>
    <RouteModerateur>{page}</RouteModerateur>
  </RouteProtegee>
);

/** Tout le site, sans le routeur : le navigateur l'affiche avec `BrowserRouter`, la build avec `StaticRouter` (src/prerendu/). */
export function ContenuSite() {
  const { i18n } = useTranslation();
  return (
    <SansEntree>
      <ScrollToTop />
      <FaviconSection />
      <BulleIA />
      <BienvenueMembre />
      <PropositionEnLigne />
      <NouvelOrnement />
      <InvitationEcole />
      <Toaster position="bottom-center" richColors closeButton dir={i18n.dir()} />
      <LimiteErreurParPage>
        <Suspense fallback={<ChargementPage />}>
          <Routes>
            <Route path={routes.accueil} element={<Catalogue />} />
            <Route path="/datasets/:slug" element={<FicheDonnee />} />

            <Route path={routes.connexion} element={<Connexion />} />
            <Route path={routes.inscription} element={<Inscription />} />
            <Route path={routes.motDePasseOublie} element={<MotDePasseOublie />} />
            <Route path={routes.nouveauMotDePasse} element={<NouveauMotDePasse />} />
            <Route path={routes.retourAuth} element={<RetourAuth />} />
            <Route path={routes.profil} element={protegee(<Profil />)} />
            <Route path="/members/:pseudo" element={<PageMembre />} />

            <Route path={routes.proposer} element={protegee(<Proposer />)} />
            <Route path={routes.mesPropositions} element={protegee(<MesPropositions />)} />
            <Route path="/my-submissions/:id" element={protegee(<MaProposition />)} />

            <Route path={routes.favoris} element={protegee(<Favoris />)} />

            <Route path={routes.moderation} element={moderateur(<FileModeration />)} />
            <Route path="/moderation/submissions/:id" element={moderateur(<RevueProposition />)} />
            <Route path={routes.moderationDatasets} element={moderateur(<ModerationDatasets />)} />
            <Route path={routes.moderationReutilisations} element={moderateur(<ModerationReutilisations />)} />
            <Route path="/moderation/reuses/:id" element={moderateur(<ProposerReutilisation equipe />)} />
            <Route
              path={routes.adminDefis}
              element={
                <RouteProtegee>
                  <RouteAdmin>
                    <GestionDefis />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />
            <Route
              path={routes.adminEtablissements}
              element={
                <RouteProtegee>
                  <RouteAdmin>
                    <GestionEtablissements />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />

            <Route
              path={routes.adminMembres}
              element={
                <RouteProtegee>
                  <RouteAdmin permission="membres.gerer">
                    <GestionMembres />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />
            <Route
              path={routes.adminRoles}
              element={
                <RouteProtegee>
                  <RouteAdmin>
                    <GestionRoles />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />
            <Route
              path={routes.adminDonnees}
              element={
                <RouteProtegee>
                  <RouteAdmin permission="donnees.gerer">
                    <GestionDonnees />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />

            <Route
              path="/admin/datasets/:slug/preview"
              element={
                <RouteProtegee>
                  <RouteAdmin permission="donnees.gerer">
                    <ApercuDonneeAdmin />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />
            <Route
              path={routes.adminSynchros}
              element={
                <RouteProtegee>
                  <RouteAdmin permission="synchro.gerer">
                    <GestionSynchros />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />
            <Route
              path={routes.adminAnalytics}
              element={
                <RouteProtegee>
                  <RouteAdmin>
                    <PageAnalytics />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />
            <Route
              path={routes.adminActivites}
              element={
                <RouteProtegee>
                  <RouteAdmin>
                    <PageActivites />
                  </RouteAdmin>
                </RouteProtegee>
              }
            />

            <Route path={routes.api} element={<PageApi />} />
            <Route path={routes.donneesIA} element={<PageDonneesIA />} />
            <Route path={routes.nettoyage} element={<PageNettoyage />} />
            <Route path={routes.thematiques} element={<PageThematiques />} />
            <Route path="/themes/:categorie" element={<PageThematique />} />
            <Route path={routes.djazai} element={<PageDjazAI />} />
            <Route path="/djazai/answers/:id" element={<PageReponseDjazAI />} />
            <Route path={routes.wilayas} element={<PageWilayas />} />
            <Route path="/wilayas/:wilaya" element={<PageWilaya />} />
            <Route path="/wilayas/:wilaya/:theme" element={<PageThemeWilaya />} />
            <Route path={routes.balade} element={<PageBalade />} />
            <Route path={routes.constellation} element={<PageConstellation />} />
            <Route path={routes.soutien} element={<PageSoutien />} />
            <Route path={routes.marque} element={<PageMarque />} />
            <Route path={routes.reutilisations} element={<PageReutilisations />} />
            <Route path={routes.defis} element={<PageDefi />} />
            <Route path="/challenges/:slug" element={<PageDefi />} />
            <Route path={routes.proposerReutilisation} element={protegee(<ProposerReutilisation />)} />
            <Route path={routes.mesReutilisations} element={protegee(<MesReutilisations />)} />
            <Route path={routes.confidentialite} element={<Confidentialite />} />
            <Route path={routes.conditions} element={<Conditions />} />

            {/* Anciennes URL françaises : redirection permanente vers les URL anglaises. */}
            {ancienneUrl("/donnees/:slug", (p) => routes.donnee(p.slug ?? ""))}
            {ancienneUrl("/dataset/:slug", (p) => routes.donnee(p.slug ?? ""))}
            {ancienneUrl("/membres/:pseudo", (p) => routes.membre(p.pseudo ?? ""))}
            {ancienneUrl("/profil", () => routes.profil)}
            {ancienneUrl("/connexion", () => routes.connexion)}
            {ancienneUrl("/inscription", () => routes.inscription)}
            {ancienneUrl("/mot-de-passe-oublie", () => routes.motDePasseOublie)}
            {ancienneUrl("/nouveau-mot-de-passe", () => routes.nouveauMotDePasse)}
            {ancienneUrl("/auth/retour", () => routes.retourAuth)}
            {ancienneUrl("/confidentialite", () => routes.confidentialite)}
            {ancienneUrl("/conditions", () => routes.conditions)}
            {ancienneUrl("/mes-propositions", () => routes.mesPropositions)}
            {ancienneUrl("/mes-propositions/:id", (p) => routes.maProposition(p.id ?? ""))}
            {ancienneUrl("/moderation/propositions/:id", (p) => routes.moderationProposition(p.id ?? ""))}

            {/* Adresse inconnue : page 404 (vercel.json répond aussi avec le statut 404). */}
            <Route path="*" element={<PageNonTrouvee />} />
          </Routes>
        </Suspense>
      </LimiteErreurParPage>
    </SansEntree>
  );
}

const App = () => (
  <Router>
    <ContenuSite />
  </Router>
);

export default App;
