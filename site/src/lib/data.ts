// Accès à la base de faits au moment du build. Aucune donnée n'est écrite ici.
import { join, resolve } from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { computeCompleteness, MIN_FACTS, type Completeness } from "../../../scripts/completeness.ts";
import { convertToEur, formatConversion, loadRateSheets, type Conversion } from "../../../scripts/currency.ts";
import { collectFactRefs, listFiles, loadFacts, readYaml, splitFrontmatter, type Fact } from "../../../scripts/lib/io.ts";
import { priceText as priceTextWith, type Price } from "./price.ts";
import { ficheIds, pageFactCount, publishedCompanies, publishedRobots, showDrafts } from "./publication.ts";
export { QUOTE, hasAmount, headlinePrice, isQuote, priceHistory, priceOffer, registryPrice, type Price } from "./price.ts";

/** Le build est toujours lancé depuis site/. */
export const REPO_ROOT = resolve(process.cwd(), "..");
/** Mode démonstration : données fictives de site/fixtures, jamais en production. */
export const DEMO = process.env.MECANTHROPE_FIXTURES === "1";
export const DATA_ROOT = DEMO ? resolve(process.cwd(), "fixtures") : REPO_ROOT;
/** SHOW_DRAFTS=1 : travail local, les contenus non validés sont affichés. Jamais en production. */
export const SHOW_DRAFTS = showDrafts();
/** Tout afficher : brouillons demandés, ou données fictives de démonstration. Le site n'est alors pas indexable. */
export const SHOW_ALL = SHOW_DRAFTS || DEMO;

export interface Sourced {
  value: string | number | boolean;
  unit?: string;
  fact: string;
}
export interface Robot {
  id: string;
  name: string;
  aliases?: string[];
  company_id: string;
  category: string;
  target_use?: string[];
  lifecycle: string;
  lifecycle_fact?: string;
  announced_on?: Sourced;
  first_delivery_on?: Sourced;
  specs?: Record<string, Sourced>;
  prices?: Price[];
  europe?: {
    sold_in_eu?: Sourced;
    ce_marking?: Sourced;
    certifications?: Sourced[];
    eu_distributors?: Sourced[];
    warranty?: Sourced;
  };
  deliveries?: { period: string; units: number; scope?: string; fact: string }[];
  deployments?: { customer: string; site?: string; units?: number; stage: string; fact: string }[];
  autonomy_notes?: Sourced[];
  official_url?: string;
  images?: { path: string; license: string; credit: string; license_url?: string; focus?: string }[];
  updated_at: string;
  last_checked_at?: string;
  specs_not_verified?: string[];
  stats: Completeness;
}
export interface Company {
  id: string;
  name: string;
  aliases?: string[];
  country: string;
  headquarters?: Sourced;
  founded?: Sourced;
  employees?: Sourced;
  role?: string[];
  listing?: { status?: string; exchange?: string; ticker?: string; parent_id?: string; fact?: string };
  funding_rounds?: { date: string; round?: string; amount?: number; currency?: string; valuation?: number; investors?: string[]; fact: string }[];
  financials?: { period: string; metric: string; value: number; currency?: string; fact: string }[];
  robots?: string[];
  official_url?: string;
  newsroom_url?: string;
  investor_relations_url?: string;
  updated_at: string;
  last_checked_at?: string;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "fr");
const load = <T,>(dir: string): T[] =>
  listFiles(join(DATA_ROOT, "data", dir), [".yaml", ".yml"]).map((file) => readYaml(file) as T);

