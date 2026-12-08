// Calcul de complétude des fiches robots.
//
// - completeness : part des champs suivis qui sont renseignés (0 à 1). Sert au seuil de 70 %
//   des pages comparatif (docs/05-seo-geo.md).
// - fact_count   : nombre de faits distincts référencés par la fiche.
// - indexable    : au moins 8 faits sourcés (docs/05-seo-geo.md), sinon la page est en noindex.
// - complete     : au moins 8 faits, dont le statut de cycle de vie, une dimension physique,
//                  une information de prix et une information de disponibilité
//                  (critère du skill fiche-robot).
//
// Usage : node scripts/completeness.ts [--root <dossier>] [--write]
//   --write  inscrit la valeur `completeness` dans chaque fiche.
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseDocument } from "yaml";
import { collectFactRefs, isMain, listFiles, loadFacts, readYaml, rootFromArgs, type Fact } from "./lib/io.ts";

const SPEC_FIELDS = [
  "height_cm",
  "weight_kg",
  "degrees_of_freedom",
  "hand_dof",
  "payload_kg",
  "max_speed_m_s",
  "battery_wh",
  "runtime_h",
  "compute",
  "sensors",
  "ai_model",
  "sdk_open",
] as const;
const PHYSICAL_FIELDS = ["height_cm", "weight_kg", "payload_kg"];
const EUROPE_FIELDS = ["sold_in_eu", "ce_marking", "certifications", "eu_distributors", "warranty"] as const;
const TOP_FIELDS = [
  "target_use",
  "lifecycle_fact",
  "announced_on",
  "first_delivery_on",
  "prices",
  "deliveries",
  "deployments",
  "autonomy_notes",
  "official_url",
] as const;

/** Nombre de champs suivis : sert de dénominateur. */
export const TRACKED_FIELD_COUNT = SPEC_FIELDS.length + EUROPE_FIELDS.length + TOP_FIELDS.length;
export const MIN_FACTS = 8;
/** Attribut du fait qui atteste qu'aucun prix n'est public (valeur false). */
export const NO_PUBLIC_PRICE_ATTRIBUTE = "price_disclosed";

type Card = Record<string, unknown>;

const filled = (value: unknown): boolean =>
  Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && value !== "";

export interface Completeness {
  id: string;
  completeness: number;
  filled: number;
  tracked: number;
  fact_count: number;
  indexable: boolean;
  complete: boolean;
  missing_for_complete: string[];
}

export function computeCompleteness(card: Card, facts: Iterable<Fact> = []): Completeness {
  const specs = (card.specs ?? {}) as Card;
  const europe = (card.europe ?? {}) as Card;
  const count =
    SPEC_FIELDS.filter((f) => filled(specs[f])).length +
    EUROPE_FIELDS.filter((f) => filled(europe[f])).length +
    TOP_FIELDS.filter((f) => filled(card[f])).length;
  const factCount = new Set(collectFactRefs(card)).size;

  const id = String(card.id ?? "");
  const noPublicPrice = [...facts].some(
    (f) =>
      f.subject_type === "robot" &&
      f.subject_id === id &&
      f.attribute === NO_PUBLIC_PRICE_ATTRIBUTE &&
      f.value === false &&
      !f.superseded_by,
  );
  const prices = Array.isArray(card.prices) ? (card.prices as Card[]) : [];
  const missing: string[] = [];
  if (factCount < MIN_FACTS) missing.push(`${MIN_FACTS} faits sourcés (actuellement ${factCount})`);
  if (!filled(card.lifecycle_fact)) missing.push("fait attestant le statut de cycle de vie");
  if (!PHYSICAL_FIELDS.some((f) => filled(specs[f]))) missing.push("une dimension physique");
  if (prices.length === 0 && !noPublicPrice) missing.push("un prix, ou un fait attestant qu'aucun prix n'est public");
  const availability =
    filled(europe.sold_in_eu) ||
    filled(europe.eu_distributors) ||
    filled(card.first_delivery_on) ||
    filled(card.deliveries) ||
    prices.some((p) => p.kind === "public" || p.kind === "precommande");
  if (!availability) missing.push("une information de disponibilité");

  return {
    id,
    completeness: Math.round((count / TRACKED_FIELD_COUNT) * 100) / 100,
    filled: count,
    tracked: TRACKED_FIELD_COUNT,
    fact_count: factCount,
    indexable: factCount >= MIN_FACTS,
    complete: missing.length === 0,
    missing_for_complete: missing,
  };
}

export function completenessReport(root: string, write = false): Completeness[] {
  const facts = [...loadFacts(root).values()];
  return listFiles(join(root, "data", "robots"), [".yaml", ".yml"]).map((file) => {
    const result = computeCompleteness((readYaml(file) ?? {}) as Card, facts);
    if (!result.id) result.id = basename(file).replace(/\.ya?ml$/, "");
    if (write) {
      const doc = parseDocument(readFileSync(file, "utf8"));
      if (doc.get("completeness") !== result.completeness) {
        doc.set("completeness", result.completeness);
        writeFileSync(file, doc.toString());
      }
    }
    return result;
  });
}

if (isMain(import.meta.url)) {
  const results = completenessReport(rootFromArgs(process.argv), process.argv.includes("--write"));
  if (results.length === 0) console.log("Aucune fiche robot.");
  for (const r of results) {
    const flags = [r.complete ? "complète" : "incomplète", r.indexable ? "indexable" : "noindex"].join(", ");
    console.log(`${r.id} : ${Math.round(r.completeness * 100)} % (${r.filled}/${r.tracked}), ${r.fact_count} faits, ${flags}`);
    for (const m of r.missing_for_complete) console.log(`  manque : ${m}`);
  }
}
