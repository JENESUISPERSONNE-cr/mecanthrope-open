// Fonctions communes aux scripts : chemins, lecture YAML / JSONL / Markdown, compte rendu.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse as parseYaml } from "yaml";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface Problem {
  file: string;
  line?: number;
  message: string;
}

export interface Fact {
  id: string;
  subject_type: string;
  subject_id: string;
  attribute: string;
  value: string | number | boolean;
  superseded_by?: string;
  [key: string]: unknown;
}

/** Racine de travail : `--root <dossier>` ou la racine du dépôt. */
export function rootFromArgs(argv: string[]): string {
  const i = argv.indexOf("--root");
  if (i === -1) return REPO_ROOT;
  const value = argv[i + 1];
  if (!value) throw new Error("--root attend un dossier");
  return resolve(value);
}

/** Vrai si le module est le point d'entrée du processus (lancé en ligne de commande). */
export function isMain(metaUrl: string): boolean {
  const entry = process.argv[1];
  return entry !== undefined && pathToFileURL(resolve(entry)).href === metaUrl;
}

/** Liste triée des fichiers d'un dossier portant l'une des extensions. Dossier absent = liste vide. */
export function listFiles(dir: string, exts: string[], recursive = false): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recursive) out.push(...listFiles(full, exts, true));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out.sort();
}

export function readYaml(path: string): unknown {
  return parseYaml(readFileSync(path, "utf8"));
}

export interface JsonlLine {
  line: number;
  value?: unknown;
  error?: string;
}

/** Lit un fichier JSONL. Les lignes vides sont ignorées, les lignes invalides sont rapportées. */
export function readJsonl(path: string): JsonlLine[] {
  const out: JsonlLine[] = [];
  const lines = readFileSync(path, "utf8").split("\n");
  lines.forEach((raw, index) => {
    if (raw.trim() === "") return;
    try {
      out.push({ line: index + 1, value: JSON.parse(raw) });
    } catch (e) {
      out.push({ line: index + 1, error: `JSON invalide : ${(e as Error).message}` });
    }
  });
  return out;
}

/** Charge tous les faits lisibles de data/facts/, indexés par identifiant (sans validation de schéma). */
export function loadFacts(root: string): Map<string, Fact> {
  const facts = new Map<string, Fact>();
  for (const file of listFiles(join(root, "data", "facts"), [".jsonl"])) {
    for (const row of readJsonl(file)) {
      const value = row.value as Fact | undefined;
      if (value && typeof value === "object" && typeof value.id === "string") {
        facts.set(value.id, value);
      }
    }
  }
  return facts;
}

/** Renvoie toutes les références de faits d'une fiche : valeurs des clés `fact` et `lifecycle_fact`. */
export function collectFactRefs(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) collectFactRefs(item, out);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if ((key === "fact" || key === "lifecycle_fact") && typeof value === "string") out.push(value);
      else collectFactRefs(value, out);
    }
  }
  return out;
}

export interface MarkdownFile {
  data: Record<string, unknown>;
  body: string;
  /** Numéro (1-indexé) de la première ligne du corps dans le fichier. */
  bodyStartLine: number;
  frontmatterError?: string;
}

/** Sépare le frontmatter YAML du corps d'un fichier Markdown. */
export function splitFrontmatter(text: string): MarkdownFile {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!match) return { data: {}, body: text, bodyStartLine: 1 };
  const bodyStartLine = match[0].split("\n").length;
  const body = text.slice(match[0].length);
  try {
    const parsed = parseYaml(match[1] ?? "");
    const data = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    return { data, body, bodyStartLine };
  } catch (e) {
    return { data: {}, body, bodyStartLine, frontmatterError: (e as Error).message };
  }
}

/** Affiche les écarts et renvoie le code de sortie (0 = aucun écart). */
export function report(name: string, root: string, problems: Problem[]): number {
  if (problems.length === 0) {
    console.log(`${name} : OK`);
    return 0;
  }
  for (const p of problems) {
    const where = relative(root, p.file) + (p.line ? `:${p.line}` : "");
    console.error(`${where} — ${p.message}`);
  }
  console.error(`${name} : ${problems.length} écart(s)`);
  return 1;
}