export const facts: Map<string, Fact> = loadFacts(DATA_ROOT);
const factList = [...facts.values()];
/** Faits cités par le texte validé d'une fiche (content/fiches/<id>.md), s'il existe. */
function textFacts(id: string): string[] {
  const file = join(DATA_ROOT, "content", "fiches", `${id}.md`);
  if (!existsSync(file)) return [];
  const list = splitFrontmatter(readFileSync(file, "utf8")).data.facts;
  return Array.isArray(list) ? list.map(String) : [];
}
/** Complétude d'une fiche ; le nombre de faits de la page compte aussi ceux du texte validé (docs/05-seo-geo.md). */
function withTextFacts(card: Record<string, unknown>): Completeness {
  const stats = computeCompleteness(card, factList);
  const count = pageFactCount(collectFactRefs(card), textFacts(String(card.id ?? "")), (id) => facts.has(id) && !facts.get(id)?.superseded_by);
  return { ...stats, fact_count: count, indexable: count >= MIN_FACTS };
}
/** Toute la base, validée ou non. Les pages publiques ne s'en servent pas : elles lisent `robots` et `companies`. */
export const allCompanies: Company[] = load<Company>("companies").sort(byName);
export const allRobots: Robot[] = load<Omit<Robot, "stats">>("robots")
  .map((card) => ({ ...card, stats: withTextFacts(card as unknown as Record<string, unknown>) }))
  .sort(byName);

// Porte de publication (lib/publication.ts) : un robot est public si content/fiches/<id>.md existe,
// une entreprise si au moins un de ses robots est public. SHOW_DRAFTS=1 affiche tout.
const fiches = ficheIds(join(DATA_ROOT, "content"));
/** Robots publiés : la seule liste que lisent les pages, les flux et les sitemaps. */
export const robots: Robot[] = publishedRobots(allRobots, fiches, SHOW_ALL);
/** Entreprises publiées : celles qui ont au moins un robot publié. */
export const companies: Company[] = publishedCompanies(allCompanies, robots, SHOW_ALL);

export const companyById = new Map(companies.map((c) => [c.id, c]));
export const robotById = new Map(robots.map((r) => [r.id, r]));
export const isPublicRobot = (id: string | undefined): boolean => id !== undefined && robotById.has(id);
export const isPublicCompany = (id: string | undefined): boolean => id !== undefined && companyById.has(id);
// Les noms servent aussi à désigner une société citée dans un tracker : ils viennent de toute la base, sans lien.
const allCompanyNames = new Map(allCompanies.map((c) => [c.id, c.name]));
const allRobotNames = new Map(allRobots.map((r) => [r.id, r.name]));
export const companyName = (id: string) => allCompanyNames.get(id) ?? id;
export const robotName = (id: string) => allRobotNames.get(id) ?? id;

/** Faits rattachés à un robot ou à une entreprise publiés : le compteur affiché sur l'accueil et dans llms.txt. */
export const publicFactCount = factList.filter(
  (f) => (f.subject_type === "robot" && robotById.has(String(f.subject_id))) || (f.subject_type === "company" && companyById.has(String(f.subject_id))),
).length;
/** Vrai si le fait est une déclaration du constructeur (statut `declare`) : jamais affiché comme « livré ». */
export const isClaim = (factId: string | undefined): boolean => (factId ? facts.get(factId)?.status === "declare" : false);
/** Libellé du statut d'un fait, pour l'afficher à côté d'une valeur. */
export const factStatus = (factId: string | undefined): string | null => {
  const status = factId ? facts.get(factId)?.status : undefined;
  return typeof status === "string" ? label("status", status) : null;
};

