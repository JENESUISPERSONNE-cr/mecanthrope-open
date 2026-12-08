// Génération de graphiques SVG depuis nos données.
//
// Deux formes, une seule série :
//   - "bar"  : barres horizontales, libellé au-dessus et valeur au bout de chaque barre ;
//   - "line" : courbe, pour une évolution dans le temps (valeur au dernier point).
// Le SVG est autonome (1 200 px de large par défaut), lisible en mode clair et sombre,
// et porte un titre, une description textuelle des données et la mention de source.
// La sortie est déterministe : mêmes données, même fichier.
//
// Usage : node scripts/charts.ts <spec.json> <sortie.svg>
import { readFileSync, writeFileSync } from "node:fs";
import { isMain } from "./lib/io.ts";

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ChartSpec {
  type: "bar" | "line";
  title: string;
  subtitle?: string;
  /** Unité affichée après les valeurs, ex. "unités", "€". */
  unit?: string;
  /** Mention de source, obligatoire. Ex. "Prospectus Unitree, mars 2026". */
  source: string;
  data: ChartPoint[];
  width?: number;
  /** "auto" (défaut) suit le mode clair ou sombre du lecteur ; "light" fige le mode clair (images de partage). */
  theme?: "auto" | "light";
  /** Libellé de la seule barre mise en avant (couleur d'accent). Jamais plus d'une. */
  highlight?: string;
  /**
   * Mode en ligne, pour l'insertion dans une page du site : ni fond, ni styles, ni titre, ni source
   * dans le SVG. La page fournit les couleurs (classes mc-*), le titre et la légende de source.
   */
  inline?: boolean;
}

// Couleurs et polices : docs/09-direction-visuelle.md (encre, secondaire, filet léger, accent unique).
const FONT = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
const PAD = 48;
const STYLE_LIGHT = `
  .mc-surface { fill: #ffffff; }
  .mc-ink { fill: #111111; }
  .mc-muted { fill: #4a4a4a; }
  .mc-grid { stroke: #d4d4d4; stroke-width: 1; }
  .mc-axis { stroke: #111111; stroke-width: 1; }
  .mc-mark { fill: #111111; }
  .mc-accent { fill: #c2410c; }
  .mc-line { stroke: #111111; stroke-width: 2; fill: none; }
  .mc-dot { fill: #111111; stroke: #ffffff; stroke-width: 2; }`;
const STYLE_DARK = `
  @media (prefers-color-scheme: dark) {
    .mc-surface { fill: #111111; }
    .mc-ink { fill: #f2f2f2; }
    .mc-muted { fill: #b0b0b0; }
    .mc-grid { stroke: #3a3a3a; }
    .mc-axis { stroke: #f2f2f2; }
    .mc-mark { fill: #f2f2f2; }
    .mc-accent { fill: #f97316; }
    .mc-line { stroke: #f2f2f2; }
    .mc-dot { fill: #f2f2f2; stroke: #111111; }
  }`;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n);
const px = (n: number) => String(Math.round(n * 100) / 100);
/** Largeur d'un texte en police à chasse fixe (IBM Plex Mono : 0,6 em par caractère). */
const textWidth = (s: string, size: number) => s.length * size * 0.6;
const truncate = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s);

/** Borne haute et pas « ronds » pour un axe partant de zéro. */
export function niceScale(max: number): { max: number; step: number } {
  if (max <= 0) return { max: 1, step: 1 };
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const frac = raw / pow;
  const step = (frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10) * pow;
  return { max: Math.ceil(max / step - 1e-9) * step, step };
}

function validate(spec: ChartSpec): void {
  if (spec.type !== "bar" && spec.type !== "line") throw new Error('type attendu : "bar" ou "line"');
  if (!spec.title?.trim()) throw new Error("title obligatoire");
  if (!spec.source?.trim()) throw new Error("source obligatoire : pas de graphique sans source");
  if (!Array.isArray(spec.data) || spec.data.length === 0) throw new Error("data vide");
  if (spec.type === "line" && spec.data.length < 2) throw new Error("une courbe demande au moins deux points");
  for (const p of spec.data) {
    if (typeof p.label !== "string" || !p.label.trim()) throw new Error("chaque point doit avoir un label");
    if (typeof p.value !== "number" || !Number.isFinite(p.value)) throw new Error(`valeur invalide pour « ${p.label} »`);
    if (p.value < 0) throw new Error(`valeur négative non prise en charge (« ${p.label} »)`);
  }
}

