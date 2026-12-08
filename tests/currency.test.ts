import { describe, expect, it } from "vitest";
import { convertToEur, formatConversion, loadRateSheets, parseEcbXml, type RateSheet } from "../scripts/currency.ts";
import { makeRoot } from "./helpers.ts";

// Taux fictifs, choisis pour des calculs ronds. Ils ne servent qu'aux tests.
const sheet = (date: string, rates: Record<string, number>): RateSheet => ({
  date,
  base: "EUR",
  source_name: "Source de test",
  source_url: "https://example.com/taux.xml",
  retrieved_at: `${date}T16:00:00Z`,
  rates,
});
const SHEETS = [sheet("2026-12-01", { USD: 1.25, CNY: 8 }), sheet("2026-12-04", { USD: 2, CNY: 10 })];

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope>
  <Cube>
    <Cube time='2026-12-04'>
      <Cube currency='USD' rate='2.0'/>
      <Cube currency='CNY' rate='10'/>
    </Cube>
    <Cube time="2026-12-03">
      <Cube currency="USD" rate="1.5"/>
    </Cube>
  </Cube>
</gesmes:Envelope>`;

describe("conversion de devises", () => {
  it("lit le format XML de la BCE, quotidien ou historique", () => {
    expect(parseEcbXml(XML)).toEqual([
      { date: "2026-12-04", rates: { USD: 2, CNY: 10 } },
      { date: "2026-12-03", rates: { USD: 1.5 } },
    ]);
    expect(() => parseEcbXml("<html>erreur</html>")).toThrow();
  });

  it("convertit avec le dernier taux enregistré et rend le taux, sa date et sa source", () => {
    expect(convertToEur(16000, "USD", SHEETS)).toEqual({
      amount: 16000,
      currency: "USD",
      eur: 8000,
      rate: 2,
      rate_date: "2026-12-04",
      source_name: "Source de test",
      source_url: "https://example.com/taux.xml",
    });
  });

  it("prend le taux du jour demandé, ou à défaut le dernier taux antérieur", () => {
    expect(convertToEur(100, "USD", SHEETS, "2026-12-01").rate_date).toBe("2026-12-01");
    expect(convertToEur(100, "USD", SHEETS, "2026-12-03").eur).toBe(80);
    expect(convertToEur(100, "USD", SHEETS, "2026-12-25").rate_date).toBe("2026-12-04");
  });

  it("refuse d'utiliser un taux postérieur à la date demandée", () => {
    expect(() => convertToEur(100, "USD", SHEETS, "2026-11-30")).toThrow(/Aucun taux enregistré/);
    expect(() => convertToEur(100, "USD", [])).toThrow(/Aucun taux enregistré/);
  });

  it("refuse une devise absente, un montant ou une date invalides", () => {
    expect(() => convertToEur(100, "JPY", SHEETS)).toThrow(/Pas de taux JPY/);
    expect(() => convertToEur(100, "dollars", SHEETS)).toThrow(/Devise invalide/);
    expect(() => convertToEur(Number.NaN, "USD", SHEETS)).toThrow(/Montant invalide/);
    expect(() => convertToEur(100, "USD", SHEETS, "04/12/2026")).toThrow(/Date invalide/);
  });

  it("arrondit au centime et laisse l'euro inchangé", () => {
    expect(convertToEur(10, "USD", [sheet("2026-12-04", { USD: 3 })]).eur).toBe(3.33);
    expect(convertToEur(99.5, "EUR", SHEETS)).toMatchObject({ eur: 99.5, rate: 1 });
  });

  it("formate la mention avec monnaie d'origine, euros et date du taux", () => {
    const text = formatConversion(convertToEur(16000, "USD", SHEETS)).replace(/[  ]/g, " ");
    expect(text).toBe("16 000 USD, soit environ 8 000 € (taux BCE du 04/12/2026)");
    expect(formatConversion(convertToEur(5, "USD", SHEETS)).replace(/[  ]/g, " ")).toContain("2,5 €");
  });

  it("charge les taux enregistrés dans data/rates, triés par date", () => {
    const root = makeRoot({
      "data/rates/2026-12-04.json": JSON.stringify(SHEETS[1]),
      "data/rates/2026-12-01.json": JSON.stringify(SHEETS[0]),
      "data/rates/.gitkeep": "",
    });
    expect(loadRateSheets(root).map((s) => s.date)).toEqual(["2026-12-01", "2026-12-04"]);
  });
});