const sheets = loadRateSheets(DATA_ROOT);
/** Conversion en euros avec un taux enregistré ; null si aucun taux utilisable. */
export function toEur(amount: number, currency: string, date?: string): Conversion | null {
  try {
    return convertToEur(amount, currency, sheets, date);
  } catch {
    return null;
  }
}
/** Montant dans sa monnaie d'origine, puis en euros avec la date du taux quand il existe. */
export function money(amount: number, currency: string, date?: string): string {
  const c = toEur(amount, currency, date);
  if (c) return formatConversion(c);
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(amount)} ${currency} (conversion en euros indisponible)`;
}

/** Texte d'un prix : « sur devis » sans conversion, sinon le montant converti. */
export const priceText = (p: Price | undefined): string | null => priceTextWith(p, money);

/** Numérote les sources d'une page dans l'ordre de première citation. */
export class Sources {
  ids: string[] = [];
  ref(factId: string | undefined): number | null {
    if (!factId || !facts.has(factId)) return null;
    const i = this.ids.indexOf(factId);
    if (i !== -1) return i + 1;
    this.ids.push(factId);
    return this.ids.length;
  }
  list(): Fact[] {
    return this.ids.map((id) => facts.get(id) as Fact);
  }
}

export const LABELS = {
  category: {
    "humanoide-bipede": "humanoïde bipède",
    "humanoide-a-roues": "humanoïde à roues",
    "demi-humanoide": "demi-humanoïde",
    quadrupede: "quadrupède",
    domestique: "robot domestique",
    "main-robotique": "main robotique",
    autre: "robot",
  },
  lifecycle: {
    concept: "concept",
    prototype: "prototype",
    pilote: "pilote",
    precommande: "précommande",
    commercialise: "commercialisé",
    arrete: "arrêté",
  },
  use: {
    industrie: "industrie",
    logistique: "logistique",
    domicile: "domicile",
    recherche: "recherche",
    education: "éducation",
    accueil: "accueil",
    sante: "santé",
    divertissement: "divertissement",
  },
  priceKind: {
    public: "prix public",
    precommande: "précommande",
    "cible-annoncee": "cible annoncée",
    "location-mensuelle": "location mensuelle",
    "sur-devis": "sur devis",
  },
  role: {
    constructeur: "constructeur",
    composants: "composants",
    "modele-ia": "modèle d'IA",
    integrateur: "intégrateur",
    distributeur: "distributeur",
    client: "client",
    investisseur: "investisseur",
  },
  listing: {
    "non-cotee": "non cotée",
    cotee: "cotée",
    "introduction-en-cours": "introduction en bourse en cours",
    "filiale-de-cotee": "filiale d'une société cotée",
  },
  stage: { annonce: "annonce", pilote: "pilote", production: "production", livre: "robot remis, selon le constructeur" },
  metric: {
    "chiffre-affaires": "chiffre d'affaires",
    "resultat-net": "résultat net",
    "r-et-d": "R&D",
    "unites-livrees": "unités livrées",
    "carnet-de-commandes": "carnet de commandes",
  },
  status: {
    annonce: "annoncé",
    demontre: "démontré",
    livre: "livré",
    certifie: "certifié",
    declare: "selon le constructeur",
    "estime-par-tiers": "estimé par un tiers",
  },
  spec: {
    height_cm: ["Taille", "cm"],
    weight_kg: ["Masse", "kg"],
    degrees_of_freedom: ["Degrés de liberté", ""],
    hand_dof: ["Degrés de liberté par main", ""],
    payload_kg: ["Charge utile", "kg"],
    max_speed_m_s: ["Vitesse maximale", "m/s"],
    battery_wh: ["Batterie", "Wh"],
    runtime_h: ["Autonomie", "h"],
    compute: ["Calcul embarqué", ""],
    sensors: ["Capteurs", ""],
    ai_model: ["Modèle d'IA", ""],
    sdk_open: ["SDK ouvert", ""],
  },
} as const;
export const label = (group: keyof typeof LABELS, key: string | undefined): string =>
  key ? ((LABELS[group] as Record<string, unknown>)[key] as string | undefined) ?? key : "non communiqué";

/** Seuil de complétude pour figurer dans le comparateur (docs/05-seo-geo.md). */
export const COMPARE_MIN = 0.7;
export const comparable = robots.filter((r) => r.stats.completeness >= COMPARE_MIN);
export function comparePairs(): [Robot, Robot][] {
  const pairs: [Robot, Robot][] = [];
  for (let i = 0; i < comparable.length; i++)
    for (let j = i + 1; j < comparable.length; j++) {
      const a = comparable[i] as Robot;
      const b = comparable[j] as Robot;
      if (a.category === b.category) pairs.push(a.id < b.id ? [a, b] : [b, a]);
    }
  return pairs;
}
export const compareHref = (a: Robot, b: Robot) => (a.id < b.id ? `/comparer/${a.id}-vs-${b.id}/` : `/comparer/${b.id}-vs-${a.id}/`);
