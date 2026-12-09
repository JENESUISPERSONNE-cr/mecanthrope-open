import { describe, expect, it } from "vitest";
import { clipSentence } from "../site/src/lib/format.ts";

describe("clipSentence : description pour les moteurs", () => {
  it("laisse intact un texte qui tient", () => {
    expect(clipSentence("Un texte court.", 160)).toBe("Un texte court.");
  });
  it("s'arrête à la dernière phrase complète qui tient", () => {
    const text = `${"Le robot mesure 132 cm et pèse 35 kg selon le constructeur, prix public 13 500 USD.".padEnd(90, " ")} Une deuxième phrase assez longue pour dépasser la limite fixée, avec encore des mots à la fin pour être sûr.`;
    const out = clipSentence(text, 160);
    expect(out).toBe("Le robot mesure 132 cm et pèse 35 kg selon le constructeur, prix public 13 500 USD.");
  });
  it("ne coupe pas sur une décimale", () => {
    const text = `Prix relevé : 13.5 k USD pour la version de base, ${"mot ".repeat(40)}fin.`;
    const out = clipSentence(text, 160);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(text.startsWith(out.slice(0, -1))).toBe(true);
  });
  it("coupe au dernier mot quand aucune phrase ne tient", () => {
    const out = clipSentence("mot ".repeat(80).trim(), 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith("mot…")).toBe(true);
  });
});
