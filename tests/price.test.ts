import { describe, expect, it } from "vitest";
import { QUOTE, hasAmount, headlinePrice, isQuote, priceHistory, priceOffer, priceText, registryPrice, type Price } from "../site/src/lib/price.ts";
import { F1, F2, F3 } from "./helpers.ts";

// Prix fictifs.
const quote: Price = { kind: "sur-devis", as_of: "2026-12-08", fact: F1 };
const publicPrice: Price = { kind: "public", amount: 1000, currency: "USD", as_of: "2026-06-01", fact: F2 };
const target: Price = { kind: "cible-annoncee", amount: 2000, currency: "USD", as_of: "2026-01-01", fact: F3 };
const money = (amount: number, currency: string) => `${amount} ${currency}`;

describe("prix sur devis", () => {
  it("n'est pas un prix chiffré", () => {
    expect(isQuote(quote)).toBe(true);
    expect(hasAmount(quote)).toBe(false);
    expect(hasAmount(publicPrice)).toBe(true);
    expect(hasAmount(undefined)).toBe(false);
  });

  it("reste sans montant même si un montant traîne dans la fiche", () => {
    expect(hasAmount({ ...quote, amount: 5, currency: "EUR" })).toBe(false);
  });

  it("s'écrit « sur devis », sans appeler la conversion", () => {
    let calls = 0;
    const text = priceText(quote, (a, c) => {
      calls++;
      return money(a, c);
    });
    expect(text).toBe(QUOTE);
    expect(text).toBe("sur devis");
    expect(calls).toBe(0);
  });

  it("un prix chiffré passe par la mise en forme, un prix absent donne null", () => {
    expect(priceText(publicPrice, money)).toBe("1000 USD");
    expect(priceText(undefined, money)).toBeNull();
  });

  it("ne produit aucune offre schema.org", () => {
    expect(priceOffer(quote, "https://example.com/")).toBeNull();
    expect(priceOffer(target, "https://example.com/")).toBeNull();
    expect(priceOffer(publicPrice, "https://example.com/")).toEqual({ "@type": "Offer", price: 1000, priceCurrency: "USD", url: "https://example.com/" });
  });

  it("n'entre pas dans l'historique des prix", () => {
    expect(priceHistory([quote, publicPrice])).toBeNull();
    expect(priceHistory([quote, { ...quote, as_of: "2026-11-01" }])).toBeNull();
    expect(priceHistory([quote, publicPrice, target])).toEqual({
      currency: "USD",
      points: [{ as_of: "2026-01-01", amount: 2000 }, { as_of: "2026-06-01", amount: 1000 }],
    });
  });

  it("pas d'historique avec un loyer mensuel ou deux prix du même jour", () => {
    const rent: Price = { kind: "location-mensuelle", amount: 499, currency: "USD", as_of: "2026-12-08", fact: F1 };
    const preorder: Price = { kind: "precommande", amount: 20000, currency: "USD", as_of: "2026-12-08", fact: F2 };
    expect(priceHistory([rent, preorder])).toBeNull();
    expect(priceHistory([preorder, { ...preorder, amount: 30000 }])).toBeNull();
    expect(priceHistory([rent, publicPrice, target])?.points).toHaveLength(2);
  });

  it("pas d'historique quand les devises diffèrent", () => {
    expect(priceHistory([publicPrice, { ...target, currency: "CNY" }])).toBeNull();
  });
});

describe("prix mis en avant", () => {
  it("préfère le prix public chiffré, même plus ancien qu'un prix sur devis", () => {
    expect(headlinePrice({ prices: [quote, publicPrice] })).toBe(publicPrice);
  });

  it("retient le prix sur devis quand c'est le seul", () => {
    expect(headlinePrice({ prices: [quote] })).toBe(quote);
    expect(headlinePrice({})).toBeUndefined();
  });

  it("colonne du registre : prix public, sinon « sur devis », sinon rien", () => {
    expect(registryPrice({ prices: [quote, publicPrice] })).toBe(publicPrice);
    expect(registryPrice({ prices: [quote] })).toBe(QUOTE);
    expect(registryPrice({ prices: [target, quote] })).toBe(QUOTE);
    expect(registryPrice({ prices: [target] })).toBeNull();
    expect(registryPrice({})).toBeNull();
  });
});
