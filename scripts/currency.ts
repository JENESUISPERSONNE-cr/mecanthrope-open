// Conversion de devises en euros, avec un taux daté et sourcé.
//
// Source : taux de change de référence de l'euro publiés par la Banque centrale européenne.
// Les taux sont enregistrés dans data/rates/AAAA-MM-JJ.json ; la conversion ne lit que ces fichiers,
// elle ne fait aucun appel réseau et ne contient aucun taux en dur.
//
// Usage :
//   node scripts/currency.ts fetch [--date AAAA-MM-JJ] [--root <dossier>]
//   node scripts/currency.ts convert <montant> <devise> [--date AAAA-MM-JJ] [--root <dossier>]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isMain, listFiles, rootFromArgs } from "./lib/io.ts";

export const ECB_SOURCE_NAME = "Banque centrale européenne, taux de change de référence de l'euro";
export const ECB_DAILY_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
export const ECB_HIST_90D_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml";

export interface RateSheet {
  /** Date de validité des taux (jour ouvré BCE). */
  date: string;
  base: "EUR";
  source_name: string;
  source_url: string;
  retrieved_at: string;
  /** Unités de devise pour 1 euro. */
  rates: Record<string, number>;
}

export interface Conversion {
  amount: number;
  currency: string;
  eur: number;
  rate: number;
  rate_date: string;
  source_name: string;
  source_url: string;
}

/** Extrait les jeux de taux d'un fichier XML eurofxref de la BCE (quotidien ou historique). */
export function parseEcbXml(xml: string): { date: string; rates: Record<string, number> }[] {
  const sheets: { date: string; rates: Record<string, number> }[] = [];
  const dayPattern = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>([\s\S]*?)<\/Cube>/g;
  for (const day of xml.matchAll(dayPattern)) {
    const rates: Record<string, number> = {};
    for (const m of (day[2] ?? "").matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g)) {
      const rate = Number(m[2]);
      if (Number.isFinite(rate) && rate > 0) rates[m[1] as string] = rate;
    }
    if (Object.keys(rates).length > 0) sheets.push({ date: day[1] as string, rates });
  }
  if (sheets.length === 0) throw new Error("Aucun taux trouvé dans le fichier de la BCE");
  return sheets;
}

/** Télécharge les taux de la BCE et les enregistre. Sans date : dernier jour publié. */
export async function fetchRates(root: string, date?: string): Promise<RateSheet> {
  const url = date ? ECB_HIST_90D_URL : ECB_DAILY_URL;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`BCE : réponse ${response.status} pour ${url}`);
  const sheets = parseEcbXml(await response.text());
  const chosen = date ? sheets.find((s) => s.date === date) : sheets[0];
  if (!chosen) {
    throw new Error(`BCE : pas de taux publié le ${date} (jour non ouvré, ou date hors des 90 derniers jours)`);
  }
  const sheet: RateSheet = {
    date: chosen.date,
    base: "EUR",
    source_name: ECB_SOURCE_NAME,
    source_url: url,
    retrieved_at: new Date().toISOString(),
    rates: chosen.rates,
  };
  const dir = join(root, "data", "rates");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${sheet.date}.json`), JSON.stringify(sheet, null, 2) + "\n");
  return sheet;
}

export function loadRateSheets(root: string): RateSheet[] {
  return listFiles(join(root, "data", "rates"), [".json"])
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(basename(file)))
    .map((file) => JSON.parse(readFileSync(file, "utf8")) as RateSheet)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Convertit un montant en euros avec le dernier taux enregistré à la date demandée ou avant.
 * Sans date : dernier taux enregistré. Échoue plutôt que d'utiliser un taux postérieur à la date.
 */
export function convertToEur(amount: number, currency: string, sheets: RateSheet[], date?: string): Conversion {
  if (!Number.isFinite(amount)) throw new Error("Montant invalide");
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error(`Devise invalide : ${currency}`);
  if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Date invalide : ${date}`);
  const usable = date ? sheets.filter((s) => s.date <= date) : sheets;
  const sheet = usable.at(-1);
  if (!sheet) {
    throw new Error(
      date
        ? `Aucun taux enregistré au ${date} ou avant : lancer « npm run rates:fetch -- --date ${date} »`
        : "Aucun taux enregistré : lancer « npm run rates:fetch »",
    );
  }
  const rate = currency === "EUR" ? 1 : sheet.rates[currency];
  if (rate === undefined) throw new Error(`Pas de taux ${currency} dans les taux du ${sheet.date}`);
  return {
    amount,
    currency,
    eur: Math.round((amount / rate) * 100) / 100,
    rate,
    rate_date: sheet.date,
    source_name: sheet.source_name,
    source_url: sheet.source_url,
  };
}

/** Mention d'affichage : « 16 000 USD, soit environ 14 726 € (taux BCE du 07/12/2026) ». */
export function formatConversion(c: Conversion): string {
  const number = (n: number, digits: number) =>
    new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(n);
  const original = `${number(c.amount, 2)} ${c.currency}`;
  if (c.currency === "EUR") return original.replace("EUR", "€");
  const [y, m, d] = c.rate_date.split("-");
  return `${original}, soit environ ${number(c.eur, c.eur >= 100 ? 0 : 2)} € (taux BCE du ${d}/${m}/${y})`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = (name: string) => {
    const i = args.indexOf(name);
    return i === -1 ? undefined : args[i + 1];
  };
  const root = rootFromArgs(process.argv);
  try {
    if (args[0] === "fetch") {
      const sheet = await fetchRates(root, option("--date"));
      console.log(`Taux du ${sheet.date} enregistrés (${Object.keys(sheet.rates).length} devises) — ${sheet.source_url}`);
    } else if (args[0] === "convert" && args[1] && args[2]) {
      const c = convertToEur(Number(args[1]), args[2].toUpperCase(), loadRateSheets(root), option("--date"));
      console.log(formatConversion(c));
      console.log(JSON.stringify(c));
    } else {
      console.error("Usage : currency.ts fetch [--date AAAA-MM-JJ] | convert <montant> <devise> [--date AAAA-MM-JJ]");
      process.exit(2);
    }
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
