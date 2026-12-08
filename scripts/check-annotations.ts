// Contrôle « toute annotation de fait pointe vers un fait existant ».
// Porte sur drafts/ et content/ : annotations [^f:ID] du corps et liste `facts` du frontmatter.
// Usage : node scripts/check-annotations.ts [--root <dossier>]
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  isMain,
  listFiles,
  loadFacts,
  report,
  rootFromArgs,
  splitFrontmatter,
  type Fact,
  type Problem,
} from "./lib/io.ts";

export const ANNOTATION = /\[\^f:([^\]\s]*)\]/g;
const FACT_ID = /^f-[0-9]{8}-[a-z0-9]{6}$/;

/** Fichiers éditoriaux contrôlés. Les fichiers `_*.md` (listes de travail) et corrections.md sont exclus. */
export function editorialFiles(root: string, dirs: string[]): string[] {
  return dirs
    .flatMap((dir) => listFiles(join(root, dir), [".md"], true))
    .filter((file) => !basename(file).startsWith("_") && basename(file) !== "corrections.md");
}

export function checkFile(file: string, text: string, facts: Map<string, Fact>, isDraft: boolean): Problem[] {
  const problems: Problem[] = [];
  const { data, body, bodyStartLine, frontmatterError } = splitFrontmatter(text);
  if (frontmatterError) problems.push({ file, message: `frontmatter illisible : ${frontmatterError}` });

  const judge = (id: string, line: number | undefined, origin: string) => {
    if (!FACT_ID.test(id)) {
      problems.push({ file, line, message: `${origin} : identifiant de fait mal formé « ${id} »` });
      return;
    }
    const fact = facts.get(id);
    if (!fact) {
      problems.push({ file, line, message: `${origin} : fait introuvable ${id}` });
    } else if (fact.superseded_by) {
      problems.push({ file, line, message: `${origin} : ${id} est remplacé par ${fact.superseded_by}` });
    }
  };

  const inBody = new Set<string>();
  body.split("\n").forEach((text, index) => {
    for (const match of text.matchAll(ANNOTATION)) {
      const id = match[1] ?? "";
      inBody.add(id);
      judge(id, bodyStartLine + index, "annotation");
    }
  });

  const declared = Array.isArray(data.facts) ? data.facts.filter((f): f is string => typeof f === "string") : [];
  for (const id of declared) judge(id, undefined, "frontmatter facts");

  // Dans un brouillon, la liste `facts` du frontmatter et les annotations du corps doivent coïncider.
  if (isDraft) {
    for (const id of inBody) {
      if (!declared.includes(id)) problems.push({ file, message: `${id} annoté dans le texte mais absent de facts` });
    }
    for (const id of declared) {
      if (!inBody.has(id)) problems.push({ file, message: `${id} listé dans facts mais jamais annoté dans le texte` });
    }
  }
  return problems;
}

export function checkAnnotations(root: string): Problem[] {
  const facts = loadFacts(root);
  const run = (dir: string, isDraft: boolean) =>
    editorialFiles(root, [dir]).flatMap((file) => checkFile(file, readFileSync(file, "utf8"), facts, isDraft));
  return [...run("drafts", true), ...run("content", false)];
}

if (isMain(import.meta.url)) {
  const root = rootFromArgs(process.argv);
  process.exit(report("Annotations de faits", root, checkAnnotations(root)));
}
