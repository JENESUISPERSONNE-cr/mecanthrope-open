// Contrôle « aucun chiffre sans annotation dans un brouillon ».
//
// Règle : dans le corps d'un brouillon, toute phrase, puce ou ligne de tableau qui contient
// un nombre doit porter au moins une annotation [^f:ID].
//
// Ne sont pas contrôlés : le frontmatter, les titres, les commentaires HTML, les blocs de code,
// la section « Sources », les adresses web, et les nombres collés à une lettre qui les précède
// (noms de modèles : G1, H1-2, S2). Les noms et alias des fiches de la base sont retirés avant
// la détection (ex. « 1X »).
//
// Dans une ligne « Correction du JJ/MM/AAAA : … », la date de la correction (en tête de ligne,
// ou répétée en toutes lettres dans la ligne) est notre propre acte, pas un fait sourcé : elle
// n'est pas comptée. Tout autre nombre de la ligne reste contrôlé.
//
// Limites connues : les nombres écrits en toutes lettres ne sont pas détectés, et une phrase
// à deux nombres passe avec une seule annotation. Le contrôle fin reste celui du vérificateur.
//
// Usage : node scripts/check-numbers.ts [--root <dossier>]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { editorialFiles } from "./check-annotations.ts";
import { isMain, listFiles, readYaml, report, rootFromArgs, splitFrontmatter, type Problem } from "./lib/io.ts";

const ANNOTATION = /\[\^f:[^\]]*\]/g;
// Un chiffre qui ne suit ni une lettre, ni un chiffre, ni « lettre ou chiffre + tiret ».
const NUMBER = /(?<![\p{L}\p{N}_])(?<![\p{L}\p{N}]-)\d/u;
// Termes courants contenant un chiffre qui ne sont pas des données.
const NEUTRAL_TERMS = ["2D", "3D", "4G", "5G"];

export interface Finding {
  line: number;
  text: string;
}

interface Unit {
  line: number;
  text: string;
}

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const CORRECTION = /^\s*Correction du (\d{2})\/(\d{2})\/(\d{4})\s*:/;

/** Retire d'une ligne de correction sa propre date, en tête et en toutes lettres. */
function withoutCorrectionDate(text: string): string {
  const m = CORRECTION.exec(text);
  if (!m) return text;
  const month = MONTHS[Number(m[2]) - 1];
  let out = text.slice(m[0].length);
  if (month) {
    const day = Number(m[1]) === 1 ? "1(?:er)?" : String(Number(m[1]));
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${day} ${month} ${m[3]}(?![\\p{L}\\p{N}])`, "giu"), " ");
  }
  return out;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Découpe le corps en unités contrôlables : paragraphes, puces, lignes de tableau. */
function toUnits(body: string, firstLine: number): Unit[] {
  // Les commentaires HTML sont neutralisés en conservant les sauts de ligne.
  const cleaned = body.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
  const units: Unit[] = [];
  let current: Unit | null = null;
  let inCode = false;
  let skipLevel = 0; // niveau du titre « Sources » en cours, 0 si aucun
  const flush = () => {
    if (current && current.text.trim() !== "") units.push(current);
    current = null;
  };

  cleaned.split("\n").forEach((raw, index) => {
    const line = firstLine + index;
    if (/^\s*(```|~~~)/.test(raw)) {
      inCode = !inCode;
      flush();
      return;
    }
    if (inCode) return;
    const heading = /^\s{0,3}(#{1,6})\s+(.*)$/.exec(raw);
    if (heading) {
      flush();
      const level = (heading[1] ?? "").length;
      if (skipLevel && level <= skipLevel) skipLevel = 0;
      if (/^sources?\s*$/i.test((heading[2] ?? "").trim())) skipLevel = level;
      return;
    }
    if (skipLevel) return;
    let text = raw.replace(/^\s*(>\s*)+/, "");
    if (text.trim() === "") return flush();
    if (/^\s*\[\^[^\]]+\]:/.test(text)) return flush(); // définition de note
    if (/^\s*\|/.test(text)) {
      flush();
      if (!/^\s*\|[\s:|-]+\|?\s*$/.test(text)) units.push({ line, text });
      return;
    }
    const item = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(text);
    if (item) {
      flush();
      current = { line, text: item[1] ?? "" };
      return;
    }
    if (current) current.text += "\n" + text;
    else current = { line, text };
  });
  flush();
  return units;
}

/** Découpe une unité en phrases, en gardant le numéro de ligne de chacune. */
function toSentences(unit: Unit): Unit[] {
  // Une annotation placée après la ponctuation appartient à la phrase qui précède.
  const text = unit.text.replace(/([.!?…][»")]*)((?:\s?\[\^f:[^\]]*\])+)/g, "$2$1");
  const out: Unit[] = [];
  let offset = 0;
  for (const part of text.split(/(?<=[.!?…][»")]*)\s+(?=[\p{Lu}«"(\[\d])/u)) {
    const start = text.indexOf(part, offset);
    const line = unit.line + (text.slice(0, start).match(/\n/g)?.length ?? 0);
    out.push({ line, text: part });
    offset = start + part.length;
  }
  return out;
}

/** Renvoie les phrases d'un texte Markdown qui contiennent un nombre sans annotation de fait. */
export function findUnannotatedNumbers(markdown: string, knownNames: string[] = []): Finding[] {
  const { body, bodyStartLine } = splitFrontmatter(markdown);
  const names = [...knownNames, ...NEUTRAL_TERMS]
    .filter((n) => /\d/.test(n))
    .sort((a, b) => b.length - a.length)
    .map((n) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(n)}(?![\\p{L}\\p{N}])`, "giu"));

  const findings: Finding[] = [];
  for (const rawUnit of toUnits(body, bodyStartLine)) {
    const unit = { line: rawUnit.line, text: withoutCorrectionDate(rawUnit.text) };
    for (const sentence of toSentences(unit)) {
      if (sentence.text.search(ANNOTATION) !== -1) continue;
      let bare = sentence.text
        .replace(/`[^`]*`/g, " ")
        .replace(/\]\([^)]*\)/g, "]")
        .replace(/<?https?:\/\/[^\s>)]+>?/g, " ");
      for (const name of names) bare = bare.replace(name, " ");
      if (NUMBER.test(bare)) {
        findings.push({ line: sentence.line, text: sentence.text.replace(/\s+/g, " ").trim() });
      }
    }
  }
  return findings;
}

/** Noms et alias des fiches robots et entreprises de la base. */
export function knownNames(root: string): string[] {
  const names: string[] = [];
  for (const dir of ["robots", "companies"]) {
    for (const file of listFiles(join(root, "data", dir), [".yaml", ".yml"])) {
      try {
        const card = readYaml(file) as { name?: unknown; aliases?: unknown } | null;
        if (typeof card?.name === "string") names.push(card.name);
        if (Array.isArray(card?.aliases)) names.push(...card.aliases.filter((a): a is string => typeof a === "string"));
      } catch {
        // Une fiche illisible est signalée par le validateur de schéma.
      }
    }
  }
  return names;
}

export function checkNumbers(root: string): Problem[] {
  const names = knownNames(root);
  return editorialFiles(root, ["drafts"]).flatMap((file) =>
    findUnannotatedNumbers(readFileSync(file, "utf8"), names).map((f) => ({
      file,
      line: f.line,
      message: `nombre sans annotation de fait : « ${f.text.slice(0, 120)} »`,
    })),
  );
}

if (isMain(import.meta.url)) {
  const root = rootFromArgs(process.argv);
  process.exit(report("Chiffres sans annotation", root, checkNumbers(root)));
}
