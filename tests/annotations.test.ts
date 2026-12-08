import { describe, expect, it } from "vitest";
import { annotationsToLinks } from "../site/src/lib/annotations.ts";

describe("annotationsToLinks", () => {
  const ref = (id: string) => ({ "f-20261208-aaaaaa": 1, "f-20261208-bbbbbb": 2 })[id] ?? null;

  it("remplace une annotation par un appel de note, sans espace avant", () => {
    expect(annotationsToLinks("<p>180 cm [^f:f-20261208-aaaaaa].</p>", ref)).toBe(
      '<p>180 cm<sup class="ref"><a href="#source-1" aria-label="Source 1">1</a></sup>.</p>',
    );
  });

  it("traite plusieurs annotations et garde le numéro donné par la page", () => {
    const out = annotationsToLinks("a [^f:f-20261208-bbbbbb], b [^f:f-20261208-aaaaaa]", ref);
    expect(out).toContain('href="#source-2"');
    expect(out).toContain('href="#source-1"');
    expect(out).not.toContain("[^f:");
  });

  it("retire une annotation dont le fait est inconnu", () => {
    expect(annotationsToLinks("x [^f:f-20261208-zzzzzz].", ref)).toBe("x.");
  });

  it("laisse intact un texte sans annotation", () => {
    expect(annotationsToLinks("<p>Rien à signaler.</p>", ref)).toBe("<p>Rien à signaler.</p>");
  });
});
