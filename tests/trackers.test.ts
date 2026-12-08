import { describe, expect, it } from "vitest";
import { toCsv, trackerChart, trackerExport, trackerView } from "../site/src/lib/trackers.ts";

describe("export CSV des trackers", () => {
  it("met entre guillemets les cellules à virgule ou guillemet et double les guillemets", () => {
    const csv = toCsv([{ company: 'AGIBOT, « A2 »', note: 'dit "over a thousand"' }]);
    const line = csv.split("\r\n")[1];
    expect(line).toContain('"AGIBOT, « A2 »"');
    expect(line).toContain('"dit ""over a thousand"""');
  });

  it("neutralise une cellule de texte qui commencerait une formule de tableur", () => {
    const csv = toCsv([{ note: "=SOMME(A1:A2)", scope: "+33", company: "@x", value: -5 }]);
    const line = csv.split("\r\n")[1];
    expect(line).toContain("'=SOMME(A1:A2)");
    expect(line).toContain("'+33");
    expect(line).toContain("'@x");
    expect(line).toContain(",-5,"); // un nombre négatif reste un nombre
  });
});

describe("trackers construits depuis la base", () => {
  for (const id of ["livraisons", "financement"] as const) {
    it(`${id} : chaque ligne exportée porte une source et une date de consultation`, () => {
      const rows = trackerExport(id);
      expect(rows.length).toBe(trackerView(id).rows.length);
      for (const r of rows) {
        expect(String(r.source_url)).toMatch(/^https?:\/\//);
        expect(String(r.retrieved_at)).toMatch(/^\d{4}-\d{2}-\d{2}/);
      }
    });
  }

  it("le graphique des livraisons ne trace qu'une barre par constructeur et par valeur", () => {
    const chart = trackerChart("livraisons");
    if (!chart) return;
    const keys = chart.data.map((d) => `${d.label}|${d.value}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