export function renderChart(spec: ChartSpec): string {
  validate(spec);
  const inline = spec.inline === true;
  const width = spec.width ?? (inline ? 640 : 1200);
  // Tailles de la direction visuelle à 640 px de large ; l'export autonome de 1 200 px est agrandi d'autant.
  const k = inline ? 1 : 1.6;
  const pad = inline ? 0 : PAD;
  const unit = spec.unit ? ` ${spec.unit}` : "";
  const withUnit = (n: number) => num(n) + unit;
  const top = inline ? 0 : spec.subtitle ? 150 : 112;
  const parts: string[] = [];
  let plotBottom: number;

  if (spec.type === "bar") {
    // Barres horizontales : libellé au-dessus de chaque barre, valeur au bout, angles droits.
    const size = 13 * k;
    const barH = 18 * k;
    const rowH = size + 8 * k + barH + 18 * k;
    const valueW = Math.max(...spec.data.map((p) => textWidth(withUnit(p.value), size))) + 10 * k;
    const x0 = pad;
    const maxBar = width - pad - x0 - valueW;
    const maxValue = Math.max(...spec.data.map((p) => p.value)) || 1;
    spec.data.forEach((p, i) => {
      const y = top + i * rowH;
      const barY = y + size + 8 * k;
      const w = (p.value / maxValue) * maxBar;
      const mark = spec.highlight !== undefined && p.label === spec.highlight ? "mc-accent" : "mc-mark";
      parts.push(`<text class="mc-ink" x="${px(x0)}" y="${px(y + size)}" font-size="${px(size)}">${esc(truncate(p.label, 48))}</text>`);
      if (w > 0) {
        parts.push(`<rect class="${mark}" x="${px(x0)}" y="${px(barY)}" width="${px(w)}" height="${px(barH)}"><title>${esc(p.label)} : ${esc(withUnit(p.value))}</title></rect>`);
      }
      parts.push(`<text class="mc-ink" x="${px(x0 + w + 8 * k)}" y="${px(barY + barH / 2 + size * 0.36)}" font-size="${px(size)}" font-weight="600">${esc(withUnit(p.value))}</text>`);
    });
    plotBottom = top + spec.data.length * rowH - 18 * k;
  } else {
    const scale = niceScale(Math.max(...spec.data.map((p) => p.value)));
    const last = spec.data.at(-1) as ChartPoint;
    const small = 12 * k;
    const size = 13 * k;
    const left = pad + textWidth(num(scale.max), small) + 12 * k;
    const right = width - pad - (textWidth(withUnit(last.value), size) + 16 * k);
    const plotH = 260 * k;
    const plotTop = top + 8 * k;
    plotBottom = plotTop + plotH;
    const n = spec.data.length;
    const xAt = (i: number) => left + (i * (right - left)) / (n - 1);
    const yAt = (v: number) => plotBottom - (v / scale.max) * plotH;
    for (let v = 0; v <= scale.max + scale.step / 2; v += scale.step) {
      const y = px(yAt(v));
      parts.push(`<line class="${v === 0 ? "mc-axis" : "mc-grid"}" x1="${px(left)}" y1="${y}" x2="${px(right)}" y2="${y}"/>`);
      parts.push(`<text class="mc-muted" x="${px(left - 8 * k)}" y="${px(yAt(v) + small * 0.36)}" font-size="${px(small)}" text-anchor="end">${esc(num(v))}</text>`);
    }
    const every = Math.ceil(n / (inline ? 6 : 10));
    spec.data.forEach((p, i) => {
      if ((n - 1 - i) % every !== 0) return;
      parts.push(`<text class="mc-muted" x="${px(xAt(i))}" y="${px(plotBottom + 20 * k)}" font-size="${px(small)}" text-anchor="middle">${esc(truncate(p.label, 12))}</text>`);
    });
    const path = spec.data.map((p, i) => `${i === 0 ? "M" : "L"}${px(xAt(i))},${px(yAt(p.value))}`).join(" ");
    parts.push(`<path class="mc-line" d="${path}"/>`);
    spec.data.forEach((p, i) => {
      parts.push(`<circle class="mc-dot" cx="${px(xAt(i))}" cy="${px(yAt(p.value))}" r="${px(3.5 * k)}"><title>${esc(p.label)} : ${esc(withUnit(p.value))}</title></circle>`);
    });
    parts.push(`<text class="mc-ink" x="${px(xAt(n - 1) + 10 * k)}" y="${px(yAt(last.value) + size * 0.36)}" font-size="${px(size)}" font-weight="600">${esc(withUnit(last.value))}</text>`);
    plotBottom += 26 * k;
  }

  const description = spec.data.map((p) => `${p.label} : ${withUnit(p.value)}`).join(" ; ");
  if (inline) {
    const height = Math.ceil(plotBottom);
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">`,
      `<title>${esc(spec.title)}</title>`,
      `<desc>${esc(description)}. Source : ${esc(spec.source)}.</desc>`,
      ...parts,
      `</svg>`,
    ].join("\n") + "\n";
  }
  const footerY = plotBottom + 48;
  const height = Math.ceil(footerY + 36);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="t d" font-family='${FONT}'>`,
    `<title id="t">${esc(spec.title)}</title>`,
    `<desc id="d">${esc(description)}. Source : ${esc(spec.source)}.</desc>`,
    `<style>${STYLE_LIGHT}${spec.theme === "light" ? "" : STYLE_DARK}\n</style>`,
    `<rect class="mc-surface" width="${width}" height="${height}"/>`,
    `<text class="mc-ink" x="${PAD}" y="72" font-size="30" font-weight="600">${esc(truncate(spec.title, 60))}</text>`,
    spec.subtitle ? `<text class="mc-muted" x="${PAD}" y="108" font-size="18">${esc(truncate(spec.subtitle, 100))}</text>` : "",
    ...parts,
    `<text class="mc-muted" x="${PAD}" y="${px(footerY)}" font-size="16">Source : ${esc(truncate(spec.source, 110))}</text>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n") + "\n";
}

if (isMain(import.meta.url)) {
  const [specPath, outPath] = process.argv.slice(2);
  if (!specPath || !outPath) {
    console.error("Usage : charts.ts <spec.json> <sortie.svg>");
    process.exit(2);
  }
  try {
    writeFileSync(outPath, renderChart(JSON.parse(readFileSync(specPath, "utf8")) as ChartSpec));
    console.log(`Graphique écrit : ${outPath}`);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
