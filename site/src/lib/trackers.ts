// Séries dérivées de la base pour les trackers et l'accueil.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ChartSpec } from "../../../scripts/charts.ts";
import { DATA_ROOT, SHOW_ALL, companies } from "./data.ts";
import { trackerPublished, trackerVisible } from "./publication.ts";

/**
 * Unités livrées par constructeur (toute la gamme), pour la période la plus récente
 * qui compte au moins deux constructeurs. null tant que la base ne le permet pas.
 */
export function deliveriesChart(): ChartSpec | null {
  const rows = companies.flatMap((c) =>
    (c.financials ?? []).filter((f) => f.metric === "unites-livrees").map((f) => ({ period: f.period, company: c.name, units: f.value })),
  );
  const periods = [...new Set(rows.map((r) => r.period))].sort().reverse();
  const period = periods.find((p) => rows.filter((r) => r.period === p).length >= 2);
  if (!period) return null;
  return {
    type: "bar",
    title: `Unités livrées par constructeur, ${period}`,
    subtitle: "Toute la gamme de chaque constructeur, selon les sources citées",
    unit: "unités",
    source: "sources citées dans le tracker des livraisons, base Mécanthrope",
    data: rows.filter((r) => r.period === period).sort((a, b) => b.units - a.units).map((r) => ({ label: r.company, value: r.units })),
  };
}

export interface Audit {
  date: string;
  sampled: number;
  errors: number;
}
/** Dernier audit qualité, écrit par /audit-qualite dans data/audit.json. null s'il n'y en a pas encore. */
export function lastAudit(): Audit | null {
  const file = join(DATA_ROOT, "data", "audit.json");
  if (!existsSync(file)) return null;
  try {
    const a = JSON.parse(readFileSync(file, "utf8")) as Partial<Audit>;
    return typeof a.date === "string" && typeof a.sampled === "number" && typeof a.errors === "number" ? (a as Audit) : null;
  } catch {
    return null;
  }
}

// --- Trackers tenus dans data/trackers/ (livraisons, financement) ---
import { listFiles, readYaml, type Fact } from "../../../scripts/lib/io.ts";
import { companyName, facts, robotName } from "./data.ts";
import { fmtNum } from "./format.ts";

export type TrackerId = "livraisons" | "financement";
export interface TrackerRow {
  company_id: string;
  robot_id?: string;
  period: string;
  measure: string;
  nature: "officiel" | "declaration-dirigeant" | "estimation-analyste";
  qualifier?: "exact" | "plus-de" | "environ" | "jusqu-a" | "objectif";
  value?: number;
  /** Formulation de la source quand elle ne donne aucun nombre. */
  value_text?: string;
  /** Montant attendu : la source lue ne confirme pas la clôture. */
  pending?: boolean;
  unit?: string;
  investors?: string[];
  scope: string;
  fact: string;
  note?: string;
}
export interface Tracker {
  id: TrackerId;
  updated_at: string;
  /** Tracker validé pour le site public. Absent ou faux : la page n'est pas générée en production. */
  published?: boolean;
  searched?: { company_id: string; result: "chiffres-trouves" | "rien-de-publie" | "source-inaccessible"; note?: string }[];
  rows: TrackerRow[];
}

const trackerFiles = new Map(
  listFiles(join(DATA_ROOT, "data", "trackers"), [".yaml", ".yml"]).map((file) => {
    const t = readYaml(file) as Tracker;
    return [t.id, t] as const;
  }),
);
/** Tracker lu dans data/trackers/<id>.yaml ; vide s'il n'existe pas encore. */
export function loadTracker(id: TrackerId): Tracker {
  return trackerFiles.get(id) ?? { id, updated_at: "", rows: [] };
}

export const TRACKER_IDS: TrackerId[] = ["livraisons", "financement"];
/** Publié : `published: true` dans data/trackers/<id>.yaml. Indexable, cité dans le sitemap et llms.txt. */
export const isTrackerPublished = (id: TrackerId): boolean => trackerPublished(trackerFiles.get(id));
/** Visible : publié, ou tout est affiché (SHOW_DRAFTS=1, démonstration). Sinon ni page, ni export, ni lien. */
export const isTrackerVisible = (id: TrackerId): boolean => trackerVisible(trackerFiles.get(id), SHOW_ALL);
export const TRACKER_TITLES: Record<TrackerId, { title: string; text: string }> = {
  livraisons: { title: "Livraisons de robots humanoïdes", text: "Unités livrées par constructeur et par période, avec le périmètre exact de chaque chiffre." },
  financement: { title: "Financement des constructeurs", text: "Levées de fonds, valorisations, prises de participation et cotations, avec la source de chaque ligne." },
};

export const MEASURES: Record<string, string> = {
  livraisons: "livraisons",
  ventes: "ventes",
  expeditions: "expéditions",
  production: "production",
  deploiements: "déploiements",
  "commandes-unites": "commandes (unités)",
  "objectif-unites": "objectif",
  levee: "levée de fonds",
  pret: "prêt",
  valorisation: "valorisation",
  participation: "prise de participation",
  cotation: "cotation",
  "commandes-montant": "commandes (montant)",
};
export const NATURES: Record<TrackerRow["nature"], string> = {
  officiel: "chiffre officiel",
  "declaration-dirigeant": "déclaration de dirigeant",
  "estimation-analyste": "estimation d'un tiers",
};
export const SEARCH_RESULTS = {
  "chiffres-trouves": "chiffres trouvés",
  "rien-de-publie": "rien de publié sur les pages lues",
  "source-inaccessible": "source inaccessible",
} as const;
const QUALIFIERS: Record<NonNullable<TrackerRow["qualifier"]>, string> = {
  exact: "",
  "plus-de": "plus de ",
  environ: "environ ",
  "jusqu-a": "jusqu'à ",
  objectif: "objectif : ",
};

