import { describe, expect, it } from "vitest";
import { checkAnnotations } from "../scripts/check-annotations.ts";
import { F1, F2, F3, fact, jsonl, makeRoot } from "./helpers.ts";

const FACTS = { "data/facts/2026-12.jsonl": jsonl(fact(F1), fact(F2, { superseded_by: F3 }), fact(F3)) };
const draft = (facts: string[], body: string) => `---\ntitle: Test\nfacts: [${facts.join(", ")}]\n---\n\n${body}\n`;
const run = (files: Record<string, string>) => checkAnnotations(makeRoot({ ...FACTS, ...files }));

describe("annotations de faits", () => {
  it("accepte un brouillon dont chaque annotation existe", () => {
    expect(run({ "drafts/a.md": draft([F1, F3], `Le robot mesure 130 cm[^f:${F1}]. Il pèse 35 kg[^f:${F3}].`) })).toEqual([]);
  });

  it("signale une annotation vers un fait introuvable, avec la ligne", () => {
    const missing = "f-20260101-zzzzzz";
    const problems = run({ "drafts/a.md": draft([missing], `Texte.\n\nIl coûte 10 €[^f:${missing}].`) });
    expect(problems.map((p) => p.message)).toEqual([
      `annotation : fait introuvable ${missing}`,
      `frontmatter facts : fait introuvable ${missing}`,
    ]);
    expect(problems[0]?.line).toBe(8);
  });

  it("signale un identifiant mal formé ou vide", () => {
    const out = run({ "drafts/a.md": draft([], "Un prix[^f:abc] et un autre[^f:].") }).map((p) => p.message);
    expect(out.filter((m) => m.includes("mal formé"))).toHaveLength(2);
  });

  it("signale un fait remplacé", () => {
    const out = run({ "drafts/a.md": draft([F2], `Valeur[^f:${F2}].`) }).map((p) => p.message);
    expect(out[0]).toBe(`annotation : ${F2} est remplacé par ${F3}`);
  });

  it("exige que frontmatter et annotations coïncident dans un brouillon", () => {
    const out = run({ "drafts/a.md": draft([F3], `Valeur[^f:${F1}].`) }).map((p) => p.message);
    expect(out).toEqual([
      `${F1} annoté dans le texte mais absent de facts`,
      `${F3} listé dans facts mais jamais annoté dans le texte`,
    ]);
  });

  it("contrôle la liste facts des contenus publiés, sans exiger d'annotations", () => {
    expect(run({ "content/articles/2026/12/a.md": draft([F1], "Texte publié.") })).toEqual([]);
    const out = run({ "content/articles/2026/12/b.md": draft(["f-20260101-zzzzzz"], "Texte publié.") });
    expect(out).toHaveLength(1);
  });

  it("ignore les listes de travail et la page corrections", () => {
    expect(
      run({
        "drafts/_a-ecrire.md": "Sujet[^f:f-20260101-zzzzzz]",
        "content/corrections.md": "Correction[^f:f-20260101-zzzzzz]",
      }),
    ).toEqual([]);
  });
});
