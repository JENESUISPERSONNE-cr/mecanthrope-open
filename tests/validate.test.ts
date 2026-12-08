import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../scripts/lib/io.ts";
import { validateRepo } from "../scripts/validate.ts";
import { COMPANY_YAML, F1, F2, F3, ROBOT_YAML, fact, jsonl, makeRoot, validFiles } from "./helpers.ts";

const messages = (files: Record<string, string>) => validateRepo(makeRoot(files)).map((p) => p.message);

describe("validation des schémas", () => {
  it("accepte un dépôt minimal valide", () => {
    expect(messages(validFiles())).toEqual([]);
  });

  it("accepte un dépôt sans données", () => {
    expect(messages({})).toEqual([]);
  });

  it("valide les données réelles du dépôt", () => {
    expect(validateRepo(REPO_ROOT)).toEqual([]);
  });

  it("refuse un fait sans source", () => {
    const broken = fact(F1);
    delete broken.source_url;
    const out = messages({ ...validFiles(), "data/facts/2026-12.jsonl": jsonl(broken, fact(F2)) });
    expect(out.some((m) => m.includes("source_url"))).toBe(true);
  });

  it("refuse un statut hors vocabulaire et un champ inconnu", () => {
    const out = messages({
      "data/facts/2026-12.jsonl": jsonl(fact(F1, { status: "confirme" }), fact(F2, { rumeur: true })),
    });
    expect(out.some((m) => m.includes("/status"))).toBe(true);
    expect(out.some((m) => m.includes("rumeur"))).toBe(true);
  });

  it("signale une ligne JSON invalide avec son numéro", () => {
    const problems = validateRepo(makeRoot({ "data/facts/2026-12.jsonl": JSON.stringify(fact(F1)) + "\n{pas du json\n" }));
    expect(problems).toHaveLength(1);
    expect(problems[0]?.line).toBe(2);
  });

  it("refuse un identifiant de fait en double, y compris entre deux fichiers", () => {
    const out = messages({
      "data/facts/2026-11.jsonl": jsonl(fact(F1)),
      "data/facts/2026-12.jsonl": jsonl(fact(F1)),
    });
    expect(out).toEqual([`identifiant de fait en double : ${F1}`]);
  });

  it("refuse un nom de fichier de faits non conforme", () => {
    expect(messages({ "data/facts/decembre.jsonl": jsonl(fact(F1)) })).toEqual(["nom de fichier attendu : AAAA-MM.jsonl"]);
  });

  it("refuse un superseded_by vers un fait inconnu ou vers lui-même", () => {
    const out = messages({
      "data/facts/2026-12.jsonl": jsonl(fact(F1, { superseded_by: F3 }), fact(F2, { superseded_by: F2 })),
    });
    expect(out).toHaveLength(2);
  });

  it("refuse une fiche qui référence un fait inexistant", () => {
    const out = messages({ ...validFiles(), "data/facts/2026-12.jsonl": jsonl(fact(F1)) });
    expect(out).toEqual([`référence à un fait inconnu : ${F2}`]);
  });

  it("refuse une fiche dont l'id diffère du nom de fichier", () => {
    const files = validFiles();
    files["data/robots/autre-nom.yaml"] = ROBOT_YAML;
    delete files["data/robots/robot-test.yaml"];
    const out = messages(files);
    expect(out.some((m) => m.includes("différent du nom de fichier"))).toBe(true);
    expect(out.some((m) => m.includes("robot référencé sans fiche"))).toBe(true);
  });

  it("refuse un robot dont l'entreprise n'a pas de fiche", () => {
    const files = validFiles();
    delete files["data/companies/constructeur-test.yaml"];
    expect(messages(files)).toEqual(["company_id sans fiche entreprise : constructeur-test"]);
  });

  it("refuse une valeur de fiche sans fait", () => {
    const out = messages({
      ...validFiles(),
      "data/robots/robot-test.yaml": ROBOT_YAML.replace(`, fact: ${F1} }`, " }"),
    });
    expect(out.some((m) => m.includes("/specs/height_cm"))).toBe(true);
  });

  it("refuse un pays mal formé et un YAML illisible", () => {
    const out = messages({
      "data/companies/constructeur-test.yaml": COMPANY_YAML.replace("country: FR", "country: France").replace("robots: [robot-test]\n", ""),
      "data/companies/casse.yaml": "id: [oups\n",
    });
    expect(out.some((m) => m.includes("/country"))).toBe(true);
    expect(out.some((m) => m.startsWith("YAML invalide"))).toBe(true);
  });
});
