// Exports ouverts : uniquement ce que les fiches publiées affichent déjà.
import { QUOTE, companies, companyName, label, registryPrice, robots, toEur } from "./data.ts";
import { country } from "./format.ts";

export function robotRows(site: URL) {
  return robots.map((r) => {
    const p = registryPrice(r);
    const amount = p && p !== QUOTE ? p : null;
    const conv = amount ? toEur(amount.amount, amount.currency, amount.as_of) : null;
    const spec = (k: string) => r.specs?.[k]?.value ?? "";
    return {
      id: r.id,
      nom: r.name,
      constructeur: companyName(r.company_id),
      categorie: label("category", r.category),
      statut: label("lifecycle", r.lifecycle),
      prix_public: amount ? amount.amount : p === QUOTE ? QUOTE : "",
      devise: amount ? amount.currency : "",
      prix_releve_le: amount?.as_of ?? "",
      prix_eur: conv ? conv.eur : "",
      taux_bce_du: conv ? conv.rate_date : "",
      taille_cm: spec("height_cm"),
      masse_kg: spec("weight_kg"),
      charge_utile_kg: spec("payload_kg"),
      autonomie_h: spec("runtime_h"),
      vendu_en_ue: r.europe?.sold_in_eu?.value ?? "",
      verifie_le: String(r.last_checked_at ?? r.updated_at).slice(0, 10),
      url: new URL(`/robots/${r.id}/`, site).href,
    };
  });
}

export function companyRows(site: URL) {
  return companies.map((c) => ({
    id: c.id,
    nom: c.name,
    pays: country(c.country),
    statut_boursier: c.listing?.status ? label("listing", c.listing.status) : "",
    place_de_cotation: c.listing?.exchange ?? "",
    symbole: c.listing?.ticker ?? "",
    fiches_robots: robots.filter((r) => r.company_id === c.id).length,
    verifie_le: String(c.last_checked_at ?? c.updated_at).slice(0, 10),
    url: new URL(`/entreprises/${c.id}/`, site).href,
  }));
}

/** CSV générique : en-têtes tirés de la première ligne. Une cellule qui commence par = + - @ est neutralisée (formules de tableur). */
export function rowsToCsv(rows: Record<string, string | number | boolean>[]): string {
  const cols = Object.keys(rows[0] ?? {});
  const cell = (v: string | number | boolean) => {
    const s = String(v);
    const safe = /^[=+\-@\t\r]/.test(s) && typeof v !== "number" ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c] ?? "")).join(","))].join("\r\n") + "\r\n";
}
