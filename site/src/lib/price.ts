// Prix d'une fiche robot. Un prix « sur devis » n'a ni montant ni devise : on ne le convertit pas,
// on ne le trace pas, on n'en fait pas une offre chiffrée. Fonctions pures (tests/price.test.ts).

export interface Price {
  /** Absent pour un prix sur devis. */
  amount?: number;
  /** Absent pour un prix sur devis. */
  currency?: string;
  market?: string;
  variant?: string;
  tax_included?: boolean;
  kind?: string;
  as_of?: string;
  fact: string;
}
export type AmountPrice = Price & { amount: number; currency: string };

export const QUOTE = "sur devis";

export const isQuote = (p: Price | undefined): boolean => p?.kind === "sur-devis";
/** Prix chiffré : un montant et une devise, et pas un prix sur devis. */
export const hasAmount = (p: Price | undefined): p is AmountPrice =>
  p !== undefined && !isQuote(p) && typeof p.amount === "number" && Number.isFinite(p.amount) && typeof p.currency === "string";

/** Prix mis en avant : le prix public le plus récent, sinon le prix le plus récent. */
export function headlinePrice(robot: { prices?: Price[] }): Price | undefined {
  const prices = [...(robot.prices ?? [])].sort((a, b) => (b.as_of ?? "").localeCompare(a.as_of ?? ""));
  return prices.find((p) => p.kind === "public" && hasAmount(p)) ?? prices[0];
}

/**
 * Colonne « Prix public » du registre : le prix public chiffré s'il existe,
 * sinon « sur devis » si le constructeur vend sur devis, sinon rien (non communiqué).
 */
export function registryPrice(robot: { prices?: Price[] }): AmountPrice | typeof QUOTE | null {
  const head = headlinePrice(robot);
  if (head?.kind === "public" && hasAmount(head)) return head;
  return (robot.prices ?? []).some(isQuote) ? QUOTE : null;
}

/** Texte d'un prix : « sur devis », ou le montant mis en forme par `money`. null si le prix n'est pas lisible. */
export function priceText(p: Price | undefined, money: (amount: number, currency: string, date?: string) => string): string | null {
  if (isQuote(p)) return QUOTE;
  return hasAmount(p) ? money(p.amount, p.currency, p.as_of) : null;
}

/** Offre schema.org : uniquement pour un prix public chiffré. Jamais pour un prix sur devis. */
export function priceOffer(p: Price | undefined, url: string): Record<string, unknown> | null {
  if (p?.kind !== "public" || !hasAmount(p)) return null;
  return { "@type": "Offer", price: p.amount, priceCurrency: p.currency, url };
}

/**
 * Points de l'historique de prix : prix d'achat chiffrés et datés, dans une seule devise, à deux dates au moins. Sinon null.
 * Un loyer mensuel n'est pas un prix d'achat : il n'entre pas dans la courbe. Deux prix relevés le même jour
 * (deux versions, ou un loyer et un achat) ne font pas un historique.
 */
export function priceHistory(prices: Price[]): { currency: string; points: { as_of: string; amount: number }[] } | null {
  const dated = prices
    .filter(hasAmount)
    .filter((p) => p.kind !== "location-mensuelle")
    .filter((p): p is AmountPrice & { as_of: string } => typeof p.as_of === "string" && p.as_of !== "");
  const first = dated[0];
  if (!first || new Set(dated.map((p) => p.as_of)).size < 2 || !dated.every((p) => p.currency === first.currency)) return null;
  return {
    currency: first.currency,
    points: [...dated].sort((a, b) => a.as_of.localeCompare(b.as_of)).map((p) => ({ as_of: p.as_of, amount: p.amount })),
  };
}
