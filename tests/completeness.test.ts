import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TRACKED_FIELD_COUNT, completenessReport, computeCompleteness } from "../scripts/completeness.ts";
import type { Fact } from "../scripts/lib/io.ts";
import { ROBOT_YAML, makeRoot } from "./helpers.ts";

const id = (n: number) => `f-20261207-bbbbb${n}`;
const sourced = (n: number, value: unknown = 1) => ({ value, fact: id(n) });

const richCard = () => ({
  id: "robot-test",
  lifecycle: "commercialise",
  lifecycle_fact: id(1),
  announced_on: sourced(2, "2026-01-01"),
  specs: { height_cm: sourced(3), weight_kg: sourced(4), degrees_of_freedom: sourced(5), battery_wh: sourced(6) },
  prices: [{ amount: 100, currency: "USD", kind: "public", fact: id(7) }],
  europe: { sold_in_eu: sourced(8, false) },
});

describe("complétude des fiches", () => {
  it("donne 0 pour une fiche vide", () => {
    const r = computeCompleteness({ id: "robot-test" });
    expect(r.completeness).toBe(0);
    expect(r.fact_count).toBe(0);
    expect(r.indexable).toBe(false);
    expect(r.complete).toBe(false);
    expect(r.missing_for_complete).toHaveLength(5);
  });

  it("compte les champs renseignés sur le total suivi", () => {
    const r = computeCompleteness(richCard());
    expect(r.tracked).toBe(TRACKED_FIELD_COUNT);
    expect(r.filled).toBe(8); // lifecycle_fact, announced_on, 4 specs, prices, sold_in_eu
    expect(r.completeness).toBe(Math.round((8 / TRACKED_FIELD_COUNT) * 100) / 100);
  });

  it("déclare complète une fiche de 8 faits couvrant les quatre critères", () => {
    const r = computeCompleteness(richCard());
    expect(r.fact_count).toBe(8);
    expect(r.indexable).toBe(true);
    expect(r.complete).toBe(true);
  });

  it("ne compte pas deux fois un même fait et ignore les listes vides", () => {
    const card = { id: "robot-test", specs: { height_cm: sourced(1), weight_kg: sourced(1) }, prices: [], deliveries: [] };
    const r = computeCompleteness(card);
    expect(r.fact_count).toBe(1);
    expect(r.filled).toBe(2);
  });

  it("exige une information de prix, ou un fait attestant l'absence de prix public", () => {
    const card = { ...richCard(), prices: undefined, deliveries: [{ period: "2026", units: 1, fact: id(7) }] };
    expect(computeCompleteness(card).missing_for_complete).toEqual(["un prix, ou un fait attestant qu'aucun prix n'est public"]);
    const noPrice = { id: id(9), subject_type: "robot", subject_id: "robot-test", attribute: "price_disclosed", value: false } as Fact;
    expect(computeCompleteness(card, [noPrice]).complete).toBe(true);
    expect(computeCompleteness(card, [{ ...noPrice, subject_id: "autre-robot" }]).complete).toBe(false);
    expect(computeCompleteness(card, [{ ...noPrice, superseded_by: id(1) }]).complete).toBe(false);
  });

  it("n'accepte pas un prix cible annoncé comme information de disponibilité", () => {
    const card = { ...richCard(), europe: undefined, prices: [{ amount: 1, currency: "USD", kind: "cible-annoncee", fact: id(7) }] };
    expect(computeCompleteness(card).missing_for_complete.some((m) => m.includes("disponibilité"))).toBe(true);
  });

  it("écrit la valeur dans la fiche avec --write sans toucher au reste", () => {
    const root = makeRoot({ "data/robots/robot-test.yaml": ROBOT_YAML });
    const [result] = completenessReport(root, true);
    const written = readFileSync(join(root, "data/robots/robot-test.yaml"), "utf8");
    expect(written).toContain(`completeness: ${result?.completeness}`);
    expect(written.startsWith(ROBOT_YAML.trimEnd())).toBe(true);
  });
});
