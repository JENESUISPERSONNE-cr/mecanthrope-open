// Valide data/facts, data/robots, data/companies et data/trackers contre les schémas de data/schema/,
// puis contrôle la cohérence des références entre fichiers.
// Usage : node scripts/validate.ts [--root <dossier>]
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { ErrorObject, ValidateFunction } from "ajv";
import addFormatsModule from "ajv-formats";
import {
  REPO_ROOT,
  collectFactRefs,
  isMain,
  listFiles,
  readJsonl,
  readYaml,
  report,
  rootFromArgs,
  type Problem,
} from "./lib/io.ts";

// ajv-formats est un module CommonJS : selon l'outil, la fonction est l'export ou son `.default`.
const addFormats = ((addFormatsModule as unknown as { default?: unknown }).default ??
  addFormatsModule) as (ajv: Ajv2020) => void;

type SchemaName = "fact" | "robot" | "company" | "tracker";

function compileSchemas(): Record<SchemaName, ValidateFunction> {
  const ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true });
  addFormats(ajv);
  const load = (name: SchemaName) =>
    ajv.compile(JSON.parse(readFileSync(join(REPO_ROOT, "data", "schema", `${name}.schema.json`), "utf8")));
  return { fact: load("fact"), robot: load("robot"), company: load("company"), tracker: load("tracker") };
}

function describe(error: ErrorObject): string {
  const where = error.instancePath || "(racine)";
  const extra =
    error.keyword === "additionalProperties"
      ? ` : « ${(error.params as { additionalProperty: string }).additionalProperty} »`
      : error.keyword === "enum"
        ? ` : ${JSON.stringify((error.params as { allowedValues: unknown[] }).allowedValues)}`
        : "";
  return `${where} ${error.message ?? "invalide"}${extra}`;
}

export function validateRepo(root: string): Problem[] {
  const problems: Problem[] = [];
  const validators = compileSchemas();
  const check = (name: SchemaName, value: unknown, file: string, line?: number): boolean => {
    const validate = validators[name];
    if (validate(value)) return true;
    for (const error of validate.errors ?? []) problems.push({ file, line, message: describe(error) });
    return false;
  };

  // Faits
  const factIds = new Map<string, { file: string; line: number }>();
  const supersedes: { file: string; line: number; id: string; target: string }[] = [];
  for (const file of listFiles(join(root, "data", "facts"), [".jsonl"])) {
    if (!/^\d{4}-(0[1-9]|1[0-2])\.jsonl$/.test(basename(file))) {
      problems.push({ file, message: "nom de fichier attendu : AAAA-MM.jsonl" });
    }
    for (const row of readJsonl(file)) {
      if (row.error) {
        problems.push({ file, line: row.line, message: row.error });
        continue;
      }
      if (!check("fact", row.value, file, row.line)) continue;
      const fact = row.value as { id: string; superseded_by?: string };
      const previous = factIds.get(fact.id);
      if (previous) {
        problems.push({ file, line: row.line, message: `identifiant de fait en double : ${fact.id}` });
        continue;
      }
      factIds.set(fact.id, { file, line: row.line });
      if (fact.superseded_by !== undefined) {
        supersedes.push({ file, line: row.line, id: fact.id, target: fact.superseded_by });
      }
    }
  }
  for (const s of supersedes) {
    if (s.target === s.id) {
      problems.push({ file: s.file, line: s.line, message: `${s.id} se remplace lui-même` });
    } else if (!factIds.has(s.target)) {
      problems.push({ file: s.file, line: s.line, message: `superseded_by pointe vers un fait inconnu : ${s.target}` });
    }
  }

  // Fiches
  const load = (dir: string) =>
    listFiles(join(root, "data", dir), [".yaml", ".yml"]).map((file) => {
      try {
        return { file, value: readYaml(file) };
      } catch (e) {
        problems.push({ file, message: `YAML invalide : ${(e as Error).message}` });
        return { file, value: undefined };
      }
    });
  const companies = load("companies");
  const robots = load("robots");
  const idOf = (file: string) => basename(file).replace(/\.ya?ml$/, "");
  const companyIds = new Set(companies.map((c) => idOf(c.file)));
  const robotIds = new Set(robots.map((r) => idOf(r.file)));

  const checkCard = (name: "robot" | "company", file: string, value: unknown) => {
    if (value === undefined) return;
    if (!check(name, value, file)) return;
    const card = value as { id: string };
    if (card.id !== idOf(file)) {
      problems.push({ file, message: `id « ${card.id} » différent du nom de fichier` });
    }
    for (const ref of new Set(collectFactRefs(value))) {
      if (!factIds.has(ref)) problems.push({ file, message: `référence à un fait inconnu : ${ref}` });
    }
  };

  for (const { file, value } of companies) {
    checkCard("company", file, value);
    const company = (value ?? {}) as { robots?: unknown; listing?: { parent_id?: unknown } };
    if (Array.isArray(company.robots)) {
      for (const id of company.robots) {
        if (typeof id === "string" && !robotIds.has(id)) {
          problems.push({ file, message: `robot référencé sans fiche : ${id}` });
        }
      }
    }
    const parent = company.listing?.parent_id;
    if (typeof parent === "string" && !companyIds.has(parent)) {
      problems.push({ file, message: `parent_id sans fiche entreprise : ${parent}` });
    }
  }
  for (const { file, value } of robots) {
    checkCard("robot", file, value);
    const companyId = (value as { company_id?: unknown } | undefined)?.company_id;
    if (typeof companyId === "string" && !companyIds.has(companyId)) {
      problems.push({ file, message: `company_id sans fiche entreprise : ${companyId}` });
    }
  }

  // Trackers : chaque ligne renvoie à un fait, une entreprise et, s'il est nommé, un robot connus.
  for (const { file, value } of load("trackers")) {
    if (value === undefined || !check("tracker", value, file)) continue;
    const tracker = value as {
      id: string;
      rows: { company_id: string; robot_id?: string; fact: string }[];
      searched?: { company_id: string }[];
    };
    if (tracker.id !== idOf(file)) problems.push({ file, message: `id « ${tracker.id} » différent du nom de fichier` });
    for (const row of tracker.rows) {
      if (!factIds.has(row.fact)) problems.push({ file, message: `référence à un fait inconnu : ${row.fact}` });
      if (!companyIds.has(row.company_id)) problems.push({ file, message: `company_id sans fiche entreprise : ${row.company_id}` });
      if (row.robot_id !== undefined && !robotIds.has(row.robot_id)) {
        problems.push({ file, message: `robot_id sans fiche : ${row.robot_id}` });
      }
    }
    for (const s of tracker.searched ?? []) {
      if (!companyIds.has(s.company_id)) problems.push({ file, message: `company_id sans fiche entreprise : ${s.company_id}` });
    }
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const root = rootFromArgs(process.argv);
  process.exit(report("Validation des schémas", root, validateRepo(root)));
}