/** Valeur telle qu'on l'affiche : réserve de la source, nombre, unité d'origine. Jamais de conversion. */
export function rowValue(row: TrackerRow): string {
  if (row.value === undefined) return row.value_text ?? (row.measure === "cotation" ? "sans objet" : "non communiqué");
  const unit = row.unit && row.unit !== "unités" ? ` ${row.unit}` : "";
  return `${QUALIFIERS[row.qualifier ?? "exact"]}${fmtNum(row.value)}${unit}`;
}

/** Lignes prêtes pour l'affichage et l'export, de la plus récente à la plus ancienne. */
export function trackerView(id: TrackerId) {
  const tracker = loadTracker(id);
  const rows = tracker.rows
    .map((row) => {
      const fact = facts.get(row.fact) as Fact | undefined;
      return {
        ...row,
        company: companyName(row.company_id),
        robot: row.robot_id ? robotName(row.robot_id) : undefined,
        display: rowValue(row),
        measureLabel: MEASURES[row.measure] ?? row.measure,
        natureLabel: NATURES[row.nature],
        source_name: fact ? String(fact.source_name) : "",
        source_url: fact ? String(fact.source_url) : "",
        source_excerpt: fact ? String(fact.source_excerpt ?? "") : "",
        retrieved_at: fact ? String(fact.retrieved_at).slice(0, 10) : "",
      };
    })
    .sort((a, b) => b.period.localeCompare(a.period) || a.company.localeCompare(b.company, "fr"));
  return { tracker, rows };
}

const EXPORT_COLUMNS = [
  "company_id", "company", "robot_id", "period", "measure", "nature", "qualifier", "value", "unit", "pending",
  "investors", "scope", "note", "fact", "source_name", "source_url", "source_excerpt", "retrieved_at",
] as const;
/** Export à plat : une ligne par chiffre, avec l'adresse et l'extrait de sa source. */
export function trackerExport(id: TrackerId): Record<(typeof EXPORT_COLUMNS)[number], string | number>[] {
  return trackerView(id).rows.map((r) => ({
    company_id: r.company_id, company: r.company, robot_id: r.robot_id ?? "", period: r.period, measure: r.measure,
    nature: r.nature, qualifier: r.value === undefined ? "" : (r.qualifier ?? "exact"), value: r.value ?? r.value_text ?? "", unit: r.unit ?? "", pending: r.pending ? "oui" : "",
    investors: (r.investors ?? []).join(" ; "), scope: r.scope, note: r.note ?? "", fact: r.fact,
    source_name: r.source_name, source_url: r.source_url, source_excerpt: r.source_excerpt, retrieved_at: r.retrieved_at,
  }));
}
export function toCsv(rows: Record<string, string | number>[]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    // Une cellule qui commence par = + - @ serait lue comme une formule par un tableur : on la neutralise.
    const safe = /^[=+\-@\t\r]/.test(s) && typeof v !== "number" ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [EXPORT_COLUMNS.join(","), ...rows.map((r) => EXPORT_COLUMNS.map((c) => cell(r[c] ?? "")).join(","))].join("\r\n") + "\r\n";
}

/**
 * Graphique d'un tracker. On ne trace que des chiffres comparables : même mesure, même unité,
 * chiffres officiels. Pour les livraisons, il faut en plus la même période et au moins deux constructeurs.
 */
export function trackerChart(id: TrackerId): ChartSpec | null {
  const { rows } = trackerView(id);
  if (id === "livraisons") {
    // Une barre par constructeur et par valeur : un même chiffre publié par deux sources n'est tracé qu'une fois.
    const seen = new Set<string>();
    const official = rows.filter((r) => {
      if (r.measure !== "livraisons" || r.nature !== "officiel" || r.qualifier !== "exact" || r.value === undefined || r.robot_id) return false;
      const key = `${r.company_id}|${r.period}|${r.value}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const period = [...new Set(official.map((r) => r.period))].find((p) => new Set(official.filter((r) => r.period === p).map((r) => r.company_id)).size >= 2);
    if (!period) return null;
    return {
      type: "bar", title: `Livraisons annoncées par les constructeurs, ${period}`,
      subtitle: "Chiffres officiels exacts ; les périmètres diffèrent d'un constructeur à l'autre, voir le tableau",
      unit: "unités", source: "communiqués et documents des constructeurs cités dans le tableau",
      data: official.filter((r) => r.period === period).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).map((r) => ({ label: r.company, value: r.value as number })),
    };
  }
  const raises = rows.filter((r) => r.measure === "levee" && r.nature === "officiel" && r.value !== undefined && r.unit && !r.pending);
  const byUnit = new Map<string, typeof raises>();
  for (const r of raises) byUnit.set(r.unit as string, [...(byUnit.get(r.unit as string) ?? []), r]);
  const [unit, group] = [...byUnit.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (!unit || !group || group.length < 2) return null;
  return {
    type: "bar", title: `Levées de fonds annoncées, en millions de ${unit}`,
    subtitle: "Montants annoncés, souvent approximatifs ou nets de frais : voir le tableau. Opérations dont la clôture n'est pas confirmée exclues",
    unit: `M ${unit}`, source: "communiqués cités dans le tableau",
    data: group.sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).map((r) => ({ label: `${r.company}, ${r.period}`, value: Math.round((r.value as number) / 1e5) / 10 })),
  };
}
