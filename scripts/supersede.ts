// Marque un fait comme remplacé, sans toucher aux autres lignes du fichier de faits.
// Usage : npm run supersede -- <ancien-id> <nouvel-id>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FACTS_DIR = join(import.meta.dirname, "..", "data", "facts");

export function supersedeInText(text: string, oldId: string, newId: string): string {
  const lines = text.split("\n");
  const index = lines.findIndex((l) => l.includes(`"id": "${oldId}"`) || l.includes(`"id":"${oldId}"`));
  if (index === -1) throw new Error(`fait introuvable : ${oldId}`);
  const fact = JSON.parse(lines[index]) as Record<string, unknown>;
  fact.superseded_by = newId;
  // Même sérialisation que le reste du fichier : « clé": "valeur », séparateurs avec espace.
  lines[index] = JSON.stringify(fact).replace(/","/g, '", "').replace(/":"/g, '": "').replace(/,"(?=[a-z_]+":)/g, ', "').replace(/":(?=[\d\[{tfn-])/g, '": ');
  return lines.join("\n");
}

if (import.meta.main) {
  const [oldId, newId] = process.argv.slice(2);
  if (!oldId || !newId) {
    console.error("Usage : npm run supersede -- <ancien-id> <nouvel-id>");
    process.exit(2);
  }
  const files = readdirSync(FACTS_DIR).filter((f) => f.endsWith(".jsonl"));
  const all = files.map((f) => readFileSync(join(FACTS_DIR, f), "utf8")).join("\n");
  if (!all.includes(`"${newId}"`)) {
    console.error(`Le fait de remplacement ${newId} n'existe pas : ajoute-le d'abord.`);
    process.exit(1);
  }
  for (const f of files) {
    const path = join(FACTS_DIR, f);
    const text = readFileSync(path, "utf8");
    if (!text.includes(`"${oldId}"`)) continue;
    try {
      writeFileSync(path, supersedeInText(text, oldId, newId));
      console.log(`${oldId} → remplacé par ${newId} (${f}, une ligne modifiée)`);
      process.exit(0);
    } catch { /* l'identifiant n'apparaît ici que comme renvoi : fichier suivant */ }
  }
  console.error(`fait introuvable : ${oldId}`);
  process.exit(1);
}
