// Copie locale des sources d'un contenu, pour le vérificateur : son outil web n'ouvre ni les PDF,
// ni web.archive.org. Ce script télécharge chaque source telle quelle et en extrait le texte.
// Il ne contourne rien : robots.txt est respecté, un refus (403, 429) est noté et la source reste « inaccessible ».
// Usage : npm run sources -- drafts/fiche-x.md | data/trackers/livraisons.yaml
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { extractText, getDocumentProxy } from "unpdf";
import { loadFacts } from "./lib/io.ts";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, ".cache", "sources");
const UA = "MecanthropeBot/1.0 (verification de sources ; respecte robots.txt)";
// La SEC demande un en-tête qui nomme le demandeur et une adresse de contact (DECISIONS.md, « Identification auprès de SEC EDGAR »).
const SEC_UA = "Mecanthrope capstrat.contact@gmail.com";
/** En-tête d'identification à envoyer à un hôte. */
export const userAgentFor = (host: string): string => (host === "sec.gov" || host.endsWith(".sec.gov") ? SEC_UA : UA);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Règles Disallow / Allow qui s'appliquent à un agent donné (groupe nommé, sinon groupe *). */
export function robotsAllows(robotsTxt: string, path: string, agent = "mecanthropebot"): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let current: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "disallow" || key === "allow") && current) {
      if (value) current.rules.push({ allow: key === "allow", path: value });
      lastWasAgent = false;
    } else lastWasAgent = false;
  }
  // Un groupe qui vise un robot d'Anthropic nous vise aussi : même chaîne, même règle.
  const named = groups.filter((g) => g.agents.some((a) => a === agent || /claude|anthropic/.test(a)));
  const applicable = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  let best: { allow: boolean; length: number } | null = null;
  for (const rule of applicable.flatMap((g) => g.rules)) {
    const pattern = new RegExp("^" + rule.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (pattern.test(path) && (!best || rule.path.length > best.length || (rule.path.length === best.length && rule.allow))) {
      best = { allow: rule.allow, length: rule.path.length };
    }
  }
  return best ? best.allow : true;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ").trim();
}

/**
 * Réponse à la demande de robots.txt : le site refuse-t-il les robots ?
 * Seuls 404 et 410 veulent dire « pas de règle ». Un défi anti-bot (202, en-tête de pare-feu), un 401, un 403, un 429
 * ou toute autre erreur : on n'entre pas.
 */
export function robotsRefused(status: number, headers: { has(name: string): boolean }): boolean {
  if (status === 404 || status === 410) return false;
  if (status === 202 || headers.has("x-amzn-waf-action")) return true;
  return status < 200 || status >= 300;
}

const robotsCache = new Map<string, string | null>();
async function allowed(url: URL): Promise<{ ok: boolean; reason?: string }> {
  if (!robotsCache.has(url.origin)) {
    try {
      const res = await fetch(`${url.origin}/robots.txt`, { headers: { "user-agent": userAgentFor(url.hostname) }, redirect: "follow" });
      robotsCache.set(url.origin, robotsRefused(res.status, res.headers) ? null : res.ok ? await res.text() : "");
    } catch { robotsCache.set(url.origin, null); }
  }
  const robots = robotsCache.get(url.origin);
  if (robots === null) return { ok: false, reason: "robots.txt refusé ou injoignable" };
  return robotsAllows(robots ?? "", url.pathname + url.search) ? { ok: true } : { ok: false, reason: "interdit par robots.txt" };
}

async function fetchOne(target: string): Promise<{ status: string; text?: string }> {
  const url = new URL(target);
  const gate = await allowed(url);
  if (!gate.ok) return { status: gate.reason as string };
  const res = await fetch(url, { headers: { "user-agent": userAgentFor(url.hostname) }, redirect: "follow" });
  if (!res.ok) return { status: `HTTP ${res.status}` };
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("pdf") || url.pathname.toLowerCase().endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(await res.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: false });
    return { status: "ok", text: (text as string[]).map((t, i) => `[page ${i + 1}]\n${t}`).join("\n\n") };
  }
  return { status: "ok", text: htmlToText(await res.text()) };
}

if (import.meta.main) {
  const input = process.argv[2];
  if (!input) { console.error("Usage : npm run sources -- <brouillon.md | tracker.yaml>"); process.exit(2); }
  const facts = loadFacts(ROOT);
  const ids = [...new Set(readFileSync(join(ROOT, input), "utf8").match(/f-[0-9]{8}-[a-z0-9]{6}/g) ?? [])];
  const humanOnly = [...readFileSync(join(ROOT, "data", "sources.yaml"), "utf8").matchAll(/url: "https?:\/\/([^"/]+)"[^\n]*collecte: humain/g)].map((m) => m[1].replace(/^www\./, ""));
  mkdirSync(CACHE, { recursive: true });
  const index: Record<string, { status: string; file?: string; facts: string[] }> = {};
  const lastHit = new Map<string, number>();
  for (const id of ids) {
    const fact = facts.get(id) as Record<string, unknown> | undefined;
    if (!fact) continue;
    for (const target of [fact.source_url, fact.archive_url].filter(Boolean) as string[]) {
      if (index[target]) { index[target].facts.push(id); continue; }
      const host = new URL(target).host.replace(/^www\./, "");
      if (humanOnly.some((h) => host === h || host.endsWith(`.${h}`))) { index[target] = { status: "collecte humaine seulement", facts: [id] }; continue; }
      const wait = 2500 - (Date.now() - (lastHit.get(host) ?? 0));
      if (wait > 0) await sleep(wait);
      let result: { status: string; text?: string };
      try { result = await fetchOne(target); } catch (e) { result = { status: `erreur : ${(e as Error).message}` }; }
      lastHit.set(host, Date.now());
      if (result.text !== undefined) {
        const file = `${createHash("sha256").update(target).digest("hex").slice(0, 16)}.txt`;
        writeFileSync(join(CACHE, file), `SOURCE : ${target}\nTÉLÉCHARGÉE : ${new Date().toISOString()}\n\n${result.text}\n`);
        index[target] = { status: "ok", file: `.cache/sources/${file}`, facts: [id] };
      } else index[target] = { status: result.status, facts: [id] };
    }
  }
  const out = join(CACHE, `${input.replace(/[^a-z0-9]+/gi, "-")}.index.json`);
  writeFileSync(out, JSON.stringify(index, null, 2));
  const ok = Object.values(index).filter((v) => v.status === "ok").length;
  console.log(`${ok} source(s) copiée(s) sur ${Object.keys(index).length} ; index : ${out.replace(ROOT + "/", "")}`);
  for (const [u, v] of Object.entries(index)) if (v.status !== "ok") console.log(`  ${v.status} — ${u}`);
}
