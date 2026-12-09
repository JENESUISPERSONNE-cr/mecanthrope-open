export const NC = "non communiqué";
/** Source non lue en entier : on ne peut pas dire que l'information en est absente (règle 8 bis). */
export const NV = "non vérifié";
const TZ = "Europe/Paris";

export function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" || value === "") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
export function fmtDate(value: unknown): string {
  const d = toDate(value);
  return d ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: TZ }).format(d) : NC;
}
export function fmtDateShort(value: unknown): string {
  const d = toDate(value);
  return d ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: TZ }).format(d) : NC;
}
/** Année et mois (fuseau Europe/Paris) pour les adresses /actu/AAAA/MM/. */
export function yearMonth(value: Date): { year: string; month: string } {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: TZ }).formatToParts(value);
  return {
    year: parts.find((p) => p.type === "year")?.value ?? "",
    month: parts.find((p) => p.type === "month")?.value ?? "",
  };
}
export function fmtNum(value: unknown): string {
  return typeof value === "number" ? new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value) : String(value);
}
export function fmtValue(value: unknown, unit?: string): string {
  if (value === undefined || value === null || value === "") return NC;
  if (typeof value === "boolean") return value ? "oui" : "non";
  return unit ? `${fmtNum(value)} ${unit}` : fmtNum(value);
}
export function country(code: unknown): string {
  if (typeof code !== "string") return NC;
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
/** Sérialisation JSON-LD sûre dans une balise script. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
export const xmlEscape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Description pour les moteurs : le texte entier s'il tient, sinon ses premières phrases complètes,
 * sinon coupé au dernier mot. On ne réécrit rien : on s'arrête plus tôt.
 */
export function clipSentence(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max + 1);
  // Fin de phrase : un point suivi d'une espace et d'une majuscule (pas une décimale ni une abréviation collée).
  const ends = [...head.matchAll(/[.!?»](?= [A-ZÀ-ÖØ-Þ0-9«])/g)].map((m) => (m.index ?? 0) + 1);
  const cut = ends.filter((i) => i >= 70).pop();
  if (cut) return clean.slice(0, cut);
  return `${clean.slice(0, clean.lastIndexOf(" ", max - 1)).replace(/[ ,;:(«]+$/, "")}…`;
}
