import { describe, expect, it } from "vitest";
import { supersedeInText } from "../scripts/supersede.ts";

// Données fictives.
const text = [
  '{"id": "f-20260101-aaaaaa", "value": 1, "notes": "voir f-20260101-bbbbbb"}',
  '{"id": "f-20260101-bbbbbb", "value": "« a », b", "confidence": "moyenne"}',
  '{"id": "f-20260101-cccccc", "value": 3}',
  "",
].join("\n");

describe("supersede", () => {
  it("ne modifie que la ligne du fait visé", () => {
    const out = supersedeInText(text, "f-20260101-bbbbbb", "f-20260101-cccccc").split("\n");
    const before = text.split("\n");
    expect(out.length).toBe(before.length);
    expect(out[0]).toBe(before[0]);
    expect(out[2]).toBe(before[2]);
    expect(JSON.parse(out[1])).toEqual({ id: "f-20260101-bbbbbb", value: "« a », b", confidence: "moyenne", superseded_by: "f-20260101-cccccc" });
  });
  it("refuse un identifiant absent", () => {
    expect(() => supersedeInText(text, "f-20260101-zzzzzz", "f-20260101-cccccc")).toThrow();
  });
});
