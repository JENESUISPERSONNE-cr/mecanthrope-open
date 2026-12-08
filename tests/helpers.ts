// Jeux de données fictifs pour les tests. Aucun de ces faits n'est réel.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** Crée un dépôt temporaire contenant les fichiers donnés (chemin relatif → contenu). */
export function makeRoot(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "mecanthrope-test-"));
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

export const F1 = "f-20261207-aaaaa1";
export const F2 = "f-20261207-aaaaa2";
export const F3 = "f-20261207-aaaaa3";

export function fact(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    subject_type: "robot",
    subject_id: "robot-test",
    attribute: "height_cm",
    value: 130,
    unit: "cm",
    status: "annonce",
    source_url: "https://example.com/produit",
    source_type: "primaire",
    source_name: "Constructeur Test",
    retrieved_at: "2026-12-07T10:00:00Z",
    confidence: "moyenne",
    ...extra,
  };
}

export const jsonl = (...rows: unknown[]) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";

export const COMPANY_YAML = `id: constructeur-test
name: Constructeur Test
country: FR
robots: [robot-test]
updated_at: "2026-12-07T10:00:00Z"
`;

export const ROBOT_YAML = `id: robot-test
name: Robot Test T1
company_id: constructeur-test
category: humanoide-bipede
lifecycle: prototype
lifecycle_fact: ${F2}
specs:
  height_cm: { value: 130, unit: cm, fact: ${F1} }
updated_at: "2026-12-07T10:00:00Z"
`;

/** Dépôt minimal valide : deux faits, une fiche robot, une fiche entreprise. */
export function validFiles(): Record<string, string> {
  return {
    "data/facts/2026-12.jsonl": jsonl(fact(F1), fact(F2, { attribute: "lifecycle", value: "prototype", unit: undefined })),
    "data/companies/constructeur-test.yaml": COMPANY_YAML,
    "data/robots/robot-test.yaml": ROBOT_YAML,
  };
}
