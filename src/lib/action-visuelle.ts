import { Box, CalendarDays, ChartLine, Clapperboard, Globe2, Map as IconeCarte, PawPrint, Satellite, Search, Tag, type LucideIcon } from "lucide-react";
import type { ActionVisuelle } from "./carte-catalogue";

/** Bouton qui mène au visuel d'une fiche : icône, texte de l'en-tête et texte de la carte du catalogue. */
export const BOUTONS_VISUEL: Record<ActionVisuelle, { icone: LucideIcon; entete: string; carte: string }> = {
  "3d": { icone: Box, entete: "fiche.entete.voir3d", carte: "catalogue.carte.voir3d" },
  carte: { icone: IconeCarte, entete: "fiche.entete.voirCarte", carte: "catalogue.carte.voirCarte" },
  calendrier: { icone: CalendarDays, entete: "fiche.entete.voirCalendrier", carte: "catalogue.carte.calendrier" },
  prix: { icone: Tag, entete: "fiche.entete.voirPrix", carte: "catalogue.carte.prix" },
  animaux: { icone: PawPrint, entete: "fiche.entete.voirAnimaux", carte: "catalogue.carte.animaux" },
  passeport: { icone: Globe2, entete: "fiche.entete.voirPays", carte: "catalogue.carte.passeport" },
  satellites: { icone: Satellite, entete: "fiche.entete.voirSatellites", carte: "catalogue.carte.satellites" },
  graphique: { icone: ChartLine, entete: "fiche.entete.voirGraphique", carte: "catalogue.carte.graphique" },
  medicaments: { icone: Search, entete: "fiche.entete.chercherMedicament", carte: "catalogue.carte.chercher" },
  activites: { icone: Search, entete: "fiche.entete.chercherActivite", carte: "catalogue.carte.chercher" },
  films: { icone: Clapperboard, entete: "fiche.entete.chercherFilm", carte: "catalogue.carte.films" },
};
