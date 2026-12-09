// llms-full.txt : le registre en un seul tableau lisible. Mêmes valeurs que les fiches publiées, rien de plus.
import type { APIRoute } from "astro";
import { robotRows } from "../lib/exports.ts";
import { publicFactCount, robots } from "../lib/data.ts";
import { SITE } from "../lib/site.ts";
import { glossaryHref } from "../lib/glossary.ts";
export const GET: APIRoute = async ({ site }) => {
  // La grille des statuts est publiée dans le glossaire ; à défaut, renvoi à la méthode.
  const gridHref = (await glossaryHref("Statut d'un robot")) ?? "/methode/";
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

Le statut est un classement de la rédaction selon notre grille (${new URL(gridHref, site).href}), pas une déclaration du constructeur. « commercialisé » signifie qu'une commande est ouverte avec un prix public, ou qu'une vente sur devis est proposée, ou que des livraisons à des clients nommés sont attestées ; cela ne dit rien des volumes livrés. Les prix sont ceux relevés chez le constructeur, dans leur monnaie d'origine ; la fiche dit s'ils sont hors taxes ou toutes taxes quand la source le précise, et aucun frais d'importation n'est ajouté.

${table}

Exports : ${new URL("/donnees/robots.csv", site).href} · ${new URL("/donnees/robots.json", site).href}
Corrections : ${new URL("/corrections/", site).href}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
