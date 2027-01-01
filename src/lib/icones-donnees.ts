import {
  Activity,
  Anchor,
  Antenna,
  BookOpen,
  Building2,
  Baby,
  Drama,
  Droplets,
  Dumbbell,
  Factory,
  Flame,
  Fuel,
  GlassWater,
  Goal,
  GraduationCap,
  Handshake,
  HeartPulse,
  Hospital,
  Landmark,
  Mail,
  Map,
  Package,
  Palmtree,
  Pill,
  Plane,
  Puzzle,
  Scale,
  School,
  ShoppingBasket,
  Shield,
  Smartphone,
  Sprout,
  Star,
  Stethoscope,
  Sun,
  TrainFront,
  Trees,
  Umbrella,
  Users,
  Waves,
  Wind,
  Wrench,
  Zap,
  Banknote,
  Briefcase,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import { apparenceCategorie, type Apparence } from "./apparence";
import { estDelicate } from "./wilayas";

/** Mosquée au trait, dans le style de Lucide (qui n'en propose pas) : dessin data-dz. */
export const IconeMosquee: LucideIcon = createLucideIcon("Mosquee", [
  ["path", { d: "M2 21h20", key: "sol" }],
  ["path", { d: "M4 21v-7c0-3.2 3.6-4 5.5-7 1.9 3 5.5 3.8 5.5 7v7", key: "coupole" }],
  ["path", { d: "M9.5 7V4", key: "fleche" }],
  ["path", { d: "M8 21v-2.5a1.5 1.5 0 0 1 3 0V21", key: "porte" }],
  ["path", { d: "M18 21V8l1.5-3L21 8v13", key: "minaret" }],
  ["path", { d: "M18 12h3", key: "balcon" }],
]);

/** Stèle au trait, sans signe religieux (les cimetières sont de toutes confessions) : dessin data-dz. */
export const IconeStele: LucideIcon = createLucideIcon("Stele", [
  ["path", { d: "M3 21h18", key: "sol" }],
  ["path", { d: "M7 21V9a5 5 0 0 1 10 0v12", key: "stele" }],
  ["path", { d: "M10 11h4", key: "ligne-1" }],
  ["path", { d: "M10 15h4", key: "ligne-2" }],
]);

/**
 * Icône de chaque donnée comptée par wilaya : la même partout (« Ma wilaya », page d'une wilaya, thèmes).
 * La couleur, elle, est celle de la catégorie. Une donnée absente d'ici prend l'icône de sa catégorie.
 */
export const ICONES_DONNEES: Record<string, LucideIcon> = {
  population: Users,
  ecoles: School,
  kindergartens: Baby,
  "enseignement-superieur": GraduationCap,
  "formation-professionnelle": Wrench,
  pharmacies: Pill,
  cliniques: Stethoscope,
  sante: Hospital,
  "medical-practices": HeartPulse,
  "industrie-pharmaceutique": Factory,
  mosquees: IconeMosquee,
  bibliotheques: BookOpen,
  culture: Drama,
  tourisme: Palmtree,
  plages: Umbrella,
  "patrimoine-unesco-algerie": Star,
  sports: Dumbbell,
  "terrains-de-football": Goal,
  jeunesse: Puzzle,
  "gas-stations": Fuel,
  ferroviaire: TrainFront,
  aviation: Plane,
  "ports-marinas": Anchor,
  banques: Banknote,
  "partenaires-algerie": Handshake,
  emploi: Briefcase,
  "bureaux-de-poste": Mail,
  livraison: Package,
  "markets-supermarkets": ShoppingBasket,
  mobilis: Smartphone,
  djezzy: Smartphone,
  ooredoo: Smartphone,
  telecom: Antenna,
  "government-offices": Building2,
  "town-halls": Landmark,
  courthouses: Scale,
  "divisions-administratives": Map,
  "police-stations": Shield,
  agriculture: Sprout,
  parks: Trees,
  "occupation-sol-wilayas": Trees,
  dams: Waves,
  "desalination-plants": GlassWater,
  "water-towers": Droplets,
  "power-plants": Zap,
  "potentiel-solaire-wilayas": Sun,
  "potentiel-eolien-wilayas": Wind,
  "seismes-algerie": Activity,
  wildfires: Flame,
  "cimetieres-d-algerie": IconeStele,
};

/** Marron : ne se confond pas avec l'orange clair d'une catégorie. */
const COULEURS_DELICATES = "bg-[#f1dcc8] text-[#7a4016] dark:bg-[#cc7430]/20 dark:text-[#f0b57e]";
const COULEURS_POPULATION = "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300";

/** Icône et couleurs d'une donnée, `iconeCategorie` étant la colonne `categories.icone` de sa catégorie. */
export function apparenceDonnee(slug: string, iconeCategorie?: string | null): Apparence {
  const categorie = apparenceCategorie(iconeCategorie);
  return {
    icone: ICONES_DONNEES[slug] ?? categorie.icone,
    couleurs: estDelicate(slug) ? COULEURS_DELICATES : slug === "population" ? COULEURS_POPULATION : categorie.couleurs,
  };
}
