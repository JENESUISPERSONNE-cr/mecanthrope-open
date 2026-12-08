import { describe, expect, it } from "vitest";
import { checkNumbers, findUnannotatedNumbers } from "../scripts/check-numbers.ts";
import { COMPANY_YAML, F1, ROBOT_YAML, makeRoot } from "./helpers.ts";

const A = `[^f:${F1}]`;
const found = (md: string, names: string[] = []) => findUnannotatedNumbers(md, names).map((f) => f.text);

describe("chiffres sans annotation", () => {
  it("accepte une phrase chiffrée annotée", () => {
    expect(found(`Le robot mesure 130 cm${A}.`)).toEqual([]);
    expect(found(`Le robot mesure 130 cm.${A} Il est gris.`)).toEqual([]);
  });

  it("signale une phrase chiffrée sans annotation, avec sa ligne", () => {
    const md = `---\ntitle: "Un titre avec 2026"\n---\n\nPremière phrase.\nLe robot coûte 16 000 dollars.\n`;
    expect(findUnannotatedNumbers(md)).toEqual([{ line: 6, text: "Le robot coûte 16 000 dollars." }]);
  });

  it("juge chaque phrase séparément", () => {
    expect(found(`Il mesure 130 cm${A}. Il pèse 35 kg. Il est gris.`)).toEqual(["Il pèse 35 kg."]);
  });

  it("détecte dates, pourcentages, décimales et nombres négatifs", () => {
    expect(found("Annoncé le 7 décembre.")).toHaveLength(1);
    expect(found("Une hausse de 300 %.")).toHaveLength(1);
    expect(found("Une vitesse de 1,5 m/s.")).toHaveLength(1);
    expect(found("Un recul de -40,2 % sur un an.")).toHaveLength(1);
    expect(found("Prévu pour 2027-S1.")).toHaveLength(1);
  });

  it("ne prend pas un nom de modèle pour un nombre", () => {
    expect(found("Le G1 et le H1-2 sont des bipèdes. Le Walker S2 aussi.")).toEqual([]);
  });

  it("retire les noms connus de la base avant la détection", () => {
    expect(found("Le robot de 1X est annoncé.")).toHaveLength(1);
    expect(found("Le robot de 1X est annoncé.", ["1X"])).toEqual([]);
    expect(found("1X annonce 500 unités.", ["1X"])).toHaveLength(1);
  });

  it("contrôle les puces et les lignes de tableau une à une", () => {
    const md = `- Hauteur : 130 cm${A}\n- Masse : 35 kg\n\n| Modèle | Prix |\n|---|---|\n| A | 10 €${A} |\n| B | 20 € |\n`;
    expect(findUnannotatedNumbers(md).map((f) => f.line)).toEqual([2, 7]);
  });

  it("ne confond pas la numérotation d'une liste avec une donnée", () => {
    expect(found("1. Premier point\n2. Second point\n")).toEqual([]);
  });

  it("ignore titres, commentaires, code, liens et section Sources", () => {
    const md = [
      "## Les 3 points",
      "<!-- fait 1 : 130 cm -->",
      "```",
      "prix = 16000",
      "```",
      "Voir [la page](https://example.com/2026/12/produit) et https://example.com/v2 pour le détail.",
      "Le format `f-20261207-ab12cd` est interne.",
      "## Sources",
      "- Constructeur Test, consulté le 07/12/2026",
      "## Suite",
      "Livré en 2027.",
    ].join("\n");
    expect(found(md)).toEqual(["Livré en 2027."]);
  });

  it("garde le bon numéro de ligne dans un paragraphe sur plusieurs lignes", () => {
    const md = `Le robot est gris.\nIl est annoncé.\nIl pèse 35 kg.\n`;
    expect(findUnannotatedNumbers(md)[0]?.line).toBe(3);
  });

  it("ne compte pas la date d'une ligne de correction, mais contrôle ses autres nombres", () => {
    expect(found("Correction du 08/12/2026 : la fiche a été retirée le 8 décembre 2026 ; le modèle ne figure plus ici.")).toEqual([]);
    expect(found("Correction du 01/12/2026 : la phrase, non confirmée le 1er décembre 2026, est retirée.")).toEqual([]);
    expect(found("Correction du 08/12/2026 : le prix écrit était de 16 000 dollars.")).toHaveLength(1);
    expect(found("Correction du 08/12/2026 : l'annonce date du 7 décembre 2026.")).toHaveLength(1);
    expect(found(`Correction du 08/12/2026 : le prix écrit était de 16 000 dollars${A}.`)).toEqual([]);
    expect(found("La correction du 08/12/2026 est en bas de page.")).toHaveLength(1);
  });

  it("parcourt les brouillons du dépôt avec les noms de la base", () => {
    const root = makeRoot({
      "data/robots/robot-test.yaml": ROBOT_YAML,
      "data/companies/constructeur-test.yaml": COMPANY_YAML,
      "drafts/ok.md": `Le Robot Test T1 mesure 130 cm${A}.\n`,
      "drafts/ko.md": "Le Robot Test T1 pèse 35 kg.\n",
      "drafts/_a-ecrire.md": "3 sujets en attente.\n",
    });
    const problems = checkNumbers(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.file.endsWith("ko.md")).toBe(true);
  });
});
