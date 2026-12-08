import { describe, expect, it } from "vitest";
import { niceScale, renderChart, type ChartSpec } from "../scripts/charts.ts";

// Données fictives.
const bar: ChartSpec = {
  type: "bar",
  title: "Livraisons par constructeur",
  subtitle: "Unités, premier semestre",
  unit: "unités",
  source: "Source de test",
  data: [
    { label: "Constructeur A", value: 5500 },
    { label: "Constructeur B", value: 1200 },
    { label: "Constructeur C", value: 0 },
  ],
};
const line: ChartSpec = {
  type: "line",
  title: "Prix public",
  unit: "€",
  source: "Source de test",
  data: [
    { label: "2024", value: 90000 },
    { label: "2025", value: 40000 },
    { label: "2026", value: 16000 },
  ],
};
const plain = (svg: string) => svg.replace(/[  ]/g, " ");

describe("graphiques SVG", () => {
  it("produit un SVG de 1 200 px avec titre, description et source", () => {
    const svg = plain(renderChart(bar));
    expect(svg.startsWith("<svg xmlns=")).toBe(true);
    expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('<title id="t">Livraisons par constructeur</title>');
    expect(svg).toContain("Constructeur A : 5 500 unités ; Constructeur B : 1 200 unités");
    expect(svg).toContain("Source : Source de test");
    expect(svg).toContain("prefers-color-scheme: dark");
  });

  it("trace une barre par valeur non nulle, proportionnelle à la valeur", () => {
    const svg = renderChart(bar);
    const widths = [...svg.matchAll(/<rect class="mc-mark" [^>]* width="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(widths).toHaveLength(2);
    expect((widths[1] as number) / (widths[0] as number)).toBeCloseTo(1200 / 5500, 2);
  });

  it("trace une courbe avec un point par valeur et la valeur du dernier point", () => {
    const svg = plain(renderChart(line));
    expect(svg.match(/<circle /g)).toHaveLength(3);
    expect(svg.match(/class="mc-line"/g)).toHaveLength(1);
    expect(svg).toContain(">16 000 €</text>");
    expect(svg).not.toContain(">90 000 €</text>");
  });

  it("échappe le texte fourni", () => {
    const svg = renderChart({ ...bar, title: "R&D <test>", data: [{ label: 'A "B"', value: 1 }] });
    expect(svg).toContain("R&amp;D &lt;test&gt;");
    expect(svg).not.toContain("<test>");
  });

  it("fige le mode clair sur demande", () => {
    expect(renderChart({ ...bar, theme: "light" })).not.toContain("prefers-color-scheme");
  });

  it("met en avant une seule barre, en couleur d'accent", () => {
    const svg = renderChart({ ...bar, highlight: "Constructeur B" });
    expect(svg.match(/<rect class="mc-accent"/g)).toHaveLength(1);
    expect(svg.match(/<rect class="mc-mark"/g)).toHaveLength(1);
  });

  it("en mode en ligne, laisse les couleurs, le titre visible et la source à la page", () => {
    const svg = plain(renderChart({ ...bar, inline: true }));
    expect(svg).not.toContain("<style>");
    expect(svg).not.toContain("mc-surface");
    expect(svg).toContain('width="640"');
    expect(svg).toContain("<title>Livraisons par constructeur</title>");
    expect(svg).toContain("Source : Source de test");
    expect(svg).not.toContain("rx=");
  });

  it("est déterministe", () => {
    expect(renderChart(line)).toBe(renderChart(line));
  });

  it("refuse un graphique sans source, sans données ou avec des valeurs invalides", () => {
    expect(() => renderChart({ ...bar, source: " " })).toThrow(/source obligatoire/);
    expect(() => renderChart({ ...bar, data: [] })).toThrow(/data vide/);
    expect(() => renderChart({ ...line, data: [{ label: "2026", value: 1 }] })).toThrow(/deux points/);
    expect(() => renderChart({ ...bar, data: [{ label: "A", value: Number.NaN }] })).toThrow(/valeur invalide/);
    expect(() => renderChart({ ...bar, data: [{ label: "A", value: -1 }] })).toThrow(/négative/);
  });

  it("choisit une échelle ronde qui couvre le maximum", () => {
    expect(niceScale(90000)).toEqual({ max: 100000, step: 25000 });
    expect(niceScale(22000)).toEqual({ max: 30000, step: 10000 });
    expect(niceScale(8)).toEqual({ max: 8, step: 2 });
    expect(niceScale(0)).toEqual({ max: 1, step: 1 });
  });
});
