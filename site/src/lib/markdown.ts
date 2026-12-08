// Rendu de documents Markdown du dépôt qui ne sont pas des collections (charte, corrections).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { marked } from "marked";
import { REPO_ROOT } from "./data.ts";

export function readRepoFile(...path: string[]): string {
  const file = join(REPO_ROOT, ...path);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}
export const toHtml = (markdown: string): string => marked.parse(markdown, { async: false, gfm: true });
