// llms-full.txt : le registre en un seul tableau lisible. Mêmes valeurs que les fiches publiées, rien de plus.
import type { APIRoute } from "astro";
import { robotRows } from "../lib/exports.ts";
import { publicFactCount, robots } from "../lib/data.ts";
import { SITE } from "../lib/site.ts";
export const GET: APIRoute = ({ site }) => {
  const rows = robotRows(site as URL);
  const nc = (v: unknown) => (v === "" || v === undefined ? "non communiqué" : String(v));
  const price = (r: (typeof rows)[number]) =>
    r.prix_public === "" ? "non communiqué" : r.devise ? `${r.prix_public} ${r.devise}${r.prix_eur !== "" ? ` (≈ ${r.prix_eur} €, taux BCE du ${r.taux_bce_du})` : ""}` : String(r.prix_public);
  const table = [
    "| Robot | Constructeur | Catégorie | Statut (classement Mécanthrope) | Prix public | Taille (cm) | Masse (kg) | Vendu en UE | Vérifié le | Fiche |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.nom} | ${r.constructeur} | ${r.categorie} | ${r.statut} | ${price(r)} | ${nc(r.taille_cm)} | ${nc(r.masse_kg)} | ${nc(r.vendu_en_ue)} | ${r.verifie_le} | ${r.url} |`),
  ].join("\n");
  const text = `# ${SITE.name} — registre des robots humanoïdes

> ${robots.length} fiches publiées, ${publicFactCount} faits sourcés. Chaque valeur a sa source sur la page de la fiche. « non communiqué » : la valeur n'est pas publique ou n'a pas été vérifiée.

Le statut est un classement de la rédaction selon une grille publiée (${new URL("/methode/", site).href}), pas une déclaration du constructeur. « commercialisé » signifie qu'une commande est ouverte avec un prix public, ou qu'une vente sur devis est proposée ; cela ne dit rien des volumes livrés. Les prix sont ceux relevés chez le constructeur, dans leur monnaie d'origine, hors taxes et frais d'importation sauf mention contraire sur la fiche.

${table}

Exports : ${new URL("/donnees/robots.csv", site).href} · ${new URL("/donnees/robots.json", site).href}
Corrections : ${new URL("/corrections/", site).href}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
